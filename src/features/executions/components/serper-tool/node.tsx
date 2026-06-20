"use client";

import {
  type Node,
  type NodeProps,
  Position,
  useReactFlow,
} from "@xyflow/react";
import { Search } from "lucide-react";
import { memo, useState } from "react";
import { BaseHandle } from "@/components/react-flow/base-handle";
import { BaseNode, BaseNodeContent } from "@/components/react-flow/base-node";
import { NodeStatusIndicator } from "@/components/react-flow/node-status-indicator";
import { WorkflowNode } from "@/components/workflow-node";
import { SERPER_TOOL_CHANNEL_NAME } from "@/inngest/channels/serper-tool";
import { useNodeStatus } from "../../hooks/use-node-status";
import { fetchSerperToolRealtimeToken } from "./action";
import { SerperToolDialog, type SerperToolFormValues } from "./dialog";

type SerperToolNodeData = {
  query?: string;
  numResults?: number;
  variableName?: string;
  apiKey?: string;
};

type SerperToolNodeType = Node<SerperToolNodeData>;

export const SerperToolNode = memo((props: NodeProps<SerperToolNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const { setNodes, setEdges } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: SERPER_TOOL_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchSerperToolRealtimeToken,
  });

  const handleOpenSettings = () => {
    setDialogOpen(true);
  };

  const handleSubmit = (values: SerperToolFormValues) => {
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
  const description = nodeData?.query
    ? `Fallback: ${nodeData.query.slice(0, 30)}...`
    : "Agent-supplied query";

  const handleDelete = () => {
    setNodes((nodes) => nodes.filter((node) => node.id !== props.id));
    setEdges((edges) =>
      edges.filter(
        (edge) => edge.source !== props.id && edge.target !== props.id,
      ),
    );
  };

  return (
    <>
      <SerperToolDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <WorkflowNode
        name="Serper Tool"
        description={description}
        onSettings={handleOpenSettings}
        onDelete={handleDelete}
      >
        <NodeStatusIndicator status={nodeStatus} variant="border">
          <BaseNode status={nodeStatus} onDoubleClick={handleOpenSettings}>
            <BaseNodeContent>
              <Search className="size-4 text-muted-foreground" />
              <BaseHandle
                id="source-top"
                type="source"
                position={Position.Top}
              />
            </BaseNodeContent>
          </BaseNode>
        </NodeStatusIndicator>
      </WorkflowNode>
    </>
  );
});
