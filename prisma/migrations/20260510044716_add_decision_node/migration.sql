-- AlterEnum
ALTER TYPE "NodeType" ADD VALUE 'DECISION';

-- AlterTable
ALTER TABLE "Connection" ADD COLUMN     "sourceHandle" TEXT NOT NULL DEFAULT 'main';
