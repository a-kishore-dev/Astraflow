import { anthropic, NonRetriableError } from "inngest";
import { getExecutor } from "@/features/executions/lib/executor-registry";
import { ExecutionStatus, NodeType } from "@/generated/prisma/enums";
import prisma from "@/lib/db";
import { sendExecutionFailureToSentry } from "@/lib/sentry-user";
import { agentNodeChannel } from "./channels/agent-node";
import { airbnbTriggerChannel } from "./channels/airbnb-trigger";
import { anthropicChannel } from "./channels/anthropic";
import { databaseQueryChannel } from "./channels/database-query";
import { decisionChannel } from "./channels/decision";
import { discordChannel } from "./channels/discord";
import { emailChannel } from "./channels/email";
import { emailTriggerChannel } from "./channels/email-trigger";
import { geminiChannel } from "./channels/gemini";
import { googleFormTriggerChannel } from "./channels/google-form-trigger";
import { httpRequestChannel } from "./channels/http-request";
import { manualTriggerChannel } from "./channels/manual-trigger";
import { memoryNodeChannel } from "./channels/memory-node";
import { openAiChannel } from "./channels/openai";
import { pdfToolChannel } from "./channels/pdf-tool";
import { serperToolChannel } from "./channels/serper-tool";
import { slackChannel } from "./channels/slack";
import { stripeAdvancedChannel } from "./channels/stripe-advanced";
import { stripeTriggerChannel } from "./channels/stripe-trigger";
import { telegramChannel } from "./channels/telegram";
import { telegramTriggerChannel } from "./channels/telegram-trigger";
import { webhookTriggerChannel } from "./channels/webhook-trigger";
import { whatsappChannel } from "./channels/whatsapp";
import { inngest } from "./client";
import { topologicalSort } from "./utils";

export const executeWorkflow = inngest.createFunction(
  {
    id: "execute-workflow",
    retries: process.env.NODE_ENV === "production" ? 3 : 0,
    onFailure: async ({ event, step }) => {
      const updatedExecution = await prisma.execution.update({
        where: { inngestEventId: event.data.event.id },
        data: {
          status: ExecutionStatus.FAILED,
          error: event.data.error.message,
          errorStack: event.data.error.stack,
        },
      });
      const workflowId = (
        event.data.event as { data?: { workflowId?: string } }
      ).data?.workflowId;
      if (workflowId) {
        try {
          const workflow = await prisma.workflow.findUnique({
            where: { id: workflowId },
            select: { userId: true },
          });
          if (workflow?.userId) {
            await sendExecutionFailureToSentry({
              userId: workflow.userId,
              workflowId,
              executionId: updatedExecution.id,
              errorMessage: event.data.error?.message ?? null,
              errorStack: event.data.error?.stack ?? null,
            });
          }
        } catch {
          // Ignore Sentry reporting failures
        }
      }
      return updatedExecution;
    },
  },
  {
    event: "workflows/execute.workflow",
    channels: [
      httpRequestChannel(),
      manualTriggerChannel(),
      googleFormTriggerChannel(),
      stripeTriggerChannel(),
      geminiChannel(),
      openAiChannel(),
      anthropicChannel(),
      discordChannel(),
      slackChannel(),
      emailChannel(),
      emailTriggerChannel(),
      telegramChannel(),
      telegramTriggerChannel(),
      whatsappChannel(),
      airbnbTriggerChannel(),
      webhookTriggerChannel(),
      databaseQueryChannel(),
      stripeAdvancedChannel(),
      agentNodeChannel(),
      memoryNodeChannel(),
      pdfToolChannel(),
      serperToolChannel(),
      decisionChannel(), // ← new
    ],
  },
  async ({ event, step, publish }) => {
    const inngestEventId = event.id;
    const workflowId = event.data.workflowId;

    if (!workflowId) throw new NonRetriableError("Workflow Id is missing");
    if (!inngestEventId)
      throw new NonRetriableError("inngestEventId is missing");

    const workflowExists = await step.run("check-workflow", async () => {
      const workflow = await prisma.workflow.findUnique({
        where: { id: workflowId },
        select: { id: true },
      });
      return !!workflow;
    });

    if (!workflowExists) {
      throw new NonRetriableError(
        `Workflow with ID ${workflowId} does not exist`,
      );
    }

    await step.run("create-execution", async () => {
      return prisma.execution.create({ data: { workflowId, inngestEventId } });
    });

    // Load nodes AND connections — we need connections for branch routing
    const { sortedNodes, connections } = await step.run(
      "prepare-workflow",
      async () => {
        const workflow = await prisma.workflow.findUniqueOrThrow({
          where: { id: workflowId },
          include: { nodes: true, connections: true },
        });

        return {
          sortedNodes: topologicalSort(workflow.nodes, workflow.connections),
          connections: workflow.connections,
        };
      },
    );

    const userId = await step.run("find-user-id", async () => {
      const workflow = await prisma.workflow.findUniqueOrThrow({
        where: { id: workflowId },
        select: { userId: true },
      });
      return workflow.userId;
    });

    let context = event.data.initialData || {};

    // Track which nodes should be skipped because they're on an inactive branch.
    // Key: nodeId, Value: true = skip this node
    const skippedNodes = new Set<string>();

    for (const node of sortedNodes) {
      // ── Skip nodes on inactive decision branches ─────────────────────────
      if (skippedNodes.has(node.id)) {
        // Also propagate the skip to all downstream nodes of this skipped node
        // so the entire inactive branch is suppressed
        propagateSkip(node.id, connections, skippedNodes);
        continue;
      }

      const executor = getExecutor(node.type as NodeType);
      context = await executor({
        data: node.data as Record<string, unknown>,
        context,
        nodeId: node.id,
        userId,
        step,
        publish,
      });

      // ── Decision node: mark inactive branch nodes as skipped ─────────────
      if (node.type === NodeType.DECISION) {
        const branch = (context as Record<string, unknown>)._decisionBranch as
          | "true"
          | "false"
          | undefined;

        if (branch) {
          const inactiveBranch = branch === "true" ? "false" : "true";

          // Find all connections leaving this decision node on the inactive handle
          const inactiveConnections = connections.filter(
            (c) =>
              c.fromNodeId === node.id && c.sourceHandle === inactiveBranch,
          );

          // Mark their targets as skipped (and propagate downstream)
          for (const conn of inactiveConnections) {
            skippedNodes.add(conn.toNodeId);
            propagateSkip(conn.toNodeId, connections, skippedNodes);
          }
        }
      }
    }

    // Clean up decision metadata from final context before saving
    const { _decisionBranch, _decisionNodeId, ...cleanContext } =
      context as Record<string, unknown>;

    await step.run("update-execution", async () => {
      return prisma.execution.update({
        where: { inngestEventId, workflowId },
        data: {
          status: ExecutionStatus.SUCCESS,
          completedAt: new Date(),
          output: cleanContext,
        },
      });
    });

    return { workflowId, result: cleanContext };
  },
);

// ─── Helper: recursively mark all downstream nodes as skipped ────────────────

function propagateSkip(
  nodeId: string,
  connections: Array<{
    fromNodeId: string;
    toNodeId: string;
    sourceHandle: string;
  }>,
  skippedNodes: Set<string>,
) {
  const downstream = connections.filter((c) => c.fromNodeId === nodeId);
  for (const conn of downstream) {
    if (!skippedNodes.has(conn.toNodeId)) {
      skippedNodes.add(conn.toNodeId);
      propagateSkip(conn.toNodeId, connections, skippedNodes);
    }
  }
}
