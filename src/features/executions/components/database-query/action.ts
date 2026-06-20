"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { databaseQueryChannel } from "@/inngest/channels/database-query";
import { inngest } from "@/inngest/client";

export type DatabaseQueryToken = Realtime.Token<
  typeof databaseQueryChannel,
  ["status"]
>;

export async function fetchDatabaseQueryRealtimeToken(): Promise<DatabaseQueryToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: databaseQueryChannel(),
    topics: ["status"],
  });

  return token;
}
