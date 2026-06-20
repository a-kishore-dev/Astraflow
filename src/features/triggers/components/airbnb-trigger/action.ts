"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { airbnbTriggerChannel } from "@/inngest/channels/airbnb-trigger";
import { inngest } from "@/inngest/client";

export type AirbnbTriggerToken = Realtime.Token<
  typeof airbnbTriggerChannel,
  ["status"]
>;

export async function fetchAirbnbTriggerRealtimeToken(): Promise<AirbnbTriggerToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: airbnbTriggerChannel(),
    topics: ["status"],
  });

  return token;
}
