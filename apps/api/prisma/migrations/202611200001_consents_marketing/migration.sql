ALTER TABLE "User"
 ADD COLUMN "termsAcceptedAt" TIMESTAMP(3), ADD COLUMN "termsVersion" TEXT,
 ADD COLUMN "personalDataConsentAt" TIMESTAMP(3), ADD COLUMN "personalDataVersion" TEXT,
 ADD COLUMN "marketingDataConsentAt" TIMESTAMP(3), ADD COLUMN "advertisingConsentAt" TIMESTAMP(3),
 ADD COLUMN "marketingConsentVersion" TEXT, ADD COLUMN "marketingUnsubscribeToken" TEXT;
CREATE UNIQUE INDEX "User_marketingUnsubscribeToken_key" ON "User"("marketingUnsubscribeToken");
CREATE INDEX "User_marketingDataConsentAt_advertisingConsentAt_idx" ON "User"("marketingDataConsentAt","advertisingConsentAt");
CREATE TABLE "ConsentRecord" (
 "id" TEXT NOT NULL PRIMARY KEY, "userId" TEXT NOT NULL, "kind" TEXT NOT NULL,
 "granted" BOOLEAN NOT NULL, "version" TEXT NOT NULL, "source" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ConsentRecord_userId_createdAt_idx" ON "ConsentRecord"("userId","createdAt");
CREATE TABLE "MarketingCampaign" (
 "id" TEXT NOT NULL PRIMARY KEY, "authorId" TEXT NOT NULL, "subject" TEXT NOT NULL, "text" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, "startedAt" TIMESTAMP(3),
 FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "MarketingDelivery" (
 "id" TEXT NOT NULL PRIMARY KEY, "campaignId" TEXT NOT NULL, "userId" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING', "providerJobId" TEXT, "providerStatus" TEXT, "errorCode" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 FOREIGN KEY ("campaignId") REFERENCES "MarketingCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingDelivery_campaignId_userId_key" ON "MarketingDelivery"("campaignId","userId");
CREATE INDEX "MarketingDelivery_status_createdAt_idx" ON "MarketingDelivery"("status","createdAt");
CREATE INDEX "MarketingDelivery_providerJobId_idx" ON "MarketingDelivery"("providerJobId");
