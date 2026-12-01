-- Gents/Ladies combined POS: billing context + internal clearing ledger
-- IDs are TEXT in this database (consistent with sections/invoices/payments).

ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "billing_section_id" TEXT;

DO $$ BEGIN
  CREATE TYPE "InterSectionClearingStatus" AS ENUM ('OPEN', 'REVERSED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "inter_section_payment_clearings" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "receiving_section_id" TEXT NOT NULL,
    "beneficiary_section_id" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "InterSectionClearingStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inter_section_payment_clearings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "inter_section_payment_clearings_invoice_id_idx" ON "inter_section_payment_clearings"("invoice_id");
CREATE INDEX IF NOT EXISTS "inter_section_payment_clearings_payment_id_idx" ON "inter_section_payment_clearings"("payment_id");
CREATE INDEX IF NOT EXISTS "inter_section_payment_clearings_beneficiary_section_id_idx" ON "inter_section_payment_clearings"("beneficiary_section_id");
CREATE INDEX IF NOT EXISTS "inter_section_payment_clearings_receiving_section_id_idx" ON "inter_section_payment_clearings"("receiving_section_id");
CREATE INDEX IF NOT EXISTS "invoices_billing_section_id_idx" ON "invoices"("billing_section_id");

DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_billing_section_id_fkey" FOREIGN KEY ("billing_section_id") REFERENCES "sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "inter_section_payment_clearings" ADD CONSTRAINT "inter_section_payment_clearings_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "inter_section_payment_clearings" ADD CONSTRAINT "inter_section_payment_clearings_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "inter_section_payment_clearings" ADD CONSTRAINT "inter_section_payment_clearings_receiving_section_id_fkey" FOREIGN KEY ("receiving_section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "inter_section_payment_clearings" ADD CONSTRAINT "inter_section_payment_clearings_beneficiary_section_id_fkey" FOREIGN KEY ("beneficiary_section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;