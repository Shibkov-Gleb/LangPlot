-- Keep every existing onboarding as the legacy edition. Runs and learning
-- attempts retain their existing immutable content version foreign keys.
ALTER TABLE "CourseOnboarding" ADD COLUMN "edition" TEXT NOT NULL DEFAULT 'legacy';
ALTER TABLE "CourseOnboarding" DROP CONSTRAINT "CourseOnboarding_pkey";
ALTER TABLE "CourseOnboarding" ADD CONSTRAINT "CourseOnboarding_pkey" PRIMARY KEY ("userId", "language", "level", "edition");
