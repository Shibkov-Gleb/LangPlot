-- CreateTable
CREATE TABLE "BillingPlan" (
    "id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "hours" INTEGER NOT NULL,
    "offeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BillingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingAccount" (
    "userId" TEXT NOT NULL,
    "legacyFree" BOOLEAN NOT NULL DEFAULT false,
    "trialStartedAt" TIMESTAMP(3),
    "trialEndsAt" TIMESTAMP(3),
    "welcomeSeenAt" TIMESTAMP(3),
    "accessUntil" TIMESTAMP(3),
    "terminatedAt" TIMESTAMP(3),
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "nextPaymentAt" TIMESTAMP(3),
    "cardId" TEXT,
    "planId" TEXT,
    "consentId" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BillingAccount_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "BillingCard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'stub',
    "token" TEXT NOT NULL,
    "brand" TEXT NOT NULL DEFAULT 'Демо-карта',
    "last4" TEXT NOT NULL DEFAULT '4242',
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'PURCHASE',
    "provider" TEXT NOT NULL DEFAULT 'stub',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "amount" INTEGER NOT NULL,
    "hours" INTEGER NOT NULL,
    "planId" TEXT NOT NULL,
    "legalVersion" TEXT NOT NULL,
    "consentText" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "autoRenew" BOOLEAN NOT NULL,
    "cardId" TEXT,
    "accountRevision" INTEGER NOT NULL,
    "renewalFor" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "providerPaymentId" TEXT,
    "receiptStatus" TEXT NOT NULL DEFAULT 'SIMULATED',
    "failure" TEXT,

    CONSTRAINT "BillingOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingConsent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "legalVersion" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingConsent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingRefund" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "processedAt" TIMESTAMP(3),
    "calculation" JSONB NOT NULL,
    "actorId" TEXT,

    CONSTRAINT "BillingRefund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillingNotice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingNotice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BillingAccount_autoRenew_nextPaymentAt_idx" ON "BillingAccount"("autoRenew", "nextPaymentAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingCard_token_key" ON "BillingCard"("token");

-- CreateIndex
CREATE UNIQUE INDEX "BillingOrder_providerPaymentId_key" ON "BillingOrder"("providerPaymentId");

-- CreateIndex
CREATE INDEX "BillingOrder_status_createdAt_idx" ON "BillingOrder"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingOrder_userId_requestId_key" ON "BillingOrder"("userId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingOrder_userId_renewalFor_key" ON "BillingOrder"("userId", "renewalFor");

-- CreateIndex
CREATE UNIQUE INDEX "BillingConsent_userId_requestId_key" ON "BillingConsent"("userId", "requestId");

-- CreateIndex
CREATE INDEX "BillingRefund_status_dueAt_idx" ON "BillingRefund"("status", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "BillingRefund_userId_requestId_key" ON "BillingRefund"("userId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingNotice_key_key" ON "BillingNotice"("key");

-- AddForeignKey
ALTER TABLE "BillingAccount" ADD CONSTRAINT "BillingAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingCard" ADD CONSTRAINT "BillingCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingOrder" ADD CONSTRAINT "BillingOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingConsent" ADD CONSTRAINT "BillingConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingRefund" ADD CONSTRAINT "BillingRefund_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingRefund" ADD CONSTRAINT "BillingRefund_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "BillingOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillingNotice" ADD CONSTRAINT "BillingNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


INSERT INTO "BillingPlan" ("id","amount","hours") VALUES ('langplot-30-v1',49900,720);
INSERT INTO "BillingAccount" ("userId","legacyFree","welcomeSeenAt","updatedAt") SELECT "id",true,NOW(),NOW() FROM "User" WHERE "email" IS NOT NULL AND "demoKey" IS NULL;
