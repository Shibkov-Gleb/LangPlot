CREATE TABLE "SupportTicket" (
 "id" TEXT NOT NULL, "requestId" TEXT NOT NULL, "userId" TEXT NOT NULL,
 "email" TEXT NOT NULL, "category" TEXT NOT NULL, "subject" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'NEW', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportTicket_requestId_key" ON "SupportTicket"("requestId");
CREATE INDEX "SupportTicket_status_updatedAt_idx" ON "SupportTicket"("status","updatedAt");
CREATE INDEX "SupportTicket_userId_updatedAt_idx" ON "SupportTicket"("userId","updatedAt");
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "SupportMessage" (
 "id" TEXT NOT NULL, "requestId" TEXT NOT NULL, "ticketId" TEXT NOT NULL, "authorId" TEXT,
 "kind" TEXT NOT NULL, "text" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportMessage_requestId_key" ON "SupportMessage"("requestId");
CREATE INDEX "SupportMessage_ticketId_createdAt_idx" ON "SupportMessage"("ticketId","createdAt");
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "SupportNotification" (
 "id" TEXT NOT NULL, "messageId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING',
 "providerJobId" TEXT, "errorCode" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "SupportNotification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportNotification_messageId_key" ON "SupportNotification"("messageId");
CREATE INDEX "SupportNotification_status_createdAt_idx" ON "SupportNotification"("status","createdAt");
ALTER TABLE "SupportNotification" ADD CONSTRAINT "SupportNotification_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "SupportMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
