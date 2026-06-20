import Handlebars from "handlebars";
import type { NodeExecutor } from "@/features/executions/types";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type StripeAdvancedData = {
  variableName?: string;
};

export const stripeAdvancedExecutor: NodeExecutor<StripeAdvancedData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  // Stripe Advanced trigger data comes from webhook in context.initialData
  // This includes subscription events, invoice events, refund events, etc.
  const stripeData = (context.initialData as any) || {};

  const structured = {
    eventType: stripeData.type || stripeData.event_type || "",
    eventId: stripeData.id || "",
    customerId: stripeData.customer || stripeData.data?.customer || "",
    subscriptionId:
      stripeData.subscription || stripeData.data?.subscription || "",
    invoiceId: stripeData.invoice || stripeData.data?.invoice || "",
    amount: stripeData.amount || stripeData.data?.amount_paid || 0,
    currency: stripeData.currency || "usd",
    status: stripeData.status || stripeData.data?.status || "",
    description: stripeData.description || "",
    timestamp: stripeData.created
      ? new Date(stripeData.created * 1000).toISOString()
      : new Date().toISOString(),
    rawData: stripeData,
  };

  const variableName = data?.variableName || "stripeEventData";
  return {
    ...context,
    [variableName]: structured,
  };
};
