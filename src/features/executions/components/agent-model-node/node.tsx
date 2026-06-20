"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { memo, useState } from "react";
import { BaseModelNode } from "../base-model-node";
import {
  AgentModelDialog,
  type AgentModelFormValues,
  type AgentModelProvider,
} from "./dialog";

type AgentModelNodeData = {
  credentialId?: string;
  model?: string;
};

type AgentModelNodeType = Node<AgentModelNodeData>;

interface AgentModelNodeShellProps extends NodeProps<AgentModelNodeType> {
  provider: AgentModelProvider;
  name: string;
  icon: string;
}

const AgentModelNodeShell = memo(
  ({
    provider,
    name,
    icon,
    id,
    data,
    ...nodeProps
  }: AgentModelNodeShellProps) => {
    const [dialogOpen, setDialogOpen] = useState(false);
    const { setNodes } = useReactFlow();

    const handleOpenSettings = () => {
      setDialogOpen(true);
    };

    const handleSubmit = (values: AgentModelFormValues) => {
      setNodes((nodes) => {
        return nodes.map((node) => {
          if (node.id === id) {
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
        <AgentModelDialog
          provider={provider}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSubmit={handleSubmit}
          defaultValues={data}
        />
        <BaseModelNode
          {...nodeProps}
          id={id}
          data={data}
          name={name}
          icon={icon}
          onSettings={handleOpenSettings}
          onDoubleClick={handleOpenSettings}
        />
      </>
    );
  },
);

export const AgentGeminiModelNode = (props: NodeProps<AgentModelNodeType>) => (
  <AgentModelNodeShell
    {...props}
    provider="GEMINI"
    name="Gemini Model"
    icon="/logos/gemini.svg"
  />
);

export const AgentOpenAiModelNode = (props: NodeProps<AgentModelNodeType>) => (
  <AgentModelNodeShell
    {...props}
    provider="OPENAI"
    name="OpenAI Model"
    icon="/logos/openai.svg"
  />
);

export const AgentAnthropicModelNode = (
  props: NodeProps<AgentModelNodeType>,
) => (
  <AgentModelNodeShell
    {...props}
    provider="ANTHROPIC"
    name="Anthropic Model"
    icon="/logos/anthropic.svg"
  />
);
