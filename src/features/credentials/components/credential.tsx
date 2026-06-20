"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import z from "zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CredentialType } from "@/generated/prisma/browser";
import { useUpgradeModal } from "@/hooks/use-upgrade-modal";
import {
  useCreateCredential,
  useSuspenseCredential,
  useUpdateCredential,
} from "../hooks/use-credentials";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  type: z.enum(CredentialType),
  value: z.string().optional(),
  smtpUser: z.string().optional(),
  smtpPass: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

const credentialTypeOptions = [
  {
    value: CredentialType.OPENAI,
    label: "OpenAI",
    logo: "/logos/openai.svg",
  },
  {
    value: CredentialType.ANTHROPIC,
    label: "Anthropic",
    logo: "/logos/anthropic.svg",
  },
  {
    value: CredentialType.GEMINI,
    label: "Gemini",
    logo: "/logos/gemini.svg",
  },
  {
    value: CredentialType.SENTRY,
    label: "Sentry",
    logo: "/logos/sentry.svg",
  },
  {
    value: CredentialType.SMTP,
    label: "SMTP",
    logo: "/logos/smtp.svg",
  },
  {
    value: CredentialType.TELEGRAM_TOKEN,
    label: "Telegram Token",
    logo: "/logos/telegram.svg",
  },
];

interface CredentialFormProps {
  initialData?: {
    id?: string;
    name: string;
    type: CredentialType;
    value: string;
  };
}

export const CredentialForm = ({ initialData }: CredentialFormProps) => {
  const router = useRouter();
  const createCredential = useCreateCredential();
  const updateCredential = useUpdateCredential();
  const { handleError, modal } = useUpgradeModal();

  const isEdit = !!initialData?.id;
  const defaults: Partial<FormValues> = initialData
    ? {
        name: initialData.name,
        type: initialData.type,
        value: initialData.value,
        smtpUser: "",
        smtpPass: "",
      }
    : {
        name: "",
        type: CredentialType.OPENAI,
        value: "",
        smtpUser: "",
        smtpPass: "",
      };

  // If editing an SMTP credential, attempt to parse stored value into smtpUser/smtpPass
  // For security, do not prefill secret fields (smtpUser/smtpPass) from stored value.
  // This matches the pattern used for other API keys (e.g., Gemini/OpenAI).

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: defaults,
  });
  const selectedType = form.watch("type");

  const onSubmit = async (values: FormValues) => {
    // If SMTP type, assemble value JSON from smtpUser/smtpPass
    let payloadValue = values.value || "";
    if (values.type === CredentialType.SMTP) {
      const user = values.smtpUser || "";
      const pass = values.smtpPass || "";
      if (!user || !pass) {
        // simple client-side validation
        alert("SMTP username and password are required");
        return;
      }
      payloadValue = JSON.stringify({ user, pass });
    }

    const payload = {
      name: values.name,
      type: values.type,
      value: payloadValue,
    };

    if (isEdit && initialData?.id) {
      await updateCredential.mutateAsync({ id: initialData.id, ...payload });
    } else {
      await createCredential.mutateAsync(payload, {
        onSuccess: (data) => {
          router.push(`/credentials/${data.id}`);
        },
        onError: (error) => {
          handleError(error);
        },
      });
    }
  };

  return (
    <>
      {modal}
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>
            {isEdit ? "Edit Credential" : "Create Credential"}
          </CardTitle>
          <CardDescription>
            {isEdit
              ? "Update your API key or credential details"
              : "Add a new API key or credential to your account"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {selectedType === CredentialType.SENTRY
                        ? "Project"
                        : "Name"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder={
                          selectedType === CredentialType.SENTRY
                            ? "org/project or full Sentry URL"
                            : selectedType === CredentialType.SMTP
                              ? "My SMTP Server"
                              : selectedType === CredentialType.TELEGRAM_TOKEN
                                ? "My Telegram Bot"
                                : "My API key"
                        }
                        {...field}
                      />
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {credentialTypeOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            <div className="flex items-center gap-2">
                              <Image
                                src={option.logo}
                                alt={option.label}
                                width={16}
                                height={16}
                              />
                              {option.label}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {selectedType === CredentialType.SMTP ? (
                <>
                  <FormField
                    control={form.control}
                    name="smtpUser"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SMTP Username</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={
                              isEdit
                                ? "Existing username (hidden)"
                                : "your-email@gmail.com"
                            }
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="smtpPass"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SMTP Password</FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            placeholder={isEdit ? "••••••••" : "app-password"}
                            {...field}
                          />
                        </FormControl>
                        <div className="text-xs text-muted-foreground mt-2">
                          We store SMTP username and password. Host and port are
                          configured by the system.
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : (
                <FormField
                  control={form.control}
                  name="value"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {selectedType === CredentialType.SENTRY
                          ? "Auth Token"
                          : selectedType === CredentialType.TELEGRAM_TOKEN
                            ? "Bot Token"
                            : "API Key"}
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder={
                            selectedType === CredentialType.SENTRY
                              ? "sntrys_..."
                              : selectedType === CredentialType.TELEGRAM_TOKEN
                                ? "123456789:AA..."
                                : "sk-..."
                          }
                          {...field}
                        />
                      </FormControl>
                      {selectedType === CredentialType.TELEGRAM_TOKEN ? (
                        <div className="text-xs text-muted-foreground mt-2">
                          Used by the Telegram trigger and message nodes.
                        </div>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <div className="flex gap-4">
                <Button
                  type="submit"
                  disabled={
                    createCredential.isPending || updateCredential.isPending
                  }
                >
                  {isEdit ? "Update" : "Create"}
                </Button>

                <Button type="button" variant="outline" asChild>
                  <Link href="/credentials" prefetch>
                    Cancel
                  </Link>
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </>
  );
};

export const CredentialView = ({ credentialId }: { credentialId: string }) => {
  const { data: credential } = useSuspenseCredential(credentialId);
  return <CredentialForm initialData={credential} />;
};
