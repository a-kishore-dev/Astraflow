import Handlebars from "handlebars";
import type { NodeExecutor } from "@/features/executions/types";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type WebhookTriggerData = {
  variableName?: string;
};

export const webhookTriggerExecutor: NodeExecutor<WebhookTriggerData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  // Webhook trigger data comes from the initial event
  // Pass through all data for maximum flexibility
  const webhookData = (context.initialData as any) || {};

  const structured = {
    timestamp: webhookData.timestamp || new Date().toISOString(),
    headers: webhookData.headers || {},
    body: webhookData.body || {},
    ...webhookData, // Include all webhook data
  };

  const variableName = data?.variableName || "webhookData";
  return {
    ...context,
    [variableName]: structured,
  };
};
