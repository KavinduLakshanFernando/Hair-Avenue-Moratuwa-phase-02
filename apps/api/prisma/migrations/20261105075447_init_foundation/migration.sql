-- CreateTable
CREATE TABLE "system_health_audits" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_health_audits_pkey" PRIMARY KEY ("id")
);
