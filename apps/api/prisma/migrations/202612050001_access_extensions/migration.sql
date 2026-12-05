ALTER TABLE "BillingOrder" ADD COLUMN "accessCancelledAt" TIMESTAMP(3);
UPDATE "BillingOrder" o SET "accessCancelledAt" = r."at"
FROM (SELECT "orderId", min(COALESCE("approvedAt","processedAt","requestedAt")) AS "at"
 FROM "BillingRefund" WHERE "status" = 'SUCCEEDED' OR ("approvedAt" IS NOT NULL AND "status" <> 'REJECTED') GROUP BY "orderId") r
WHERE o."id" = r."orderId";
CREATE TABLE "BillingGrant" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "actorName" TEXT NOT NULL,
 "requestId" TEXT NOT NULL,
 "days" INTEGER NOT NULL,
 "reason" TEXT NOT NULL,
 "startAt" TIMESTAMP(3) NOT NULL,
 "endAt" TIMESTAMP(3) NOT NULL,
 "revokedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "BillingGrant_userId_requestId_key" ON "BillingGrant"("userId","requestId");
CREATE INDEX "BillingGrant_userId_endAt_idx" ON "BillingGrant"("userId","endAt");
