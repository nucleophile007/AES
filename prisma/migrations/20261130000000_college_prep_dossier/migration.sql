-- CreateTable
CREATE TABLE "CollegePrepDossier" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "profile" JSONB NOT NULL DEFAULT '{}',
    "academics" JSONB NOT NULL DEFAULT '{}',
    "testScores" JSONB NOT NULL DEFAULT '[]',
    "activities" JSONB NOT NULL DEFAULT '[]',
    "honors" JSONB NOT NULL DEFAULT '[]',
    "essays" JSONB NOT NULL DEFAULT '[]',
    "recommenders" JSONB NOT NULL DEFAULT '[]',
    "collegeList" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollegePrepDossier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CollegePrepDossier_studentId_key" ON "CollegePrepDossier"("studentId");

-- AddForeignKey
ALTER TABLE "CollegePrepDossier" ADD CONSTRAINT "CollegePrepDossier_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

