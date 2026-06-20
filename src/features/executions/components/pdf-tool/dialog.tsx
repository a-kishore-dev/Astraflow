"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader, Upload } from "lucide-react";
import { useEffect, useState } from "react";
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
import { useCredentialsByType } from "@/features/credentials/hooks/use-credentials";
import { CredentialType } from "@/generated/prisma/enums";
import { useTRPC } from "@/trpc/client";

const formSchema = z.object({
  variableName: z
    .string()
    .min(1, { message: "Variable name is required" })
    .regex(/^[A-Za-z_$][A-Za-z0-9_$]*$/, {
      message:
        "Variable name must start with a letter or underscore and contain only letters, numbers, and underscores",
    }),
  documentId: z.string().min(1, "Document is required"),
  topK: z.number().min(1).max(10),
  embeddingProvider: z.enum(["gemini", "openai"]).default("gemini"),
  credentialId: z.string().min(1, "Credential is required"),
});

export type PdfToolFormValues = z.infer<typeof formSchema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: PdfToolFormValues) => void;
  defaultValues?: Partial<PdfToolFormValues>;
}

export const PdfToolDialog = ({
  open,
  onOpenChange,
  onSubmit,
  defaultValues = {},
}: Props) => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadEmbeddingProvider, setUploadEmbeddingProvider] = useState<
    "gemini" | "openai"
  >(defaultValues.embeddingProvider || "gemini");
  const { data: geminiCredentials } = useCredentialsByType(
    CredentialType.GEMINI,
  );
  const { data: openAiCredentials } = useCredentialsByType(
    CredentialType.OPENAI,
  );

  const trpc = useTRPC();
  const queryClient = useQueryClient();

  // Get list of documents for the user
  const {
    data: documents,
    isLoading: isLoadingDocs,
    error: documentsError,
  } = useQuery({
    ...trpc.pdfs.list.queryOptions(),
    enabled: open,
    retry: false,
  });

  // Upload PDF mutation
  const uploadMutation = useMutation(
    trpc.pdfs.upload.mutationOptions({
      onSuccess: () => {
        setPdfFile(null);
        setUploadTitle("");
        toast.success("PDF uploaded successfully");
        queryClient.invalidateQueries(trpc.pdfs.list.queryOptions());
      },
      onError: (error) => {
        toast.error(`Upload failed: ${error.message}`);
      },
    }),
  );

  const form = useForm<PdfToolFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      documentId: defaultValues.documentId || "",
      variableName: defaultValues.variableName || "pdfResult",
      topK: defaultValues.topK || 3,
      embeddingProvider: defaultValues.embeddingProvider || "gemini",
      credentialId: defaultValues.credentialId || "",
    },
  });

  useEffect(() => {
    if (open) {
      const provider = defaultValues.embeddingProvider || "gemini";
      setUploadEmbeddingProvider(provider);
      form.reset({
        documentId: defaultValues.documentId || "",
        variableName: defaultValues.variableName || "pdfResult",
        topK: defaultValues.topK || 3,
        embeddingProvider: provider,
        credentialId: defaultValues.credentialId || "",
      });
    }
  }, [open, defaultValues, form]);

  const uploadCredentials =
    uploadEmbeddingProvider === "gemini"
      ? geminiCredentials
      : openAiCredentials;
  const selectedProvider = form.watch("embeddingProvider");
  const selectedCredentials =
    selectedProvider === "gemini" ? geminiCredentials : openAiCredentials;

  const handleFormSubmit = (values: PdfToolFormValues) => {
    onSubmit(values);
    onOpenChange(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === "application/pdf") {
      setPdfFile(file);
    }
  };

  const handleUploadPdf = async () => {
    if (!pdfFile) return;
    if (!uploadTitle.trim()) {
      toast.error("Document name is required");
      return;
    }
    if (!uploadCredentials || uploadCredentials.length === 0) {
      alert(`No ${uploadEmbeddingProvider.toUpperCase()} credential available`);
      return;
    }

    const buffer = await pdfFile.arrayBuffer();
    const base64 = Buffer.from(buffer).toString("base64");

    uploadMutation.mutate({
      title: uploadTitle.trim(),
      filename: pdfFile.name,
      dataBase64: base64,
      credentialId: uploadCredentials[0].id,
      embeddingProvider: uploadEmbeddingProvider,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>PDF Tool Configuration</DialogTitle>
          <DialogDescription>
            Upload a PDF or select an existing document. When the agent uses
            this tool, it will retrieve relevant chunks based on the query.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-6"
            onSubmit={form.handleSubmit(handleFormSubmit)}
          >
            {/* PDF Upload Section */}
            <div className="border rounded-lg p-4 space-y-4 bg-muted/30">
              <h3 className="font-semibold text-sm">Upload New PDF</h3>
              <div className="space-y-4">
                <FormItem>
                  <FormLabel>Embedding Provider (for upload)</FormLabel>
                  <FormControl>
                    <Select
                      value={uploadEmbeddingProvider}
                      onValueChange={(value: "gemini" | "openai") => {
                        setUploadEmbeddingProvider(value);
                      }}
                      disabled={uploadMutation.isPending}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select provider" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gemini">Gemini</SelectItem>
                        <SelectItem value="openai">OpenAI</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>
                </FormItem>

                <FormItem>
                  <FormLabel>PDF File</FormLabel>
                  <FormControl>
                    <div className="flex items-center gap-2">
                      <Input
                        type="file"
                        accept=".pdf"
                        onChange={handleFileUpload}
                        disabled={uploadMutation.isPending}
                      />
                      {pdfFile && (
                        <span className="text-xs text-muted-foreground">
                          {pdfFile.name}
                        </span>
                      )}
                    </div>
                  </FormControl>
                </FormItem>

                <FormItem>
                  <FormLabel>Document Name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter unique document name"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      disabled={uploadMutation.isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Required and must be unique.
                  </FormDescription>
                </FormItem>

                <Button
                  type="button"
                  onClick={handleUploadPdf}
                  disabled={
                    !pdfFile || !uploadTitle.trim() || uploadMutation.isPending
                  }
                  className="w-full"
                >
                  {uploadMutation.isPending ? (
                    <>
                      <Loader className="w-4 h-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      Upload PDF
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Document Selection */}
            <FormField
              control={form.control}
              name="embeddingProvider"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Embedding Provider</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={(value: "gemini" | "openai") => {
                        field.onChange(value);
                        form.setValue("credentialId", "");
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select embedding provider" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gemini">Gemini</SelectItem>
                        <SelectItem value="openai">OpenAI</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormDescription>
                    Provider used for semantic retrieval. Defaults to Gemini.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="credentialId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>API Credential</FormLabel>
                  <FormControl>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={
                        !selectedCredentials || selectedCredentials.length === 0
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select credential" />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedCredentials?.map((credential) => (
                          <SelectItem key={credential.id} value={credential.id}>
                            {credential.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormDescription>
                    Select the {form.watch("embeddingProvider").toUpperCase()}{" "}
                    API key from credentials.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="documentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Select Document</FormLabel>
                  <FormControl>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      disabled={isLoadingDocs}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a document" />
                      </SelectTrigger>
                      <SelectContent>
                        {documents?.map((doc) => (
                          <SelectItem key={doc.id} value={doc.id}>
                            {doc.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormDescription>
                    Choose a previously uploaded PDF document.
                  </FormDescription>
                  {documentsError && (
                    <p className="text-sm text-destructive">
                      Could not load documents. Please sign in again.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Variable Name */}
            <FormField
              control={form.control}
              name="variableName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variable Name</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="pdfResult" />
                  </FormControl>
                  <FormDescription>
                    The context key where PDF chunks will be stored for the
                    agent.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Top K */}
            <FormField
              control={form.control}
              name="topK"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Top K Results</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="1"
                      max="10"
                      {...field}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                    />
                  </FormControl>
                  <FormDescription>
                    Number of relevant chunks to retrieve from the PDF.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Configuration</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
