"use client";

import {
  type Node,
  type NodeProps,
  Position,
  useReactFlow,
} from "@xyflow/react";
import Image from "next/image";
import { memo, useState } from "react";
import { BaseHandle } from "@/components/react-flow/base-handle";
import { BaseNode, BaseNodeContent } from "@/components/react-flow/base-node";
import { NodeStatusIndicator } from "@/components/react-flow/node-status-indicator";
import { WorkflowNode } from "@/components/workflow-node";
import { AGENT_NODE_CHANNEL_NAME } from "@/inngest/channels/agent-node";
import { useNodeStatus } from "../../hooks/use-node-status";
import { fetchAgentNodeRealtimeToken } from "./action";
import { AgentNodeDialog, type AgentNodeFormValues } from "./dialog";

type AgentNodeData = {
  goal?: string;
  variableName?: string;
  maxIterations?: number;
  llmNodeId?: string;
  memoryNodeId?: string;
  toolNodeIds?: string[];
};

type AgentNodeType = Node<AgentNodeData>;

const ports = [
  {
    id: "memory",
    label: "Memory",
    required: false,
    color: "#a855f7",
    border: "#9333ea",
  },
  {
    id: "llm",
    label: "Chat Model",
    required: true,
    color: "#60a5fa",
    border: "#3b82f6",
  },
  {
    id: "tool",
    label: "Services",
    required: false,
    color: "#4ade80",
    border: "#22c55e",
  },
];

export const AgentNode = memo((props: NodeProps<AgentNodeType>) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { setNodes, setEdges } = useReactFlow();

  const nodeStatus = useNodeStatus({
    nodeId: props.id,
    channel: AGENT_NODE_CHANNEL_NAME,
    topic: "status",
    refreshToken: fetchAgentNodeRealtimeToken,
  });

  const handleOpenSettings = () => setDialogOpen(true);

  const handleSubmit = (values: AgentNodeFormValues) => {
    setNodes((nodes) =>
      nodes.map((node) =>
        node.id === props.id
          ? { ...node, data: { ...node.data, ...values } }
          : node,
      ),
    );
  };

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
      <AgentNodeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
        defaultValues={props.data}
      />

      <WorkflowNode onSettings={handleOpenSettings} onDelete={handleDelete}>
        {/*
          Outer wrapper: just provides bottom space for the diamonds + labels.
          NodeStatusIndicator is now INSIDE here, wrapping only BaseNode —
          so the green status border hugs the card, not the labels.
        */}
        <div
          className="flex flex-col items-center"
          style={{ paddingBottom: 0 }}
        >
          {/* NodeStatusIndicator wraps ONLY the card, not the label row */}
          <NodeStatusIndicator status={nodeStatus} variant="border">
            <BaseNode status={nodeStatus} onDoubleClick={handleOpenSettings}>
              <BaseNodeContent className="relative px-4 py-3 gap-0">
                <BaseHandle id="input" type="target" position={Position.Left} />

                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-muted shrink-0">
                    <Image
                      src="/logos/ai-agent.svg"
                      alt="AI Agent"
                      width={20}
                      height={20}
                    />
                  </div>
                  <span className="text-sm text-foreground whitespace-nowrap">
                    AI Agent
                  </span>
                </div>

                <BaseHandle
                  id="output"
                  type="source"
                  position={Position.Right}
                />
                {/* Diamond handles at bottom edge of card */}
                <div
                  className="absolute left-0 right-0 flex justify-around"
                  style={{ bottom: 0 }}
                >
                  {ports.map((port) => (
                    <span
                      key={port.id}
                      className="text-muted-foreground relative flex items-center justify-center"
                      style={{ fontSize: 6, fontWeight: 500 }}
                    >
                      {port.label}
                      {port.required && (
                        <span className="text-destructive">*</span>
                      )}
                    </span>
                  ))}
                </div>
                <div
                  className="absolute left-0 right-0 flex justify-around"
                  style={{ bottom: -8 }}
                >
                  {ports.map((port) => (
                    <div
                      key={port.id}
                      className="relative flex items-center justify-center"
                      style={{ width: 14, height: 14 }}
                    >
                      <div
                        style={{
                          width: 5,
                          height: 5,
                          background: port.color,
                          border: `2px solid ${port.border}`,
                          borderRadius: 3,
                          transform: "rotate(45deg)",
                        }}
                      />
                      <BaseHandle
                        id={port.id}
                        type="target"
                        position={Position.Bottom}
                        style={{
                          opacity: 0,
                          width: 14,
                          height: 14,
                          position: "absolute",
                          inset: 0,
                          transform: "none",
                          pointerEvents: "all",
                          cursor: "crosshair",
                        }}
                      />
                    </div>
                  ))}
                </div>
              </BaseNodeContent>
            </BaseNode>
          </NodeStatusIndicator>

          {/* Port labels — outside the status border, below the card */}
        </div>
      </WorkflowNode>
    </>
  );
});

AgentNode.displayName = "AgentNode";
