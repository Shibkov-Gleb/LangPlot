CREATE TABLE "ConversationMemory" (
  "id" TEXT NOT NULL,
  "playthroughId" TEXT NOT NULL,
  "contactId" TEXT NOT NULL,
  "state" JSONB NOT NULL,
  "lastExchangeId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ConversationMemory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ConversationMemory_playthroughId_contactId_key" ON "ConversationMemory"("playthroughId", "contactId");
ALTER TABLE "ConversationMemory" ADD CONSTRAINT "ConversationMemory_playthroughId_fkey" FOREIGN KEY ("playthroughId") REFERENCES "Playthrough"("id") ON DELETE CASCADE ON UPDATE CASCADE;
