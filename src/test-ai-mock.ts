import { generateText, tool } from "ai";
import { MockLanguageModelV1 } from "ai/test";
import { z } from "zod";

async function run() {
  const model = new MockLanguageModelV1({
    doGenerate: async () => ({
      text: "",
      toolCalls: [
        {
          toolCallType: "function",
          toolCallId: "call-1",
          toolName: "searchResult",
          args: "{}",
        },
      ],
      finishReason: "tool-calls",
      usage: { promptTokens: 10, completionTokens: 10 },
    }),
  });

  const response = await generateText({
    model,
    prompt: "Search the web for stock market status today.",
    maxSteps: 5,
    tools: {
      searchResult: tool({
        description: "Search the web",
        parameters: z.object({
          query: z.string().describe("The search query"),
        }),
        execute: async (args) => {
          return { success: true, result: "market is up" };
        },
      }),
    },
  });

  console.log("STEPS:", response.steps.length);
  console.log("TOOL CALLS:", JSON.stringify(response.toolCalls, null, 2));
  console.log("TOOL RESULTS:", JSON.stringify(response.toolResults, null, 2));
  console.log("TEXT:", response.text);
}

run().catch(console.error);
