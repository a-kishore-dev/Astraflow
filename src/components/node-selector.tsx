"use client";

import { createId } from "@paralleldrive/cuid2";
import { useReactFlow } from "@xyflow/react";
import {
  DatabaseIcon,
  FileText,
  GitBranch,
  GlobeIcon,
  HomeIcon,
  MailIcon,
  MessageCircleIcon,
  MousePointerIcon,
  PhoneIcon,
  SearchIcon,
  WebhookIcon,
} from "lucide-react";
import Image from "next/image";
import { useCallback } from "react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NodeType } from "@/generated/prisma/enums";
import { Separator } from "./ui/separator";

export type NodeTypeOption = {
  type: NodeType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }> | string;
};

const triggerNodes: NodeTypeOption[] = [
  {
    type: NodeType.MANUAL_TRIGGER,
    label: "Manual Trigger",
    description: "Start the workflow manually.",
    icon: MousePointerIcon,
  },
  {
    type: NodeType.GOOGLE_FORM_TRIGGER,
    label: "Google Form Trigger",
    description: "Start the workflow when a form is submitted.",
    icon: "/logos/googleform.svg",
  },
  {
    type: NodeType.STRIPE_TRIGGER,
    label: "Stripe Event",
    description: "Start the workflow when a stripe event is received.",
    icon: "/logos/stripe.svg",
  },
  {
    type: NodeType.EMAIL_TRIGGER,
    label: "Email Trigger",
    description: "Start when an email is received.",
    icon: MailIcon,
  },
  {
    type: NodeType.TELEGRAM_TRIGGER,
    label: "Telegram Trigger",
    description: "Start when a Telegram message is received.",
    icon: MessageCircleIcon,
  },
  {
    type: NodeType.AIRBNB_TRIGGER,
    label: "Airbnb Booking",
    description: "Start when a new Airbnb booking is created.",
    icon: HomeIcon,
  },
  {
    type: NodeType.WEBHOOK_TRIGGER,
    label: "Webhook Trigger",
    description: "Start when a webhook is called.",
    icon: WebhookIcon,
  },
  {
    type: NodeType.STRIPE_ADVANCED,
    label: "Stripe Advanced",
    description: "Start on subscriptions, invoices, and refunds.",
    icon: "/logos/stripe.svg",
  },
];

const executionNodes: NodeTypeOption[] = [
  {
    type: NodeType.HTTP_REQUEST,
    label: "HTTP Request",
    description: "Make an HTTP request.",
    icon: GlobeIcon,
  },
  {
    type: NodeType.GEMINI,
    label: "Gemini",
    description: "Make a Gemini request to generate content.",
    icon: "/logos/gemini.svg",
  },
  {
    type: NodeType.OPENAI,
    label: "OpenAI",
    description: "Make an OpenAI request to generate content.",
    icon: "/logos/openai.svg",
  },
  {
    type: NodeType.ANTHROPIC,
    label: "Anthropic",
    description: "Make an Anthropic request to generate content.",
    icon: "/logos/anthropic.svg",
  },
  {
    type: NodeType.DISCORD,
    label: "Discord",
    description: "send a message to Discord",
    icon: "/logos/discord.svg",
  },
  {
    type: NodeType.SLACK,
    label: "Slack",
    description: "send a message to Slack.",
    icon: "/logos/slack.svg",
  },
  {
    type: NodeType.EMAIL,
    label: "Email",
    description: "Send an email.",
    icon: MailIcon,
  },
  {
    type: NodeType.TELEGRAM,
    label: "Telegram",
    description: "Send a Telegram message.",
    icon: MessageCircleIcon,
  },
  {
    type: NodeType.WHATSAPP,
    label: "WhatsApp",
    description: "Send a WhatsApp message.",
    icon: PhoneIcon,
  },
  {
    type: NodeType.DATABASE_QUERY,
    label: "Database Query",
    description: "Run a SQL query.",
    icon: DatabaseIcon,
  },
  {
    type: NodeType.AGENT_NODE,
    label: "AI Agent",
    description: "Orchestrate a model, tools, and memory.",
    icon: "/logos/ai-agent.svg",
  },
  {
    type: NodeType.MEMORY_NODE,
    label: "Memory",
    description: "Store or retrieve workflow context.",
    icon: DatabaseIcon,
  },
  {
    type: NodeType.PDF_TOOL,
    label: "PDF Tool",
    description: "Upload and query PDF documents.",
    icon: FileText,
  },
  {
    type: NodeType.SERPER_TOOL,
    label: "Serper Tool",
    description: "Perform web searches using Google.",
    icon: SearchIcon,
  },
  {
    type: NodeType.DECISION,
    label: "Decision",
    description: "Decision node.",
    icon: GitBranch,
  },
];

const agentModelNodes: NodeTypeOption[] = [
  {
    type: NodeType.AGENT_GEMINI_MODEL,
    label: "Gemini Model",
    description: "Connect a Gemini model to the AI Agent.",
    icon: "/logos/gemini.svg",
  },
  {
    type: NodeType.AGENT_OPENAI_MODEL,
    label: "OpenAI Model",
    description: "Connect an OpenAI model to the AI Agent.",
    icon: "/logos/openai.svg",
  },
  {
    type: NodeType.AGENT_ANTHROPIC_MODEL,
    label: "Anthropic Model",
    description: "Connect an Anthropic model to the AI Agent.",
    icon: "/logos/anthropic.svg",
  },
];

interface NodeSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

export function NodeSelector({
  open,
  onOpenChange,
  children,
}: NodeSelectorProps) {
  const { setNodes, getNodes, screenToFlowPosition } = useReactFlow();

  const handleNodeSelect = useCallback(
    (selection: NodeTypeOption) => {
      if (selection.type === NodeType.MANUAL_TRIGGER) {
        const nodes = getNodes();
        const hasManualTrigger = nodes.some(
          (node) => node.type === NodeType.MANUAL_TRIGGER,
        );
        if (hasManualTrigger) {
          toast.error("A Manual Trigger node already exists in the workflow.");
          return;
        }
      }

      setNodes((nodes) => {
        const hasInitialTrigger = nodes.some(
          (node) => node.type === NodeType.INITIAL,
        );

        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2;
        const flowPosition = screenToFlowPosition({
          x: centerX + (Math.random() - 0.5) * 200,
          y: centerY + (Math.random() - 0.5) * 200,
        });

        const newNode = {
          id: createId(),
          data: {},
          position: flowPosition,
          type: selection.type,
        };

        if (hasInitialTrigger) {
          return [newNode];
        }

        return [...nodes, newNode];
      });

      onOpenChange(false);
    },
    [setNodes, getNodes, onOpenChange, screenToFlowPosition],
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>What triggers this workflow?</SheetTitle>
          <SheetDescription>
            A trigger is a step that starts your workflow.
          </SheetDescription>
        </SheetHeader>
        <div>
          {triggerNodes.map((nodeType) => {
            const Icon = nodeType.icon;
            return (
              <button
                key={nodeType.type}
                type="button"
                className="w-full justify-start h-auto py-5 px-4 
                                    rounded-none cursor-pointer border-l-2 border-transparent
                                    hover:border-l-primary text-left"
                onClick={() => handleNodeSelect(nodeType)}
              >
                <div
                  className="flex items-center gap-6 w-full
                                    overflow-hidden"
                >
                  {typeof Icon === "string" ? (
                    <Image
                      src={Icon}
                      alt={nodeType.label}
                      width={20}
                      height={20}
                      className="size-5 object-contain rounded-sm"
                    />
                  ) : (
                    <Icon className="size-5" />
                  )}
                  <div className="flex flex-col items-start text-left">
                    <span className="font-medium text-sm">
                      {nodeType.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {nodeType.description}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <Separator />
        <div>
          {executionNodes.map((nodeType, index) => {
            const Icon = nodeType.icon;
            return (
              <button
                key={`${nodeType.type}-${index}`}
                type="button"
                className="w-full justify-start h-auto py-5 px-4 
                                    rounded-none cursor-pointer border-l-2 border-transparent
                                    hover:border-l-primary text-left"
                onClick={() => handleNodeSelect(nodeType)}
              >
                <div
                  className="flex items-center gap-6 w-full
                                    overflow-hidden"
                >
                  {typeof Icon === "string" ? (
                    <Image
                      src={Icon}
                      alt={nodeType.label}
                      width={20}
                      height={20}
                      className="size-5 object-contain rounded-sm"
                    />
                  ) : (
                    <Icon className="size-5" />
                  )}
                  <div className="flex flex-col items-start text-left">
                    <span className="font-medium text-sm">
                      {nodeType.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {nodeType.description}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <Separator />
        <div>
          {agentModelNodes.map((nodeType) => {
            const Icon = nodeType.icon;
            return (
              <button
                key={nodeType.type}
                type="button"
                className="w-full justify-start h-auto py-5 px-4 
                                    rounded-none cursor-pointer border-l-2 border-transparent
                                    hover:border-l-primary text-left"
                onClick={() => handleNodeSelect(nodeType)}
              >
                <div
                  className="flex items-center gap-6 w-full
                                    overflow-hidden"
                >
                  {typeof Icon === "string" ? (
                    <Image
                      src={Icon}
                      alt={nodeType.label}
                      width={20}
                      height={20}
                      className="size-5 object-contain rounded-sm"
                    />
                  ) : (
                    <Icon className="size-5" />
                  )}
                  <div className="flex flex-col items-start text-left">
                    <span className="font-medium text-sm">
                      {nodeType.label}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {nodeType.description}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
