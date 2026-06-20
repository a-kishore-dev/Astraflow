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
    console.log("Raw webhook body:", rawBody);

    const body = rawBody ? JSON.parse(rawBody) : {};

    const stripeData = {
      eventId: body.id,
      eventType: body.type,
      timestamp: body.created,
      livemode: body.livemode,
      raw: body.data?.object,
    };

    await sendWorkflowExecution({
      workflowId,
      initialData: {
        stripe: stripeData,
      },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error handling Stripe Form webhook:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process Stripe event." },
      { status: 500 },
    );
  }
}
