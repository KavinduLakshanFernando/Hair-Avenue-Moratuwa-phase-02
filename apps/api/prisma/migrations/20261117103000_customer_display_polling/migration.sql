-- CreateEnum
CREATE TYPE "CustomerDisplayEntryStatus" AS ENUM ('PENDING', 'ACKNOWLEDGED', 'PROCESSED', 'REJECTED', 'EXPIRED');

-- CreateTable
CREATE TABLE "customer_display_devices" (
    "id" TEXT NOT NULL,
    "counter_id" TEXT NOT NULL,
    "counter_name" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "device_token_hash" TEXT NOT NULL,
    "device_label" TEXT,
    "paired_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "customer_display_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_display_pairing_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "counter_id" TEXT NOT NULL,
    "counter_name" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "operator_id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_display_pairing_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_display_phone_entries" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "counter_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "raw_phone_number" TEXT NOT NULL,
    "normalized_phone" TEXT,
    "status" "CustomerDisplayEntryStatus" NOT NULL DEFAULT 'PENDING',
    "result_status" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_display_phone_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_display_cashier_sessions" (
    "id" TEXT NOT NULL,
    "counter_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "operator_id" TEXT NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_display_cashier_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customer_display_devices_counter_id_key" ON "customer_display_devices"("counter_id");

-- CreateIndex
CREATE INDEX "customer_display_devices_branch_id_counter_id_idx" ON "customer_display_devices"("branch_id", "counter_id");

-- CreateIndex
CREATE UNIQUE INDEX "customer_display_pairing_codes_code_key" ON "customer_display_pairing_codes"("code");

-- CreateIndex
CREATE INDEX "customer_display_pairing_codes_counter_id_idx" ON "customer_display_pairing_codes"("counter_id");

-- CreateIndex
CREATE UNIQUE INDEX "customer_display_phone_entries_request_id_key" ON "customer_display_phone_entries"("request_id");

-- CreateIndex
CREATE INDEX "customer_display_phone_entries_counter_id_status_created_at_idx" ON "customer_display_phone_entries"("counter_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "customer_display_phone_entries_device_id_status_idx" ON "customer_display_phone_entries"("device_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "customer_display_cashier_sessions_counter_id_branch_id_key" ON "customer_display_cashier_sessions"("counter_id", "branch_id");

-- AddForeignKey
ALTER TABLE "customer_display_phone_entries" ADD CONSTRAINT "customer_display_phone_entries_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "customer_display_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;