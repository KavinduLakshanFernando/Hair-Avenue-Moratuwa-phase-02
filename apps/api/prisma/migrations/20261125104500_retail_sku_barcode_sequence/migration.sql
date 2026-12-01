-- Central sequence for salon-assigned SKU barcodes (one barcode per product/SKU, not per physical unit).
CREATE SEQUENCE IF NOT EXISTS retail_product_barcode_seq START WITH 10001 INCREMENT BY 1;