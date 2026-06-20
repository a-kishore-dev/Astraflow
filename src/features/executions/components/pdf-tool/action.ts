"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { pdfToolChannel } from "@/inngest/channels/pdf-tool";
import { inngest } from "@/inngest/client";

export type PdfToolToken = Realtime.Token<typeof pdfToolChannel, ["status"]>;

export async function fetchPdfToolRealtimeToken(): Promise<PdfToolToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: pdfToolChannel(),
    topics: ["status"],
  });

  return token;
}
