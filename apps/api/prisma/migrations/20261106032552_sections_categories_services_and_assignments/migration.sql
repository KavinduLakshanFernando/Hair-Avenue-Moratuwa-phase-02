-- AlterTable
ALTER TABLE "employee_designations" ADD COLUMN "can_perform_services" BOOLEAN NOT NULL DEFAULT false;

-- Update existing Hairdresser designations to have can_perform_services = true
UPDATE "employee_designations"
SET "can_perform_services" = true
WHERE "name" ILIKE '%hairdresser%';

-- CreateTable
CREATE TABLE "sections" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex for sections code
CREATE UNIQUE INDEX "sections_code_key" ON "sections"("code");

-- Seed Canonical Sections
INSERT INTO "sections" ("id", "code", "name", "description", "is_system", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid()::text, 'GENTS', 'Gents Section', 'Men''s hair, beard, grooming and barber services', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'LADIES', 'Ladies Section', 'Women''s hair styling, treatments and beauty services', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'WEDDINGS', 'Weddings Section', 'Bridal dressing, wedding packages and event styling', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'RETAIL', 'Retail Section', 'Salon retail hair care and cosmetic products catalog and sales', true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

-- CreateTable
CREATE TABLE "employee_section_assignments" (
    "id" TEXT NOT NULL,
    "employee_id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by_id" TEXT,

    CONSTRAINT "employee_section_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "employee_section_assignments_employee_id_idx" ON "employee_section_assignments"("employee_id");
CREATE INDEX "employee_section_assignments_section_id_idx" ON "employee_section_assignments"("section_id");
CREATE UNIQUE INDEX "employee_section_assignments_employee_id_section_id_key" ON "employee_section_assignments"("employee_id", "section_id");

-- Migrate existing employee assigned_sections array into employee_section_assignments
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'employees' AND column_name = 'assigned_sections'
  ) THEN
    INSERT INTO "employee_section_assignments" ("id", "employee_id", "section_id", "assigned_at")
    SELECT 
      gen_random_uuid()::text,
      e."id",
      s."id",
      CURRENT_TIMESTAMP
    FROM "employees" e,
         unnest(e."assigned_sections") AS sec_code
    JOIN "sections" s ON UPPER(s."code") = UPPER(sec_code)
    ON CONFLICT ("employee_id", "section_id") DO NOTHING;
  END IF;
END $$;

-- Drop temporary assigned_sections column now that migration is complete
ALTER TABLE "employees" DROP COLUMN "assigned_sections";

-- CreateTable
CREATE TABLE "service_categories" (
    "id" TEXT NOT NULL,
    "section_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "services" (
    "id" TEXT NOT NULL,
    "service_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "duration_minutes" INTEGER,
    "section_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_categories_section_id_idx" ON "service_categories"("section_id");
CREATE INDEX "service_categories_is_active_idx" ON "service_categories"("is_active");
CREATE UNIQUE INDEX "service_categories_section_id_name_key" ON "service_categories"("section_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "services_service_code_key" ON "services"("service_code");
CREATE INDEX "services_section_id_idx" ON "services"("section_id");
CREATE INDEX "services_category_id_idx" ON "services"("category_id");
CREATE INDEX "services_is_active_idx" ON "services"("is_active");

-- AddForeignKey
ALTER TABLE "employee_section_assignments" ADD CONSTRAINT "employee_section_assignments_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_section_assignments" ADD CONSTRAINT "employee_section_assignments_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_categories" ADD CONSTRAINT "service_categories_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "services" ADD CONSTRAINT "services_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
