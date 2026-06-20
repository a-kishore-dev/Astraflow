import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { NodeType } from "@/generated/prisma/enums";
import { serperToolChannel } from "@/inngest/channels/serper-tool";
import prisma from "@/lib/db";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type SerperToolNodeData = {
  query?: string;
  variableName?: string;
  numResults?: number;
  apiKey?: string;
};

export const serperToolExecutor: NodeExecutor<SerperToolNodeData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  await publish(
    serperToolChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.apiKey) {
    await publish(
      serperToolChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Serper Tool: API key is required");
  }

  try {
    const agentManaged = await step.run(
      `serper-tool-${nodeId}-routing`,
      async () => {
        const node = await prisma.node.findUnique({
          where: { id: nodeId },
          select: { workflowId: true },
        });

        if (!node) {
          throw new NonRetriableError(`Serper Tool: node ${nodeId} not found`);
        }

        const agentConnection = await prisma.connection.findFirst({
          where: {
            workflowId: node.workflowId,
            fromNodeId: nodeId,
            toInput: "tool",
            toNode: {
              type: NodeType.AGENT_NODE,
            },
          },
          select: {
            id: true,
          },
        });

        return !!agentConnection;
      },
    );

    if (agentManaged) {
      await publish(
        serperToolChannel().status({
          nodeId,
          status: "success",
        }),
      );

      return context;
    }

    const result = await step.run(`serper-tool-${nodeId}`, async () => {
      // Get query text (handle templating if provided)
      let queryText = data.query || "";
      if (queryText) {
        queryText = Handlebars.compile(queryText)(context);
      }

      if (!queryText.trim()) {
        throw new NonRetriableError(
          "Serper Tool: query is required when the node is not connected to an agent",
        );
      }

      // Use the provided API key
      const apiKey = data.apiKey;
      if (!apiKey) {
        throw new NonRetriableError("API key is required for Serper tool");
      }

      // Perform search
      const response = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "X-API-KEY": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          q: queryText,
          num: data.numResults || 10,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new NonRetriableError(
          `Serper Tool: Search failed (${response.status}): ${errorText}`,
        );
      }

      const searchResults = await response.json();

      return {
        success: true,
        query: queryText,
        results: searchResults.organic || [],
        answerBox: searchResults.answerBox,
        knowledgeGraph: searchResults.knowledgeGraph,
        totalResults: searchResults.searchParameters?.total || 0,
        completedAt: new Date().toISOString(),
      };
    });

    await publish(
      serperToolChannel().status({
        nodeId,
        status: "success",
      }),
    );

    const variableName = data.variableName || "serperResult";
    return {
      ...context,
      [variableName]: result,
    };
  } catch (error) {
    await publish(
      serperToolChannel().status({
        nodeId,
        status: "error",
      }),
    );

    throw error;
  }
};
