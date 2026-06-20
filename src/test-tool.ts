import { tool } from "ai";
import { z } from "zod";

const myTool = tool({
  description: "test",
  parameters: z.object({ query: z.string() }),
  execute: async () => ({ success: true }),
});

console.log("myTool has execute?", typeof myTool.execute);
