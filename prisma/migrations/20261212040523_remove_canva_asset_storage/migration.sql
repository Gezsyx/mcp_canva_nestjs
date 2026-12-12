/*
  Warnings:

  - You are about to drop the `CanvaAsset` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "CanvaAsset" DROP CONSTRAINT "CanvaAsset_userId_fkey";

-- DropTable
DROP TABLE "CanvaAsset";
