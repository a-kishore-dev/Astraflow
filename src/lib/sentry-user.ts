import "server-only";

import { CredentialType } from "@/generated/prisma/enums";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

const SENTRY_API_BASE = "https://sentry.io/api/0";

type SentryProject = {
  id: string;
  slug: string;
  organization?: {
    slug: string;
  };
  organizationSlug?: string;
};

type ProjectHint = {
  orgSlug?: string;
  projectSlug?: string;
};

const parseProjectHint = (name: string | null | undefined): ProjectHint => {
  if (!name) {
    return {};
  }

  const trimmed = name.trim();
  if (!trimmed) {
    return {};
  }

  try {
    if (trimmed.startsWith("http")) {
      const url = new URL(trimmed);
      const parts = url.pathname.split("/").filter(Boolean);
      const orgIndex = parts.indexOf("organizations");
      const projectIndex = parts.indexOf("projects");
      if (orgIndex !== -1 && projectIndex !== -1) {
        return {
          orgSlug: parts[orgIndex + 1],
          projectSlug: parts[projectIndex + 1],
        };
      }
    }
  } catch {
    // Ignore invalid URL hints.
  }

  if (trimmed.includes("/")) {
    const [orgSlug, projectSlug] = trimmed
      .split("/")
      .map((part) => part.trim());
    return { orgSlug, projectSlug };
  }

  return { projectSlug: trimmed };
};

const fetchSentryProjects = async (token: string): Promise<SentryProject[]> => {
  const response = await fetch(`${SENTRY_API_BASE}/projects/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    return [];
  }

  return (await response.json()) as SentryProject[];
};

const pickSentryProject = (
  projects: SentryProject[],
  hint: ProjectHint,
): SentryProject | null => {
  if (projects.length === 0) {
    return null;
  }

  if (hint.orgSlug && hint.projectSlug) {
    const match = projects.find((project) => {
      const orgSlug = project.organization?.slug ?? project.organizationSlug;
      return (
        orgSlug?.toLowerCase() === hint.orgSlug?.toLowerCase() &&
        project.slug.toLowerCase() === hint.projectSlug?.toLowerCase()
      );
    });
    if (match) {
      return match;
    }
  }

  if (hint.projectSlug) {
    const match = projects.find(
      (project) =>
        project.slug.toLowerCase() === hint.projectSlug?.toLowerCase(),
    );
    if (match) {
      return match;
    }
  }

  return projects[0] ?? null;
};

const fetchSentryDsn = async (
  token: string,
  orgSlug: string,
  projectSlug: string,
): Promise<string | null> => {
  const response = await fetch(
    `${SENTRY_API_BASE}/projects/${orgSlug}/${projectSlug}/keys/`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    return null;
  }

  const keys = (await response.json()) as Array<{
    dsn?: { public?: string };
  }>;

  return keys[0]?.dsn?.public ?? null;
};

const buildProjectUrl = (orgSlug: string, projectSlug: string) => {
  return `https://sentry.io/organizations/${orgSlug}/projects/${projectSlug}/issues/`;
};

const buildEnvelopeUrl = (dsn: string) => {
  const url = new URL(dsn);
  const projectId = url.pathname.replace("/", "");
  const publicKey = url.username;

  return `https://${url.host}/api/${projectId}/envelope/?sentry_key=${publicKey}&sentry_version=7&sentry_client=astraflow-user-sentry`;
};

export const getUserSentryProjectDetails = async (userId: string) => {
  const credential = await prisma.credential.findFirst({
    where: {
      userId,
      type: CredentialType.SENTRY,
    },
    orderBy: {
      updatedAt: "desc",
    },
  });

  if (!credential) {
    return null;
  }

  const token = decrypt(credential.value);
  const hint = parseProjectHint(credential.name);
  const projects = await fetchSentryProjects(token);
  const project = pickSentryProject(projects, hint);

  if (!project) {
    return null;
  }

  const orgSlug = project.organization?.slug ?? project.organizationSlug;
  if (!orgSlug) {
    return null;
  }

  const projectUrl = buildProjectUrl(orgSlug, project.slug);
  const dsn = await fetchSentryDsn(token, orgSlug, project.slug);

  return {
    projectUrl,
    dsn,
    orgSlug,
    projectSlug: project.slug,
    projectId: project.id,
  };
};

type ExecutionFailureInput = {
  userId: string;
  workflowId: string;
  executionId?: string | null;
  errorMessage?: string | null;
  errorStack?: string | null;
};

export const sendExecutionFailureToSentry = async (
  input: ExecutionFailureInput,
) => {
  const details = await getUserSentryProjectDetails(input.userId);
  if (!details?.dsn) {
    return;
  }

  const eventId = crypto.randomUUID().replace(/-/g, "");
  const sentAt = new Date().toISOString();
  const envelopeUrl = buildEnvelopeUrl(details.dsn);

  const payload = {
    event_id: eventId,
    timestamp: sentAt,
    platform: "node",
    level: "error",
    message: input.errorMessage || "Workflow execution failed",
    tags: {
      workflowId: input.workflowId,
      executionId: input.executionId ?? "unknown",
    },
    extra: {
      errorStack: input.errorStack ?? undefined,
      projectSlug: details.projectSlug,
      orgSlug: details.orgSlug,
    },
  };

  const envelope = `${JSON.stringify({ event_id: eventId, sent_at: sentAt })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(payload)}`;

  await fetch(envelopeUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
    },
    body: envelope,
  });
};
