-- CreateEnum: GrnStatus
DO $$ BEGIN
  CREATE TYPE "GrnStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create Sequence for monotonic GRN business reference
CREATE SEQUENCE IF NOT EXISTS grn_number_seq START WITH 1 INCREMENT BY 1;

-- CreateTable: goods_received_notes
CREATE TABLE IF NOT EXISTS "goods_received_notes" (
    "id" TEXT NOT NULL,
    "grn_number" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "supplier_invoice_number" VARCHAR(100),
    "received_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "status" "GrnStatus" NOT NULL DEFAULT 'DRAFT',
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "total_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "idempotency_key" TEXT,
    "created_by_id" TEXT NOT NULL,
    "confirmed_by_id" TEXT,
    "confirmed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goods_received_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable: grn_items
CREATE TABLE IF NOT EXISTS "grn_items" (
    "id" TEXT NOT NULL,
    "grn_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "inventory_type" "InventoryType" NOT NULL DEFAULT 'RETAIL',
    "quantity_received" INTEGER NOT NULL,
    "unit_cost" DECIMAL(12,2) NOT NULL,
    "total_cost" DECIMAL(12,2) NOT NULL,
    "batch_code" VARCHAR(50),
    "expiry_date" DATE,
    "notes" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grn_items_pkey" PRIMARY KEY ("id")
);

-- AlterTable: retail_inventory_units
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "grn_id" TEXT;
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "grn_item_id" TEXT;

-- AlterTable: inventory_movements
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "grn_id" TEXT;

-- AlterTable: supplier_invoices
ALTER TABLE "supplier_invoices" ADD COLUMN IF NOT EXISTS "grn_id" TEXT;

-- Unique Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "goods_received_notes_grn_number_key" ON "goods_received_notes"("grn_number");
CREATE UNIQUE INDEX IF NOT EXISTS "goods_received_notes_idempotency_key_key" ON "goods_received_notes"("idempotency_key");

-- Performance Indexes
CREATE INDEX IF NOT EXISTS "goods_received_notes_supplier_id_idx" ON "goods_received_notes"("supplier_id");
CREATE INDEX IF NOT EXISTS "goods_received_notes_status_received_date_idx" ON "goods_received_notes"("status", "received_date");

CREATE INDEX IF NOT EXISTS "grn_items_grn_id_idx" ON "grn_items"("grn_id");
CREATE INDEX IF NOT EXISTS "grn_items_product_id_idx" ON "grn_items"("product_id");

CREATE INDEX IF NOT EXISTS "retail_inventory_units_grn_id_idx" ON "retail_inventory_units"("grn_id");
CREATE INDEX IF NOT EXISTS "retail_inventory_units_grn_item_id_idx" ON "retail_inventory_units"("grn_item_id");

CREATE INDEX IF NOT EXISTS "inventory_movements_grn_id_idx" ON "inventory_movements"("grn_id");

CREATE INDEX IF NOT EXISTS "supplier_invoices_grn_id_idx" ON "supplier_invoices"("grn_id");

-- Foreign Key Constraints
DO $$ BEGIN
  ALTER TABLE "goods_received_notes" ADD CONSTRAINT "goods_received_notes_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "goods_received_notes" ADD CONSTRAINT "goods_received_notes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "goods_received_notes" ADD CONSTRAINT "goods_received_notes_confirmed_by_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "grn_items" ADD CONSTRAINT "grn_items_grn_id_fkey" FOREIGN KEY ("grn_id") REFERENCES "goods_received_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "grn_items" ADD CONSTRAINT "grn_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_grn_id_fkey" FOREIGN KEY ("grn_id") REFERENCES "goods_received_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_grn_item_id_fkey" FOREIGN KEY ("grn_item_id") REFERENCES "grn_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_grn_id_fkey" FOREIGN KEY ("grn_id") REFERENCES "goods_received_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "supplier_invoices" ADD CONSTRAINT "supplier_invoices_grn_id_fkey" FOREIGN KEY ("grn_id") REFERENCES "goods_received_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
