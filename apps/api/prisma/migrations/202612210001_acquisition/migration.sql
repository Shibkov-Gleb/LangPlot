ALTER TABLE "ProductVisit"
  ADD COLUMN "medium" TEXT,
  ADD COLUMN "campaign" TEXT,
  ADD COLUMN "creative" TEXT,
  ADD COLUMN "device" TEXT,
  ADD COLUMN "entry" TEXT,
  ADD COLUMN "firstLanguage" TEXT;

CREATE TABLE "AcquisitionEvent" (
  "visitId" TEXT NOT NULL REFERENCES "ProductVisit"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "step" TEXT NOT NULL,
  "language" TEXT NOT NULL DEFAULT '',
  "reason" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("visitId", "step", "language", "reason")
);

CREATE TABLE "DemoResult" (
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "language" TEXT NOT NULL,
  "answers" INTEGER[] NOT NULL,
  "savedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("userId", "language")
);
