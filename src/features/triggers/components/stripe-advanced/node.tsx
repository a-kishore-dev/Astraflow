import type { NodeProps } from "@xyflow/react";
import { memo, useState } from "react";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { STRIPE_ADVANCED_CHANNEL_NAME } from "@/inngest/channels/stripe-advanced";
import { BaseTriggerNode } from "../base-trigger-node";
import { fetchStripeAdvancedRealtimeToken } from "./action";

export const StripeAdvancedNode = memo((props: NodeProps) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: STRIPE_ADVANCED_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchStripeAdvancedRealtimeToken,
  });

  const handleOpenSettings = () => {
    setDialogOpen(true);
  };

  return (
    <>
      <BaseTriggerNode
        {...props}
        name="Stripe Advanced"
        description="Subscriptions, invoices, and more"
        icon="/logos/stripe.svg"
        status={nodeStatus}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

StripeAdvancedNode.displayName = "StripeAdvancedNode";
