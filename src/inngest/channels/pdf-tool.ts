import { channel, topic } from "@inngest/realtime";

export const PDF_TOOL_CHANNEL_NAME = "pdf-tool-execution";

export const pdfToolChannel = channel(PDF_TOOL_CHANNEL_NAME)
  .addTopic(topic("step:start").type<{}>())
  .addTopic(topic("step:complete").type<{}>())
  .addTopic(topic("status").type<{ nodeId: string; status: string }>());
