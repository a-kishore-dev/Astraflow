import { type NextRequest, NextResponse } from "next/server";
import { sendWorkflowExecution } from "@/inngest/utils";

export async function POST(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const workflowId = url.searchParams.get("workflowId");

    if (!workflowId) {
      return NextResponse.json(
        { success: false, error: "Missing workflowId parameter." },
        { status: 400 },
      );
    }

    const rawBody = await request.text();
    console.log("Raw Telegram webhook body:", rawBody);

    const body = rawBody ? JSON.parse(rawBody) : {};

    await sendWorkflowExecution({
      workflowId,
      initialData: body,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error handling Telegram webhook:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process Telegram update." },
      { status: 500 },
    );
  }
}
