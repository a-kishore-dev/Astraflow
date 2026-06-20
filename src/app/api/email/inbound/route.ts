import { type NextRequest, NextResponse } from "next/server";
import z from "zod";
import { NodeType } from "@/generated/prisma/enums";
import { inngest } from "@/inngest/client";
import prisma from "@/lib/db";

const inboundSchema = z.object({
  workflowId: z.string().optional(),
  from: z.string().email(),
  to: z.union([z.string().email(), z.array(z.string().email()).min(1)]),
  subject: z.string().default(""),
  body: z.string().optional(),
  html: z.string().optional(),
  text: z.string().optional(),
});

const normalizeRecipientList = (to: string | string[]) => {
  return (Array.isArray(to) ? to : [to]).map((value) => value.toLowerCase());
};

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = process.env.EMAIL_INBOUND_WEBHOOK_SECRET;
    if (expectedSecret) {
      const providedSecret = req.headers.get("x-email-inbound-secret");
      if (!providedSecret || providedSecret !== expectedSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const parsedBody = inboundSchema.safeParse(await req.json());
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: "Invalid payload",
          details: parsedBody.error.issues.map((issue) => issue.message),
        },
        { status: 400 },
      );
    }

    const body = parsedBody.data;
    const recipients = normalizeRecipientList(body.to);
    const inboundData = {
      from: body.from,
      to: recipients,
      subject: body.subject,
      body: body.body || body.html || body.text || "",
      timestamp: new Date().toISOString(),
    };

    let workflowIds: string[] = [];
    if (body.workflowId) {
      workflowIds = [body.workflowId];
    } else {
      const emailTriggerNodes = await prisma.node.findMany({
        where: {
          type: NodeType.EMAIL_TRIGGER,
        },
        select: {
          workflowId: true,
          data: true,
        },
      });

      workflowIds = [
        ...new Set(
          emailTriggerNodes
            .filter((node) => {
              const inbox = (node.data as { inboxAddress?: string })
                ?.inboxAddress;
              return inbox ? recipients.includes(inbox.toLowerCase()) : false;
            })
            .map((node) => node.workflowId),
        ),
      ];
    }

    if (workflowIds.length === 0) {
      return NextResponse.json(
        {
          error: "No matching email trigger workflow found for recipient",
          recipients,
        },
        { status: 404 },
      );
    }

    await Promise.all(
      workflowIds.map((workflowId) =>
        inngest.send({
          name: "workflows/execute.workflow",
          data: {
            workflowId,
            initialData: inboundData,
          },
        }),
      ),
    );

    return NextResponse.json({
      success: true,
      workflowIds,
      recipients,
    });
  } catch (error) {
    console.error("Inbound email error:", error);
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
