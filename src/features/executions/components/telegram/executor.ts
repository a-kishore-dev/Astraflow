import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import ky from "ky";
import type { NodeExecutor } from "@/features/executions/types";
import { telegramChannel } from "@/inngest/channels/telegram";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type TelegramData = {
  variableName?: string;
  credentialId?: string;
  chatId?: string;
  message?: string;
};

export const telegramExecutor: NodeExecutor<TelegramData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  await publish(
    telegramChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.chatId || !data.message) {
    await publish(
      telegramChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError(
      "Telegram node: chatId and message are required",
    );
  }

  const chatId = Handlebars.compile(data.chatId)(context);
  let message = Handlebars.compile(data.message)(context);

  if (!message || message.trim() === "") {
    message = "No output generated.";
  }

  if (!data.credentialId) {
    await publish(
      telegramChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError(
      "Telegram node: Telegram token credential is required",
    );
  }

  const result = await step.run(`telegram-${nodeId}`, async () => {
    const credential = await prisma.credential.findUnique({
      where: {
        id: data.credentialId!,
        userId,
      },
    });

    if (!credential) {
      throw new NonRetriableError(
        "Telegram node: Telegram token credential not found",
      );
    }

    const botToken = decrypt(credential.value);

    console.log("DEBUG message raw template:", data.message);
    console.log("DEBUG context:", JSON.stringify(context, null, 2));

    const response = await ky
      .post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        json: {
          chat_id: chatId,
          text: message,
          parse_mode: "HTML",
        },
      })
      .json();

    return {
      success: true,
      chatId,
      message,
      response,
      sentAt: new Date().toISOString(),
    };
  });

  await publish(
    telegramChannel().status({
      nodeId,
      status: "success",
    }),
  );

  const variableName = data.variableName || "telegramResult";
  return {
    ...context,
    [variableName]: result,
  };
};
