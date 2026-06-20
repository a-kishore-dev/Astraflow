"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CopyIcon } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTRPC } from "@/trpc/client";

const formSchema = z.object({
  inboxAddress: z.string().email("A valid inbox address is required"),
  credentialId: z.string().min(1, "SMTP credential is required"),
  variableName: z
    .string()
    .min(1, { message: "Variable name is required" })
    .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/, {
      message:
        "Variable name must start with a letter or underscore and contain only letters, numbers, and underscores",
    }),
});

export type EmailTriggerFormValues = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: EmailTriggerFormValues) => void;
  defaultValues?: Partial<EmailTriggerFormValues>;
}

function generateEmailScript(inboxAddress: string): string {
  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  const endpointUrl = `${baseUrl}/api/email/inbound`;

  return `function extractEmail(raw) {
  var match = raw.match(/<([^>]+)>/);
  return match ? match[1].trim() : raw.trim();
}

function checkInbox() {
  var APP_URL = '${endpointUrl}';
  var INBOX = '${inboxAddress}';

  var threads = GmailApp.search('is:unread', 0, 10);

  if (threads.length === 0) {
    Logger.log('No unread emails found.');
    return;
  }

  threads.forEach(function(thread) {
    var msg = thread.getMessages()[0];

    var payload = {
      from: extractEmail(msg.getFrom()),
      to: INBOX,
      subject: msg.getSubject(),
      body: msg.getPlainBody(),
    };

    var options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    };

    var response = UrlFetchApp.fetch(APP_URL, options);
    Logger.log('Status: ' + response.getResponseCode());
    Logger.log('Response: ' + response.getContentText());

    if (response.getResponseCode() === 200) {
      thread.markRead();
    }
  });
}`;
}

export const EmailTriggerDialog = ({
  open,
  onOpenChange,
  onSubmit,
  defaultValues = {},
}: Props) => {
  const trpc = useTRPC();
  const { data: inboxes } = useQuery({
    ...trpc.credentials.getSmtpInboxes.queryOptions(),
    enabled: open,
  });

  const form = useForm<EmailTriggerFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      inboxAddress: defaultValues.inboxAddress || "",
      credentialId: defaultValues.credentialId || "",
      variableName: defaultValues.variableName || "emailTriggerData",
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      inboxAddress: defaultValues.inboxAddress || "",
      credentialId: defaultValues.credentialId || "",
      variableName: defaultValues.variableName || "emailTriggerData",
    });
  }, [open, defaultValues, form]);

  const selectedCredentialId = form.watch("credentialId");
  const watchedInboxAddress = form.watch("inboxAddress");

  const handleCopyScript = async () => {
    const script = generateEmailScript(watchedInboxAddress);
    try {
      await navigator.clipboard.writeText(script);
      toast.success("Google Apps Script copied to clipboard");
    } catch {
      toast.error("Failed to copy script");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Email Trigger</DialogTitle>
          <DialogDescription>
            Route inbound emails to this workflow by inbox address.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-6"
            onSubmit={form.handleSubmit((values) => {
              onSubmit(values);
              onOpenChange(false);
            })}
          >
            <FormField
              control={form.control}
              name="credentialId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>SMTP Credential</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      const matched = inboxes?.find(
                        (entry) => entry.credentialId === value,
                      );
                      if (matched) {
                        form.setValue("inboxAddress", matched.inboxAddress);
                      }
                    }}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select SMTP credential" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {inboxes?.map((entry) => (
                        <SelectItem
                          key={entry.credentialId}
                          value={entry.credentialId}
                        >
                          {entry.credentialName} ({entry.inboxAddress})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Gmail account used as the inbound inbox.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="inboxAddress"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Inbox Address</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="you@gmail.com"
                      disabled={Boolean(selectedCredentialId)}
                    />
                  </FormControl>
                  <FormDescription>
                    Workflow triggers when this address receives a message.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="variableName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variable Name</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="emailTriggerData" />
                  </FormControl>
                  <FormDescription>
                    This variable stores parsed inbound email data.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* ── Setup Instructions ── */}
            <div className="rounded-lg bg-muted p-4 space-y-2">
              <h4 className="font-medium text-sm">Setup Instructions</h4>
              <ol className="list-decimal list-inside text-sm space-y-1 text-muted-foreground">
                <li>Save this dialog first so the inbox address is set.</li>
                <li>
                  Go to{" "}
                  <a
                    href="https://script.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    script.google.com
                  </a>{" "}
                  and create a new project.
                </li>
                <li>Paste the copied script below into the editor.</li>
                <li>
                  Click <strong>Run</strong> once to authorize Gmail access.
                </li>
                <li>
                  Click <strong>Triggers</strong> (clock icon) → Add Trigger.
                </li>
                <li>
                  Set: <strong>checkInbox</strong> · Time-driven · Every 5
                  minutes → Save.
                </li>
              </ol>
            </div>

            {/* ── Copy Script ── */}
            <div className="rounded-lg bg-muted p-4 space-y-3">
              <h4 className="font-medium text-sm">Google Apps Script</h4>
              <Button
                type="button"
                variant="outline"
                disabled={!watchedInboxAddress}
                onClick={handleCopyScript}
              >
                <CopyIcon className="size-4 mr-2" />
                Copy Google Apps Script
              </Button>
              <p className="text-xs text-muted-foreground">
                {watchedInboxAddress
                  ? "Script includes your inbox address and endpoint URL."
                  : "Select a credential above to enable the script copy."}
              </p>
            </div>

            {/* ── Available Variables ── */}
            <div className="rounded-lg bg-muted p-4 space-y-2">
              <h4 className="font-medium text-sm">Available Variables</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>
                  <code className="bg-background px-1 py-0.5 rounded">
                    {"{{emailTriggerData.from}}"}
                  </code>{" "}
                  — Sender email address
                </li>
                <li>
                  <code className="bg-background px-1 py-0.5 rounded">
                    {"{{emailTriggerData.subject}}"}
                  </code>{" "}
                  — Email subject
                </li>
                <li>
                  <code className="bg-background px-1 py-0.5 rounded">
                    {"{{emailTriggerData.body}}"}
                  </code>{" "}
                  — Plain text body
                </li>
              </ul>
            </div>

            <DialogFooter>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
