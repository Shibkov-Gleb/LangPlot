ALTER TABLE "RobokassaNotification" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'RESULT2', ADD COLUMN "classicPayload" JSONB, ADD COLUMN "recipientEmail" TEXT, ADD COLUMN "settlementAmount" INTEGER;
ALTER TABLE "RobokassaNotification" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "lastAttemptAt" TIMESTAMP(3);
CREATE TABLE "HostedSubscription" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "subscriptionId" TEXT NOT NULL, "merchantLogin" TEXT NOT NULL, "email" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT', "verifiedAt" TIMESTAMP(3), "codeHash" TEXT, "codeRequestId" TEXT,
 "codeExpiresAt" TIMESTAMP(3), "codeSentAt" TIMESTAMP(3), "codeAttempts" INTEGER NOT NULL DEFAULT 0,
 "consentAt" TIMESTAMP(3), "consentId" TEXT, "lastPaidAt" TIMESTAMP(3), "cancelRequestedAt" TIMESTAMP(3),
 "stoppedAt" TIMESTAMP(3), "cancelActorId" TEXT, "cancelEvidence" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "HostedSubscription_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "HostedSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "HostedSubscription_userId_key" ON "HostedSubscription"("userId");
CREATE UNIQUE INDEX "HostedSubscription_email_key" ON "HostedSubscription"("email");
CREATE INDEX "HostedSubscription_status_cancelRequestedAt_idx" ON "HostedSubscription"("status", "cancelRequestedAt");
