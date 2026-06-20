import { channel, topic } from "@inngest/realtime";

export const MEMORY_NODE_CHANNEL_NAME = "memory-node-execution";

export const memoryNodeChannel = channel(MEMORY_NODE_CHANNEL_NAME).addTopic(
  topic("status").type<{
    nodeId: string;
    status: "loading" | "success" | "error";
  }>(),
);
