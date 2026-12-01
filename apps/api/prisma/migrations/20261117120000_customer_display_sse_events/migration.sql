-- CreateEnum
CREATE TYPE "CustomerDisplayEventStatus" AS ENUM ('PENDING', 'DELIVERED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "CustomerDisplayEventType" AS ENUM ('CUSTOMER_IDENTIFIED', 'CUSTOMER_REGISTERED');

-- CreateTable
CREATE TABLE "customer_display_counter_events" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "device_id" TEXT NOT NULL,
    "counter_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL DEFAULT 'MAIN',
    "event_type" "CustomerDisplayEventType" NOT NULL,
    "customer_id" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "CustomerDisplayEventStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "delivered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_display_counter_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customer_display_counter_events_event_id_key" ON "customer_display_counter_events"("event_id");

-- CreateIndex
CREATE INDEX "customer_display_counter_events_counter_id_branch_id_status_cre_idx" ON "customer_display_counter_events"("counter_id", "branch_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "customer_display_counter_events_device_id_created_at_idx" ON "customer_display_counter_events"("device_id", "created_at");

-- AddForeignKey
ALTER TABLE "customer_display_counter_events" ADD CONSTRAINT "customer_display_counter_events_device_id_fkey" FOREIGN KEY ("device_id") REFERENCES "customer_display_devices"("id") ON DELETE CASCADE ON UPDATE CASCADE;