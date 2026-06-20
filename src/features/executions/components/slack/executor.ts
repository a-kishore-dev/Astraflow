import { generateText } from "ai";
import Handlebars from "handlebars";
import { decode } from "html-entities";
import { NonRetriableError } from "inngest";
import ky from "ky";
import type { NodeExecutor } from "@/features/executions/types";
import { slackChannel } from "@/inngest/channels/slack";
import prisma from "@/lib/db";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);

  return safeString;
});

type SlackData = {
  variableName?: string;
  webhookUrl?: string;
  content?: string;
};

export const slackExecutor: NodeExecutor<SlackData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  await publish(
    slackChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.webhookUrl || !data.content) {
    await publish(
      slackChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError(
      "Slack node: Webhook URL and message content are required",
    );
  }

  const webhookUrl = Handlebars.compile(data.webhookUrl)(context);
  const content = decode(Handlebars.compile(data.content)(context));

  try {
    const result = await step.run("slack-webhook", async () => {
      await ky.post(webhookUrl, {
        json: {
          text: content,
        },
      });

      return {
        success: true,
        webhookUrl: webhookUrl.substring(0, 20) + "***", // Don't expose full URL
        messageLength: content.length,
        sentAt: new Date().toISOString(),
      };
    });

    await publish(
      slackChannel().status({
        nodeId,
        status: "success",
      }),
    );

    const variableName = data.variableName || "slackResult";
    return {
      ...context,
      [variableName]: result,
    };
  } catch (error) {
    await publish(
      slackChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw error;
  }
};
