"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { memoryNodeChannel } from "@/inngest/channels/memory-node";
import { inngest } from "@/inngest/client";

export type MemoryNodeToken = Realtime.Token<
  typeof memoryNodeChannel,
  ["status"]
>;

export async function fetchMemoryNodeRealtimeToken(): Promise<MemoryNodeToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: memoryNodeChannel(),
    topics: ["status"],
  });

  return token;
}
