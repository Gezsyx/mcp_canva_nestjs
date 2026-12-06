/*
  Warnings:

  - You are about to drop the column `jobId` on the `DesignJob` table. All the data in the column will be lost.
  - You are about to drop the column `result` on the `DesignJob` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[canvaJobId]` on the table `DesignJob` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `canvaJobId` to the `DesignJob` table without a default value. This is not possible if the table is not empty.
  - Added the required column `prompt` to the `DesignJob` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "DesignJob_jobId_key";

-- DropIndex
DROP INDEX "DesignJob_status_idx";

-- DropIndex
DROP INDEX "DesignJob_userId_idx";

-- AlterTable
ALTER TABLE "DesignJob" DROP COLUMN "jobId",
DROP COLUMN "result",
ADD COLUMN     "canvaJobId" TEXT NOT NULL,
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "designResult" JSONB,
ADD COLUMN     "pollingWaitSeconds" INTEGER,
ADD COLUMN     "prompt" TEXT NOT NULL,
ALTER COLUMN "continuationToken" DROP NOT NULL,
ALTER COLUMN "nextPollAt" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "DesignJob_canvaJobId_key" ON "DesignJob"("canvaJobId");

-- CreateIndex
CREATE INDEX "DesignJob_userId_createdAt_idx" ON "DesignJob"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DesignJob_status_nextPollAt_idx" ON "DesignJob"("status", "nextPollAt");
