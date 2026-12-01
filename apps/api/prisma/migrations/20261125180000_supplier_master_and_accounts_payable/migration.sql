-- CreateEnum: SupplierStatus
DO $$ BEGIN
  CREATE TYPE "SupplierStatus" AS ENUM ('ACTIVE', 'INACTIVE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: SupplierInvoiceStatus
DO $$ BEGIN
  CREATE TYPE "SupplierInvoiceStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: SupplierPaymentMethod
DO $$ BEGIN
  CREATE TYPE "SupplierPaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CHEQUE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum: SupplierPaymentStatus
DO $$ BEGIN
  CREATE TYPE "SupplierPaymentStatus" AS ENUM ('CONFIRMED', 'PENDING_CLEARANCE', 'BOUNCED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create Sequences for monotonic business references
CREATE SEQUENCE IF NOT EXISTS supplier_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS supplier_invoice_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS supplier_payment_code_seq START WITH 1 INCREMENT BY 1;

-- CreateTable: suppliers
CREATE TABLE IF NOT EXISTS "suppliers" (
    "id" TEXT NOT NULL,
    "supplier_code" TEXT NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "contact_person" VARCHAR(100),
    "phone" VARCHAR(30) NOT NULL,
    "email" VARCHAR(120),
    "address" TEXT,
    "tax_number" VARCHAR(50),
    "credit_period_days" INTEGER NOT NULL DEFAULT 30,
    "credit_limit" DECIMAL(12,2),
    "bank_name" VARCHAR(100),
    "bank_branch" VARCHAR(100),
    "account_number" VARCHAR(50),
    "account_name" VARCHAR(100),
    "status" "SupplierStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable: supplier_invoices
CREATE TABLE IF NOT EXISTS "supplier_invoices" (
    "id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "invoice_number" VARCHAR(100) NOT NULL,
    "reference_code" TEXT NOT NULL,
    "invoice_date" DATE NOT NULL,
    "due_date" DATE NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "paid_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "outstanding_amount" DECIMAL(12,2) NOT NULL,
    "status" "SupplierInvoiceStatus" NOT NULL DEFAULT 'UNPAID',
    "notes" TEXT,
    "cancellation_reason" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancelled_by_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable: supplier_payments
CREATE TABLE IF NOT EXISTS "supplier_payments" (
    "id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "payment_code" TEXT NOT NULL,
    "payment_date" TIMESTAMPTZ(6) NOT NULL,
    "payment_method" "SupplierPaymentMethod" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "SupplierPaymentStatus" NOT NULL DEFAULT 'CONFIRMED',
    "reference_number" VARCHAR(100),
    "bank_account_id" TEXT,
    "cash_drawer_session_id" TEXT,
    "cash_drawer_movement_id" TEXT,
    "cheque_number" VARCHAR(50),
    "cheque_bank_name" VARCHAR(100),
    "cheque_due_date" DATE,
    "cleared_at" TIMESTAMP(3),
    "cleared_by_id" TEXT,
    "bounced_at" TIMESTAMP(3),
    "bounced_by_id" TEXT,
    "bounce_reason" TEXT,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable: supplier_payment_allocations
CREATE TABLE IF NOT EXISTS "supplier_payment_allocations" (
    "id" TEXT NOT NULL,
    "payment_id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "allocated_amount" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateIndexes for suppliers
CREATE UNIQUE INDEX IF NOT EXISTS "suppliers_supplier_code_key" ON "suppliers"("supplier_code");
CREATE INDEX IF NOT EXISTS "suppliers_status_idx" ON "suppliers"("status");
CREATE INDEX IF NOT EXISTS "suppliers_name_idx" ON "suppliers"("name");

-- CreateIndexes for supplier_invoices
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_invoices_reference_code_key" ON "supplier_invoices"("reference_code");
CREATE INDEX IF NOT EXISTS "supplier_invoices_supplier_id_idx" ON "supplier_invoices"("supplier_id");
CREATE INDEX IF NOT EXISTS "supplier_invoices_status_idx" ON "supplier_invoices"("status");
CREATE INDEX IF NOT EXISTS "supplier_invoices_due_date_idx" ON "supplier_invoices"("due_date");
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_invoices_supplier_id_invoice_number_key" ON "supplier_invoices"("supplier_id", "invoice_number");

-- CreateIndexes for supplier_payments
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_payments_payment_code_key" ON "supplier_payments"("payment_code");
CREATE INDEX IF NOT EXISTS "supplier_payments_supplier_id_idx" ON "supplier_payments"("supplier_id");
CREATE INDEX IF NOT EXISTS "supplier_payments_status_idx" ON "supplier_payments"("status");
CREATE INDEX IF NOT EXISTS "supplier_payments_payment_date_idx" ON "supplier_payments"("payment_date");

-- CreateIndexes for supplier_payment_allocations
CREATE INDEX IF NOT EXISTS "supplier_payment_allocations_invoice_id_idx" ON "supplier_payment_allocations"("invoice_id");
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_payment_allocations_payment_id_invoice_id_key" ON "supplier_payment_allocations"("payment_id", "invoice_id");

-- Foreign Keys
DO $$ BEGIN
  ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_cancelled_by_id_fkey" FOREIGN KEY ("cancelled_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_cash_drawer_session_id_fkey" FOREIGN KEY ("cash_drawer_session_id") REFERENCES "cash_drawer_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_cash_drawer_movement_id_fkey" FOREIGN KEY ("cash_drawer_movement_id") REFERENCES "cash_drawer_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_cleared_by_id_fkey" FOREIGN KEY ("cleared_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payments" ADD CONSTRAINT "supplier_payments_bounced_by_id_fkey" FOREIGN KEY ("bounced_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payment_allocations" ADD CONSTRAINT "supplier_payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "supplier_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_payment_allocations" ADD CONSTRAINT "supplier_payment_allocations_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "supplier_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
