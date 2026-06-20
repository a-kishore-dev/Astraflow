import Handlebars from "handlebars";
import type { NodeExecutor } from "@/features/executions/types";

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type AirbnbTriggerData = {
  variableName?: string;
};

export const airbnbTriggerExecutor: NodeExecutor<AirbnbTriggerData> = async ({
  data,
  context,
  nodeId,
  step,
  publish,
}) => {
  // Airbnb trigger data comes from webhook in context.initialData
  // Structure it for downstream nodes
  const airbnbData = (context.initialData as any) || {};

  const structured = {
    bookingId: airbnbData.bookingId || airbnbData.id || "",
    reservationId: airbnbData.reservationId || "",
    guestName: airbnbData.guestName || airbnbData.guest?.name || "",
    guestEmail: airbnbData.guestEmail || airbnbData.guest?.email || "",
    checkInDate: airbnbData.checkInDate || "",
    checkOutDate: airbnbData.checkOutDate || "",
    property: airbnbData.property || {},
    totalPrice: airbnbData.totalPrice || 0,
    currency: airbnbData.currency || "USD",
    status: airbnbData.status || "confirmed",
    timestamp: airbnbData.timestamp || new Date().toISOString(),
  };

  const variableName = data?.variableName || "airbnbData";
  return {
    ...context,
    [variableName]: structured,
  };
};
