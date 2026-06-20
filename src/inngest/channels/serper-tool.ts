import { channel, topic } from "@inngest/realtime";

export const SERPER_TOOL_CHANNEL_NAME = "serper-tool-execution";

export const serperToolChannel = channel(SERPER_TOOL_CHANNEL_NAME).addTopic(
  topic("status").type<{ nodeId: string; status: string }>(),
);
