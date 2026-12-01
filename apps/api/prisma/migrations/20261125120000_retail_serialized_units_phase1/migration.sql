-- Phase 1: Serialized retail units (D-029). Additive only.

CREATE TYPE "RetailUnitLifecycle" AS ENUM (
  'UNVERIFIED',
  'VERIFIED_AVAILABLE',
  'RESERVED',
  'QUARANTINED',
  'DAMAGED',
  'EXPIRED',
  'SOLD',
  'LOST',
  'CONSUMED',
  'WRITTEN_OFF',
  'TRANSFERRED_OUT'
);

CREATE TYPE "ProductSerializationMode" AS ENUM ('LEGACY_QTY', 'SERIALIZED');

CREATE SEQUENCE IF NOT EXISTS retail_unit_code_seq START WITH 1 INCREMENT BY 1;

ALTER TABLE "products" ADD COLUMN "serialization_mode" "ProductSerializationMode" NOT NULL DEFAULT 'LEGACY_QTY';

CREATE TABLE "retail_inventory_units" (
    "id" TEXT NOT NULL,
    "unit_code" TEXT NOT NULL,
    "unit_barcode" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "lifecycle" "RetailUnitLifecycle" NOT NULL DEFAULT 'UNVERIFIED',
    "purchase_cost_snapshot" DECIMAL(12,2),
    "expiry_date" DATE,
    "batch_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retail_inventory_units_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "retail_unit_status_history" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "from_lifecycle" "RetailUnitLifecycle",
    "to_lifecycle" "RetailUnitLifecycle" NOT NULL,
    "reason" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retail_unit_status_history_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "retail_inventory_units_unit_code_key" ON "retail_inventory_units"("unit_code");
CREATE UNIQUE INDEX "retail_inventory_units_unit_barcode_key" ON "retail_inventory_units"("unit_barcode");
CREATE INDEX "retail_inventory_units_product_id_lifecycle_idx" ON "retail_inventory_units"("product_id", "lifecycle");
CREATE INDEX "retail_inventory_units_lifecycle_idx" ON "retail_inventory_units"("lifecycle");
CREATE INDEX "retail_unit_status_history_unit_id_created_at_idx" ON "retail_unit_status_history"("unit_id", "created_at");

ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "retail_unit_status_history" ADD CONSTRAINT "retail_unit_status_history_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "retail_inventory_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "retail_unit_status_history" ADD CONSTRAINT "retail_unit_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;