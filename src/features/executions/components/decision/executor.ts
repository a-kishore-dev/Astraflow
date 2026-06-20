import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import { decisionChannel } from "@/inngest/channels/decision";
import { withSentry } from "@/lib/with-sentry";
import type { CombineMode, Condition } from "./dialog";

Handlebars.registerHelper("json", (context) => {
  return new Handlebars.SafeString(JSON.stringify(context, null, 2));
});

// ─── Types ────────────────────────────────────────────────────────────────────

type DecisionNodeData = {
  variableName?: string;
  combineMode?: CombineMode;
  conditions?: Condition[];
};

// ─── Condition evaluator ──────────────────────────────────────────────────────

const resolveValue = (
  raw: string,
  context: Record<string, unknown>,
): unknown => {
  if (raw.includes("{{")) {
    return Handlebars.compile(raw)(context);
  }
  return raw;
};

const coerce = (value: unknown, dataType: string): unknown => {
  switch (dataType) {
    case "number":
      return Number(value);
    case "boolean":
      if (typeof value === "boolean") return value;
      return String(value).toLowerCase() === "true";
    default:
      return String(value ?? "");
  }
};

const evaluateCondition = (
  condition: Condition,
  context: Record<string, unknown>,
): boolean => {
  const left = coerce(
    resolveValue(condition.leftValue, context),
    condition.dataType,
  );
  const right =
    condition.rightValue !== undefined
      ? coerce(resolveValue(condition.rightValue, context), condition.dataType)
      : undefined;

  switch (condition.operator) {
    case "equals":
      return left === right;
    case "not_equals":
      return left !== right;
    case "contains":
      return String(left).includes(String(right ?? ""));
    case "not_contains":
      return !String(left).includes(String(right ?? ""));
    case "starts_with":
      return String(left).startsWith(String(right ?? ""));
    case "ends_with":
      return String(left).endsWith(String(right ?? ""));
    case "is_empty":
      return String(left).trim() === "";
    case "is_not_empty":
      return String(left).trim() !== "";
    case "greater_than":
      return (left as number) > (right as number);
    case "less_than":
      return (left as number) < (right as number);
    case "greater_than_or_equal":
      return (left as number) >= (right as number);
    case "less_than_or_equal":
      return (left as number) <= (right as number);
    case "is_true":
      return left === true;
    case "is_false":
      return left === false;
    default:
      return false;
  }
};

const evaluateConditions = (
  conditions: Condition[],
  combineMode: CombineMode,
  context: Record<string, unknown>,
): boolean => {
  if (!conditions.length) return false;
  const results = conditions.map((c) => evaluateCondition(c, context));
  return combineMode === "AND" ? results.every(Boolean) : results.some(Boolean);
};

// ─── Executor ─────────────────────────────────────────────────────────────────

const _decisionExecutor: NodeExecutor<DecisionNodeData> = async ({
  data,
  context,
  nodeId,
  publish,
}) => {
  // Call decisionChannel() as a function — same pattern as geminiChannel()
  await publish(decisionChannel().status({ nodeId, status: "loading" }));

  if (!data.conditions?.length) {
    await publish(decisionChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError(
      "Decision node: at least one condition is required",
    );
  }

  const variableName = data.variableName || "decisionResult";
  const combineMode = data.combineMode || "AND";
  const ctx = context as Record<string, unknown>;

  let result: boolean;
  try {
    result = evaluateConditions(data.conditions, combineMode, ctx);
  } catch (err) {
    await publish(decisionChannel().status({ nodeId, status: "error" }));
    throw new NonRetriableError(
      `Decision node: failed to evaluate conditions — ${
        err instanceof Error ? err.message : String(err)
      }`,
    );
  }

  await publish(decisionChannel().status({ nodeId, status: "success" }));

  return {
    ...ctx,
    [variableName]: result,
    _decisionBranch: result ? "true" : "false",
    _decisionNodeId: nodeId,
  };
};

export const decisionExecutor = withSentry("DECISION", _decisionExecutor);
