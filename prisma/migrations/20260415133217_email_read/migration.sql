CREATE TABLE "EmailRead" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EmailRead_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmailRead_userId_messageId_key" ON "EmailRead"("userId", "messageId");
CREATE INDEX "EmailRead_userId_readAt_idx" ON "EmailRead"("userId", "readAt");
