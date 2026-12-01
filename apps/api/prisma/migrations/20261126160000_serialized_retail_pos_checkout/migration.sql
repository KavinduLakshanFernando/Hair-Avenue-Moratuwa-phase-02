-- Serialized retail unit reservations + invoice line unit linkage

ALTER TABLE "retail_inventory_units" ADD COLUMN IF NOT EXISTS "reserved_invoice_id" TEXT;
CREATE INDEX IF NOT EXISTS "retail_inventory_units_reserved_invoice_id_idx" ON "retail_inventory_units"("reserved_invoice_id");

ALTER TABLE "invoice_product_lines" ADD COLUMN IF NOT EXISTS "retail_inventory_unit_id" TEXT;
ALTER TABLE "invoice_product_lines" ADD COLUMN IF NOT EXISTS "unit_barcode" TEXT;
ALTER TABLE "invoice_product_lines" ADD COLUMN IF NOT EXISTS "purchase_cost_snapshot" DECIMAL(12,2);

CREATE UNIQUE INDEX IF NOT EXISTS "invoice_product_lines_retail_inventory_unit_id_key" ON "invoice_product_lines"("retail_inventory_unit_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'retail_inventory_units_reserved_invoice_id_fkey'
  ) THEN
    ALTER TABLE "retail_inventory_units"
      ADD CONSTRAINT "retail_inventory_units_reserved_invoice_id_fkey"
      FOREIGN KEY ("reserved_invoice_id") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'invoice_product_lines_retail_inventory_unit_id_fkey'
  ) THEN
    ALTER TABLE "invoice_product_lines"
      ADD CONSTRAINT "invoice_product_lines_retail_inventory_unit_id_fkey"
      FOREIGN KEY ("retail_inventory_unit_id") REFERENCES "retail_inventory_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;