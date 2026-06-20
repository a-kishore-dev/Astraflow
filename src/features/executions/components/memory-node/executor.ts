import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import {
  type EmbeddingProvider,
  providerToCredentialType,
} from "@/features/memory/lib/embeddings";
import { memoryNodeChannel } from "@/inngest/channels/memory-node";
import prisma from "@/lib/db";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type MemoryNodeData = {
  variableName?: string;
  scope?: "user" | "workflow" | "session";
  sessionKey?: string;
  topK?: number;
  embeddingProvider?: EmbeddingProvider;
  credentialId?: string;
  operation?: "store" | "retrieve" | "delete" | "append";
  key?: string;
  value?: string;
};

export const memoryNodeExecutor: NodeExecutor<MemoryNodeData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  await publish(
    memoryNodeChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  try {
    const result = await step.run(`memory-node-${nodeId}`, async () => {
      if (!userId) {
        throw new Error("User ID is required for memory operations");
      }

      const scope = data.scope || "workflow";
      const embeddingProvider = data.embeddingProvider || "gemini";
      const topK = data.topK || 5;

      const node = await prisma.node.findUnique({
        where: { id: nodeId },
        select: { workflowId: true },
      });

      if (!node) {
        throw new NonRetriableError("Memory node: parent workflow not found");
      }

      const compiledSessionKey = data.sessionKey
        ? Handlebars.compile(data.sessionKey)(context).trim()
        : "";

      if (scope === "session" && !compiledSessionKey) {
        throw new NonRetriableError(
          "Memory node: sessionKey is required when scope is session",
        );
      }

      const credentialType = providerToCredentialType[embeddingProvider];
      const credential = data.credentialId
        ? await prisma.credential.findFirst({
            where: {
              id: data.credentialId,
              userId,
              type: credentialType,
            },
          })
        : await prisma.credential.findFirst({
            where: {
              userId,
              type: credentialType,
            },
            orderBy: { updatedAt: "desc" },
          });

      if (!credential) {
        throw new NonRetriableError(
          `Memory node: No ${embeddingProvider.toUpperCase()} credential found`,
        );
      }

      return {
        mode: "auto",
        scope,
        topK,
        provider: embeddingProvider,
        credentialId: credential.id,
        sessionKey: compiledSessionKey || null,
        workflowId: node.workflowId,
        note: "AI Agent automatically handles memory retrieval and storage",
        validatedAt: new Date().toISOString(),
      };
    });

    await publish(
      memoryNodeChannel().status({
        nodeId,
        status: "success",
      }),
    );

    const variableName = data.variableName || "memoryResult";
    return {
      ...context,
      [variableName]: result,
    };
  } catch (error) {
    await publish(
      memoryNodeChannel().status({
        nodeId,
        status: "error",
      }),
    );

    throw error;
  }
};
