-- CreateTable
CREATE TABLE "CanvaAsset" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CanvaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CanvaAsset_mediaId_key" ON "CanvaAsset"("mediaId");

-- CreateIndex
CREATE INDEX "CanvaAsset_userId_idx" ON "CanvaAsset"("userId");

-- AddForeignKey
ALTER TABLE "CanvaAsset" ADD CONSTRAINT "CanvaAsset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
