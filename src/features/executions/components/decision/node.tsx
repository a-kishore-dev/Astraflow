"use client";

import {
  type Node,
  type NodeProps,
  Position,
  useReactFlow,
} from "@xyflow/react";
import { GitBranchIcon } from "lucide-react";
import { memo, useState } from "react";
import { BaseHandle } from "@/components/react-flow/base-handle";
import { BaseNode, BaseNodeContent } from "@/components/react-flow/base-node";
import { NodeStatusIndicator } from "@/components/react-flow/node-status-indicator";
import { WorkflowNode } from "@/components/workflow-node";
import { DECISION_CHANNEL_NAME } from "@/inngest/channels/decision";
import { useNodeStatus } from "../../hooks/use-node-status";
import { fetchDecisionRealtimeToken } from "./action";
import { DecisionDialog, type DecisionFormValues } from "./dialog";

type DecisionNodeData = {
  variableName?: string;
  combineMode?: "AND" | "OR";
  conditions?: DecisionFormValues["conditions"];
};

type DecisionNodeType = Node<DecisionNodeData>;

export const DecisionNode = memo((props: NodeProps<DecisionNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { setNodes, setEdges } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: DECISION_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchDecisionRealtimeToken,
  });

  const handleOpenSettings = () => setDialogOpen(true);

  const handleSubmit = (values: DecisionFormValues) => {
    setNodes((nodes) =>
      nodes.map((node) =>
        node.id === props.id
          ? { ...node, data: { ...node.data, ...values } }
          : node,
      ),
    );
  };

  const handleDelete = () => {
    setNodes((nodes) => nodes.filter((n) => n.id !== props.id));
    setEdges((edges) =>
      edges.filter((e) => e.source !== props.id && e.target !== props.id),
    );
  };

  const { conditions, combineMode } = props.data;
  const conditionCount = conditions?.length ?? 0;
  const description =
    conditionCount > 0
      ? `${conditionCount} condition${conditionCount > 1 ? `s (${combineMode})` : ""}`
      : "Not configured";

  return (
    <>
      <DecisionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={props.data}
      />

      <WorkflowNode
        name="IF"
        description={description}
        onSettings={handleOpenSettings}
        onDelete={handleDelete}
      >
        <NodeStatusIndicator status={nodeStatus} variant="border">
          <BaseNode status={nodeStatus} onDoubleClick={handleOpenSettings}>
            {/*
              Match BaseExecutionNode exactly:
              same BaseNodeContent with default padding,
              16x16 icon — same as Gemini/Email/Telegram nodes
            */}
            <BaseNodeContent>
              {/* Left input handle */}
              <BaseHandle
                id="input"
                type="target"
                position={Position.Left}
                className="bg-slate-300 border-slate-400"
              />

              {/* Icon — same size as all other execution nodes */}
              <GitBranchIcon className="size-4 text-muted-foreground" />

              {/*
                TRUE handle — right side, green
                Offset upward so it doesn't overlap the right-center default
              */}
              <BaseHandle
                id="true"
                type="source"
                position={Position.Right}
                style={{
                  background: "#22c55e",
                  borderColor: "#16a34a",
                  top: "35%",
                }}
              />

              {/* FALSE handle — bottom, red */}
              <BaseHandle
                id="false"
                type="source"
                position={Position.Bottom}
                style={{
                  background: "#f87171",
                  borderColor: "#dc2626",
                }}
              />
            </BaseNodeContent>
          </BaseNode>
        </NodeStatusIndicator>
      </WorkflowNode>
    </>
  );
});

DecisionNode.displayName = "DecisionNode";
