ALTER TABLE "User" ADD COLUMN "chatConsentAt" TIMESTAMP(3);
ALTER TABLE "Playthrough" ADD COLUMN "historyOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ChatExchange" ADD COLUMN "freeLesson" TEXT;
CREATE INDEX "ChatExchange_freeLesson_status_idx" ON "ChatExchange"("freeLesson","status");
ALTER TABLE "ProductVisit" ADD COLUMN "firstLevel" TEXT, ADD COLUMN "signedInAt" TIMESTAMP(3), ADD COLUMN "registeredAt" TIMESTAMP(3);
CREATE TABLE "GuestStep" (
 "id" TEXT PRIMARY KEY, "visitId" TEXT NOT NULL, "step" TEXT NOT NULL,
 "language" TEXT, "level" TEXT, "lesson" INTEGER, "attempt" INTEGER, "reason" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("visitId") REFERENCES "ProductVisit"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "GuestStep_visitId_createdAt_idx" ON "GuestStep"("visitId","createdAt");
