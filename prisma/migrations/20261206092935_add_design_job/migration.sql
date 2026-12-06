-- CreateTable
CREATE TABLE "DesignJob" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "continuationToken" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "specification" JSONB NOT NULL,
    "result" JSONB,
    "failure" JSONB,
    "nextPollAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DesignJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DesignJob_jobId_key" ON "DesignJob"("jobId");

-- CreateIndex
CREATE INDEX "DesignJob_userId_idx" ON "DesignJob"("userId");

-- CreateIndex
CREATE INDEX "DesignJob_status_idx" ON "DesignJob"("status");

-- AddForeignKey
ALTER TABLE "DesignJob" ADD CONSTRAINT "DesignJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
