import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { MailIcon } from "lucide-react";
import { memo, useState } from "react";
import { useNodeStatus } from "@/features/executions/hooks/use-node-status";
import { EMAIL_TRIGGER_CHANNEL_NAME } from "@/inngest/channels/email-trigger";
import { BaseTriggerNode } from "../base-trigger-node";
import { fetchEmailTriggerRealtimeToken } from "./action";
import { EmailTriggerDialog, type EmailTriggerFormValues } from "./dialog";

type EmailTriggerNodeData = {
  inboxAddress?: string;
  credentialId?: string;
  variableName?: string;
};

type EmailTriggerNodeType = Node<EmailTriggerNodeData>;

export const EmailTriggerNode = memo(
  (props: NodeProps<EmailTriggerNodeType>) => {
    const [dialogOpen, setDialogOpen] = useState(false);
    const { setNodes } = useReactFlow();

    const nodeStatus = useNodeStatus({
      nodeId: props.id,
      channel: EMAIL_TRIGGER_CHANNEL_NAME,
      topic: "status",
      refreshToken: fetchEmailTriggerRealtimeToken,
    });

    const handleOpenSettings = () => {
      setDialogOpen(true);
    };

    const handleSubmit = (values: EmailTriggerFormValues) => {
      setNodes((nodes) =>
        nodes.map((node) =>
          node.id === props.id
            ? { ...node, data: { ...node.data, ...values } }
            : node,
        ),
      );
    };

    const description = props.data?.inboxAddress
      ? `Inbox: ${props.data.inboxAddress}`
      : "Triggers when email is received";

    return (
      <>
        <EmailTriggerDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSubmit={handleSubmit}
          defaultValues={props.data}
        />
        <BaseTriggerNode
          {...props}
          name="Email Trigger"
          description={description}
          icon={MailIcon}
          status={nodeStatus}
          onSettings={handleOpenSettings}
          onDoubleClick={handleOpenSettings}
        />
      </>
    );
  },
);

EmailTriggerNode.displayName = "EmailTriggerNode";
