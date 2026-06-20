import Handlebars from "handlebars";
import type { NodeExecutor } from "@/features/executions/types";
import { emailTriggerChannel } from "@/inngest/channels/email-trigger";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type EmailTriggerData = {
  variableName?: string;
};

export const emailTriggerExecutor: NodeExecutor<EmailTriggerData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  await publish(
    emailTriggerChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  const result = await step.run("email-trigger", async () => {
    console.log("EMAIL NODE CONFIG:", data);
    console.log("EMAIL NODE CONTEXT:", context);

    if (!context || !context.from) {
      throw new Error("Email trigger: No inbound email data received");
    }

    const structured = {
      from: context.from,
      to: context.to,
      subject: context.subject,
      body: context.body,
      timestamp: context.timestamp,
    };

    const variableName = data?.variableName || "emailTriggerData";

    return {
      ...context,
      [variableName]: structured,
    };
  });

  await publish(
    emailTriggerChannel().status({
      nodeId,
      status: "success",
    }),
  );

  return result;
};
