"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { telegramTriggerChannel } from "@/inngest/channels/telegram-trigger";
import { inngest } from "@/inngest/client";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

const getPublicAppUrl = () => {
  const candidate = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (
    candidate &&
    !candidate.includes("localhost") &&
    !candidate.includes("127.0.0.1")
  ) {
    return candidate;
  }

  const ngrokUrl = process.env.NGROK_URL?.trim().replace(/\/+$/, "");
  if (ngrokUrl) {
    return ngrokUrl.startsWith("http://") || ngrokUrl.startsWith("https://")
      ? ngrokUrl
      : `https://${ngrokUrl}`;
  }

  return null;
};

export type TelegramTriggerToken = Realtime.Token<
  typeof telegramTriggerChannel,
  ["status"]
>;

export async function fetchTelegramTriggerRealtimeToken(): Promise<TelegramTriggerToken> {
  const token = await getSubscriptionToken(inngest, {
    channel: telegramTriggerChannel(),
    topics: ["status"],
  });

  return token;
}

export async function connectTelegramWebhook({
  workflowId,
  credentialId,
}: {
  workflowId: string;
  credentialId: string;
}) {
  const credential = await prisma.credential.findUnique({
    where: {
      id: credentialId,
    },
  });

  if (!credential) {
    throw new Error("Telegram token credential not found");
  }

  const botToken = decrypt(credential.value);
  if (!botToken) {
    throw new Error("Telegram token credential is empty");
  }

  const publicAppUrl = getPublicAppUrl();
  if (!publicAppUrl) {
    throw new Error(
      "A public HTTPS app URL is required to register the Telegram webhook",
    );
  }

  if (!publicAppUrl.startsWith("https://")) {
    throw new Error(
      "Telegram webhooks require an HTTPS public URL. Set NEXT_PUBLIC_APP_URL or NGROK_URL to a public HTTPS address.",
    );
  }

  const webhookUrl = `${publicAppUrl}/api/webhooks/telegram?workflowId=${workflowId}`;

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/setWebhook`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ url: webhookUrl }),
    },
  );

  const result = (await response.json()) as {
    ok?: boolean;
    description?: string;
  };

  if (!response.ok || !result.ok) {
    throw new Error(
      result.description || "Failed to register Telegram webhook",
    );
  }

  return {
    webhookUrl,
  };
}
