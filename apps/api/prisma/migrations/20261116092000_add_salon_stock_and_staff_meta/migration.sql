-- CreateEnum
CREATE TYPE "ProductType" AS ENUM ('RETAIL', 'SALON_USE');

-- AlterEnum
ALTER TYPE "InventoryMovementType" ADD VALUE 'SALON_CONSUMPTION';

-- AlterTable
ALTER TABLE "employees" ADD COLUMN     "exit_date" TIMESTAMP(3),
ADD COLUMN     "member_no" INTEGER,
ADD COLUMN     "name_with_initials" TEXT,
ADD COLUMN     "nic" TEXT;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "color_code" TEXT,
ADD COLUMN     "is_color_shade" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "product_type" "ProductType" NOT NULL DEFAULT 'RETAIL';

-- CreateTable
CREATE TABLE "stock_consumptions" (
    "id" TEXT NOT NULL,
    "consumption_no" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT,
    "service_id" TEXT,
    "appointment_id" TEXT,
    "operator_id" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_consumptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stock_consumptions_consumption_no_key" ON "stock_consumptions"("consumption_no");

-- CreateIndex
CREATE INDEX "stock_consumptions_product_id_idx" ON "stock_consumptions"("product_id");

-- CreateIndex
CREATE INDEX "stock_consumptions_created_at_idx" ON "stock_consumptions"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "employees_member_no_key" ON "employees"("member_no");

-- CreateIndex
CREATE UNIQUE INDEX "employees_nic_key" ON "employees"("nic");

-- CreateIndex
CREATE INDEX "products_product_type_idx" ON "products"("product_type");

-- AddForeignKey
ALTER TABLE "stock_consumptions" ADD CONSTRAINT "stock_consumptions_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_consumptions" ADD CONSTRAINT "stock_consumptions_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

