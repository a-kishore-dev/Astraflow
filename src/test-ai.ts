import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, tool } from "ai";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const google = createGoogleGenerativeAI();

async function run() {
  const model = google("gemini-2.5-flash");

  try {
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
            console.log("TOOL EXECUTED WITH ARGS:", args);
            return { success: true, result: "market is up" };
          },
        }),
      },
    });

    console.log("STEPS:", response.steps.length);
    console.log("TOOL CALLS:", JSON.stringify(response.toolCalls, null, 2));
    console.log("TOOL RESULTS:", JSON.stringify(response.toolResults, null, 2));
    console.log("TEXT:", response.text);
  } catch (e) {
    console.error("ERROR:", e);
  }
}

run().catch(console.error);
