import { channel, topic } from "@inngest/realtime";

export const DATABASE_QUERY_CHANNEL_NAME = "database-query-execution";

export const databaseQueryChannel = channel(
  DATABASE_QUERY_CHANNEL_NAME,
).addTopic(
  topic("status").type<{
    nodeId: string;
    status: "loading" | "success" | "error";
  }>(),
);
