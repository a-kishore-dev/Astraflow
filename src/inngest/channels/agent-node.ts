import { channel, topic } from "@inngest/realtime";

export const AGENT_NODE_CHANNEL_NAME = "agent-node-execution";

export const agentNodeChannel = channel(AGENT_NODE_CHANNEL_NAME).addTopic(
  topic("status").type<{
    nodeId: string;
    status: "loading" | "success" | "error";
  }>(),
);
