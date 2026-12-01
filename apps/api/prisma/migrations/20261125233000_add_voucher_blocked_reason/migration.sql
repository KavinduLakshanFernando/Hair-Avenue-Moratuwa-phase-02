-- AlterTable
ALTER TABLE "vouchers"
  ADD COLUMN IF NOT EXISTS "blocked_reason" TEXT;
