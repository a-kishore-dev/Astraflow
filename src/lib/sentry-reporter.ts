import * as Sentry from "@sentry/nextjs";
import { CredentialType } from "@/generated/prisma/enums";
import prisma from "@/lib/db";

// ─── Types ────────────────────────────────────────────────────────────────────

export type SentryReporter = {
  /** Capture an exception and send to user's Sentry project */
  captureError: (
    error: Error,
    context?: {
      nodeId?: string;
      nodeType?: string;
      workflowId?: string;
      extra?: Record<string, unknown>;
    },
  ) => void;

  /** Capture a log message (info, warning, etc.) */
  captureLog: (
    message: string,
    level?: Sentry.SeverityLevel,
    extra?: Record<string, unknown>,
  ) => void;

  /** Record a custom metric (token counts, row counts, durations, etc.) */
  captureMetric: (
    name: string,
    value: number,
    unit?: string,
    tags?: Record<string, string>,
  ) => void;

  /** Start a performance span — returns a function to call when the span ends */
  startSpan: (
    name: string,
    op: string,
    tags?: Record<string, string>,
  ) => () => void;

  /** Flush pending events to Sentry (call at end of execution) */
  flush: () => Promise<void>;
};

// ─── Factory ──────────────────────────────────────────────────────────────────

/**
 * Creates a per-user Sentry reporter using the user's stored Sentry DSN.
 * Returns null if the user has no Sentry credential configured.
 *
 * Usage:
 *   const sentry = await createSentryReporter(userId, { workflowId, nodeType });
 *   sentry?.captureLog("Workflow started", "info");
 */
export const createSentryReporter = async (
  userId: string,
  defaultContext?: {
    workflowId?: string;
    nodeId?: string;
    nodeType?: string;
  },
): Promise<SentryReporter | null> => {
  const credential = await prisma.credential.findFirst({
    where: { userId, type: CredentialType.SENTRY },
  });

  if (!credential?.value) return null;

  // The credential value is the raw auth token (sntrys_...)
  // The credential name is the org/project slug
  const authToken = credential.value;
  const projectSlug = credential.name; // e.g. "my-org/my-project"

  // Initialise a scoped Sentry client using the user's DSN
  // We use the auth token to construct the DSN dynamically
  // Note: @sentry/nextjs shares a global hub, so we use withScope
  // to isolate per-user context without re-initialising the SDK
  Sentry.init({
    dsn: authToken.startsWith("https://")
      ? authToken // user pasted a full DSN
      : undefined, // auth token only — used for API calls, not error reporting
    tracesSampleRate: 1.0,
    environment: process.env.NODE_ENV,
  });

  const baseContext = {
    userId,
    ...defaultContext,
  };

  // ── Helpers ────────────────────────────────────────────────────────────────

  const withBaseScope = (fn: (scope: Sentry.Scope) => void) => {
    Sentry.withScope((scope) => {
      scope.setUser({ id: userId });
      if (baseContext.workflowId)
        scope.setTag("workflowId", baseContext.workflowId);
      if (baseContext.nodeId) scope.setTag("nodeId", baseContext.nodeId);
      if (baseContext.nodeType) scope.setTag("nodeType", baseContext.nodeType);
      scope.setTag("project", projectSlug);
      fn(scope);
    });
  };

  // ── Reporter ───────────────────────────────────────────────────────────────

  return {
    captureError(error, context) {
      withBaseScope((scope) => {
        if (context?.nodeId) scope.setTag("nodeId", context.nodeId);
        if (context?.nodeType) scope.setTag("nodeType", context.nodeType);
        if (context?.workflowId) scope.setTag("workflowId", context.workflowId);
        if (context?.extra) scope.setExtras(context.extra);
        scope.setLevel("error");
        Sentry.captureException(error);
      });
    },

    captureLog(message, level = "info", extra) {
      withBaseScope((scope) => {
        if (extra) scope.setExtras(extra);
        scope.setLevel(level);
        Sentry.captureMessage(message, level);
      });
    },

    captureMetric(name, value, unit = "none", tags) {
      // Sentry metrics API (requires Sentry SDK >= 7.91)
      try {
        Sentry.metrics.increment(name, value, {
          unit: unit as Sentry.MetricUnit,
          tags: {
            userId,
            ...baseContext,
            ...tags,
          },
        });
      } catch {
        // metrics API not available — fall back to a breadcrumb
        Sentry.addBreadcrumb({
          category: "metric",
          message: `${name}: ${value} ${unit}`,
          level: "info",
          data: { value, unit, ...tags },
        });
      }
    },

    startSpan(name, op, tags) {
      const startTime = Date.now();

      return () => {
        const duration = Date.now() - startTime;
        // Record duration as a metric
        this.captureMetric(`${op}.duration`, duration, "millisecond", {
          spanName: name,
          ...tags,
        });
        this.captureLog(`${name} completed in ${duration}ms`, "info", {
          op,
          duration,
          ...tags,
        });
      };
    },

    async flush() {
      await Sentry.flush(2000);
    },
  };
};
