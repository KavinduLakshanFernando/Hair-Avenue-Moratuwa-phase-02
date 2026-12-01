-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "InventoryType" AS ENUM ('RETAIL', 'DAY_TO_DAY', 'COLOR_LAB');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable: products add stock allocation columns
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "retail_stock" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "day_to_day_stock" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "color_lab_stock" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing retail products stock
UPDATE "products" SET "retail_stock" = "current_stock" WHERE "retail_stock" = 0 AND "current_stock" > 0;

-- AlterTable: retail_inventory_units add inventory_type
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "inventory_type" "InventoryType" NOT NULL DEFAULT 'RETAIL';
CREATE INDEX IF NOT EXISTS "retail_inventory_units_product_id_inventory_type_lifecycle_idx" ON "retail_inventory_units"("product_id", "inventory_type", "lifecycle");

-- AlterTable: opening_stock_entries add inventory_type
ALTER TABLE "opening_stock_entries" ADD COLUMN IF NOT EXISTS "inventory_type" "InventoryType" NOT NULL DEFAULT 'RETAIL';
CREATE INDEX IF NOT EXISTS "opening_stock_entries_product_id_inventory_type_status_idx" ON "opening_stock_entries"("product_id", "inventory_type", "status");

-- AlterTable: inventory_movements add inventory_type
ALTER TABLE "inventory_movements" ADD COLUMN IF NOT EXISTS "inventory_type" "InventoryType";

-- AlterTable: quick_stock_receive_entries add inventory_type
ALTER TABLE "quick_stock_receive_entries" ADD COLUMN IF NOT EXISTS "inventory_type" "InventoryType" NOT NULL DEFAULT 'RETAIL';

