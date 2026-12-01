-- AlterTable
ALTER TABLE "employees" ALTER COLUMN "phone" DROP NOT NULL,
ALTER COLUMN "designation_id" DROP NOT NULL;

-- CreateSequence
CREATE SEQUENCE IF NOT EXISTS employee_code_seq START WITH 1 INCREMENT BY 1;
