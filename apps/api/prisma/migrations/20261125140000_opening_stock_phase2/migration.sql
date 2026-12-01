-- Phase 2: Opening stock entries + legacy migration batches

CREATE TYPE "OpeningStockEntryStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');
CREATE TYPE "RetailStockMigrationStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');

ALTER TYPE "ProductSerializationMode" ADD VALUE IF NOT EXISTS 'MIGRATION_PREPARED';
ALTER TYPE "ProductSerializationMode" ADD VALUE IF NOT EXISTS 'SERIALIZED_PENDING_VERIFICATION';
ALTER TYPE "ProductSerializationMode" ADD VALUE IF NOT EXISTS 'SERIALIZED_ACTIVE';

CREATE SEQUENCE IF NOT EXISTS opening_stock_entry_number_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS retail_migration_batch_number_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE "opening_stock_entries" (
    "id" TEXT NOT NULL,
    "entry_number" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "status" "OpeningStockEntryStatus" NOT NULL DEFAULT 'DRAFT',
    "quantity" INTEGER NOT NULL,
    "unit_cost" DECIMAL(12,2),
    "batch_code" TEXT,
    "expiry_date" DATE,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "opening_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "notes" TEXT,
    "idempotency_key" TEXT,
    "movement_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "confirmed_by_id" TEXT,
    "confirmed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opening_stock_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "retail_stock_migration_batches" (
    "id" TEXT NOT NULL,
    "batch_number" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "status" "RetailStockMigrationStatus" NOT NULL DEFAULT 'DRAFT',
    "legacy_system_stock" INTEGER NOT NULL,
    "physical_count" INTEGER NOT NULL,
    "resolved_quantity" INTEGER NOT NULL,
    "cost_snapshot" DECIMAL(12,2),
    "notes" TEXT,
    "idempotency_key" TEXT,
    "movement_count_at_run" INTEGER NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "confirmed_by_id" TEXT,
    "confirmed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retail_stock_migration_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "retail_stock_migration_audit" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "diff" JSONB,
    "actor_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retail_stock_migration_audit_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "opening_stock_entry_id" TEXT;
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "migration_batch_id" TEXT;
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "branch_id" TEXT NOT NULL DEFAULT 'MAIN';

CREATE UNIQUE INDEX "opening_stock_entries_entry_number_key" ON "opening_stock_entries"("entry_number");
CREATE UNIQUE INDEX "opening_stock_entries_idempotency_key_key" ON "opening_stock_entries"("idempotency_key");
CREATE UNIQUE INDEX "opening_stock_entries_movement_id_key" ON "opening_stock_entries"("movement_id");
CREATE INDEX "opening_stock_entries_product_id_status_idx" ON "opening_stock_entries"("product_id", "status");

CREATE UNIQUE INDEX "retail_stock_migration_batches_batch_number_key" ON "retail_stock_migration_batches"("batch_number");
CREATE UNIQUE INDEX "retail_stock_migration_batches_idempotency_key_key" ON "retail_stock_migration_batches"("idempotency_key");
CREATE INDEX "retail_stock_migration_batches_product_id_status_idx" ON "retail_stock_migration_batches"("product_id", "status");

CREATE INDEX "retail_stock_migration_audit_batch_id_created_at_idx" ON "retail_stock_migration_audit"("batch_id", "created_at");

ALTER TABLE "opening_stock_entries" ADD CONSTRAINT "opening_stock_entries_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "opening_stock_entries" ADD CONSTRAINT "opening_stock_entries_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "opening_stock_entries" ADD CONSTRAINT "opening_stock_entries_confirmed_by_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "opening_stock_entries" ADD CONSTRAINT "opening_stock_entries_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "inventory_movements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "retail_stock_migration_batches" ADD CONSTRAINT "retail_stock_migration_batches_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "retail_stock_migration_batches" ADD CONSTRAINT "retail_stock_migration_batches_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "retail_stock_migration_batches" ADD CONSTRAINT "retail_stock_migration_batches_confirmed_by_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "retail_stock_migration_audit" ADD CONSTRAINT "retail_stock_migration_audit_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "retail_stock_migration_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "retail_stock_migration_audit" ADD CONSTRAINT "retail_stock_migration_audit_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_opening_stock_entry_id_fkey" FOREIGN KEY ("opening_stock_entry_id") REFERENCES "opening_stock_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_migration_batch_id_fkey" FOREIGN KEY ("migration_batch_id") REFERENCES "retail_stock_migration_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;