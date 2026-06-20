import type { NodeProps } from "@xyflow/react";
import { HomeIcon } from "lucide-react";
import { memo, useState } from "react";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { AIRBNB_TRIGGER_CHANNEL_NAME } from "@/inngest/channels/airbnb-trigger";
import { BaseTriggerNode } from "../base-trigger-node";
import { fetchAirbnbTriggerRealtimeToken } from "./action";
import { AirbnbTriggerDialog } from "./dialog";

export const AirbnbTriggerNode = memo((props: NodeProps) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: AIRBNB_TRIGGER_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchAirbnbTriggerRealtimeToken,
  });

  const handleOpenSettings = () => {
    setDialogOpen(true);
  };

  return (
    <>
      <AirbnbTriggerDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <BaseTriggerNode
        {...props}
        name="Airbnb Booking"
        description="Triggers on new Airbnb bookings"
        icon={HomeIcon}
        status={nodeStatus}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

AirbnbTriggerNode.displayName = "AirbnbTriggerNode";
