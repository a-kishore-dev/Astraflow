"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { stripeAdvancedChannel } from "@/inngest/channels/stripe-advanced";
import { inngest } from "@/inngest/client";

export type StripeAdvancedToken = Realtime.Token<
  typeof stripeAdvancedChannel,
  ["status"]
>;

export async function fetchStripeAdvancedRealtimeToken(): Promise<StripeAdvancedToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: stripeAdvancedChannel(),
    topics: ["status"],
  });

  return token;
}
