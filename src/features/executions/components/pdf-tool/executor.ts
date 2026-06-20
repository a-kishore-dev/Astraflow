import Handlebars from "handlebars";
import { NonRetriableError } from "inngest";
import type { NodeExecutor } from "@/features/executions/types";
import {
  cosineSimilarity,
  type EmbeddingProvider,
  getEmbeddings,
} from "@/features/memory/lib/embeddings";
import { CredentialType } from "@/generated/prisma/enums";
import { pdfToolChannel } from "@/inngest/channels/pdf-tool";
import prisma from "@/lib/db";
import { decrypt } from "@/lib/encryption";

type PdfToolNodeData = {
  documentId?: string;
  query?: string;
  variableName?: string;
  topK?: number;
  embeddingProvider?: EmbeddingProvider;
  credentialId?: string;
};

export const pdfToolExecutor: NodeExecutor<PdfToolNodeData> = async ({
  data,
  context,
  nodeId,
  userId,
  step,
  publish,
}) => {
  await publish(
    pdfToolChannel().status({
      nodeId,
      status: "loading",
    }),
  );

  if (!data.documentId) {
    await publish(
      pdfToolChannel().status({
        nodeId,
        status: "error",
      }),
    );
    throw new NonRetriableError("PDF Tool: documentId is required");
  }

  try {
    const result = await step.run(`pdf-tool-${nodeId}`, async () => {
      // Verify document exists and belongs to user
      const doc = await prisma.document.findUnique({
        where: { id: data.documentId },
      });

      if (!doc) {
        throw new NonRetriableError("PDF Tool: Document not found");
      }

      if (doc.userId !== userId) {
        throw new NonRetriableError("PDF Tool: Unauthorized");
      }

      // Get query text (handle templating if provided)
      let queryText = data.query || "";
      if (queryText) {
        queryText = Handlebars.compile(queryText)(context);
      }

      // If no query provided, return all chunks (useful for simple retrieval)
      if (!queryText) {
        const chunks = await prisma.documentChunk.findMany({
          where: { documentId: data.documentId },
          orderBy: { order: "asc" },
          take: data.topK || 3,
        });

        return {
          success: true,
          documentId: data.documentId,
          documentTitle: doc.title,
          chunks: chunks.map((c) => ({
            order: c.order,
            text: c.text,
          })),
          method: "all_chunks",
          completedAt: new Date().toISOString(),
        };
      }

      const metadata = (doc.metadata || {}) as {
        embeddingProvider?: EmbeddingProvider;
        embeddingCredentialId?: string;
      };
      const embeddingProvider =
        data.embeddingProvider || metadata.embeddingProvider || "gemini";
      const credentialType =
        embeddingProvider === "openai"
          ? CredentialType.OPENAI
          : CredentialType.GEMINI;

      const selectedCredentialId =
        data.credentialId || metadata.embeddingCredentialId;
      const credential = selectedCredentialId
        ? await prisma.credential.findFirst({
            where: {
              id: selectedCredentialId,
              userId,
              type: credentialType,
            },
          })
        : await prisma.credential.findFirst({
            where: {
              userId,
              type: credentialType,
            },
            orderBy: { updatedAt: "desc" },
          });

      if (!credential) {
        throw new NonRetriableError(
          `PDF Tool: No ${embeddingProvider.toUpperCase()} credential found`,
        );
      }

      const apiKey = decrypt(credential.value);
      const [queryEmbedding] = await getEmbeddings(embeddingProvider, apiKey, [
        queryText,
      ]);

      if (!queryEmbedding) {
        throw new NonRetriableError(
          "PDF Tool: Failed to generate query embedding",
        );
      }

      const allChunks = await prisma.documentChunk.findMany({
        where: { documentId: data.documentId },
      });

      const scored = allChunks.map((chunk) => ({
        text: chunk.text,
        score: cosineSimilarity(
          queryEmbedding,
          (chunk.embedding || []) as number[],
        ),
      }));
      scored.sort((a, b) => b.score - a.score);
      const chunks = scored.slice(0, data.topK || 3);

      return {
        success: true,
        documentId: data.documentId,
        documentTitle: doc.title,
        query: queryText,
        chunks: chunks.map((c) => ({
          text: c.text,
          score: c.score,
        })),
        method: "semantic_search",
        embeddingProvider,
        completedAt: new Date().toISOString(),
      };
    });

    await publish(
      pdfToolChannel().status({
        nodeId,
        status: "success",
      }),
    );

    const variableName = data.variableName || "pdfResult";
    return {
      ...context,
      [variableName]: result,
    };
  } catch (error) {
    await publish(
      pdfToolChannel().status({
        nodeId,
        status: "error",
      }),
    );

    throw error;
  }
};
