-- Cash drawer session enhancements: opening policy fields, variance explanation, count events

CREATE TYPE "CashDrawerCountEventType" AS ENUM ('OPENING', 'MID_SESSION', 'CLOSING');

ALTER TABLE "cash_drawer_sessions"
  ADD COLUMN IF NOT EXISTS "expected_opening_cash" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "opening_variance_reason" TEXT,
  ADD COLUMN IF NOT EXISTS "opening_notes" TEXT,
  ADD COLUMN IF NOT EXISTS "variance_explanation" TEXT;

CREATE TABLE "cash_drawer_count_events" (
  "id" TEXT NOT NULL,
  "session_id" TEXT NOT NULL,
  "event_type" "CashDrawerCountEventType" NOT NULL,
  "counted_total" DECIMAL(12, 2) NOT NULL,
  "denomination_breakdown" JSONB,
  "notes" TEXT,
  "recorded_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cash_drawer_count_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cash_drawer_count_events_session_id_idx" ON "cash_drawer_count_events"("session_id");
CREATE INDEX "cash_drawer_count_events_created_at_idx" ON "cash_drawer_count_events"("created_at");

ALTER TABLE "cash_drawer_count_events"
  ADD CONSTRAINT "cash_drawer_count_events_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "cash_drawer_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "cash_drawer_count_events"
  ADD CONSTRAINT "cash_drawer_count_events_recorded_by_id_fkey"
  FOREIGN KEY ("recorded_by_id") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;