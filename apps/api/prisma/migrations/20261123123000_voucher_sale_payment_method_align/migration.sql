-- voucher_sale_payments.method was created as ExpensePaymentMethod in some environments;
-- Prisma schema and invoice payments use PaymentMethod (CASH, CARD, BANK_TRANSFER).
ALTER TABLE "voucher_sale_payments"
  ALTER COLUMN "method" TYPE "PaymentMethod"
  USING ("method"::text::"PaymentMethod");