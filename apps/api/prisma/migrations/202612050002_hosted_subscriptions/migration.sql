ALTER TABLE "BillingOrder" ADD COLUMN "providerInvoiceId" TEXT;
CREATE UNIQUE INDEX "BillingOrder_merchantLogin_providerInvoiceId_key" ON "BillingOrder"("merchantLogin", "providerInvoiceId");
CREATE TABLE "RobokassaNotification" (
  "id" TEXT NOT NULL,
  "shop" TEXT NOT NULL,
  "opKey" TEXT NOT NULL,
  "invoiceId" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "paymentMethod" TEXT NOT NULL,
  "providerAt" TIMESTAMP(3) NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'UNMATCHED',
  "orderId" TEXT,
  "actorId" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "resolution" TEXT,
  CONSTRAINT "RobokassaNotification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RobokassaNotification_shop_opKey_state_key" ON "RobokassaNotification"("shop", "opKey", "state");
CREATE UNIQUE INDEX "RobokassaNotification_orderId_key" ON "RobokassaNotification"("orderId");
CREATE INDEX "RobokassaNotification_status_receivedAt_idx" ON "RobokassaNotification"("status", "receivedAt");
