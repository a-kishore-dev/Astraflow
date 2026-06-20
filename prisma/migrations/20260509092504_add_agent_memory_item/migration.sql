-- AlterEnum
ALTER TYPE "CredentialType" ADD VALUE 'SERPER';

-- AlterEnum
ALTER TYPE "NodeType" ADD VALUE 'SERPER_TOOL';

-- CreateTable
CREATE TABLE "AgentMemoryItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workflowId" TEXT,
    "sessionKey" TEXT,
    "text" TEXT NOT NULL,
    "metadata" JSONB,
    "embedding" JSONB NOT NULL,
    "provider" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentMemoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgentMemoryItem_userId_idx" ON "AgentMemoryItem"("userId");

-- CreateIndex
CREATE INDEX "AgentMemoryItem_userId_workflowId_idx" ON "AgentMemoryItem"("userId", "workflowId");

-- CreateIndex
CREATE INDEX "AgentMemoryItem_userId_sessionKey_idx" ON "AgentMemoryItem"("userId", "sessionKey");

-- CreateIndex
CREATE INDEX "AgentMemoryItem_createdAt_idx" ON "AgentMemoryItem"("createdAt");

-- AddForeignKey
ALTER TABLE "AgentMemoryItem" ADD CONSTRAINT "AgentMemoryItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentMemoryItem" ADD CONSTRAINT "AgentMemoryItem_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow"("id") ON DELETE CASCADE ON UPDATE CASCADE;
