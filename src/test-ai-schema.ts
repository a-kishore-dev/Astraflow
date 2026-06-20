import { assistantModelMessageSchema } from "ai";

const message = {
  role: "assistant",
  content: [
    {
      type: "tool-call",
      toolCallId: "123",
      toolName: "search",
    },
  ],
};

const result = assistantModelMessageSchema.safeParse(message);
console.log(JSON.stringify(result, null, 2));
