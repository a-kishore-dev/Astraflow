import { airbnbTriggerExecutor } from "@/features/triggers/components/airbnb-trigger/executor";
import { emailTriggerExecutor } from "@/features/triggers/components/email-trigger/executor";
import { googleFormTriggerExecutor } from "@/features/triggers/components/google-form-trigger/executor";
import { manualTriggerExecutor } from "@/features/triggers/components/manual-trigger/executor";
import { stripeAdvancedExecutor } from "@/features/triggers/components/stripe-advanced/executor";
import { stripeTriggerExecutor } from "@/features/triggers/components/stripe-trigger/executor";
import { telegramTriggerExecutor } from "@/features/triggers/components/telegram-trigger/executor";
import { webhookTriggerExecutor } from "@/features/triggers/components/webhook-trigger/executor";
import { NodeType } from "@/generated/prisma/enums";
import {
  agentAnthropicModelExecutor,
  agentGeminiModelExecutor,
  agentOpenAiModelExecutor,
} from "../components/agent-model-node/executor";
import { agentNodeExecutor } from "../components/agent-node/executor";
import { anthropicExecutor } from "../components/anthropic/executor";
import { databaseQueryExecutor } from "../components/database-query/executor";
import { decisionExecutor } from "../components/decision/executor";
import { discordExecutor } from "../components/discord/executor";
import { emailExecutor } from "../components/email/executor";
import { geminiExecutor } from "../components/gemini/executor";
import { httpRequestExecutor } from "../components/http-request/executor";
import { memoryNodeExecutor } from "../components/memory-node/executor";
import { openAiExecutor } from "../components/openai/executor";
import { pdfToolExecutor } from "../components/pdf-tool/executor";
import { serperToolExecutor } from "../components/serper-tool/executor";
import { slackExecutor } from "../components/slack/executor";
import { telegramExecutor } from "../components/telegram/executor";
import { whatsappExecutor } from "../components/whatsapp/executor";
import type { NodeExecutor } from "../types";
export const executorRegistry: Record<NodeType, NodeExecutor> = {
  [NodeType.INITIAL]: manualTriggerExecutor,
  [NodeType.MANUAL_TRIGGER]: manualTriggerExecutor,
  [NodeType.HTTP_REQUEST]: httpRequestExecutor,
  [NodeType.GOOGLE_FORM_TRIGGER]: googleFormTriggerExecutor,
  [NodeType.STRIPE_TRIGGER]: stripeTriggerExecutor,
  [NodeType.GEMINI]: geminiExecutor,
  [NodeType.ANTHROPIC]: anthropicExecutor,
  [NodeType.OPENAI]: openAiExecutor,
  [NodeType.DISCORD]: discordExecutor,
  [NodeType.SLACK]: slackExecutor,
  [NodeType.EMAIL]: emailExecutor,
  [NodeType.EMAIL_TRIGGER]: emailTriggerExecutor,
  [NodeType.TELEGRAM]: telegramExecutor,
  [NodeType.TELEGRAM_TRIGGER]: telegramTriggerExecutor,
  [NodeType.WHATSAPP]: whatsappExecutor,
  [NodeType.AIRBNB_TRIGGER]: airbnbTriggerExecutor,
  [NodeType.WEBHOOK_TRIGGER]: webhookTriggerExecutor,
  [NodeType.DATABASE_QUERY]: databaseQueryExecutor,
  [NodeType.STRIPE_ADVANCED]: stripeAdvancedExecutor,
  [NodeType.AGENT_NODE]: agentNodeExecutor,
  [NodeType.MEMORY_NODE]: memoryNodeExecutor,
  [NodeType.PDF_TOOL]: pdfToolExecutor,
  [NodeType.SERPER_TOOL]: serperToolExecutor,
  [NodeType.AGENT_GEMINI_MODEL]: agentGeminiModelExecutor,
  [NodeType.AGENT_OPENAI_MODEL]: agentOpenAiModelExecutor,
  [NodeType.AGENT_ANTHROPIC_MODEL]: agentAnthropicModelExecutor,
  [NodeType.DECISION]: decisionExecutor,
};

export const getExecutor = (type: NodeType): NodeExecutor => {
  const executor = executorRegistry[type];
  if (!executor) {
    throw new Error(`No executor found for node type: ${type}`);
  }
  return executor;
};
