"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { agentNodeChannel } from "@/inngest/channels/agent-node";
import { inngest } from "@/inngest/client";

export type AgentNodeToken = Realtime.Token<
  typeof agentNodeChannel,
  ["status"]
>;

export async function fetchAgentNodeRealtimeToken(): Promise<AgentNodeToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: agentNodeChannel(),
    topics: ["status"],
  });

  return token;
}
