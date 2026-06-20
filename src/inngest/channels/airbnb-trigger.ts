import { channel, topic } from "@inngest/realtime";

export const AIRBNB_TRIGGER_CHANNEL_NAME = "airbnb-trigger";

export const airbnbTriggerChannel = channel(
  AIRBNB_TRIGGER_CHANNEL_NAME,
).addTopic(
  topic("status").type<{
    nodeId: string;
    status: "loading" | "success" | "error";
  }>(),
);
