-- CreateEnum
CREATE TYPE "PointChangeType" AS ENUM ('EARN', 'DEDUCT');

-- CreateEnum
CREATE TYPE "PointSourceType" AS ENUM ('ORDER', 'REVIEW', 'INVITE', 'REDEEM', 'MANUAL');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "pointsBalance" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PointsRecord" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" "PointChangeType" NOT NULL,
    "sourceType" "PointSourceType" NOT NULL,
    "sourceId" TEXT,
    "requestId" TEXT,
    "points" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "remark" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointsRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PointsRecord_userId_createdAt_idx" ON "PointsRecord"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PointsRecord_sourceType_sourceId_key" ON "PointsRecord"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "PointsRecord_requestId_key" ON "PointsRecord"("requestId");

-- AddForeignKey
ALTER TABLE "PointsRecord" ADD CONSTRAINT "PointsRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
