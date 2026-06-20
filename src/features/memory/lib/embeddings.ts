import z from "zod";
import { CredentialType } from "@/generated/prisma/enums";

export const embeddingProviderSchema = z.enum(["gemini", "openai"]);
export type EmbeddingProvider = z.infer<typeof embeddingProviderSchema>;

export const cosineSimilarity = (a: number[], b: number[]) => {
  const dot = a.reduce((s, v, i) => s + v * (b[i] ?? 0), 0);
  const magA = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
  const magB = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  if (magA === 0 || magB === 0) return 0;
  return dot / (magA * magB);
};

export const openAiEmbeddings = async (apiKey: string, inputs: string[]) => {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model: "text-embedding-3-small", input: inputs }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`OpenAI embeddings error: ${res.status} ${t}`);
  }
  const data = await res.json();
  return data.data.map((d: any) => d.embedding as number[]);
};

export const geminiEmbeddings = async (apiKey: string, inputs: string[]) => {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: inputs.map((input) => ({
          model: "models/gemini-embedding-001",
          content: {
            parts: [{ text: input }],
          },
        })),
      }),
    },
  );

  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Gemini embeddings error: ${res.status} ${t}`);
  }

  const data = await res.json();
  return (data.embeddings || []).map(
    (item: any) => (item.values || []) as number[],
  );
};

export const getEmbeddings = async (
  provider: EmbeddingProvider,
  apiKey: string,
  inputs: string[],
) => {
  if (provider === "openai") {
    return openAiEmbeddings(apiKey, inputs);
  }

  return geminiEmbeddings(apiKey, inputs);
};

export const providerToCredentialType: Record<
  EmbeddingProvider,
  CredentialType
> = {
  openai: CredentialType.OPENAI,
  gemini: CredentialType.GEMINI,
};
