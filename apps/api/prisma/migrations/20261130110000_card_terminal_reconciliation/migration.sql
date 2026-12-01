-- CreateEnum
CREATE TYPE "CardTerminalReconciliationStatus" AS ENUM ('PENDING', 'MATCHED', 'MISMATCH', 'UNDER_REVIEW', 'RESOLVED');

-- CreateTable
CREATE TABLE "card_terminal_reconciliations" (
    "id" TEXT NOT NULL,
    "card_terminal_id" TEXT NOT NULL,
    "settlement_bank_account_id" TEXT,
    "cash_drawer_session_id" TEXT,
    "business_date" DATE NOT NULL,
    "settlement_batch_id" TEXT,
    "settlement_period_start" TIMESTAMP(3),
    "settlement_period_end" TIMESTAMP(3),
    "system_gross_amount" DECIMAL(12,2) NOT NULL,
    "system_refund_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "system_net_amount" DECIMAL(12,2) NOT NULL,
    "system_transaction_count" INTEGER NOT NULL,
    "machine_batch_amount" DECIMAL(12,2),
    "machine_transaction_count" INTEGER,
    "difference_amount" DECIMAL(12,2) NOT NULL,
    "status" "CardTerminalReconciliationStatus" NOT NULL DEFAULT 'PENDING',
    "evidence_ref" TEXT,
    "notes" TEXT,
    "entered_by_id" TEXT NOT NULL,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "review_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "card_terminal_reconciliations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "card_terminal_reconciliations_card_terminal_id_business_date_idx" ON "card_terminal_reconciliations"("card_terminal_id", "business_date");

-- CreateIndex
CREATE INDEX "card_terminal_reconciliations_cash_drawer_session_id_idx" ON "card_terminal_reconciliations"("cash_drawer_session_id");

-- CreateIndex
CREATE INDEX "card_terminal_reconciliations_status_idx" ON "card_terminal_reconciliations"("status");

-- AddForeignKey
ALTER TABLE "card_terminal_reconciliations" ADD CONSTRAINT "card_terminal_reconciliations_card_terminal_id_fkey" FOREIGN KEY ("card_terminal_id") REFERENCES "card_terminals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_terminal_reconciliations" ADD CONSTRAINT "card_terminal_reconciliations_settlement_bank_account_id_fkey" FOREIGN KEY ("settlement_bank_account_id") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_terminal_reconciliations" ADD CONSTRAINT "card_terminal_reconciliations_cash_drawer_session_id_fkey" FOREIGN KEY ("cash_drawer_session_id") REFERENCES "cash_drawer_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_terminal_reconciliations" ADD CONSTRAINT "card_terminal_reconciliations_entered_by_id_fkey" FOREIGN KEY ("entered_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "card_terminal_reconciliations" ADD CONSTRAINT "card_terminal_reconciliations_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;