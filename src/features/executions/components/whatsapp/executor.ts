import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import ky from "ky";
import type { NodeExecutor } from "@/features/executions/types";
import { whatsappChannel } from "@/inngest/channels/whatsapp";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type WhatsappData = {
  variableName?: string;
  phoneNumber?: string;
  message?: string;
};

export const whatsappExecutor: NodeExecutor<WhatsappData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  await publish(
    whatsappChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.phoneNumber || !data.message) {
    await publish(
      whatsappChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError(
      "WhatsApp node: phoneNumber and message are required",
    );
  }

  const phoneNumber = Handlebars.compile(data.phoneNumber)(context);
  const message = Handlebars.compile(data.message)(context);

  const result = await step.run(`whatsapp-${nodeId}`, async () => {
    const wabaToken = process.env.WHATSAPP_BUSINESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (!wabaToken || !phoneNumberId) {
      throw new Error("WhatsApp Business API credentials are not configured");
    }

    const response = await ky
      .post(`https://graph.facebook.com/v18.0/${phoneNumberId}/messages`, {
        headers: {
          Authorization: `Bearer ${wabaToken}`,
          "Content-Type": "application/json",
        },
        json: {
          messaging_product: "whatsapp",
          to: phoneNumber,
          type: "text",
          text: {
            body: message,
          },
        },
      })
      .json();

    return {
      success: true,
      phoneNumber,
      message,
      response,
      sentAt: new Date().toISOString(),
    };
  });

  await publish(
    whatsappChannel().status({
      nodeId,
      status: "success",
    }),
  );

  const variableName = data.variableName || "whatsappResult";
  return {
    ...context,
    [variableName]: result,
  };
};
