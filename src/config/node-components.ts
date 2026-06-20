import type { NodeTypes } from "@xyflow/react";
import { IntialNode } from "@/components/initial-node";
import {
  AgentAnthropicModelNode,
  AgentGeminiModelNode,
  AgentOpenAiModelNode,
} from "@/features/executions/components/agent-model-node/node";
import { AgentNode } from "@/features/executions/components/agent-node/node";
import { AnthropicNode } from "@/features/executions/components/anthropic/node";
import { DatabaseQueryNode } from "@/features/executions/components/database-query/node";
import { DecisionNode } from "@/features/executions/components/decision/node";
import { DiscordNode } from "@/features/executions/components/discord/node";
import { EmailNode } from "@/features/executions/components/email/node";
import { GeminiNode } from "@/features/executions/components/gemini/node";
import { HttpRequestNode } from "@/features/executions/components/http-request/node";
import { MemoryNode } from "@/features/executions/components/memory-node/node";
import { OpenAiNode } from "@/features/executions/components/openai/node";
import { PdfToolNode } from "@/features/executions/components/pdf-tool/node";
import { SerperToolNode } from "@/features/executions/components/serper-tool/node";
import { SlackNode } from "@/features/executions/components/slack/node";
import { TelegramNode } from "@/features/executions/components/telegram/node";
import { WhatsappNode } from "@/features/executions/components/whatsapp/node";
import { AirbnbTriggerNode } from "@/features/triggers/components/airbnb-trigger/node";
import { EmailTriggerNode } from "@/features/triggers/components/email-trigger/node";
import { GoogleFormTrigger } from "@/features/triggers/components/google-form-trigger/node";
import { ManualTriggerNode } from "@/features/triggers/components/manual-trigger/node";
import { StripeAdvancedNode } from "@/features/triggers/components/stripe-advanced/node";
import { StripeTriggerNode } from "@/features/triggers/components/stripe-trigger/node";
import { TelegramTriggerNode } from "@/features/triggers/components/telegram-trigger/node";
import { WebhookTriggerNode } from "@/features/triggers/components/webhook-trigger/node";
import { NodeType } from "@/generated/prisma/enums";

export const nodeComponents = {
  [NodeType.INITIAL]: IntialNode,
  [NodeType.MANUAL_TRIGGER]: ManualTriggerNode,
  [NodeType.HTTP_REQUEST]: HttpRequestNode,
  [NodeType.GOOGLE_FORM_TRIGGER]: GoogleFormTrigger,
  [NodeType.STRIPE_TRIGGER]: StripeTriggerNode,
  [NodeType.GEMINI]: GeminiNode,
  [NodeType.OPENAI]: OpenAiNode,
  [NodeType.ANTHROPIC]: AnthropicNode,
  [NodeType.DISCORD]: DiscordNode,
  [NodeType.SLACK]: SlackNode,
  [NodeType.EMAIL]: EmailNode,
  [NodeType.EMAIL_TRIGGER]: EmailTriggerNode,
  [NodeType.TELEGRAM]: TelegramNode,
  [NodeType.TELEGRAM_TRIGGER]: TelegramTriggerNode,
  [NodeType.WHATSAPP]: WhatsappNode,
  [NodeType.AIRBNB_TRIGGER]: AirbnbTriggerNode,
  [NodeType.WEBHOOK_TRIGGER]: WebhookTriggerNode,
  [NodeType.DATABASE_QUERY]: DatabaseQueryNode,
  [NodeType.STRIPE_ADVANCED]: StripeAdvancedNode,
  [NodeType.AGENT_NODE]: AgentNode,
  [NodeType.MEMORY_NODE]: MemoryNode,
  [NodeType.AGENT_GEMINI_MODEL]: AgentGeminiModelNode,
  [NodeType.AGENT_OPENAI_MODEL]: AgentOpenAiModelNode,
  [NodeType.AGENT_ANTHROPIC_MODEL]: AgentAnthropicModelNode,
  [NodeType.PDF_TOOL]: PdfToolNode,
  [NodeType.SERPER_TOOL]: SerperToolNode,
  [NodeType.DECISION]: DecisionNode,
} as const satisfies NodeTypes;

export type RegisteredNodeTypes = keyof typeof nodeComponents;
