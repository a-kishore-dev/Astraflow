"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import z from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCredentialsByType } from "@/features/credentials/hooks/use-credentials";
import { CredentialType } from "@/generated/prisma/enums";
import { AVAILABLE_MODELS as ANTHROPIC_MODELS } from "../anthropic/dialog";
import { AVAILABLE_MODELS as GEMINI_MODELS } from "../gemini/dialog";
import { AVAILABLE_MODELS as OPENAI_MODELS } from "../openai/dialog";

export type AgentModelProvider = "GEMINI" | "OPENAI" | "ANTHROPIC";

export const AGENT_MODEL_NODE_CONFIGS = {
  GEMINI: {
    title: "Gemini Model",
    description: "Configure a Gemini model for the AI Agent llm input.",
    credentialType: CredentialType.GEMINI,
    credentialIcon: "/logos/gemini.svg",
    credentialLabel: "Gemini Credential",
    modelLabel: "Gemini Model",
    defaultModel: GEMINI_MODELS[0],
    models: GEMINI_MODELS,
  },
  OPENAI: {
    title: "OpenAI Model",
    description: "Configure an OpenAI model for the AI Agent llm input.",
    credentialType: CredentialType.OPENAI,
    credentialIcon: "/logos/openai.svg",
    credentialLabel: "OpenAI Credential",
    modelLabel: "OpenAI Model",
    defaultModel: OPENAI_MODELS[0],
    models: OPENAI_MODELS,
  },
  ANTHROPIC: {
    title: "Anthropic Model",
    description: "Configure an Anthropic model for the AI Agent llm input.",
    credentialType: CredentialType.ANTHROPIC,
    credentialIcon: "/logos/anthropic.svg",
    credentialLabel: "Anthropic Credential",
    modelLabel: "Anthropic Model",
    defaultModel: ANTHROPIC_MODELS[0],
    models: ANTHROPIC_MODELS,
  },
} as const satisfies Record<
  AgentModelProvider,
  {
    title: string;
    description: string;
    credentialType: CredentialType;
    credentialIcon: string;
    credentialLabel: string;
    modelLabel: string;
    defaultModel: string;
    models: readonly string[];
  }
>;

const formSchema = z.object({
  credentialId: z.string().min(1, "Credential is required"),
  model: z.string().min(1, "Model is required"),
});

export type AgentModelFormValues = z.infer<typeof formSchema>;

interface Props {
  provider: AgentModelProvider;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: AgentModelFormValues) => void;
  defaultValues?: Partial<AgentModelFormValues>;
}

export const AgentModelDialog = ({
  provider,
  open,
  onOpenChange,
  onSubmit,
  defaultValues = {},
}: Props) => {
  const config = AGENT_MODEL_NODE_CONFIGS[provider];
  const { data: credentials, isLoading: isLoadingCredentials } =
    useCredentialsByType(config.credentialType);

  const form = useForm<AgentModelFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      credentialId: defaultValues.credentialId || "",
      model: defaultValues.model || config.defaultModel,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        credentialId: defaultValues.credentialId || "",
        model: defaultValues.model || config.defaultModel,
      });
    }
  }, [
    config.defaultModel,
    defaultValues.credentialId,
    defaultValues.model,
    form,
    open,
  ]);

  const handleSubmit = (values: AgentModelFormValues) => {
    onSubmit(values);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{config.title}</DialogTitle>
          <DialogDescription>{config.description}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="mt-4 space-y-6"
            onSubmit={form.handleSubmit(handleSubmit)}
          >
            <FormField
              control={form.control}
              name="credentialId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{config.credentialLabel}</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={isLoadingCredentials || !credentials?.length}
                  >
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a credential" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {credentials?.map((credential) => (
                        <SelectItem key={credential.id} value={credential.id}>
                          <div className="flex items-center gap-2">
                            <Image
                              src={config.credentialIcon}
                              alt={config.title}
                              width={16}
                              height={16}
                            />
                            {credential.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="model"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{config.modelLabel}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select a model" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {config.models.map((model) => (
                        <SelectItem key={model} value={model}>
                          {model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    This model will be used by the AI Agent llm input.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
