"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Compass,
  FlaskConical,
  GraduationCap,
  ListTree,
  MessageSquareText,
  School,
  Trophy,
  UserRound,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ShimmerSkeleton } from "@/components/ui/dashboard-loading-skeleton";
import { getCountryName } from "@/lib/countries";
import {
  COLLEGE_CRITERIA,
  CollegePrepDossierData,
  DossierCardSummary,
  currentGradeForDossier,
  describeGrade,
  formatGpa,
  getVisibleGradeLevels,
} from "@/lib/college-prep-dossier";

type DossierModalResponse = {
  student: {
    id: number;
    name: string;
    email: string;
    schoolName: string;
    grade: string;
    graduationYear: number | null;
    program: string;
  };
  dossier: CollegePrepDossierData;
  summary: DossierCardSummary;
  updatedAt: string | null;
  phase1SubmittedAt: string | null;
  phase2Enabled: boolean;
  error?: string;
};

interface StudentDossierModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: number;
  studentName: string;
}

const formatDate = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";

const STATUS_BADGE: Record<DossierCardSummary["status"], { label: string; className: string }> = {
  submitted: { label: "Submitted", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  in_progress: { label: "In Progress", className: "border-amber-200 bg-amber-50 text-amber-700" },
  not_started: { label: "Not Started", className: "border-slate-200 bg-slate-100 text-slate-600" },
};

function SectionCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <Card className="border border-slate-200 bg-white shadow-sm">
      <CardHeader className="border-b border-slate-100 px-4 py-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-700">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 py-3.5 text-sm">{children}</CardContent>
    </Card>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 break-words text-sm text-slate-900">{value?.trim() || "—"}</p>
    </div>
  );
}

export default function StudentDossierModal({ isOpen, onClose, studentId, studentName }: StudentDossierModalProps) {
  const [data, setData] = useState<DossierModalResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/teacher/students/${studentId}/dossier`, { cache: "no-store" });
      const json = (await response.json()) as DossierModalResponse;
      if (!response.ok) throw new Error(json.error || "Failed to load dossier");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dossier");
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    if (isOpen && studentId) {
      void load();
    }
  }, [isOpen, studentId, load]);

  const dossier = data?.dossier;
  const student = data?.student;
  const summary = data?.summary;
  const currentGrade =
    dossier && student
      ? currentGradeForDossier(dossier, {
          fallbackGrade: student.grade,
          fallbackGraduationYear: student.graduationYear,
        })
      : null;
  const visibleGrades = getVisibleGradeLevels(currentGrade);
  const badge = summary ? STATUS_BADGE[summary.status] : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader className="border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="text-lg sm:text-xl font-semibold text-slate-900">
                {student?.name || studentName} — UACHIEVE Dossier
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm text-slate-500">
                Read-only view of the student&apos;s College Prep dossier questionnaire.
              </DialogDescription>
            </div>
            {badge && (
              <Badge variant="outline" className={badge.className}>
                {summary?.status === "submitted" ? (
                  <CheckCircle2 className="mr-1 h-3 w-3" />
                ) : (
                  <Clock className="mr-1 h-3 w-3" />
                )}
                {badge.label}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {loading ? (
          <div className="space-y-3 py-4">
            <ShimmerSkeleton className="h-16 w-full" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ShimmerSkeleton className="h-40 w-full" />
              <ShimmerSkeleton className="h-40 w-full" />
            </div>
            <ShimmerSkeleton className="h-48 w-full" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <AlertCircle className="h-8 w-8 text-rose-500" />
            <p className="text-sm text-slate-600">{error}</p>
            <Button
              size="sm"
              variant="outline"
              className="border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => void load()}
            >
              Try again
            </Button>
          </div>
        ) : dossier && student && summary ? (
          <div className="space-y-4 pt-1">
            {/* Progress & timestamps */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Step 1 Progress:{" "}
                  <strong className="text-slate-900">
                    {summary.completedSections}/{summary.totalSections} sections ({summary.percent}%)
                  </strong>
                </span>
                <div className="flex flex-wrap gap-3">
                  <span>Program: <strong className="text-slate-900">{student.program}</strong></span>
                  {summary.phase1SubmittedAt && (
                    <span>Submitted: <strong className="text-emerald-700">{formatDate(summary.phase1SubmittedAt)}</strong></span>
                  )}
                  <span>Last updated: <strong className="text-slate-900">{formatDate(summary.updatedAt)}</strong></span>
                </div>
              </div>
              <Progress value={summary.percent} className="h-2" />
            </div>

            {summary.status === "not_started" ? (
              <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
                This student hasn&apos;t filled in any dossier sections yet.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Personal Information */}
                  <SectionCard title="Personal Information" icon={UserRound}>
                    <div className="grid grid-cols-2 gap-3">
                      <Detail label="First Name" value={dossier.personal.firstName} />
                      <Detail label="Last Name" value={dossier.personal.lastName} />
                      <Detail label="Gender" value={dossier.personal.gender} />
                      <Detail label="Date of Birth" value={dossier.personal.dateOfBirth ? formatDate(dossier.personal.dateOfBirth) : ""} />
                      <Detail label="Email" value={student.email} />
                      <Detail label="Contact Number" value={dossier.personal.contactNumber} />
                      <Detail label="City" value={dossier.personal.city} />
                      <Detail label="State" value={dossier.personal.state} />
                      <Detail label="Country" value={getCountryName(dossier.personal.country)} />
                    </div>
                  </SectionCard>

                  {/* Academic Information */}
                  <SectionCard title="Academic Information" icon={GraduationCap}>
                    <div className="grid grid-cols-2 gap-3">
                      <Detail label="High School" value={dossier.academics.highSchoolName || student.schoolName} />
                      <Detail label="School District" value={dossier.academics.schoolDistrict} />
                      <Detail label="Current Grade" value={describeGrade(currentGrade)} />
                      <Detail label="Graduation Year" value={dossier.academics.graduationYear || (student.graduationYear ? String(student.graduationYear) : "")} />
                      <Detail label="Unweighted GPA" value={formatGpa(dossier.academics.unweightedGpa)} />
                      <Detail label="Weighted GPA" value={formatGpa(dossier.academics.weightedGpa)} />
                      <Detail label="College Prep GPA" value={formatGpa(dossier.academics.collegePrepGpa)} />
                      <Detail label="Class Rank" value={dossier.academics.classRank} />
                    </div>
                  </SectionCard>
                </div>

                {/* Standardized Tests */}
                <SectionCard title="Standardized Tests" icon={BarChart3}>
                  {dossier.testing.status === "not_taken" ? (
                    <p className="text-slate-500">Student indicated they have not taken SAT/ACT yet.</p>
                  ) : !dossier.testing.attempts.length ? (
                    <p className="text-slate-500">No test attempts recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-slate-500">Test type: <strong className="text-slate-800">{dossier.testing.testType || "—"}</strong></p>
                      <div className="overflow-x-auto rounded-md border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              <th className="px-3 py-2 font-medium">Test</th>
                              <th className="px-3 py-2 font-medium">Date</th>
                              <th className="px-3 py-2 font-medium">Total / Composite</th>
                              <th className="px-3 py-2 font-medium">Breakdown</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {dossier.testing.attempts.map((attempt) => (
                              <tr key={attempt.id}>
                                <td className="px-3 py-2 font-medium text-slate-900">{attempt.test}</td>
                                <td className="px-3 py-2 text-slate-600">{formatDate(attempt.date)}</td>
                                <td className="px-3 py-2 font-semibold tabular-nums text-slate-900">{attempt.total || "—"}</td>
                                <td className="px-3 py-2 text-slate-600">
                                  {attempt.test === "SAT"
                                    ? `R&W: ${attempt.readingWriting || "—"} · Math: ${attempt.math || "—"}`
                                    : `Eng: ${attempt.english || "—"} · Math: ${attempt.math || "—"} · Read: ${attempt.reading || "—"} · Sci: ${attempt.science || "—"}`}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </SectionCard>

                {/* Course Rigor & Progression */}
                <SectionCard title="Course Rigor & Progression" icon={ListTree}>
                  <div className="space-y-4">
                    {currentGrade !== null && currentGrade < 9 ? (
                      <p className="text-xs text-slate-500">No high school grade tables yet ({describeGrade(currentGrade)}).</p>
                    ) : (
                      visibleGrades.map((level) => {
                        const year = dossier.coursework.years[level];
                        const rows = year.courses.filter((c) => c.subject || c.sem1Grade || c.sem2Grade || c.finalGrade);
                        return (
                          <div key={level} className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-700">Grade {level}</h4>
                              <span className="text-xs text-slate-500">
                                Unweighted GPA: <strong className="text-slate-800">{year.gpaUnweighted || "—"}</strong> · Weighted GPA:{" "}
                                <strong className="text-slate-800">{year.gpaWeighted || "—"}</strong>
                              </span>
                            </div>
                            {rows.length === 0 ? (
                              <p className="text-xs text-slate-400">No courses added.</p>
                            ) : (
                              <div className="overflow-x-auto rounded-md border border-slate-200">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-slate-600">
                                    <tr>
                                      <th className="px-2.5 py-1.5 font-medium">Subject</th>
                                      <th className="px-2.5 py-1.5 font-medium">Sem 1</th>
                                      <th className="px-2.5 py-1.5 font-medium">Sem 2</th>
                                      <th className="px-2.5 py-1.5 font-medium">Final</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {rows.map((course) => (
                                      <tr key={course.id}>
                                        <td className="px-2.5 py-1.5 font-medium text-slate-900">{course.subject || "—"}</td>
                                        <td className="px-2.5 py-1.5 text-slate-600">
                                          {[course.sem1Grade, course.sem1Percent && `${course.sem1Percent}%`].filter(Boolean).join(" · ") || "—"}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-slate-600">
                                          {[course.sem2Grade, course.sem2Percent && `${course.sem2Percent}%`].filter(Boolean).join(" · ") || "—"}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-slate-800 font-medium">
                                          {[course.finalGrade, course.finalPercent && `${course.finalPercent}%`].filter(Boolean).join(" · ") || "—"}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}

                    <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 md:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-1">AP / IB Completed ({dossier.coursework.apIbCompleted.length})</p>
                        {dossier.coursework.apIbCompleted.length === 0 ? (
                          <p className="text-xs text-slate-400">None added.</p>
                        ) : (
                          <ul className="space-y-1 text-xs text-slate-700">
                            {dossier.coursework.apIbCompleted.map((row) => (
                              <li key={row.id}>
                                {row.program} {row.subject}
                                {row.gradeLevel ? ` (Grade ${row.gradeLevel})` : ""}
                                {row.score ? ` — Score: ${row.score}` : ""}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-1">
                          AP / IB In Progress ({dossier.coursework.apIbCurrent.length})
                          {dossier.coursework.apIbPlannedTotal && ` · Planned total: ${dossier.coursework.apIbPlannedTotal}`}
                        </p>
                        {dossier.coursework.apIbCurrent.length === 0 ? (
                          <p className="text-xs text-slate-400">None added.</p>
                        ) : (
                          <ul className="space-y-1 text-xs text-slate-700">
                            {dossier.coursework.apIbCurrent.map((row) => (
                              <li key={row.id}>{row.program} {row.subject}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {dossier.coursework.outsideCourses.length > 0 && (
                      <div className="border-t border-slate-100 pt-3">
                        <p className="text-xs font-semibold text-slate-700 mb-1">Outside-of-School Courses</p>
                        <ul className="space-y-1 text-xs text-slate-700">
                          {dossier.coursework.outsideCourses.map((row) => (
                            <li key={row.id}>
                              <strong>{row.name}</strong>
                              {row.provider ? ` — ${row.provider}` : ""}
                              {row.finalExamDate ? ` (${formatDate(row.finalExamDate)})` : ""}
                              {row.grade ? ` · Grade: ${row.grade}` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </SectionCard>

                {/* Phase 2 sections (only shown when Phase 2 is enabled) */}
                {data.phase2Enabled && (
                  <div className="space-y-4">
                    <SectionCard title="Major & Career Intention" icon={Compass}>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Detail label="Primary Major(s)" value={dossier.majorCareer.primaryMajors} />
                        <Detail label="Alternatives" value={dossier.majorCareer.secondaryMajors} />
                        <Detail label="Major Decides University" value={dossier.majorCareer.majorDictatesSelection} />
                      </div>
                      {dossier.majorCareer.topActivities.filter(Boolean).length > 0 && (
                        <div className="mt-3">
                          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Top Activities</p>
                          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-800">
                            {dossier.majorCareer.topActivities.filter(Boolean).map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </SectionCard>

                    <SectionCard title="Capstone Projects & Intellectual Output" icon={FlaskConical}>
                      <div className="space-y-2 text-xs text-slate-700">
                        {dossier.projects.research.length > 0 ? (
                          <ul className="space-y-1">
                            {dossier.projects.research.map((r) => (
                              <li key={r.id}><strong>{r.title}</strong>{r.mentor ? ` (Mentor: ${r.mentor})` : ""}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-slate-400">No research projects added.</p>
                        )}
                        {dossier.projects.blog.url && (
                          <p className="pt-2 border-t border-slate-100">
                            Blog: <a href={dossier.projects.blog.url} target="_blank" rel="noreferrer" className="text-slate-900 underline">{dossier.projects.blog.url}</a>
                          </p>
                        )}
                      </div>
                    </SectionCard>

                    <SectionCard title="Extracurricular Profile" icon={Trophy}>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs text-slate-700">
                        <div>
                          <p className="font-semibold text-slate-900 mb-1">Clubs ({dossier.extracurriculars.clubs.length})</p>
                          {dossier.extracurriculars.clubs.length === 0 ? <p className="text-slate-400">None added.</p> : (
                            <ul className="space-y-1">
                              {dossier.extracurriculars.clubs.map((a) => (
                                <li key={a.id}><strong>{a.activity}</strong>{a.role ? ` — ${a.role}` : ""}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 mb-1">Service ({dossier.extracurriculars.service.length})</p>
                          {dossier.extracurriculars.service.length === 0 ? <p className="text-slate-400">None added.</p> : (
                            <ul className="space-y-1">
                              {dossier.extracurriculars.service.map((a) => (
                                <li key={a.id}><strong>{a.activity}</strong>{a.role ? ` — ${a.role}` : ""}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </SectionCard>

                    <SectionCard title="College Preferences & Initial List" icon={School}>
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-1">Target Schools</p>
                          {dossier.collegePreferences.schools.filter(Boolean).length === 0 ? (
                            <p className="text-xs text-slate-400">None listed.</p>
                          ) : (
                            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-800">
                              {dossier.collegePreferences.schools.filter(Boolean).map((school, i) => (
                                <li key={i}>{school}</li>
                              ))}
                            </ol>
                          )}
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-1">Criteria Ranking</p>
                          <ul className="space-y-1 text-xs text-slate-700">
                            {COLLEGE_CRITERIA.map((c) => (
                              <li key={c.key} className="flex justify-between gap-2">
                                <span>{c.label}</span>
                                <span className="font-semibold text-slate-900">{dossier.collegePreferences.criteriaRanking[c.key] || "—"}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </SectionCard>

                    {dossier.counselorNotes.notes && (
                      <SectionCard title="Additional Notes & Counselor Context" icon={MessageSquareText}>
                        <p className="whitespace-pre-wrap text-sm text-slate-800">{dossier.counselorNotes.notes}</p>
                      </SectionCard>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
