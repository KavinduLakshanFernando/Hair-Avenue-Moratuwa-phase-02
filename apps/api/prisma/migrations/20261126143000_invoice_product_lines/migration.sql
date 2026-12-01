-- Combined POS: retail product lines on salon invoices (SKU quantity sales)

CREATE TABLE "invoice_product_lines" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "product_sku" TEXT NOT NULL,
    "product_name" TEXT NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "line_total" DECIMAL(12,2) NOT NULL,
    "sequence_order" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_product_lines_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "invoice_product_lines_invoice_id_idx" ON "invoice_product_lines"("invoice_id");
CREATE INDEX "invoice_product_lines_product_id_idx" ON "invoice_product_lines"("product_id");

ALTER TABLE "invoice_product_lines" ADD CONSTRAINT "invoice_product_lines_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoice_product_lines" ADD CONSTRAINT "invoice_product_lines_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;