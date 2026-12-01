ALTER TABLE "ChatExchange" ADD COLUMN "input" JSONB, ADD COLUMN "source" TEXT NOT NULL DEFAULT 'legacy';
CREATE TABLE "PhoneProgress" (
 "id" TEXT NOT NULL,
 "playthroughId" TEXT NOT NULL,
 "contactId" TEXT NOT NULL,
 "state" JSONB NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "PhoneProgress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PhoneProgress_playthroughId_contactId_key" ON "PhoneProgress"("playthroughId","contactId");
ALTER TABLE "PhoneProgress" ADD CONSTRAINT "PhoneProgress_playthroughId_fkey" FOREIGN KEY ("playthroughId") REFERENCES "Playthrough"("id") ON DELETE CASCADE ON UPDATE CASCADE;
