-- AlterTable
ALTER TABLE "CollegePrepDossier" DROP COLUMN "activities",
DROP COLUMN "collegeList",
DROP COLUMN "essays",
DROP COLUMN "honors",
DROP COLUMN "profile",
DROP COLUMN "recommenders",
DROP COLUMN "testScores",
ADD COLUMN     "collegePreferences" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "counselorNotes" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "coursework" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "extracurriculars" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "majorCareer" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "personal" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "phase1SubmittedAt" TIMESTAMP(3),
ADD COLUMN     "projects" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "testing" JSONB NOT NULL DEFAULT '{}';

