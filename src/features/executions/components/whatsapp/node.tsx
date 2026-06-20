"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { PhoneIcon } from "lucide-react";
import { memo, useState } from "react";
import { WHATSAPP_CHANNEL_NAME } from "@/inngest/channels/whatsapp";
import { useNodeStatus } from "../../hooks/use-node-status";
import { BaseExecutionNode } from "../base-execution-node";
import { fetchWhatsappRealtimeToken } from "./action";
import { WhatsappDialog, type WhatsappFormValues } from "./dialog";

type WhatsappNodeData = {
  phoneNumber?: string;
  message?: string;
  variableName?: string;
};

type WhatsappNodeType = Node<WhatsappNodeData>;

export const WhatsappNode = memo((props: NodeProps<WhatsappNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const { setNodes } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: WHATSAPP_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchWhatsappRealtimeToken,
  });

  const handleOpenSettings = () => {
    setDialogOpen(true);
  };

  const handleSubmit = (values: WhatsappFormValues) => {
    setNodes((nodes) => {
      return nodes.map((node) => {
        if (node.id === props.id) {
          return {
            ...node,
            data: {
              ...node.data,
              ...values,
            },
          };
        }
        return node;
      });
    });
  };

  const nodeData = props.data;
  const description = nodeData?.message
    ? `To: ${nodeData.phoneNumber?.slice(0, 15)}...`
    : "Not configured";

  return (
    <>
      <WhatsappDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <BaseExecutionNode
        {...props}
        id={props.id}
        name="WhatsApp"
        status={nodeStatus}
        description={description}
        icon={PhoneIcon}
        onSettings={handleOpenSettings}
        onDoubleClick={handleOpenSettings}
      />
    </>
  );
});

WhatsappNode.displayName = "WhatsappNode";
