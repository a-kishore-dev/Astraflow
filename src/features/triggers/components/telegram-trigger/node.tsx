import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { MessageCircleIcon } from "lucide-react";
import { memo, useState } from "react";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { TELEGRAM_TRIGGER_CHANNEL_NAME } from "@/inngest/channels/telegram-trigger";
import { BaseTriggerNode } from "../base-trigger-node";
import { fetchTelegramTriggerRealtimeToken } from "./action";
import {
  TelegramTriggerDialog,
  type TelegramTriggerFormValues,
} from "./dialog";

type TelegramTriggerNodeData = {
  credentialId?: string;
  variableName?: string;
};

type TelegramTriggerNodeType = Node<TelegramTriggerNodeData>;

export const TelegramTriggerNode = memo(
  (props: NodeProps<TelegramTriggerNodeType>) => {
    const [dialogOpen, setDialogOpen] = useState(false);

    const { setNodes } = useReactFlow();

    const nodeStatus = useNodeStatus({
      nodeId: props.id,
      channel: TELEGRAM_TRIGGER_CHANNEL_NAME,
      topic: "status",
      refreshToken: fetchTelegramTriggerRealtimeToken,
    });

    const handleOpenSettings = () => {
      setDialogOpen(true);
    };

    const handleSubmit = (values: TelegramTriggerFormValues) => {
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

    return (
      <>
        <TelegramTriggerDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSubmit={handleSubmit}
          defaultValues={props.data}
        />
        <BaseTriggerNode
          {...props}
          name="Telegram Trigger"
          description="Triggers when Telegram message received"
          icon={MessageCircleIcon}
          status={nodeStatus}
          onSettings={handleOpenSettings}
          onDoubleClick={handleOpenSettings}
        />
      </>
    );
  },
);

TelegramTriggerNode.displayName = "TelegramTriggerNode";
