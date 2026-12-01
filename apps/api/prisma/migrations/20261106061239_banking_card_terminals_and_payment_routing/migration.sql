-- CreateTable
CREATE TABLE "bank_accounts" (
    "id" TEXT NOT NULL,
    "account_alias" TEXT NOT NULL,
    "bank_name" TEXT NOT NULL,
    "account_holder_name" TEXT NOT NULL,
    "account_number" TEXT NOT NULL,
    "branch" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'LKR',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bank_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "card_terminals" (
    "id" TEXT NOT NULL,
    "terminal_code" TEXT NOT NULL,
    "terminal_name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT,
    "serial_number" TEXT,
    "tid" TEXT,
    "settlement_bank_account_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "card_terminals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "section_bank_account_assignments" (
    "id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "bank_account_id" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_bank_account_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "section_card_terminal_assignments" (
    "id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "card_terminal_id" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "section_card_terminal_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retail_payment_routing_settings" (
    "id" TEXT NOT NULL,
    "parent_section_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "retail_payment_routing_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retail_payment_routing_history" (
    "id" TEXT NOT NULL,
    "previous_parent_section_id" TEXT,
    "new_parent_section_id" TEXT NOT NULL,
    "reason" TEXT,
    "changed_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retail_payment_routing_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bank_accounts_bank_name_idx" ON "bank_accounts"("bank_name");

-- CreateIndex
CREATE INDEX "bank_accounts_is_active_idx" ON "bank_accounts"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "card_terminals_terminal_code_key" ON "card_terminals"("terminal_code");

-- CreateIndex
CREATE INDEX "card_terminals_is_active_idx" ON "card_terminals"("is_active");

-- CreateIndex
CREATE INDEX "card_terminals_provider_idx" ON "card_terminals"("provider");

-- CreateIndex
CREATE INDEX "section_bank_account_assignments_section_id_idx" ON "section_bank_account_assignments"("section_id");

-- CreateIndex
CREATE INDEX "section_bank_account_assignments_bank_account_id_idx" ON "section_bank_account_assignments"("bank_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "section_bank_account_assignments_section_id_bank_account_id_key" ON "section_bank_account_assignments"("section_id", "bank_account_id");

-- CreateIndex
CREATE INDEX "section_card_terminal_assignments_section_id_idx" ON "section_card_terminal_assignments"("section_id");

-- CreateIndex
CREATE INDEX "section_card_terminal_assignments_card_terminal_id_idx" ON "section_card_terminal_assignments"("card_terminal_id");

-- CreateIndex
CREATE UNIQUE INDEX "section_card_terminal_assignments_section_id_card_terminal__key" ON "section_card_terminal_assignments"("section_id", "card_terminal_id");

-- CreateIndex
CREATE INDEX "retail_payment_routing_history_created_at_idx" ON "retail_payment_routing_history"("created_at");

-- AddForeignKey
ALTER TABLE "card_terminals" ADD CONSTRAINT "card_terminals_settlement_bank_account_id_fkey" FOREIGN KEY ("settlement_bank_account_id") REFERENCES "bank_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_bank_account_assignments" ADD CONSTRAINT "section_bank_account_assignments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_bank_account_assignments" ADD CONSTRAINT "section_bank_account_assignments_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_card_terminal_assignments" ADD CONSTRAINT "section_card_terminal_assignments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "section_card_terminal_assignments" ADD CONSTRAINT "section_card_terminal_assignments_card_terminal_id_fkey" FOREIGN KEY ("card_terminal_id") REFERENCES "card_terminals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retail_payment_routing_settings" ADD CONSTRAINT "retail_payment_routing_settings_parent_section_id_fkey" FOREIGN KEY ("parent_section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retail_payment_routing_history" ADD CONSTRAINT "retail_payment_routing_history_previous_parent_section_id_fkey" FOREIGN KEY ("previous_parent_section_id") REFERENCES "sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retail_payment_routing_history" ADD CONSTRAINT "retail_payment_routing_history_new_parent_section_id_fkey" FOREIGN KEY ("new_parent_section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
