import { channel, topic } from "@inngest/realtime";

export const DECISION_CHANNEL_NAME = "decision-execution";

export const decisionChannel = channel(DECISION_CHANNEL_NAME).addTopic(
  topic("status").type<{
    nodeId: string;
    status: "loading" | "success" | "error";
  }>(),
);
