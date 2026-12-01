-- AlterTable
ALTER TABLE "user_accounts" ADD COLUMN     "is_password_change_required" BOOLEAN NOT NULL DEFAULT false;
