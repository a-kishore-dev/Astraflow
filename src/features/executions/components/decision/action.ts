"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { decisionChannel } from "@/inngest/channels/decision";
import { inngest } from "@/inngest/client";

export type DecisionToken = Realtime.Token<typeof decisionChannel, ["status"]>;

export async function fetchDecisionRealtimeToken(): Promise<DecisionToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: decisionChannel(),
    topics: ["status"],
  });

  return token;
}
