-- AlterTable
ALTER TABLE "CanvaAsset" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "CanvaAsset_userId_deletedAt_idx" ON "CanvaAsset"("userId", "deletedAt");
