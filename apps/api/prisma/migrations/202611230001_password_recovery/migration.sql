CREATE TABLE "PasswordRecovery" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "encryptedPassword" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "usedAt" TIMESTAMP(3),
  "sessionHash" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseUntil" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3),
  "providerJobId" TEXT,
  "errorCode" TEXT,
  CONSTRAINT "PasswordRecovery_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PasswordRecovery_sessionHash_key" ON "PasswordRecovery"("sessionHash");
CREATE INDEX "PasswordRecovery_userId_createdAt_idx" ON "PasswordRecovery"("userId", "createdAt");
CREATE INDEX "PasswordRecovery_status_nextAttemptAt_idx" ON "PasswordRecovery"("status", "nextAttemptAt");
ALTER TABLE "PasswordRecovery" ADD CONSTRAINT "PasswordRecovery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
