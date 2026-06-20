import { channel, topic } from "@inngest/realtime";

export const STRIPE_ADVANCED_CHANNEL_NAME = "stripe-advanced-trigger";

export const stripeAdvancedChannel = channel(
  STRIPE_ADVANCED_CHANNEL_NAME,
).addTopic(
  topic("status").type<{
    nodeId: string;
    status: "loading" | "success" | "error";
  }>(),
);
