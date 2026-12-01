-- AlterTable
ALTER TABLE "vouchers"
  ADD COLUMN IF NOT EXISTS "recipient_name" TEXT,
  ADD COLUMN IF NOT EXISTS "recipient_phone" TEXT;
