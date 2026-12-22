"use client";

import { readApiJson } from "@/lib/api-response";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShimmerSkeleton } from "@/components/ui/dashboard-loading-skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  CollegePrepDossierData,
  DOSSIER_SECTION_LABELS,
  DOSSIER_STEPS,
  DossierSectionKey,
  PHASE_1_SECTIONS,
  SectionContext,
  createEmptyDossier,
  currentGradeForDossier,
  hasSectionContent,
  isOptionalSection,
  isSectionComplete,
} from "@/lib/college-prep-dossier";
import { DossierSummary } from "./college-prep/DossierSummary";
import { AcademicsForm, CourseworkForm, PersonalForm, TestingForm, getSectionErrors } from "./college-prep/sectionForms";
import {
  CollegePreferencesForm,
  CounselorNotesForm,
  ExtracurricularsForm,
  MajorCareerForm,
  ProjectsForm,
  getPhase2SectionErrors,
} from "./college-prep/phase2Forms";

type StudentInfo = { name: string; email: string; schoolName: string; grade: string; graduationYear: number | null };

type DossierResponse = {
  dossier: CollegePrepDossierData;
  updatedAt: string | null;
  phase1SubmittedAt: string | null;
  phase2Enabled: boolean;
  student: StudentInfo;
  error?: string;
};

const SECTION_DESCRIPTIONS: Record<DossierSectionKey, string> = {
  personal: "Basic details your counseling team needs.",
  academics: "Your school, graduation year and GPA.",
  testing: "SAT / ACT attempts, if you're taking or submitting them.",
  coursework: "Courses and grades for each year so far, plus AP/IB and outside courses.",
  majorCareer: "What you want to study and how it shapes your college search.",
  projects: "Research, blogs and other intellectual work. Update it after summer or senior-year projects.",
  extracurriculars: "Clubs, service, athletics, arts and responsibilities at home, by category.",
  collegePreferences: "Where you hope to apply and what matters most to you in a college.",
  counselorNotes: "Anything else your counseling team should know.",
};

const stepOfSection = (section: DossierSectionKey) => Math.max(0, DOSSIER_STEPS.findIndex((step) => step.sections.includes(section)));

/** Fill empty fields from the student's AES account the first time a section is opened. */
function prefillSection<K extends DossierSectionKey>(section: K, value: CollegePrepDossierData[K], student: StudentInfo | null): CollegePrepDossierData[K] {
  if (!student) return value;
  if (section === "personal") {
    const personal = value as CollegePrepDossierData["personal"];
    if (personal.firstName || personal.lastName) return value;
    const [first, ...rest] = student.name.trim().split(/\s+/);
    return { ...personal, firstName: first || "", lastName: rest.join(" ") } as CollegePrepDossierData[K];
  }
  if (section === "academics") {
    const academics = value as CollegePrepDossierData["academics"];
    return {
      ...academics,
      highSchoolName: academics.highSchoolName || student.schoolName || "",
      graduationYear: academics.graduationYear || (student.graduationYear ? String(student.graduationYear) : ""),
    } as CollegePrepDossierData[K];
  }
  return value;
}

export default function CollegePrepDossier() {
  const { toast } = useToast();
  const [saved, setSaved] = useState<CollegePrepDossierData>(createEmptyDossier);
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [phase1SubmittedAt, setPhase1SubmittedAt] = useState<string | null>(null);
  const [phase2Enabled, setPhase2Enabled] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Only one section is edited at a time.
  const [editing, setEditing] = useState<DossierSectionKey | null>(null);
  const [draft, setDraft] = useState<CollegePrepDossierData[DossierSectionKey] | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const applyResponse = useCallback((data: DossierResponse) => {
    setSaved(data.dossier);
    setStudent(data.student);
    setPhase1SubmittedAt(data.phase1SubmittedAt);
    setPhase2Enabled(Boolean(data.phase2Enabled));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/student/college-prep/dossier", { cache: "no-store" });
      const data = (await readApiJson(response)) as DossierResponse;
      if (!response.ok) throw new Error(data.error || "Failed to load dossier");
      applyResponse(data);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Failed to load dossier");
    } finally {
      setLoading(false);
    }
  }, [applyResponse]);

  useEffect(() => {
    void load();
  }, [load]);

  const ctx: SectionContext = useMemo(
    () => ({ fallbackGrade: student?.grade, fallbackGraduationYear: student?.graduationYear }),
    [student],
  );

  // While editing academics, the current grade follows the graduation year being typed.
  const workingDossier = useMemo(
    () => (editing && draft ? ({ ...saved, [editing]: draft } as CollegePrepDossierData) : saved),
    [editing, draft, saved],
  );
  const currentGrade = currentGradeForDossier(workingDossier, ctx);

  const isDirty = editing !== null && draft !== null && JSON.stringify(draft) !== JSON.stringify(saved[editing]);
  const errors =
    editing && draft
      ? (PHASE_1_SECTIONS as readonly string[]).includes(editing)
        ? getSectionErrors(editing as (typeof PHASE_1_SECTIONS)[number], draft)
        : getPhase2SectionErrors(editing, draft)
      : [];

  useEffect(() => {
    if (!isDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const confirmLeave = () => !isDirty || window.confirm("You have unsaved changes in this section. Leave without saving?");

  const openSection = (section: DossierSectionKey | null) => {
    if (section === editing) return;
    if (!confirmLeave()) return;
    if (section) setActiveStep(stepOfSection(section));
    setEditing(section);
    setDraft(section ? prefillSection(section, saved[section], student) : null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    if (!editing || !draft) return;
    setSaving(true);
    try {
      const response = await fetch("/api/student/college-prep/dossier", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: editing, data: draft }),
      });
      const data = (await readApiJson(response)) as DossierResponse;
      if (!response.ok) throw new Error(data.error || "Failed to save");
      applyResponse(data);
      setDraft(data.dossier[editing]); // the server's cleaned version
      toast({ title: `${DOSSIER_SECTION_LABELS[editing]} saved` });
    } catch (error) {
      toast({ variant: "destructive", title: "Could not save", description: error instanceof Error ? error.message : "Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const submitPhase1 = async () => {
    setSubmitting(true);
    try {
      const response = await fetch("/api/student/college-prep/dossier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit-phase-1" }),
      });
      const data = (await readApiJson(response)) as DossierResponse;
      if (!response.ok) throw new Error(data.error || "Failed to submit");
      applyResponse(data);
      toast({ title: "Step 1 submitted", description: "Your counseling team can now review your profile." });
    } catch (error) {
      toast({ variant: "destructive", title: "Could not submit", description: error instanceof Error ? error.message : "Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Card className="border border-slate-200 bg-white shadow-sm">
          <CardContent className="space-y-3 p-5">
            <ShimmerSkeleton className="h-6 w-64" />
            <ShimmerSkeleton className="h-2 w-full" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <ShimmerSkeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="border border-slate-200 bg-white shadow-sm">
              <CardContent className="space-y-3 p-5">
                <ShimmerSkeleton className="h-5 w-40" />
                <ShimmerSkeleton className="h-12 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <Card className="border border-slate-200 bg-white shadow-sm">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm text-slate-600">{loadError}</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!editing || !draft) {
    return (
      <DossierSummary
        dossier={saved}
        ctx={ctx}
        studentName={student?.name || ""}
        currentGrade={currentGrade}
        phase1SubmittedAt={phase1SubmittedAt}
        submitting={submitting}
        phase2Enabled={phase2Enabled}
        activeStep={phase2Enabled ? activeStep : 0}
        onStepChange={setActiveStep}
        onEdit={openSection}
        onSubmit={() => void submitPhase1()}
      />
    );
  }

  const setDraftValue = <K extends DossierSectionKey>(value: CollegePrepDossierData[K]) => setDraft(value);
  const stepSections = DOSSIER_STEPS[stepOfSection(editing)].sections;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" className="-ml-2 h-8" onClick={() => openSection(null)}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Back to summary
        </Button>
        <nav aria-label={`Step ${stepOfSection(editing) + 1} sections`} className="flex flex-wrap gap-1.5">
          {stepSections.map((section, index) => {
            const done = isOptionalSection(section) ? hasSectionContent(saved, section) : isSectionComplete(saved, section, ctx);
            return (
              <button
                key={section}
                type="button"
                onClick={() => openSection(section)}
                aria-current={section === editing ? "page" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  section === editing
                    ? "border-slate-900 bg-slate-900 text-white"
                    : done
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {index + 1}. {DOSSIER_SECTION_LABELS[section]}
              </button>
            );
          })}
        </nav>
      </div>

      <Card className="border border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 px-4 py-4 sm:px-6">
          <CardTitle className="text-lg font-semibold text-slate-900">{DOSSIER_SECTION_LABELS[editing]}</CardTitle>
          <CardDescription className="text-sm text-slate-500">{SECTION_DESCRIPTIONS[editing]}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-4 py-5 sm:px-6">
          {editing === "personal" && (
            <PersonalForm value={draft as CollegePrepDossierData["personal"]} onChange={setDraftValue} email={student?.email || ""} />
          )}
          {editing === "academics" && (
            <AcademicsForm value={draft as CollegePrepDossierData["academics"]} onChange={setDraftValue} currentGrade={currentGrade} />
          )}
          {editing === "testing" && <TestingForm value={draft as CollegePrepDossierData["testing"]} onChange={setDraftValue} />}
          {editing === "coursework" && (
            <CourseworkForm value={draft as CollegePrepDossierData["coursework"]} onChange={setDraftValue} currentGrade={currentGrade} />
          )}
          {editing === "majorCareer" && <MajorCareerForm value={draft as CollegePrepDossierData["majorCareer"]} onChange={setDraftValue} />}
          {editing === "projects" && <ProjectsForm value={draft as CollegePrepDossierData["projects"]} onChange={setDraftValue} />}
          {editing === "extracurriculars" && (
            <ExtracurricularsForm value={draft as CollegePrepDossierData["extracurriculars"]} onChange={setDraftValue} />
          )}
          {editing === "collegePreferences" && (
            <CollegePreferencesForm value={draft as CollegePrepDossierData["collegePreferences"]} onChange={setDraftValue} />
          )}
          {editing === "counselorNotes" && <CounselorNotesForm value={draft as CollegePrepDossierData["counselorNotes"]} onChange={setDraftValue} />}

          {errors.length > 0 && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Fix these before saving:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                  {errors.slice(0, 6).map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                  {errors.length > 6 && <li>…and {errors.length - 6} more</li>}
                </ul>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            {isDirty && <span className="mr-auto text-xs font-medium text-amber-700">Unsaved changes</span>}
            <Button variant="ghost" size="sm" disabled={!isDirty || saving} onClick={() => setDraft(saved[editing])}>
              Discard
            </Button>
            <Button size="sm" disabled={!isDirty || saving || errors.length > 0} onClick={() => void save()}>
              {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Save section
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
