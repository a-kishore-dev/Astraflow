import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { geminiChannel } from "@/inngest/channels/gemini";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { createSentryReporter } from "@/lib/sentry-reporter"; // ← add

Handlebars.registerHelper("json", (context) => {
  return new Handlebars.SafeString(JSON.stringify(context, null, 2));
});

type GeminiData = {
  variableName?: string;
  credentialId?: string;
  model?: string;
  systemPrompt?: string;
  userPrompt?: string;
};

const _geminiExecutor: NodeExecutor<GeminiData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  // ── Sentry setup ────────────────────────────────────────────────────────
  const workflowId = (context as Record<string, unknown>)?.workflowId as
    | string
    | undefined;
  const sentry = await createSentryReporter(userId, {
    workflowId,
    nodeId,
    nodeType: "GEMINI",
  });

  await publish(geminiChannel().status({ nodeId, status: "loading" }));

  // ── Validation ──────────────────────────────────────────────────────────
  if (!data.variableName) {
    await publish(geminiChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError("Gemini Node: Variable name is required");
  }
  if (!data.credentialId) {
    await publish(geminiChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError("Gemini Node: Credential ID is required");
  }
  if (!data.userPrompt) {
    await publish(geminiChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError("Gemini Node: User prompt is required");
  }

  const systemPrompt = data.systemPrompt
    ? Handlebars.compile(data.systemPrompt)(context)
    : "You are a helpful assistant.";
  const userPrompt = Handlebars.compile(data.userPrompt)(context);

  const credential = await step.run("get-credential", () =>
    prisma.credential.findUnique({
      where: { id: data.credentialId!, userId },
    }),
  );

  if (!credential) {
    await publish(geminiChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError("Gemini Node: Credential not found");
  }

  const google = createGoogleGenerativeAI({
    apiKey: decrypt(credential.value),
  });
  const modelName = data.model || "gemini-2.5-flash";

  // ── Execution ───────────────────────────────────────────────────────────
  const endSpan = sentry?.startSpan("Gemini generateText", "node.gemini", {
    model: modelName,
  });

  sentry?.captureLog("Gemini node started", "info", {
    nodeId,
    workflowId,
    model: modelName,
  });

  try {
    const start = Date.now();

    const wrappedResult = await step.ai.wrap(
      "gemini-generate-text",
      generateText,
      {
        model: google(modelName),
        system: systemPrompt,
        prompt: userPrompt,
        experimental_telemetry: {
          isEnabled: true,
          recordInputs: true,
          recordOutputs: true,
        },
      },
    );

    const latency = Date.now() - start;

    // ── Sentry metrics ──────────────────────────────────────────────────
    const usage = wrappedResult.usage;
    if (usage) {
      const promptTokens = (usage as any).usageMetadata?.promptTokenCount ?? 0;
      const completionTokens =
        (usage as any).usageMetadata?.candidatesTokenCount ?? 0;

      sentry?.captureMetric("ai.tokens.prompt", promptTokens, "token", {
        model: modelName,
      });
      sentry?.captureMetric("ai.tokens.completion", completionTokens, "token", {
        model: modelName,
      });
      sentry?.captureMetric(
        "ai.tokens.total",
        promptTokens + completionTokens,
        "token",
        {
          model: modelName,
        },
      );
    }
    sentry?.captureMetric("ai.latency", latency, "millisecond", {
      model: modelName,
    });

    sentry?.captureLog("Gemini node succeeded", "info", {
      nodeId,
      workflowId,
      model: modelName,
      latencyMs: latency,
      totalTokens: promptTokens + completionTokens,
    });

    endSpan?.();
    await sentry?.flush();

    // ── Extract text ────────────────────────────────────────────────────
    const steps = wrappedResult.steps ?? [];
    const text =
      typeof wrappedResult._output === "string"
        ? wrappedResult._output
        : steps[0]?.content?.[0]?.type === "text"
          ? steps[0].content[0].text
          : "";

    await publish(geminiChannel().status({ nodeId, status: "success" }));

    return {
      ...context,
      [data.variableName]: {
        aiResponse: text,
        _output: text,
        steps,
      },
    };
  } catch (error) {
    sentry?.captureError(error as Error, {
      nodeId,
      nodeType: "GEMINI",
      workflowId,
      extra: {
        model: modelName,
        userPrompt,
      },
    });

    endSpan?.();
    await sentry?.flush();

    await publish(geminiChannel().status({ nodeId, status: "error" }));
    throw error;
  }
};

// withSentry handles outer error/log/span for all executors consistently.
// The inner sentry calls above give you Gemini-specific AI metrics on top.
import { withSentry } from "@/lib/with-sentry";
export const geminiExecutor = withSentry("GEMINI", _geminiExecutor);
