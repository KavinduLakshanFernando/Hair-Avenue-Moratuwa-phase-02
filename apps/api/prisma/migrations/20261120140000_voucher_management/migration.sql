-- CreateEnum
CREATE TYPE "VoucherType" AS ENUM ('PAID', 'FREE');

-- CreateEnum
CREATE TYPE "VoucherBenefitType" AS ENUM ('FIXED_AMOUNT', 'PERCENTAGE', 'SERVICE');

-- CreateEnum
CREATE TYPE "VoucherStatus" AS ENUM ('PENDING_PAYMENT', 'SCHEDULED', 'ACTIVE', 'REDEEMED', 'EXPIRED', 'CANCELLED', 'BLOCKED');

-- CreateEnum
CREATE TYPE "VoucherActivationMode" AS ENUM ('IMMEDIATE', 'SCHEDULED');

-- CreateEnum
CREATE TYPE "VoucherExpiryPolicy" AS ENUM ('EXACT_DURATION', 'END_OF_DAY');

-- CreateEnum
CREATE TYPE "VoucherSalePaymentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'REJECTED');

-- CreateSequence
CREATE SEQUENCE IF NOT EXISTS voucher_code_seq START WITH 1 INCREMENT BY 1;

-- CreateTable
CREATE TABLE "vouchers" (
    "id" TEXT NOT NULL,
    "voucher_code" TEXT NOT NULL,
    "type" "VoucherType" NOT NULL,
    "benefit_type" "VoucherBenefitType" NOT NULL,
    "face_value" DECIMAL(12,2),
    "percentage_value" DECIMAL(5,2),
    "service_id" TEXT,
    "status" "VoucherStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "activation_mode" "VoucherActivationMode" NOT NULL DEFAULT 'IMMEDIATE',
    "purchaser_customer_id" TEXT,
    "recipient_customer_id" TEXT,
    "issued_by_id" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valid_from" TIMESTAMP(3) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "issue_reason" TEXT,
    "cancellation_reason" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "cancelled_by_id" TEXT,
    "blocked_at" TIMESTAMP(3),
    "blocked_by_id" TEXT,
    "redeemed_at" TIMESTAMP(3),
    "redeemed_by_id" TEXT,
    "reissued_from_id" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vouchers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_eligible_sections" (
    "voucher_id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,

    CONSTRAINT "voucher_eligible_sections_pkey" PRIMARY KEY ("voucher_id","section_id")
);

-- CreateTable
CREATE TABLE "voucher_sales" (
    "id" TEXT NOT NULL,
    "voucher_id" TEXT NOT NULL,
    "face_value" DECIMAL(12,2) NOT NULL,
    "amount_received" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_sale_payments" (
    "id" TEXT NOT NULL,
    "voucher_sale_id" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "VoucherSalePaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "cash_tendered" DECIMAL(12,2),
    "change_returned" DECIMAL(12,2),
    "cash_drawer_session_id" TEXT,
    "cash_drawer_movement_id" TEXT,
    "card_terminal_id" TEXT,
    "card_auth_code" TEXT,
    "card_last4" TEXT,
    "terminal_txn_ref" TEXT,
    "bank_account_id" TEXT,
    "bank_transfer_ref" TEXT,
    "bank_verified_by_id" TEXT,
    "bank_verified_at" TIMESTAMP(3),
    "idempotency_key" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_sale_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_redemptions" (
    "id" TEXT NOT NULL,
    "voucher_id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "customer_id" TEXT,
    "applied_value" DECIMAL(12,2) NOT NULL,
    "complimentary_value" DECIMAL(12,2),
    "operator_id" TEXT NOT NULL,
    "payment_id" TEXT,
    "redeemed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversed_at" TIMESTAMP(3),
    "reversal_reason" TEXT,
    "reversed_by_id" TEXT,

    CONSTRAINT "voucher_redemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_audit_events" (
    "id" TEXT NOT NULL,
    "voucher_id" TEXT,
    "action" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "actor_id" TEXT,
    "details" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "voucher_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_policies" (
    "id" TEXT NOT NULL,
    "default_validity_days" INTEGER NOT NULL DEFAULT 90,
    "expiring_soon_days" INTEGER NOT NULL DEFAULT 7,
    "expiry_policy" "VoucherExpiryPolicy" NOT NULL DEFAULT 'EXACT_DURATION',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Colombo',
    "require_customer_verification" BOOLEAN NOT NULL DEFAULT true,
    "allow_promotion_stacking" BOOLEAN NOT NULL DEFAULT false,
    "paid_min_invoice_equals_face" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "voucher_policies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vouchers_voucher_code_key" ON "vouchers"("voucher_code");
CREATE UNIQUE INDEX "vouchers_idempotency_key_key" ON "vouchers"("idempotency_key");
CREATE INDEX "vouchers_voucher_code_idx" ON "vouchers"("voucher_code");
CREATE INDEX "vouchers_status_idx" ON "vouchers"("status");
CREATE INDEX "vouchers_type_idx" ON "vouchers"("type");
CREATE INDEX "vouchers_purchaser_customer_id_idx" ON "vouchers"("purchaser_customer_id");
CREATE INDEX "vouchers_recipient_customer_id_idx" ON "vouchers"("recipient_customer_id");
CREATE INDEX "vouchers_valid_from_idx" ON "vouchers"("valid_from");
CREATE INDEX "vouchers_expires_at_idx" ON "vouchers"("expires_at");
CREATE INDEX "vouchers_issued_at_idx" ON "vouchers"("issued_at");

-- CreateIndex
CREATE INDEX "voucher_sales_voucher_id_idx" ON "voucher_sales"("voucher_id");

-- CreateIndex
CREATE UNIQUE INDEX "voucher_sale_payments_idempotency_key_key" ON "voucher_sale_payments"("idempotency_key");
CREATE INDEX "voucher_sale_payments_voucher_sale_id_idx" ON "voucher_sale_payments"("voucher_sale_id");
CREATE INDEX "voucher_sale_payments_status_idx" ON "voucher_sale_payments"("status");
CREATE INDEX "voucher_sale_payments_method_idx" ON "voucher_sale_payments"("method");
CREATE INDEX "voucher_sale_payments_cash_drawer_session_id_idx" ON "voucher_sale_payments"("cash_drawer_session_id");

-- CreateIndex
CREATE INDEX "voucher_redemptions_voucher_id_idx" ON "voucher_redemptions"("voucher_id");
CREATE INDEX "voucher_redemptions_invoice_id_idx" ON "voucher_redemptions"("invoice_id");
CREATE INDEX "voucher_redemptions_section_id_idx" ON "voucher_redemptions"("section_id");
CREATE INDEX "voucher_redemptions_redeemed_at_idx" ON "voucher_redemptions"("redeemed_at");

-- CreateIndex
CREATE INDEX "voucher_audit_events_voucher_id_idx" ON "voucher_audit_events"("voucher_id");
CREATE INDEX "voucher_audit_events_action_idx" ON "voucher_audit_events"("action");
CREATE INDEX "voucher_audit_events_created_at_idx" ON "voucher_audit_events"("created_at");

-- AddForeignKey
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_purchaser_customer_id_fkey" FOREIGN KEY ("purchaser_customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_recipient_customer_id_fkey" FOREIGN KEY ("recipient_customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_redeemed_by_id_fkey" FOREIGN KEY ("redeemed_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_cancelled_by_id_fkey" FOREIGN KEY ("cancelled_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_blocked_by_id_fkey" FOREIGN KEY ("blocked_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vouchers" ADD CONSTRAINT "vouchers_reissued_from_id_fkey" FOREIGN KEY ("reissued_from_id") REFERENCES "vouchers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_eligible_sections" ADD CONSTRAINT "voucher_eligible_sections_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "vouchers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "voucher_eligible_sections" ADD CONSTRAINT "voucher_eligible_sections_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_sales" ADD CONSTRAINT "voucher_sales_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "vouchers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_voucher_sale_id_fkey" FOREIGN KEY ("voucher_sale_id") REFERENCES "voucher_sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_cash_drawer_session_id_fkey" FOREIGN KEY ("cash_drawer_session_id") REFERENCES "cash_drawer_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_cash_drawer_movement_id_fkey" FOREIGN KEY ("cash_drawer_movement_id") REFERENCES "cash_drawer_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_card_terminal_id_fkey" FOREIGN KEY ("card_terminal_id") REFERENCES "card_terminals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_sale_payments" ADD CONSTRAINT "voucher_sale_payments_bank_verified_by_id_fkey" FOREIGN KEY ("bank_verified_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "vouchers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_reversed_by_id_fkey" FOREIGN KEY ("reversed_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_audit_events" ADD CONSTRAINT "voucher_audit_events_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "vouchers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
