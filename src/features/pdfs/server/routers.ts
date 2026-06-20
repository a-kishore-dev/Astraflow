import pdfParse from "pdf-parse";
import z from "zod";
import {
  cosineSimilarity,
  type EmbeddingProvider,
  embeddingProviderSchema,
  getEmbeddings,
  providerToCredentialType,
} from "@/features/memory/lib/embeddings";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";

const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;

const chunkText = (text: string) => {
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    const chunk = text.slice(i, i + CHUNK_SIZE);
    chunks.push(chunk);
    i += CHUNK_SIZE - CHUNK_OVERLAP;
  }
  return chunks;
};

export const pdfsRouter = createTRPCRouter({
  upload: protectedProcedure
    .input(
      z.object({
        title: z.string().trim().min(1, "Document name is required"),
        filename: z.string().min(1),
        dataBase64: z.string().min(1),
        credentialId: z.string(),
        embeddingProvider: embeddingProviderSchema.default("gemini"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const {
        title,
        filename,
        dataBase64,
        credentialId,
        embeddingProvider = "gemini",
      } = input;
      const userId = ctx.auth.user.id;
      const normalizedTitle = title.trim();

      const existingDocument = await prisma.document.findFirst({
        where: {
          userId,
          title: {
            equals: normalizedTitle,
            mode: "insensitive",
          },
        },
      });

      if (existingDocument) {
        throw new Error("A PDF with this name already exists");
      }

      const credential = await prisma.credential.findFirst({
        where: { id: credentialId, userId },
      });

      if (!credential) throw new Error("Credential not found");
      if (credential.type !== providerToCredentialType[embeddingProvider]) {
        throw new Error(
          `${embeddingProvider.toUpperCase()} credential required for selected embedding provider`,
        );
      }

      const apiKey = decrypt(credential.value);

      const buffer = Buffer.from(dataBase64, "base64");
      const parsed = await pdfParse(buffer as Buffer);
      const text = parsed.text || "";

      const chunks = chunkText(text).map((t, idx) => ({ text: t, order: idx }));

      // create document
      const doc = await prisma.document.create({
        data: {
          userId,
          title: normalizedTitle,
          filename,
          metadata: {
            embeddingProvider,
            embeddingCredentialId: credentialId,
          },
        },
      });

      // embed chunks in batches
      const texts = chunks.map((c) => c.text);
      const embeddings = await getEmbeddings(embeddingProvider, apiKey, texts);

      // store chunks with embeddings
      for (let i = 0; i < chunks.length; i++) {
        await prisma.documentChunk.create({
          data: {
            documentId: doc.id,
            text: chunks[i].text,
            embedding: embeddings[i],
            order: chunks[i].order,
          },
        });
      }

      return { id: doc.id };
    }),

  query: protectedProcedure
    .input(
      z.object({
        documentId: z.string(),
        query: z.string(),
        topK: z.number().default(3),
        embeddingProvider: embeddingProviderSchema.default("gemini").optional(),
        credentialId: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { documentId, query, topK } = input;
      const userId = ctx.auth.user.id;

      const doc = await prisma.document.findUnique({
        where: { id: documentId },
      });
      if (!doc) throw new Error("Document not found");
      if (doc.userId !== userId) throw new Error("Unauthorized");

      const metadata = (doc.metadata || {}) as {
        embeddingProvider?: EmbeddingProvider;
        embeddingCredentialId?: string;
      };
      const embeddingProvider =
        input.embeddingProvider || metadata.embeddingProvider || "gemini";
      const selectedCredentialId =
        input.credentialId || metadata.embeddingCredentialId;

      const credential = selectedCredentialId
        ? await prisma.credential.findFirst({
            where: {
              id: selectedCredentialId,
              userId,
              type: providerToCredentialType[embeddingProvider],
            },
          })
        : await prisma.credential.findFirst({
            where: {
              userId,
              type: providerToCredentialType[embeddingProvider],
            },
            orderBy: { updatedAt: "desc" },
          });

      if (!credential) {
        throw new Error(
          `No ${embeddingProvider.toUpperCase()} credential found for embeddings`,
        );
      }
      if (credential.type !== providerToCredentialType[embeddingProvider]) {
        throw new Error(
          `${embeddingProvider.toUpperCase()} credential required for selected embedding provider`,
        );
      }

      const apiKey = decrypt(credential.value);

      const chunks = await prisma.documentChunk.findMany({
        where: { documentId },
      });
      const chunkEmbeddings = chunks.map((c) => c.embedding as number[]);

      const qEmbeddingArr = await getEmbeddings(embeddingProvider, apiKey, [
        query,
      ]);
      const qEmbedding = qEmbeddingArr[0];

      if (!qEmbedding) {
        throw new Error("Failed to generate query embedding");
      }

      const scored = chunks.map((c, idx) => ({
        id: c.id,
        text: c.text,
        score: cosineSimilarity(qEmbedding, chunkEmbeddings[idx] || []),
      }));

      scored.sort((a, b) => b.score - a.score);

      return scored.slice(0, topK);
    }),

  list: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.auth.user.id;
    const documents = await prisma.document.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, filename: true, createdAt: true },
    });
    return documents;
  }),
});
