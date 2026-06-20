-- AlterEnum
ALTER TYPE "CredentialType" ADD VALUE 'SENTRY';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NodeType" ADD VALUE 'EMAIL';
ALTER TYPE "NodeType" ADD VALUE 'EMAIL_TRIGGER';
ALTER TYPE "NodeType" ADD VALUE 'TELEGRAM';
ALTER TYPE "NodeType" ADD VALUE 'TELEGRAM_TRIGGER';
ALTER TYPE "NodeType" ADD VALUE 'WHATSAPP';
ALTER TYPE "NodeType" ADD VALUE 'AIRBNB_TRIGGER';
ALTER TYPE "NodeType" ADD VALUE 'WEBHOOK_TRIGGER';
ALTER TYPE "NodeType" ADD VALUE 'DATABASE_QUERY';
ALTER TYPE "NodeType" ADD VALUE 'STRIPE_ADVANCED';
ALTER TYPE "NodeType" ADD VALUE 'AGENT_NODE';
ALTER TYPE "NodeType" ADD VALUE 'MEMORY_NODE';
