-- Structured retail barcodes + brands + quick receive (D-029 addendum)

CREATE SEQUENCE IF NOT EXISTS product_category_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS retail_brand_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS retail_product_code_seq START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS quick_stock_receive_number_seq START WITH 1 INCREMENT BY 1;

CREATE TYPE "RetailUnitBarcodeFormat" AS ENUM ('HA_RU_LEGACY', 'STRUCTURED');
CREATE TYPE "QuickStockReceiveStatus" AS ENUM ('DRAFT', 'POSTED', 'CANCELLED');

ALTER TYPE "InventoryMovementType" ADD VALUE IF NOT EXISTS 'QUICK_STOCK_RECEIVE';

CREATE TABLE "retail_brands" (
    "id" TEXT NOT NULL,
    "brand_code" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "logo_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "retail_brands_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "retail_brands_brand_code_key" ON "retail_brands"("brand_code");
CREATE UNIQUE INDEX "retail_brands_name_key" ON "retail_brands"("name");
CREATE INDEX "retail_brands_is_active_idx" ON "retail_brands"("is_active");

ALTER TABLE "product_categories" ADD COLUMN IF NOT EXISTS "category_code" INTEGER;

-- Backfill category codes in creation order
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS rn FROM product_categories
)
UPDATE product_categories c SET category_code = ranked.rn FROM ranked WHERE c.id = ranked.id;
SELECT setval('product_category_code_seq', GREATEST(COALESCE((SELECT MAX(category_code) FROM product_categories), 0), 1));

ALTER TABLE "product_categories" ALTER COLUMN "category_code" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "product_categories_category_code_key" ON "product_categories"("category_code");

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "brand_id" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "retail_product_code" INTEGER;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "variant_name" TEXT;

-- Seed brands from distinct product.brand strings
INSERT INTO retail_brands (id, brand_code, name, description, is_active, created_at, updated_at)
SELECT gen_random_uuid()::text,
       ROW_NUMBER() OVER (ORDER BY MIN(created_at), LOWER(TRIM(brand)))::int,
       MIN(TRIM(brand)),
       NULL,
       true,
       NOW(),
       NOW()
FROM products
WHERE brand IS NOT NULL AND TRIM(brand) <> ''
GROUP BY LOWER(TRIM(brand));

UPDATE products p
SET brand_id = b.id
FROM retail_brands b
WHERE p.brand IS NOT NULL AND LOWER(TRIM(p.brand)) = LOWER(b.name);

SELECT setval('retail_brand_code_seq', GREATEST(COALESCE((SELECT MAX(brand_code) FROM retail_brands), 0), 1));

-- Default brand for products without brand text
INSERT INTO retail_brands (id, brand_code, name, description, is_active, created_at, updated_at)
SELECT gen_random_uuid()::text,
       COALESCE((SELECT MAX(brand_code) FROM retail_brands), 0) + 1,
       'Unspecified Brand',
       'Auto-created during structured barcode migration',
       true,
       NOW(),
       NOW()
WHERE NOT EXISTS (SELECT 1 FROM retail_brands WHERE name = 'Unspecified Brand');

UPDATE products SET brand_id = (SELECT id FROM retail_brands WHERE name = 'Unspecified Brand' LIMIT 1)
WHERE brand_id IS NULL AND product_type = 'RETAIL';

WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id) AS rn FROM products WHERE retail_product_code IS NULL
)
UPDATE products p SET retail_product_code = ranked.rn FROM ranked WHERE p.id = ranked.id;
SELECT setval('retail_product_code_seq', GREATEST(COALESCE((SELECT MAX(retail_product_code) FROM products), 0), 1));

CREATE UNIQUE INDEX IF NOT EXISTS "products_retail_product_code_key" ON "products"("retail_product_code");
ALTER TABLE "products" ADD CONSTRAINT "products_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "retail_brands"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "retail_brands" ADD CONSTRAINT "retail_brands_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "retail_brands" ADD CONSTRAINT "retail_brands_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "product_unit_sequences" (
    "product_id" TEXT NOT NULL,
    "last_sequence" BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT "product_unit_sequences_pkey" PRIMARY KEY ("product_id")
);

ALTER TABLE "product_unit_sequences" ADD CONSTRAINT "product_unit_sequences_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "unit_sequence" BIGINT;
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "barcode_format" "RetailUnitBarcodeFormat" NOT NULL DEFAULT 'STRUCTURED';
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "quick_receive_entry_id" TEXT;
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(3);
ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "verified_by_id" TEXT;

-- Backfill legacy units
WITH numbered AS (
  SELECT id,
         product_id,
         ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY created_at, unit_code) AS seq,
         unit_code
  FROM retail_inventory_units
)
UPDATE retail_inventory_units u
SET unit_sequence = numbered.seq,
    barcode_format = CASE WHEN u.unit_code ~ '^HA-RU-' THEN 'HA_RU_LEGACY'::"RetailUnitBarcodeFormat" ELSE 'STRUCTURED'::"RetailUnitBarcodeFormat" END
FROM numbered
WHERE u.id = numbered.id AND u.unit_sequence IS NULL;

UPDATE product_unit_sequences pus
SET last_sequence = sub.mx
FROM (
  SELECT product_id, COALESCE(MAX(unit_sequence), 0) AS mx FROM retail_inventory_units GROUP BY product_id
) sub
WHERE pus.product_id = sub.product_id;

INSERT INTO product_unit_sequences (product_id, last_sequence)
SELECT product_id, COALESCE(MAX(unit_sequence), 0)
FROM retail_inventory_units
GROUP BY product_id
ON CONFLICT (product_id) DO NOTHING;

ALTER TABLE "retail_inventory_units" ALTER COLUMN "unit_sequence" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "retail_inventory_units_product_id_unit_sequence_key" ON "retail_inventory_units"("product_id", "unit_sequence");

CREATE TABLE "quick_stock_receive_entries" (
    "id" TEXT NOT NULL,
    "receive_number" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "status" "QuickStockReceiveStatus" NOT NULL DEFAULT 'DRAFT',
    "quantity" INTEGER NOT NULL,
    "unit_cost" DECIMAL(12,2),
    "batch_code" TEXT,
    "expiry_date" DATE,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "received_date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "notes" TEXT,
    "idempotency_key" TEXT,
    "movement_id" TEXT,
    "created_by_id" TEXT NOT NULL,
    "posted_by_id" TEXT,
    "posted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "quick_stock_receive_entries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "quick_stock_receive_entries_receive_number_key" ON "quick_stock_receive_entries"("receive_number");
CREATE UNIQUE INDEX "quick_stock_receive_entries_idempotency_key_key" ON "quick_stock_receive_entries"("idempotency_key");
CREATE UNIQUE INDEX "quick_stock_receive_entries_movement_id_key" ON "quick_stock_receive_entries"("movement_id");
CREATE INDEX "quick_stock_receive_entries_product_id_status_idx" ON "quick_stock_receive_entries"("product_id", "status");
CREATE INDEX "quick_stock_receive_entries_status_created_at_idx" ON "quick_stock_receive_entries"("status", "created_at");

ALTER TABLE "quick_stock_receive_entries" ADD CONSTRAINT "quick_stock_receive_entries_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quick_stock_receive_entries" ADD CONSTRAINT "quick_stock_receive_entries_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "quick_stock_receive_entries" ADD CONSTRAINT "quick_stock_receive_entries_posted_by_id_fkey" FOREIGN KEY ("posted_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "quick_stock_receive_entries" ADD CONSTRAINT "quick_stock_receive_entries_movement_id_fkey" FOREIGN KEY ("movement_id") REFERENCES "inventory_movements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_quick_receive_entry_id_fkey" FOREIGN KEY ("quick_receive_entry_id") REFERENCES "quick_stock_receive_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "retail_inventory_units" ADD CONSTRAINT "retail_inventory_units_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;