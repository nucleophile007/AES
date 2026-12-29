"use client";

import { BarChart3, CheckCircle2, Circle, Compass, FlaskConical, GraduationCap, ListChecks, ListTree, Loader2, Lock, MessageSquareText, School, Send, Trophy, UserRound } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { getCountryName } from "@/lib/countries";
import {
  COLLEGE_CRITERIA,
  CollegePrepDossierData,
  DOSSIER_SECTION_LABELS,
  DOSSIER_STEPS,
  DossierSectionKey,
  SectionContext,
  describeGrade,
  formatGpa,
  getBestAttempt,
  getMissingFields,
  getOverallProgress,
  getPhase1Progress,
  getStepProgress,
  getVisibleGradeLevels,
  hasSectionContent,
  isOptionalSection,
} from "@/lib/college-prep-dossier";
import { totalHours } from "./phase2Forms";

const formatDate = (iso: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";

function SummaryCard({
  title,
  icon: Icon,
  onEdit,
  className,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  onEdit: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("border border-slate-200 bg-white shadow-sm", className)}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-slate-100 px-4 py-3 sm:px-5">
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Icon className="h-4 w-4" />
          </span>
          {title}
        </CardTitle>
        <Button variant="outline" size="sm" className="h-8" onClick={onEdit}>
          Edit
        </Button>
      </CardHeader>
      <CardContent className="px-4 py-4 sm:px-5">{children}</CardContent>
    </Card>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="truncate text-2xl font-semibold tabular-nums text-slate-900">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-slate-500">{children}</p>;

export function DossierSummary({
  dossier,
  ctx,
  studentName,
  currentGrade,
  phase1SubmittedAt,
  submitting,
  phase2Enabled,
  activeStep,
  onStepChange,
  onEdit,
  onSubmit,
}: {
  dossier: CollegePrepDossierData;
  ctx: SectionContext;
  studentName: string;
  currentGrade: number | null;
  phase1SubmittedAt: string | null;
  submitting: boolean;
  phase2Enabled: boolean;
  activeStep: number;
  onStepChange: (step: number) => void;
  onEdit: (section: DossierSectionKey) => void;
  onSubmit: () => void;
}) {
  const phase1 = getPhase1Progress(dossier, ctx);
  const step = DOSSIER_STEPS[activeStep] || DOSSIER_STEPS[0];
  const stepProgress = getStepProgress(dossier, activeStep, ctx);
  const overall = getOverallProgress(dossier, ctx);
  const { personal, academics, testing, coursework } = dossier;
  const fullName = [personal.firstName, personal.lastName].filter(Boolean).join(" ") || studentName;
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  const location = [personal.city, personal.state, getCountryName(personal.country)].filter(Boolean).join(", ");
  const bestSat = getBestAttempt(testing, "SAT");
  const bestAct = getBestAttempt(testing, "ACT");
  const visibleGrades = getVisibleGradeLevels(currentGrade);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Stepper */}
      <Card className="border border-slate-200 bg-white shadow-sm">
        <CardContent className="space-y-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Step {activeStep + 1} of {DOSSIER_STEPS.length}
              </p>
              <h3 className="text-xl font-semibold text-slate-900 sm:text-2xl">{activeStep === 0 ? "Onboarding Profile & Academics" : step.title}</h3>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums text-slate-700">{stepProgress.percent}% of this step</p>
              {phase2Enabled && <p className="text-xs tabular-nums text-slate-500">{overall.percent}% of the whole dossier</p>}
            </div>
          </div>
          <Progress value={stepProgress.percent} className="h-2" aria-label={`Step ${activeStep + 1} progress`} />

          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DOSSIER_STEPS.map((item, index) => {
              const active = index === activeStep;
              const locked = index > 0 && !phase2Enabled;
              const done = !locked && getStepProgress(dossier, index, ctx).isComplete;
              return (
                <li key={item.title}>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => onStepChange(index)}
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : locked
                          ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        active ? "bg-white text-slate-900" : done ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500",
                      )}
                    >
                      {locked ? <Lock className="h-3 w-3" /> : done && !active ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.title}</span>
                      {locked && <span className="block text-[11px]">Coming soon</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Checklist for this step */}
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {step.sections.map((section) => {
              const optional = isOptionalSection(section);
              const missing = getMissingFields(dossier, section, ctx);
              const done = optional ? hasSectionContent(dossier, section) : missing.length === 0;
              return (
                <li key={section} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {DOSSIER_SECTION_LABELS[section]}
                        {optional && <span className="ml-1.5 text-xs font-normal text-slate-500">(optional)</span>}
                      </p>
                      {!done && !optional && <p className="text-xs text-slate-500">Still needed: {missing.join(", ")}</p>}
                    </div>
                  </div>
                  <Button variant={done ? "ghost" : "outline"} size="sm" className="h-8" onClick={() => onEdit(section)}>
                    {done ? "Review" : optional ? "Add" : "Continue"}
                  </Button>
                </li>
              );
            })}
          </ul>

          {activeStep === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-3 sm:px-4">
              <p className="text-sm text-slate-600">
                {phase1SubmittedAt
                  ? `Submitted to your counselor on ${new Date(phase1SubmittedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}. You can keep updating your answers.`
                  : phase1.isComplete
                    ? "Everything in Step 1 is filled in. Submit it to your counseling team."
                    : `Finish all ${phase1.total} sections to submit Step 1.`}
              </p>
              <Button size="sm" disabled={!phase1.isComplete || submitting} onClick={onSubmit}>
                {submitting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
                {phase1SubmittedAt ? "Resubmit Step 1" : "Submit Step 1"}
              </Button>
            </div>
          )}
          {activeStep > 0 && (
            <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-600 sm:px-4">Answers in this step are saved section by section. There is nothing extra to submit.</p>
          )}
        </CardContent>
      </Card>

      {/* Step 1 summary cards */}
      {activeStep === 0 && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <SummaryCard title="Core Profile" icon={UserRound} onEdit={() => onEdit("personal")} className="lg:col-span-3">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xl font-semibold text-white">{initials || "?"}</div>
            <div className="min-w-0 space-y-0.5 text-sm text-slate-600">
              <p className="truncate text-lg font-semibold text-slate-900">{fullName}</p>
              <p>Current grade: {describeGrade(currentGrade)}</p>
              <p className="truncate">High school: {academics.highSchoolName || "—"}</p>
              <p>Graduation year: {academics.graduationYear || "—"}</p>
              {location && <p className="truncate">Location: {location}</p>}
            </div>
          </div>
        </SummaryCard>

        <SummaryCard title="GPA & Class Rank" icon={GraduationCap} onEdit={() => onEdit("academics")} className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Unweighted" value={formatGpa(academics.unweightedGpa)} />
            <Stat label="Weighted" value={formatGpa(academics.weightedGpa)} />
            <Stat label="Class rank" value={academics.classRank || "—"} />
            {academics.collegePrepGpa.value ? <Stat label="College Prep GPA" value={formatGpa(academics.collegePrepGpa)} /> : null}
          </div>
        </SummaryCard>

        <SummaryCard title="SAT / ACT Scores" icon={BarChart3} onEdit={() => onEdit("testing")} className="lg:col-span-2">
          {testing.status === "not_taken" ? (
            <Empty>Not taken yet.</Empty>
          ) : !bestSat && !bestAct ? (
            <Empty>No scores added yet.</Empty>
          ) : (
            <div className="space-y-4">
              {bestSat && (
                <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
                  <Stat label="Highest SAT total" value={bestSat.total} sub={formatDate(bestSat.date)} />
                  <Stat label="Math" value={bestSat.math || "—"} />
                  <Stat label="R&W" value={bestSat.readingWriting || "—"} />
                </div>
              )}
              {bestAct && <Stat label="Highest ACT composite" value={bestAct.total} sub={formatDate(bestAct.date)} />}
              <p className="text-xs text-slate-500">
                {testing.attempts.length} {testing.attempts.length === 1 ? "attempt" : "attempts"} recorded
              </p>
            </div>
          )}
        </SummaryCard>

        <SummaryCard title="Course Progression" icon={ListTree} onEdit={() => onEdit("coursework")} className="lg:col-span-3">
          {currentGrade !== null && currentGrade < 9 ? (
            <Empty>High school courses will appear here from Grade 9.</Empty>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {visibleGrades.map((level) => {
                  const year = coursework.years[level];
                  const isCurrent = currentGrade !== null && Number(level) === currentGrade;
                  const completed = coursework.apIbCompleted.filter((row) => row.gradeLevel === level && row.subject);
                  const inProgress = isCurrent ? coursework.apIbCurrent.filter((row) => row.subject) : [];
                  const courseCount = year.courses.filter((course) => course.subject).length;
                  return (
                    <div key={level} className="min-w-0 space-y-2">
                      <p className={cn("rounded-md px-2.5 py-1.5 text-xs font-semibold", isCurrent ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700")}>
                        Grade {level}
                        {isCurrent && " (current)"}
                      </p>
                      <p className="px-1 text-xs text-slate-500">
                        {courseCount} {courseCount === 1 ? "course" : "courses"}
                        {year.gpaUnweighted && ` · GPA ${year.gpaUnweighted}`}
                      </p>
                      <ul className="space-y-1.5">
                        {completed.map((row) => (
                          <li key={row.id} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs">
                            <span className="min-w-0 truncate text-slate-800">{row.subject}</span>
                            {row.score && <span className="shrink-0 font-semibold tabular-nums text-slate-900">{row.score}</span>}
                          </li>
                        ))}
                        {inProgress.map((row) => (
                          <li key={row.id} className="flex items-center justify-between gap-2 rounded-md border border-dashed border-slate-300 px-2.5 py-1.5 text-xs">
                            <span className="min-w-0 truncate text-slate-800">{row.subject}</span>
                            <Badge variant="secondary" className="shrink-0 bg-slate-100 px-1.5 py-0 text-[10px] font-medium text-slate-600">
                              In progress
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500">
                {coursework.apIbPlannedTotal ? `${coursework.apIbPlannedTotal} AP/IB courses planned by graduation` : "AP/IB plan not added yet"}
                {coursework.outsideCourses.length > 0 && ` · ${coursework.outsideCourses.length} outside-of-school course${coursework.outsideCourses.length === 1 ? "" : "s"}`}
              </p>
            </div>
          )}
        </SummaryCard>
      </div>
      )}

      {activeStep === 1 && <MajorProjectsCards dossier={dossier} onEdit={onEdit} />}
      {activeStep === 2 && <ActivitiesCards dossier={dossier} onEdit={onEdit} />}
      {activeStep === 3 && <PreferencesCards dossier={dossier} onEdit={onEdit} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Steps 2–4 summary cards
// ---------------------------------------------------------------------------

type CardsProps = { dossier: CollegePrepDossierData; onEdit: (section: DossierSectionKey) => void };

const Line = ({ label, value }: { label: string; value: string }) => (
  <p className="text-sm text-slate-600">
    <span className="text-slate-500">{label}: </span>
    <span className="font-medium text-slate-900">{value || "—"}</span>
  </p>
);

function MajorProjectsCards({ dossier, onEdit }: CardsProps) {
  const { majorCareer, projects } = dossier;
  const topActivities = majorCareer.topActivities.filter(Boolean);
  const research = projects.research.filter((r) => r.title);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <SummaryCard title="Major & Career" icon={Compass} onEdit={() => onEdit("majorCareer")}>
        <div className="space-y-1.5">
          <Line label="Primary major(s)" value={majorCareer.primaryMajors} />
          <Line label="Alternatives" value={majorCareer.secondaryMajors} />
          <Line label="Major decides university" value={majorCareer.majorDictatesSelection} />
          {topActivities.length > 0 && (
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
              {topActivities.map((activity, i) => (
                <li key={i} className="line-clamp-2">
                  {activity}
                </li>
              ))}
            </ol>
          )}
        </div>
      </SummaryCard>
      <SummaryCard title="Projects & Writing" icon={FlaskConical} onEdit={() => onEdit("projects")}>
        {research.length === 0 && !projects.blog.url && !projects.blog.theme ? (
          <Empty>Optional. Add research projects or a blog if you have them.</Empty>
        ) : (
          <div className="space-y-3">
            {research.map((r) => (
              <div key={r.id} className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{r.title}</p>
                <p className="truncate text-xs text-slate-500">{[r.mentor && `Mentor: ${r.mentor}`, r.outputStatus].filter(Boolean).join(" · ") || "No status yet"}</p>
              </div>
            ))}
            {(projects.blog.url || projects.blog.theme) && (
              <div className="min-w-0 border-t border-slate-100 pt-2">
                <p className="truncate text-sm font-semibold text-slate-900">Blog: {projects.blog.theme || "Untitled"}</p>
                {projects.blog.url && (
                  <a href={projects.blog.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-blue-700 underline-offset-2 hover:underline">
                    {projects.blog.url}
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </SummaryCard>
    </div>
  );
}

function ActivitiesCards({ dossier, onEdit }: CardsProps) {
  const { extracurriculars: e } = dossier;
  const activities = [...e.clubs.map((a) => ({ ...a, kind: "Club" })), ...e.service.map((a) => ({ ...a, kind: "Service" }))]
    .filter((a) => a.activity)
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0));
  const hours = activities.reduce((sum, a) => sum + (totalHours(a) || 0), 0);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <SummaryCard title="Activities by priority" icon={ListChecks} onEdit={() => onEdit("extracurriculars")} className="lg:col-span-3">
        {activities.length === 0 ? (
          <Empty>No activities added yet.</Empty>
        ) : (
          <div className="space-y-2">
            <ul className="space-y-1.5">
              {activities.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{a.activity}</p>
                    <p className="truncate text-xs text-slate-500">{[a.kind, a.role, a.organization].filter(Boolean).join(" · ")}</p>
                  </div>
                  {a.priority && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-700" title="Priority">
                      {a.priority}/10
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {hours > 0 && <p className="text-xs text-slate-500">About {hours.toLocaleString()} total hours across these activities</p>}
          </div>
        )}
      </SummaryCard>
      <SummaryCard title="Athletics, Arts & Family" icon={Trophy} onEdit={() => onEdit("extracurriculars")} className="lg:col-span-2">
        <div className="space-y-1.5">
          <Line label="Varsity athlete" value={e.athletics.isVarsity === "Yes" ? `Yes${e.athletics.sport ? ` (${e.athletics.sport})` : ""}` : e.athletics.isVarsity} />
          <Line label="NCAA recruiting" value={e.athletics.ncaaRecruit} />
          <Line label="Arts" value={e.arts ? "Added" : ""} />
          <Line label="Family responsibilities" value={e.familyResponsibilities ? "Added" : ""} />
        </div>
      </SummaryCard>
    </div>
  );
}

function PreferencesCards({ dossier, onEdit }: CardsProps) {
  const { collegePreferences: c, counselorNotes } = dossier;
  const schools = c.schools.filter(Boolean);
  const ranked = COLLEGE_CRITERIA.filter((criterion) => c.criteriaRanking[criterion.key]).sort(
    (a, b) => Number(c.criteriaRanking[a.key]) - Number(c.criteriaRanking[b.key]),
  );
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <SummaryCard title="College List & Priorities" icon={School} onEdit={() => onEdit("collegePreferences")}>
        <div className="space-y-4">
          {schools.length === 0 ? (
            <Empty>No schools added yet.</Empty>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {schools.map((school, i) => (
                <li key={i} className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-800">
                  {school}
                </li>
              ))}
            </ul>
          )}
          {ranked.length > 0 && (
            <ol className="space-y-1 text-sm">
              {ranked.slice(0, 3).map((criterion) => (
                <li key={criterion.key} className="flex gap-2">
                  <span className="w-5 shrink-0 font-semibold tabular-nums text-slate-900">{c.criteriaRanking[criterion.key]}.</span>
                  <span className="min-w-0 text-slate-700">{criterion.label}</span>
                </li>
              ))}
              {ranked.length > 3 && <li className="pl-7 text-xs text-slate-500">+ {ranked.length - 3} more ranked</li>}
            </ol>
          )}
        </div>
      </SummaryCard>
      <SummaryCard title="Notes for Your Counselor" icon={MessageSquareText} onEdit={() => onEdit("counselorNotes")}>
        {counselorNotes.notes ? <p className="line-clamp-6 whitespace-pre-wrap text-sm text-slate-700">{counselorNotes.notes}</p> : <Empty>Optional. Nothing added.</Empty>}
      </SummaryCard>
    </div>
  );
}
