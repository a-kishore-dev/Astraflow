"use client";

import {
  type Node,
  type NodeProps,
  Position,
  useReactFlow,
} from "@xyflow/react";
import { FileText } from "lucide-react";
import { memo, useState } from "react";
import { BaseHandle } from "@/components/react-flow/base-handle";
import { BaseNode, BaseNodeContent } from "@/components/react-flow/base-node";
import { NodeStatusIndicator } from "@/components/react-flow/node-status-indicator";
import { WorkflowNode } from "@/components/workflow-node";
import { PDF_TOOL_CHANNEL_NAME } from "@/inngest/channels/pdf-tool";
import { useNodeStatus } from "../../hooks/use-node-status";
import { fetchPdfToolRealtimeToken } from "./action";
import { PdfToolDialog, type PdfToolFormValues } from "./dialog";

type PdfToolNodeData = {
  documentId?: string;
  query?: string;
  topK?: number;
  variableName?: string;
  embeddingProvider?: "gemini" | "openai";
  credentialId?: string;
};

type PdfToolNodeType = Node<PdfToolNodeData>;

export const PdfToolNode = memo((props: NodeProps<PdfToolNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);

  const { setNodes, setEdges } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: PDF_TOOL_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchPdfToolRealtimeToken,
  });

  const handleOpenSettings = () => {
    setDialogOpen(true);
  };

  const handleSubmit = (values: PdfToolFormValues) => {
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
  const description = nodeData?.documentId
    ? `Document selected`
    : "Not configured";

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
      <PdfToolDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={nodeData}
      />
      <WorkflowNode
        name="PDF Tool"
        description={description}
        onSettings={handleOpenSettings}
        onDelete={handleDelete}
      >
        <NodeStatusIndicator status={nodeStatus} variant="border">
          <BaseNode status={nodeStatus} onDoubleClick={handleOpenSettings}>
            <BaseNodeContent>
              <FileText className="size-4 text-muted-foreground" />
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

PdfToolNode.displayName = "PdfToolNode";
