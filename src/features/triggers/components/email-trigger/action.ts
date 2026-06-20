"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { emailTriggerChannel } from "@/inngest/channels/email-trigger";
import { inngest } from "@/inngest/client";

export type EmailTriggerToken = Realtime.Token<
  typeof emailTriggerChannel,
  ["status"]
>;

export async function fetchEmailTriggerRealtimeToken(): Promise<EmailTriggerToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: emailTriggerChannel(),
    topics: ["status"],
  });

  return token;
}
