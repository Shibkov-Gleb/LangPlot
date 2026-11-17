CREATE TABLE "CourseEnrollment" (
  "userId" TEXT NOT NULL,
  "language" TEXT NOT NULL,
  "level" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CourseEnrollment_pkey" PRIMARY KEY ("userId", "language", "level"),
  CONSTRAINT "CourseEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- Default profile preferences are not an explicit course choice. Preserve real
-- study history, including legacy content versions, without enrolling new users.
INSERT INTO "CourseEnrollment" ("userId", "language", "level", "createdAt")
SELECT p."userId", v."language", v."level", MIN(p."createdAt")
FROM "Playthrough" p
JOIN "ContentVersion" v ON v.id = p."contentVersionId"
JOIN "User" u ON u.id = p."userId"
WHERE u.email IS NOT NULL AND u."demoKey" IS NULL
  AND v."language" = 'en' AND v."level" = 'A2'
  AND (v.data->>'schemaVersion') IN ('2', '3', '4')
GROUP BY p."userId", v."language", v."level"
ON CONFLICT DO NOTHING;
