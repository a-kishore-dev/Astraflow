"use client";

import {
  type Node,
  type NodeProps,
  Position,
  useReactFlow,
} from "@xyflow/react";
import { DatabaseIcon } from "lucide-react";
import { memo, useState } from "react";
import { BaseHandle } from "@/components/react-flow/base-handle";
import { BaseNode, BaseNodeContent } from "@/components/react-flow/base-node";
import { NodeStatusIndicator } from "@/components/react-flow/node-status-indicator";
import { WorkflowNode } from "@/components/workflow-node";
import { MEMORY_NODE_CHANNEL_NAME } from "@/inngest/channels/memory-node";
import { useNodeStatus } from "../../hooks/use-node-status";
import { fetchMemoryNodeRealtimeToken } from "./action";
import { MemoryNodeDialog, type MemoryNodeFormValues } from "./dialog";

type MemoryNodeData = {
  scope?: "user" | "workflow" | "session";
  sessionKey?: string;
  topK?: number;
  embeddingProvider?: "gemini" | "openai";
  credentialId?: string;
  operation?: "store" | "retrieve" | "delete" | "append";
  key?: string;
  value?: string;
  variableName?: string;
};

type MemoryNodeType = Node<MemoryNodeData>;

export const MemoryNode = memo((props: NodeProps<MemoryNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const { setNodes, setEdges } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: MEMORY_NODE_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchMemoryNodeRealtimeToken,
  });

  const handleOpenSettings = () => {
    setDialogOpen(true);
  };

  const handleSubmit = (values: MemoryNodeFormValues) => {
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
  const normalizedScope = nodeData?.scope || "workflow";
  const description = `Auto memory (${normalizedScope})`;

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
      <MemoryNodeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <WorkflowNode
        name="Memory"
        description={description}
        onSettings={handleOpenSettings}
        onDelete={handleDelete}
      >
        <NodeStatusIndicator status={nodeStatus} variant="border">
          <BaseNode status={nodeStatus} onDoubleClick={handleOpenSettings}>
            <BaseNodeContent>
              <DatabaseIcon className="size-4 text-muted-foreground" />
              <BaseHandle
                id="source-memory"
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

MemoryNode.displayName = "MemoryNode";
