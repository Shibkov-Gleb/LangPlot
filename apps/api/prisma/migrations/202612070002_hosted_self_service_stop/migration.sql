ALTER TABLE "HostedSubscription"
  ADD COLUMN "providerSubscriberId" TEXT,
  ADD COLUMN "stopAttemptAt" TIMESTAMP(3),
  ADD COLUMN "stopAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "stopError" TEXT;

CREATE INDEX "HostedSubscription_status_stopAttemptAt_idx"
  ON "HostedSubscription"("status", "stopAttemptAt");
