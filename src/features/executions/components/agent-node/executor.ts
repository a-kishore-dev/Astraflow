import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, tool } from "ai";
import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import { z } from "zod";
import type { NodeExecutor } from "@/features/executions/types";
import {
  cosineSimilarity,
  getEmbeddings,
  providerToCredentialType,
} from "@/features/memory/lib/embeddings";
import { CredentialType, NodeType } from "@/generated/prisma/enums";
import { agentNodeChannel } from "@/inngest/channels/agent-node";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

const SERPER_TOOL = (NodeType as any).SERPER_TOOL ?? "SERPER_TOOL";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type AgentNodeData = {
  variableName?: string;
  goal?: string;
  maxIterations?: number;
};

type ConnectedNodeData = {
  credentialId?: string;
  model?: string;
  variableName?: string;
  scope?: "user" | "workflow" | "session";
  sessionKey?: string;
  topK?: number;
  embeddingProvider?: "gemini" | "openai";
};

const MODEL_NODE_TYPES = new Set<NodeType>([
  NodeType.AGENT_OPENAI_MODEL,
  NodeType.AGENT_ANTHROPIC_MODEL,
  NodeType.AGENT_GEMINI_MODEL,
]);

const MEMORY_NODE_TYPES = new Set<NodeType>([NodeType.MEMORY_NODE]);

const TOOL_NODE_TYPES = new Set<NodeType>([
  NodeType.HTTP_REQUEST,
  NodeType.DISCORD,
  NodeType.SLACK,
  NodeType.EMAIL,
  NodeType.TELEGRAM,
  NodeType.WHATSAPP,
  NodeType.DATABASE_QUERY,
  NodeType.STRIPE_ADVANCED,
  NodeType.PDF_TOOL,
]);

const DEFAULT_MODEL_BY_NODE_TYPE: Record<
  | typeof NodeType.AGENT_OPENAI_MODEL
  | typeof NodeType.AGENT_ANTHROPIC_MODEL
  | typeof NodeType.AGENT_GEMINI_MODEL,
  string
> = {
  [NodeType.AGENT_OPENAI_MODEL]: "gpt-4o",
  [NodeType.AGENT_ANTHROPIC_MODEL]: "claude-3-5-sonnet-20241022",
  [NodeType.AGENT_GEMINI_MODEL]: "gemini-2.0-flash-exp",
};

const sanitizeToolName = (name: string) =>
  name
    .trim()
    .replace(/[^A-Za-z0-9_$]+/g, "_")
    .replace(/^([0-9])/, "_$1")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

const getUniqueToolName = (baseName: string, usedNames: Set<string>) => {
  const sanitizedName = sanitizeToolName(baseName) || "tool";

  if (!usedNames.has(sanitizedName)) {
    usedNames.add(sanitizedName);
    return sanitizedName;
  }

  let index = 2;
  while (usedNames.has(`${sanitizedName}_${index}`)) {
    index += 1;
  }

  const uniqueName = `${sanitizedName}_${index}`;
  usedNames.add(uniqueName);
  return uniqueName;
};

export const agentNodeExecutor: NodeExecutor<AgentNodeData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  await publish(
    agentNodeChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.goal) {
    await publish(
      agentNodeChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Agent node: goal is required");
  }

  const goal = Handlebars.compile(data.goal)(context);
  const maxIterations = data.maxIterations || 5;

  try {
    const result = await step.run(`agent-node-${nodeId}`, async () => {
      const node = await prisma.node.findUnique({
        where: { id: nodeId },
        select: { workflowId: true },
      });

      if (!node) {
        throw new Error(`Node ${nodeId} not found`);
      }

      const connections = await prisma.connection.findMany({
        where: {
          workflowId: node.workflowId,
          toNodeId: nodeId,
        },
        include: {
          fromNode: true,
        },
      });

      const llmConnection = connections.find(
        (connection) => connection.toInput === "llm",
      );
      const memoryConnection = connections.find(
        (connection) => connection.toInput === "memory",
      );
      const toolConnections = connections.filter(
        (connection) =>
          connection.toInput === "tool" &&
          connection.fromNode.type !== NodeType.PDF_TOOL &&
          connection.fromNode.type !== SERPER_TOOL,
      );

      if (!llmConnection) {
        throw new NonRetriableError(
          "Agent node: connect a model node to the llm input",
        );
      }

      if (!MODEL_NODE_TYPES.has(llmConnection.fromNode.type)) {
        throw new NonRetriableError(
          `Agent node: the llm input must be connected to an agent model node, not ${llmConnection.fromNode.name}`,
        );
      }

      const llmNode = llmConnection.fromNode;
      const llmData = llmNode.data as ConnectedNodeData;

      if (!llmData?.credentialId) {
        throw new NonRetriableError(
          `Agent node: ${llmNode.name} is missing a credential`,
        );
      }

      const credential = await prisma.credential.findFirst({
        where: {
          id: llmData.credentialId,
          userId,
        },
      });

      if (!credential) {
        throw new NonRetriableError(
          `Agent node: credential for ${llmNode.name} was not found`,
        );
      }

      const model = (() => {
        if (llmNode.type === NodeType.AGENT_OPENAI_MODEL) {
          const openAi = createOpenAI({
            apiKey: decrypt(credential.value),
          });

          return openAi(
            llmData.model ||
              DEFAULT_MODEL_BY_NODE_TYPE[NodeType.AGENT_OPENAI_MODEL],
          );
        }

        if (llmNode.type === NodeType.AGENT_ANTHROPIC_MODEL) {
          const anthropic = createAnthropic({
            apiKey: decrypt(credential.value),
          });

          return anthropic(
            llmData.model ||
              DEFAULT_MODEL_BY_NODE_TYPE[NodeType.AGENT_ANTHROPIC_MODEL],
          );
        }

        if (llmNode.type === NodeType.AGENT_GEMINI_MODEL) {
          const google = createGoogleGenerativeAI({
            apiKey: decrypt(credential.value),
          });

          return google(
            llmData.model ||
              DEFAULT_MODEL_BY_NODE_TYPE[NodeType.AGENT_GEMINI_MODEL],
          );
        }

        throw new NonRetriableError(
          `Agent node: unsupported agent model node type ${llmNode.type}`,
        );
      })();

      let memoryContext = "";
      let memorySummaryForStorage = "";
      if (memoryConnection && userId) {
        const memoryNode = memoryConnection.fromNode;

        if (!MEMORY_NODE_TYPES.has(memoryNode.type)) {
          throw new NonRetriableError(
            `Agent node: the memory input must be connected to a Memory node, not ${memoryNode.name}`,
          );
        }

        const memoryData = memoryNode.data as ConnectedNodeData;
        const scope = memoryData.scope || "workflow";
        const topK = memoryData.topK || 5;
        const embeddingProvider = memoryData.embeddingProvider || "gemini";
        const credentialType = providerToCredentialType[embeddingProvider];

        const compiledSessionKey =
          scope === "session"
            ? Handlebars.compile(memoryData.sessionKey || "")(context).trim()
            : null;
        if (scope === "session" && !compiledSessionKey) {
          throw new NonRetriableError(
            "Agent node: memory node sessionKey is required for session scope",
          );
        }

        const memoryCredential = memoryData.credentialId
          ? await prisma.credential.findFirst({
              where: {
                id: memoryData.credentialId,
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

        if (!memoryCredential) {
          throw new NonRetriableError(
            `Agent node: memory requires a ${embeddingProvider.toUpperCase()} credential`,
          );
        }

        const memoryApiKey = decrypt(memoryCredential.value);
        const retrievalQuery = `Goal: ${goal}\n\nContext:\n${JSON.stringify(context)}`;
        const [queryEmbedding] = await getEmbeddings(
          embeddingProvider,
          memoryApiKey,
          [retrievalQuery],
        );

        const scopeWhere = {
          userId,
          workflowId: scope === "workflow" ? node.workflowId : null,
          sessionKey: scope === "session" ? compiledSessionKey : null,
        };

        if (queryEmbedding) {
          const candidates = await prisma.agentMemoryItem.findMany({
            where: scopeWhere,
            orderBy: { updatedAt: "desc" },
            take: 200,
          });

          const relevantMemories = candidates
            .map((item) => ({
              text: item.text,
              score: cosineSimilarity(
                queryEmbedding,
                (item.embedding || []) as number[],
              ),
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);

          if (relevantMemories.length > 0) {
            memoryContext =
              "\n\nRelevant Memory:\n" +
              relevantMemories
                .map(
                  (memory, idx) =>
                    `${idx + 1}. ${memory.text} (score: ${memory.score.toFixed(3)})`,
                )
                .join("\n");
            memorySummaryForStorage = relevantMemories
              .map((memory) => memory.text)
              .join("\n");
          }
        }
      }

      // Query connected PDF documents
      let pdfContext = "";
      const pdfConnections = connections.filter(
        (connection) =>
          connection.toInput === "tool" &&
          connection.fromNode.type === NodeType.PDF_TOOL,
      );

      if (pdfConnections.length > 0) {
        const pdfChunks: Array<{ title: string; chunks: string[] }> = [];

        for (const pdfConnection of pdfConnections) {
          const pdfNode = pdfConnection.fromNode;

          if (pdfNode.type !== NodeType.PDF_TOOL) {
            throw new NonRetriableError(
              `Agent node: the pdf input must be connected to a PDF Tool node, not ${pdfNode.name}`,
            );
          }

          const pdfData = pdfNode.data as ConnectedNodeData & {
            documentId?: string;
            topK?: number;
            embeddingProvider?: "gemini" | "openai";
            credentialId?: string;
          };

          if (!pdfData?.documentId) {
            continue;
          }

          try {
            // Query the PDF with the agent's goal
            const pdfDocs = await prisma.document.findUnique({
              where: { id: pdfData.documentId },
            });

            if (!pdfDocs) continue;

            const embedProvider = pdfData.embeddingProvider || "gemini";
            const embedType =
              embedProvider === "openai"
                ? CredentialType.OPENAI
                : CredentialType.GEMINI;
            const embedCred = pdfData.credentialId
              ? await prisma.credential.findFirst({
                  where: {
                    id: pdfData.credentialId,
                    userId,
                    type: embedType,
                  },
                })
              : await prisma.credential.findFirst({
                  where: { userId, type: embedType },
                  orderBy: { updatedAt: "desc" },
                });

            if (!embedCred) continue;

            const apiKey = decrypt(embedCred.value);

            // Get embeddings for the goal
            const goalEmbeddings = embedProvider === "openai";
            const [goalEmbedding] = await getEmbeddings(embedProvider, apiKey, [
              goal,
            ]);

            // Get all chunks for the document
            const chunks = await prisma.documentChunk.findMany({
              where: { documentId: pdfData.documentId },
            });

            // Score chunks by relevance
            const chunkEmbeddings = chunks.map((c) => c.embedding as number[]);
            const scored = chunks.map((c, idx) => ({
              text: c.text,
              score: cosineSimilarity(
                goalEmbedding,
                chunkEmbeddings[idx] || [],
              ),
            }));

            scored.sort((a, b) => b.score - a.score);

            const topK = pdfData.topK || 3;
            const relevantChunks = scored.slice(0, topK).map((c) => c.text);

            if (relevantChunks.length > 0) {
              pdfChunks.push({
                title: pdfDocs.title,
                chunks: relevantChunks,
              });
            }
          } catch (err) {
            console.error(`Failed to query PDF ${pdfData.documentId}:`, err);
            // Continue with other PDFs if one fails
          }
        }

        if (pdfChunks.length > 0) {
          pdfContext =
            "\n\nRelevant PDF Documents:\n" +
            pdfChunks
              .map(
                (pdf) =>
                  `From "${pdf.title}":\n${pdf.chunks.map((chunk) => `- ${chunk}`).join("\n")}`,
              )
              .join("\n\n");
        }
      }

      const tools: Record<string, ReturnType<typeof tool>> = {};
      const usedToolNames = new Set<string>();

      // Handle SERPER_TOOL specially - create a web search tool
      const serperConnections = connections.filter(
        (connection) =>
          connection.toInput === "tool" &&
          connection.fromNode.type === SERPER_TOOL,
      );

      for (const connection of serperConnections) {
        const serperNode = connection.fromNode;
        const serperData = serperNode.data as {
          variableName?: string;
          query?: string;
          numResults?: number;
          apiKey?: string;
        };

        if (!serperData?.apiKey) {
          continue; // Skip if no API key configured
        }

        const toolName = getUniqueToolName(
          serperData.variableName || "serper_search",
          usedToolNames,
        );

        tools[toolName] = tool({
          description: `Search the web using Google Search via Serper API. Use this tool whenever the goal needs current information, news, live data, or web research. Choose the search query yourself and do not answer from memory when search is needed.`,
          parameters: z.object({
            query: z
              .string()
              .describe("The search query to execute. MUST BE PROVIDED."),
            numResults: z
              .number()
              .optional()
              .describe("Number of results to return (default: 10, max: 100)"),
          }),
          execute: async ({
            query,
            numResults = 10,
          }: {
            query: string;
            numResults?: number;
          }) => {
            if (!query) {
              return {
                error: "You must provide a 'query' argument to search the web.",
              };
            }

            try {
              // Publish loading status
              await agentNodeChannel().status({
                nodeId: serperNode.id,
                status: "loading",
              });

              const response = await fetch("https://google.serper.dev/search", {
                method: "POST",
                headers: {
                  "X-API-KEY": String(serperData.apiKey),
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  q: query,
                  num: Math.min(numResults, 100),
                }),
              });

              if (!response.ok) {
                throw new Error(`Serper API error: ${response.status}`);
              }

              const data = await response.json();

              const searchResult = {
                success: true,
                query,
                results: data.organic || [],
                answerBox: data.answerBox,
                knowledgeGraph: data.knowledgeGraph,
                totalResults: data.searchParameters?.total || data.totalResults,
                completedAt: new Date().toISOString(),
              };

              const variableName = serperData.variableName || "serperResult";
              context[variableName] = searchResult;

              // Publish success status
              await agentNodeChannel().status({
                nodeId: serperNode.id,
                status: "success",
              });

              return searchResult;
            } catch (error) {
              // Publish error status
              await agentNodeChannel().status({
                nodeId: serperNode.id,
                status: "error",
              });
              throw error;
            }
          },
        } as any);
      }

      for (const connection of toolConnections) {
        const toolNode = connection.fromNode;

        if (!TOOL_NODE_TYPES.has(toolNode.type)) {
          throw new NonRetriableError(
            `Agent node: the tool input must be connected to an action node, not ${toolNode.name}`,
          );
        }

        const toolData = toolNode.data as ConnectedNodeData;
        const toolVarName = toolData?.variableName || toolNode.name;
        const toolName = getUniqueToolName(toolVarName, usedToolNames);

        tools[toolName] = tool({
          description: `Return the output from the ${toolNode.name} node if it has already executed in this workflow.`,
          parameters: z.object({ _: z.string().optional() }),
          execute: async () => {
            if (toolVarName && context[toolVarName]) {
              return context[toolVarName];
            }

            return {
              error: `No data found for ${toolNode.name}. Make sure it ran before the agent and writes to ${toolVarName}.`,
            };
          },
        } as any);
      }

      const systemPrompt = `You are an autonomous AI agent inspired by n8n's AI Agent node.
    You run in a non-interactive background workflow. You MUST NEVER ask the user for clarification, follow-up questions, or missing parameters.
    If a tool requires parameters (like a search query), you MUST infer them from the goal and context and provide them immediately.
    Use the connected model for reasoning, the connected tools for workflow data, and memory for long-lived context.
    If the user goal requires current, live, recent, or web-based information, you must call the connected Serper tool before answering.
    Only use the provided tool results and memory; do not invent facts.
    Return the final answer in a concise, actionable format.${memoryContext}${pdfContext}`;

      const messages: any[] = [
        {
          role: "user",
          content: `Goal: ${goal}\n\nWorkflow context:\n${JSON.stringify(context, null, 2)}`,
        },
      ];

      let currentResponse: any;
      const actualMaxIterations =
        Number(data.maxIterations) > 1 ? Number(data.maxIterations) : 5;
      const allToolCalls: any[] = [];
      const allToolResults: any[] = [];
      let stepCount = 0;

      while (stepCount < actualMaxIterations) {
        currentResponse = await generateText({
          model,
          system: systemPrompt,
          messages,
          tools,
        });

        stepCount++;

        if (
          !currentResponse.toolCalls ||
          currentResponse.toolCalls.length === 0
        ) {
          break;
        }

        allToolCalls.push(...currentResponse.toolCalls);

        const assistantContent: any[] = [];
        if (currentResponse.text) {
          assistantContent.push({ type: "text", text: currentResponse.text });
        }
        for (const tc of currentResponse.toolCalls) {
          assistantContent.push({
            type: "tool-call",
            toolCallId: tc.toolCallId,
            toolName: tc.toolName,
            input: tc.args || (tc as any).input || {},
          });
        }

        messages.push({
          role: "assistant",
          content: assistantContent.length > 0 ? assistantContent : "",
        });

        const toolResultContent: any[] = [];

        for (const toolCall of currentResponse.toolCalls) {
          const toolDef = tools[toolCall.toolName] as any;
          let result;
          try {
            if (toolDef && toolDef.execute) {
              result = await toolDef.execute(
                toolCall.args || (toolCall as any).input,
                {} as any,
              );
            } else {
              result = { error: `Tool ${toolCall.toolName} not found` };
            }
          } catch (error) {
            result = { error: String(error) };
          }

          toolResultContent.push({
            type: "tool-result",
            toolCallId: toolCall.toolCallId,
            toolName: toolCall.toolName,
            output: { type: "json", value: result },
          });

          allToolResults.push({
            toolCallId: toolCall.toolCallId,
            toolName: toolCall.toolName,
            args: toolCall.args || (toolCall as any).input,
            result,
          });
        }

        messages.push({
          role: "tool",
          content: toolResultContent,
        });
      }

      if (!currentResponse.text && allToolCalls.length > 0) {
        // The loop finished (e.g. maxIterations reached) but the final response only had tool calls.
        // We must make one final request to the LLM to get the text response based on the tool results.
        const finalResponse = await generateText({
          model,
          system: systemPrompt,
          messages,
        });
        currentResponse.text = finalResponse.text;
      }

      const response = {
        text: currentResponse.text,
        toolCalls: allToolCalls,
        toolResults: allToolResults,
        steps: { length: stepCount },
      };

      if (memoryConnection && userId) {
        const memoryNode = memoryConnection.fromNode;
        const memoryData = memoryNode.data as ConnectedNodeData;
        const scope = memoryData.scope || "workflow";
        const embeddingProvider = memoryData.embeddingProvider || "gemini";
        const credentialType = providerToCredentialType[embeddingProvider];
        const compiledSessionKey =
          scope === "session"
            ? Handlebars.compile(memoryData.sessionKey || "")(context).trim()
            : null;
        const scopeWhere = {
          userId,
          workflowId: scope === "workflow" ? node.workflowId : null,
          sessionKey: scope === "session" ? compiledSessionKey : null,
        };
        const memoryCredential = memoryData.credentialId
          ? await prisma.credential.findFirst({
              where: {
                id: memoryData.credentialId,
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

        if (memoryCredential) {
          const apiKey = decrypt(memoryCredential.value);
          const memoryToStore = `Goal: ${goal}\nAnswer: ${response.text}\nContext: ${JSON.stringify(context)}\nRetrievedMemory: ${memorySummaryForStorage}`;
          const [storeEmbedding] = await getEmbeddings(
            embeddingProvider,
            apiKey,
            [memoryToStore],
          );

          if (storeEmbedding) {
            await prisma.agentMemoryItem.create({
              data: {
                ...scopeWhere,
                text: memoryToStore,
                metadata: {
                  sourceNodeId: nodeId,
                  source: "agent-auto",
                  storedAt: new Date().toISOString(),
                },
                embedding: storeEmbedding,
                provider: embeddingProvider,
              },
            });
          }
        }
      }

      return {
        success: true,
        goal,
        output: response.text,
        toolCalls: response.toolCalls,
        toolResults: response.toolResults,
        connectedLLM: llmNode.name,
        connectedMemory: Boolean(memoryConnection),
        connectedTools: toolConnections.map(
          (connection) => connection.fromNode.name,
        ),
        steps: response.steps.length,
        completedAt: new Date().toISOString(),
      };
    });

    await publish(
      agentNodeChannel().status({
        nodeId,
        status: "success",
      }),
    );

    const variableName = data.variableName || "agentResult";
    return {
      ...context,
      [variableName]: result,
    };
  } catch (error) {
    await publish(
      agentNodeChannel().status({
        nodeId,
        status: "error",
      }),
    );

    throw error;
  }
};
