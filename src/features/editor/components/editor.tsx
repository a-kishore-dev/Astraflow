"use client";

import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  type Connection,
  Controls,
  type Edge,
  type EdgeChange,
  MiniMap,
  type Node,
  type NodeChange,
  Panel,
  ReactFlow,
} from "@xyflow/react";
import { useSetAtom } from "jotai";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { ErrorView, LoadingView } from "@/components/entity-components";
import { nodeComponents } from "@/config/node-components";
import { useSuspenseWorkflow } from "@/features/workflows/hooks/use-workflows";
import { NodeType } from "@/generated/prisma/enums";
import "@xyflow/react/dist/style.css";
import { editorAtom } from "../store/atoms";
import { AddNodeButton } from "./add-node-button";
import { ExecuteWorkflowButton } from "./execute-workflow-button";

const MODEL_NODE_TYPES = new Set<NodeType>([
  NodeType.AGENT_OPENAI_MODEL,
  NodeType.AGENT_ANTHROPIC_MODEL,
  NodeType.AGENT_GEMINI_MODEL,
]);

const MEMORY_NODE_TYPES = new Set<NodeType>([NodeType.MEMORY_NODE]);

const SERPER_TOOL = (NodeType as any).SERPER_TOOL ?? "SERPER_TOOL";

const TOOL_NODE_TYPES = new Set<NodeType | string>([
  NodeType.HTTP_REQUEST,
  NodeType.DISCORD,
  NodeType.SLACK,
  NodeType.EMAIL,
  NodeType.TELEGRAM,
  NodeType.WHATSAPP,
  NodeType.DATABASE_QUERY,
  NodeType.STRIPE_ADVANCED,
  NodeType.PDF_TOOL,
  NodeType.AGENT_NODE,
  NodeType.DECISION,
  SERPER_TOOL,
]);

const wouldCreateCycle = (
  sourceId: string,
  targetId: string,
  edges: Edge[],
): boolean => {
  const visited = new Set<string>();
  const stack = [targetId];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === sourceId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    edges
      .filter((e) => e.source === current)
      .forEach((e) => stack.push(e.target));
  }
  return false;
};

const isAllowedAgentSource = (
  nodeType: NodeType,
  targetHandle?: string | null,
) => {
  if (targetHandle === "llm") {
    return MODEL_NODE_TYPES.has(nodeType);
  }

  if (targetHandle === "memory") {
    return MEMORY_NODE_TYPES.has(nodeType);
  }

  if (targetHandle === "tool") {
    return TOOL_NODE_TYPES.has(nodeType);
  }

  return true;
};

export const EditorLoading = () => {
  return <LoadingView message="Loading editor..." />;
};

export const EditorError = () => {
  return <ErrorView message="Failed to load editor." />;
};

export const Editor = ({ workflowId }: { workflowId: string }) => {
  const { data: workflow } = useSuspenseWorkflow(workflowId);

  const setEditor = useSetAtom(editorAtom);

  const [nodes, setNodes] = useState<Node[]>(workflow.nodes);
  const [edges, setEdges] = useState<Edge[]>(workflow.edges);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) =>
      setNodes((nodesSnapshot) => applyNodeChanges(changes, nodesSnapshot)),
    [],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) =>
      setEdges((edgesSnapshot) => applyEdgeChanges(changes, edgesSnapshot)),
    [],
  );

  const onConnect = useCallback(
    (params: Connection) => {
      const sourceNode = nodes.find((node) => node.id === params.source);
      const targetNode = nodes.find((node) => node.id === params.target);

      if (targetNode?.type === NodeType.AGENT_NODE && sourceNode) {
        if (
          !isAllowedAgentSource(
            sourceNode.type as NodeType,
            params.targetHandle,
          )
        ) {
          toast.error(
            "Connect the llm port to the agent-specific Gemini, OpenAI, or Anthropic model nodes, the memory port to a Memory node, and the tool port to action nodes.",
          );
          return;
        }
      }

      if (sourceNode?.type === NodeType.PDF_TOOL) {
        if (
          targetNode?.type !== NodeType.AGENT_NODE ||
          params.targetHandle !== "tool"
        ) {
          toast.error("PDF Tool can only connect to an AI Agent tool input.");
          return;
        }
      }

      if (sourceNode?.type === SERPER_TOOL) {
        if (
          targetNode?.type !== NodeType.AGENT_NODE ||
          params.targetHandle !== "tool"
        ) {
          toast.error(
            "Serper Tool can only connect to an AI Agent tool input.",
          );
          return;
        }
      }

      if (sourceNode?.type === NodeType.MEMORY_NODE) {
        if (
          targetNode?.type !== NodeType.AGENT_NODE ||
          params.targetHandle !== "memory"
        ) {
          toast.error(
            "Memory node can only connect to an AI Agent memory input.",
          );
          return;
        }
      }

      setEdges((edgesSnapshot) => addEdge(params, edgesSnapshot));
    },
    [nodes],
  );

  const hasManualTrigger = useMemo(
    () => nodes.some((node) => node.type === NodeType.MANUAL_TRIGGER),
    [nodes],
  );

  return (
    <div className="size-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeComponents}
        onInit={setEditor}
        isValidConnection={(connection) => {
          // ← add this
          if (connection.source === connection.target) {
            toast.error("A node cannot connect to itself.");
            return false;
          }
          if (wouldCreateCycle(connection.source, connection.target, edges)) {
            toast.error("This connection would create a cycle.");
            return false;
          }
          return true;
        }}
        fitView
        snapGrid={[10, 10]}
        snapToGrid
        panOnScroll
        panOnDrag={false}
        selectionOnDrag
        proOptions={{
          hideAttribution: true,
        }}
      >
        <Background />
        <Controls />
        <MiniMap />
        <Panel position="top-right">
          <AddNodeButton />
        </Panel>
        {hasManualTrigger && (
          <Panel position="bottom-center">
            <ExecuteWorkflowButton workflowId={workflowId} />
          </Panel>
        )}
      </ReactFlow>
    </div>
  );
};
