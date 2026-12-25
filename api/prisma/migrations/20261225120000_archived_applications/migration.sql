-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "archive_reason" TEXT,
ADD COLUMN     "archived_at" TIMESTAMPTZ;
