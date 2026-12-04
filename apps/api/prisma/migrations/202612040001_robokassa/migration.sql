ALTER TABLE "BillingOrder" ADD COLUMN "invoiceId" SERIAL NOT NULL,
 ADD COLUMN "providerTest" BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN "merchantLogin" TEXT,
 ADD COLUMN "dispatchState" TEXT,
 ADD COLUMN "dispatchAt" TIMESTAMP(3),
 ADD COLUMN "lastCheckedAt" TIMESTAMP(3),
 ADD COLUMN "paymentMethod" TEXT;
CREATE UNIQUE INDEX "BillingOrder_invoiceId_key" ON "BillingOrder"("invoiceId");
ALTER TABLE "BillingRefund" ADD COLUMN "providerRequestId" TEXT,
 ADD COLUMN "dispatchState" TEXT,
 ADD COLUMN "dispatchAt" TIMESTAMP(3),
 ADD COLUMN "approvedAt" TIMESTAMP(3),
 ADD COLUMN "providerError" TEXT;
CREATE UNIQUE INDEX "BillingRefund_providerRequestId_key" ON "BillingRefund"("providerRequestId");
ALTER TABLE "BillingNotice" ADD COLUMN "email" TEXT,
 ADD COLUMN "mailStatus" TEXT NOT NULL DEFAULT 'NONE',
 ADD COLUMN "mailAttempts" INTEGER NOT NULL DEFAULT 0,
 ADD COLUMN "mailAttemptAt" TIMESTAMP(3);
