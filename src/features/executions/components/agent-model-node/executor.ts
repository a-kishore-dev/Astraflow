import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { CredentialType } from "@/generated/prisma/enums";
import prisma from "@/lib/db";

type AgentModelNodeData = {
  credentialId?: string;
  model?: string;
};

type AgentModelNodeType =
  | "AGENT_GEMINI_MODEL"
  | "AGENT_OPENAI_MODEL"
  | "AGENT_ANTHROPIC_MODEL";

const CREDENTIAL_TYPE_BY_NODE_TYPE: Record<
  AgentModelNodeType,
  (typeof CredentialType)[keyof typeof CredentialType]
> = {
  AGENT_GEMINI_MODEL: CredentialType.GEMINI,
  AGENT_OPENAI_MODEL: CredentialType.OPENAI,
  AGENT_ANTHROPIC_MODEL: CredentialType.ANTHROPIC,
};

const createExecutor = (
  nodeType: AgentModelNodeType,
): NodeExecutor<AgentModelNodeData> => {
  return async ({ data, userId, context }) => {
    if (!data.credentialId) {
      throw new NonRetriableError("Agent model node: credential is required");
    }

    const credential = await prisma.credential.findFirst({
      where: {
        id: data.credentialId,
        userId,
        type: CREDENTIAL_TYPE_BY_NODE_TYPE[nodeType],
      },
    });

    if (!credential) {
      throw new NonRetriableError("Agent model node: credential not found");
    }

    return context;
  };
};

export const agentGeminiModelExecutor = createExecutor("AGENT_GEMINI_MODEL");
export const agentOpenAiModelExecutor = createExecutor("AGENT_OPENAI_MODEL");
export const agentAnthropicModelExecutor = createExecutor(
  "AGENT_ANTHROPIC_MODEL",
);
