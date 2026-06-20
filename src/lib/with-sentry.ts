import type { NodeExecutor } from "@/features/executions/types";
import { createSentryReporter } from "./sentry-reporter";

/**
 * Wraps any NodeExecutor with automatic Sentry instrumentation:
 * - Performance span for the entire node execution
 * - Captures errors with full context
 * - Logs start/success/failure events
 *
 * Usage:
 *   export const myExecutor = withSentry("MY_NODE_TYPE", rawExecutor);
 */
export function withSentry<T>(
  nodeType: string,
  executor: NodeExecutor<T>,
): NodeExecutor<T> {
  return async (params) => {
    const { nodeId, userId, context } = params as typeof params & {
      userId: string;
    };

    const workflowId = (context as Record<string, unknown>)?.workflowId as
      | string
      | undefined;

    const sentry = await createSentryReporter(userId, {
      workflowId,
      nodeId,
      nodeType,
    });

    // Log node start
    sentry?.captureLog(`Node started: ${nodeType}`, "info", {
      nodeId,
      nodeType,
      workflowId,
    });

    // Start performance span
    const endSpan = sentry?.startSpan(
      `${nodeType} execution`,
      `node.${nodeType.toLowerCase()}`,
      { nodeId, nodeType },
    );

    try {
      const result = await executor(params);

      // Log success
      sentry?.captureLog(`Node succeeded: ${nodeType}`, "info", {
        nodeId,
        nodeType,
        workflowId,
      });

      endSpan?.();
      await sentry?.flush();

      return result;
    } catch (error) {
      // Capture the error with full context
      sentry?.captureError(error as Error, {
        nodeId,
        nodeType,
        workflowId,
        extra: {
          nodeData: (params as { data?: unknown }).data,
        },
      });

      endSpan?.();
      await sentry?.flush();

      // Re-throw so inngest handles it normally
      throw error;
    }
  };
}
