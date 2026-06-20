"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { serperToolChannel } from "@/inngest/channels/serper-tool";
import { inngest } from "@/inngest/client";

export type SerperToolToken = Realtime.Token<
  typeof serperToolChannel,
  ["status"]
>;

export async function fetchSerperToolRealtimeToken(): Promise<SerperToolToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: serperToolChannel(),
    topics: ["status"],
  });

  return token;
}
