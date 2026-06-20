import Handlebars from "handlebars";
import type { NodeExecutor } from "@/features/executions/types";
import { telegramTriggerChannel } from "@/inngest/channels/telegram-trigger";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type TelegramTriggerData = {
  variableName?: string;
};

export const telegramTriggerExecutor: NodeExecutor<
  TelegramTriggerData
> = async ({ data, context, nodeId, step, publish }) => {
  await publish(
    telegramTriggerChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  const result = await step.run("telegram-trigger", async () => {
    const telegramUpdate = (context.initialData as Record<string, any>) || {};
    const telegramMessage =
      telegramUpdate.message ||
      telegramUpdate.edited_message ||
      telegramUpdate.channel_post ||
      telegramUpdate.edited_channel_post ||
      telegramUpdate.callback_query?.message ||
      {};

    const structured = {
      updateId: telegramUpdate.update_id,
      chatId: telegramMessage.chat?.id || telegramUpdate.chatId || "",
      userId: telegramMessage.from?.id || telegramUpdate.userId || "",
      username: telegramMessage.from?.username || telegramUpdate.username || "",
      message:
        telegramMessage.text ||
        telegramMessage.caption ||
        telegramUpdate.message ||
        "",
      timestamp: telegramMessage.date
        ? new Date(telegramMessage.date * 1000).toISOString()
        : telegramUpdate.timestamp || new Date().toISOString(),
    };

    const variableName = data?.variableName || "telegramTriggerData";
    return {
      ...context,
      [variableName]: structured,
    };
  });

  await publish(
    telegramTriggerChannel().status({
      nodeId,
      status: "success",
    }),
  );

  return result;
};
