import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import nodemailer from "nodemailer";
import {
  parseSMTPCredential,
  validateSMTPCredential,
} from "@/features/credentials/types";
import type { NodeExecutor } from "@/features/executions/types";
import { emailChannel } from "@/inngest/channels/email";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

// Hardcoded SMTP host/port constants (system-wide)
const SMTP_HOST = "smtp.gmail.com";
const SMTP_PORT: number = 587;

Handlebars.registerHelper("json", (context) => {
  const jsonString = JSON.stringify(context, null, 2);
  const safeString = new Handlebars.SafeString(jsonString);
  return safeString;
});

type EmailData = {
  variableName?: string;
  credentialId?: string;
  to?: string;
  subject?: string;
  body?: string;
};

export const emailExecutor: NodeExecutor<EmailData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  await publish(
    emailChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.to || !data.subject || !data.body) {
    await publish(
      emailChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError(
      "Email node: to, subject, and body are required",
    );
  }

  if (!data.credentialId) {
    await publish(
      emailChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("Email node: SMTP credential is required");
  }

  const to = Handlebars.compile(data.to)(context);
  const subject = Handlebars.compile(data.subject)(context);
  const body = Handlebars.compile(data.body)(context);

  // Fetch the SMTP credential
  const credential = await step.run("get-smtp-credential", () => {
    return prisma.credential.findUnique({
      where: {
        id: data.credentialId!,
        userId,
      },
    });
  });

  if (!credential) {
    await publish(
      emailChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("SMTP credential not found");
  }

  // Decrypt and parse the SMTP configuration
  let smtpConfig;
  try {
    const decryptedValue = decrypt(credential.value);
    smtpConfig = parseSMTPCredential(decryptedValue);

    // Validate SMTP config structure
    if (!validateSMTPCredential(smtpConfig)) {
      throw new Error("Missing required SMTP fields");
    }
  } catch (error) {
    await publish(
      emailChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError(
      `Invalid SMTP credential format: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }

  const result = await step.run(`email-${nodeId}`, async () => {
    // Use hardcoded system SMTP host/port constants
    const host = SMTP_HOST;
    const port = SMTP_PORT;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass,
      },
    });

    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM || smtpConfig.user,
      to,
      subject,
      html: body,
    });

    return {
      messageId: info.messageId,
      to,
      subject,
      sentAt: new Date().toISOString(),
    };
  });

  await publish(
    emailChannel().status({
      nodeId,
      status: "success",
    }),
  );

  const variableName = data.variableName || "emailResult";
  return {
    ...context,
    [variableName]: result,
  };
};
