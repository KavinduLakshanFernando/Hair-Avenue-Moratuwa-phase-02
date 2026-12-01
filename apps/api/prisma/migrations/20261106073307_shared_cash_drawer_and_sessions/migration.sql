-- CreateEnum
CREATE TYPE "CashDrawerSessionStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "CashDrawerMovementType" AS ENUM ('CASH_IN', 'CASH_OUT', 'CASH_DROP');

-- CreateTable
CREATE TABLE "cash_drawers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_drawers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_drawer_sessions" (
    "id" TEXT NOT NULL,
    "session_number" TEXT NOT NULL,
    "drawer_id" TEXT NOT NULL,
    "status" "CashDrawerSessionStatus" NOT NULL DEFAULT 'OPEN',
    "opening_cash" DECIMAL(12,2) NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "opened_by_id" TEXT NOT NULL,
    "closed_at" TIMESTAMP(3),
    "closed_by_id" TEXT,
    "expected_closing_cash" DECIMAL(12,2),
    "actual_counted_cash" DECIMAL(12,2),
    "cash_variance" DECIMAL(12,2),
    "closing_notes" TEXT,
    "is_manager_override" BOOLEAN NOT NULL DEFAULT false,
    "override_manager_id" TEXT,
    "override_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_drawer_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_drawer_movements" (
    "id" TEXT NOT NULL,
    "movement_number" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "type" "CashDrawerMovementType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "signed_amount" DECIMAL(12,2) NOT NULL,
    "operator_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "reference" TEXT,
    "source_type" TEXT,
    "source_reference" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_drawer_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cash_drawers_code_key" ON "cash_drawers"("code");

-- CreateIndex
CREATE UNIQUE INDEX "cash_drawer_sessions_session_number_key" ON "cash_drawer_sessions"("session_number");

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_drawer_id_idx" ON "cash_drawer_sessions"("drawer_id");

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_status_idx" ON "cash_drawer_sessions"("status");

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_opened_by_id_idx" ON "cash_drawer_sessions"("opened_by_id");

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_opened_at_idx" ON "cash_drawer_sessions"("opened_at");

-- CreateIndex
CREATE UNIQUE INDEX "cash_drawer_movements_movement_number_key" ON "cash_drawer_movements"("movement_number");

-- CreateIndex
CREATE UNIQUE INDEX "cash_drawer_movements_idempotency_key_key" ON "cash_drawer_movements"("idempotency_key");

-- CreateIndex
CREATE INDEX "cash_drawer_movements_session_id_idx" ON "cash_drawer_movements"("session_id");

-- CreateIndex
CREATE INDEX "cash_drawer_movements_type_idx" ON "cash_drawer_movements"("type");

-- CreateIndex
CREATE INDEX "cash_drawer_movements_created_at_idx" ON "cash_drawer_movements"("created_at");

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_drawer_id_fkey" FOREIGN KEY ("drawer_id") REFERENCES "cash_drawers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_opened_by_id_fkey" FOREIGN KEY ("opened_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_closed_by_id_fkey" FOREIGN KEY ("closed_by_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_override_manager_id_fkey" FOREIGN KEY ("override_manager_id") REFERENCES "user_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_movements" ADD CONSTRAINT "cash_drawer_movements_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "cash_drawer_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_movements" ADD CONSTRAINT "cash_drawer_movements_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Create Sequences for atomic code generation
CREATE SEQUENCE IF NOT EXISTS "cash_drawer_session_number_seq" START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS "cash_drawer_movement_number_seq" START WITH 1 INCREMENT BY 1;

-- PostgreSQL Partial Unique Index: Strictly enforce at most ONE 'OPEN' session across the entire salon
CREATE UNIQUE INDEX "cash_drawer_sessions_single_active_idx" ON "cash_drawer_sessions" ("drawer_id") WHERE "status" = 'OPEN';

