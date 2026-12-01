-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'REJECTED';

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "bank_account_id" TEXT,
ADD COLUMN     "bank_rejection_reason" TEXT,
ADD COLUMN     "bank_transfer_date" TIMESTAMP(3),
ADD COLUMN     "bank_transfer_ref" TEXT,
ADD COLUMN     "bank_verified_account_checked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "bank_verified_at" TIMESTAMP(3),
ADD COLUMN     "bank_verified_by_id" TEXT;

-- CreateTable
CREATE TABLE "bank_transfer_evidences" (
    "id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_size" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "storage_path" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "uploaded_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_transfer_evidences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manager_approval_credentials" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "pin_hash" TEXT NOT NULL,
    "failed_pin_attempts" INTEGER NOT NULL DEFAULT 0,
    "pin_locked_until" TIMESTAMP(3),
    "last_pin_changed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "manager_approval_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bank_transfer_evidences_payment_id_key" ON "bank_transfer_evidences"("payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "manager_approval_credentials_user_id_key" ON "manager_approval_credentials"("user_id");

-- CreateIndex
CREATE INDEX "payments_bank_account_id_idx" ON "payments"("bank_account_id");

-- CreateIndex
CREATE INDEX "payments_bank_transfer_ref_idx" ON "payments"("bank_transfer_ref");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_bank_verified_by_id_fkey" FOREIGN KEY ("bank_verified_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_transfer_evidences" ADD CONSTRAINT "bank_transfer_evidences_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_transfer_evidences" ADD CONSTRAINT "bank_transfer_evidences_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "manager_approval_credentials" ADD CONSTRAINT "manager_approval_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
