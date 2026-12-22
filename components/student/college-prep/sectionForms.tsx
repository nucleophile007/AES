"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Info } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { COUNTRY_OPTIONS } from "@/lib/countries";
import {
  ACT_SCORE_RANGE,
  AP_IB_MAX_SCORE,
  AP_IB_PROGRAMS,
  ApIbCompletedRow,
  ApIbCurrentRow,
  CourseRow,
  DOSSIER_LIMITS,
  DossierAcademics,
  DossierCoursework,
  DossierPersonal,
  DossierTesting,
  GENDER_OPTIONS,
  GRADE_LEVELS,
  GradeLevel,
  OutsideCourseRow,
  Phase1SectionKey,
  SAT_SECTION_RANGE,
  TEST_STATUS_OPTIONS,
  TEST_TYPE_OPTIONS,
  TestAttempt,
  createEmptyCourseRow,
  createEmptyTestAttempt,
  describeGrade,
  getVisibleGradeLevels,
  validateGpaInput,
} from "@/lib/college-prep-dossier";
import { EditableTable, FieldShell, GpaField, SelectField, SubSection, TableColumn, TextField, newRowId, rangeError } from "./fields";

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

// ---------------------------------------------------------------------------
// Blocking validation: the Save button stays disabled while any of these exist.
// ---------------------------------------------------------------------------

const futureDateError = (value: string) => (value && value > todayIso() ? "Can't be in the future" : null);
const graduationYearError = (value: string) => rangeError(value, 2000, 2100, { integer: true }) && "Enter a year like 2028";
const satError = (value: string) => rangeError(value, SAT_SECTION_RANGE.min, SAT_SECTION_RANGE.max, { integer: true });
const actError = (value: string) => rangeError(value, ACT_SCORE_RANGE.min, ACT_SCORE_RANGE.max, { integer: true });
const percentError = (value: string) => rangeError(value, 0, 100);
const yearGpaError = (value: string) => rangeError(value, 0, 100);

export function getSectionErrors(section: Phase1SectionKey, value: unknown): string[] {
  const errors: string[] = [];
  const push = (error: string | null | false | undefined, where: string) => {
    if (error) errors.push(`${where}: ${error}`);
  };
  if (section === "personal") {
    const p = value as DossierPersonal;
    push(futureDateError(p.dateOfBirth), "Date of birth");
  } else if (section === "academics") {
    const a = value as DossierAcademics;
    push(graduationYearError(a.graduationYear), "Graduation year");
    push(validateGpaInput(a.unweightedGpa.value, a.unweightedGpa.scale), "Unweighted GPA");
    push(validateGpaInput(a.weightedGpa.value, a.weightedGpa.scale), "Weighted GPA");
    push(validateGpaInput(a.collegePrepGpa.value, a.collegePrepGpa.scale), "College Prep GPA");
  } else if (section === "testing") {
    const t = value as DossierTesting;
    t.attempts.forEach((attempt, i) => {
      const where = `Attempt ${i + 1}`;
      push(futureDateError(attempt.date), where);
      if (attempt.test === "SAT") {
        push(satError(attempt.readingWriting), `${where} Reading & Writing`);
        push(satError(attempt.math), `${where} Math`);
      } else {
        for (const key of ["english", "math", "reading", "science", "total"] as const) push(actError(attempt[key]), `${where} ${key}`);
      }
    });
  } else if (section === "coursework") {
    const c = value as DossierCoursework;
    for (const level of GRADE_LEVELS) {
      const year = c.years[level];
      push(yearGpaError(year.gpaUnweighted), `Grade ${level} unweighted GPA`);
      push(yearGpaError(year.gpaWeighted), `Grade ${level} weighted GPA`);
      year.courses.forEach((course, i) => {
        for (const key of ["sem1Percent", "sem2Percent", "finalPercent"] as const) push(percentError(course[key]), `Grade ${level} row ${i + 1}`);
      });
    }
    c.apIbCompleted.forEach((row, i) => push(rangeError(row.score, 1, AP_IB_MAX_SCORE[row.program], { integer: true }), `AP/IB row ${i + 1} score`));
    push(rangeError(c.apIbPlannedTotal, 0, 40, { integer: true }), "Planned AP/IB total");
  }
  return Array.from(new Set(errors));
}

// ---------------------------------------------------------------------------
// Personal information
// ---------------------------------------------------------------------------

export function PersonalForm({ value, onChange, email }: { value: DossierPersonal; onChange: (v: DossierPersonal) => void; email: string }) {
  const set = (key: keyof DossierPersonal) => (v: string) => onChange({ ...value, [key]: v });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField id="personal-firstName" label="First name" required value={value.firstName} onChange={set("firstName")} maxLength={100} />
      <TextField id="personal-lastName" label="Last name" required value={value.lastName} onChange={set("lastName")} maxLength={100} />
      <SelectField id="personal-gender" label="Gender" required options={GENDER_OPTIONS} value={value.gender} onChange={set("gender")} />
      <TextField
        id="personal-dob"
        label="Date of birth"
        required
        type="date"
        value={value.dateOfBirth}
        onChange={set("dateOfBirth")}
        error={futureDateError(value.dateOfBirth)}
      />
      <TextField id="personal-email" label="Email" type="email" value={email} onChange={() => undefined} disabled hint="From your AES account." />
      <TextField id="personal-phone" label="Contact number" required type="tel" inputMode="tel" value={value.contactNumber} onChange={set("contactNumber")} maxLength={30} placeholder="e.g. (408) 555-0123" />
      <TextField id="personal-city" label="City" required value={value.city} onChange={set("city")} maxLength={100} />
      <TextField id="personal-state" label="State" required value={value.state} onChange={set("state")} maxLength={100} placeholder="e.g. California" />
      <CountryField value={value.country} onChange={set("country")} />
    </div>
  );
}

function CountryField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const selectedCountry = COUNTRY_OPTIONS.find((country) => country.code === value);

  return (
    <FieldShell id="personal-country" label="Country" required hint="Search by country name or code.">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            id="personal-country"
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls="personal-country-options"
            className="flex h-9 w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 text-left text-sm text-slate-900 shadow-sm transition-colors hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            <span className="truncate">{selectedCountry?.name || "Select a country"}</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
          <Command>
            <CommandInput placeholder="Search countries..." aria-label="Search countries" />
            <CommandList id="personal-country-options" className="max-h-64">
              <CommandEmpty>No country found.</CommandEmpty>
              <CommandGroup>
                {COUNTRY_OPTIONS.map((country) => (
                  <CommandItem
                    key={country.code}
                    value={country.name}
                    keywords={country.code === "US" ? ["US", "USA", "America", "United States of America"] : [country.code]}
                    onSelect={() => {
                      onChange(country.code);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("mr-2 h-4 w-4", value === country.code ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{country.name}</span>
                    <span className="ml-3 text-xs text-slate-400">{country.code}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </FieldShell>
  );
}

// ---------------------------------------------------------------------------
// Academic information
// ---------------------------------------------------------------------------

export function AcademicsForm({
  value,
  onChange,
  currentGrade,
}: {
  value: DossierAcademics;
  onChange: (v: DossierAcademics) => void;
  currentGrade: number | null;
}) {
  const set = <K extends keyof DossierAcademics>(key: K) => (v: DossierAcademics[K]) => onChange({ ...value, [key]: v });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextField id="academics-school" label="High school name" required value={value.highSchoolName} onChange={set("highSchoolName")} maxLength={200} />
      <TextField id="academics-district" label="School district" required value={value.schoolDistrict} onChange={set("schoolDistrict")} maxLength={200} />
      <TextField
        id="academics-gradYear"
        label="Graduation year"
        required
        inputMode="numeric"
        maxLength={4}
        value={value.graduationYear}
        onChange={set("graduationYear")}
        error={graduationYearError(value.graduationYear) || null}
        placeholder="e.g. 2028"
      />
      <FieldDisplay label="Current grade" value={describeGrade(currentGrade)} hint="Worked out from your graduation year." />
      <GpaField id="academics-unweighted" label="Unweighted GPA" required value={value.unweightedGpa} onChange={set("unweightedGpa")} />
      <GpaField id="academics-weighted" label="Weighted GPA" value={value.weightedGpa} onChange={set("weightedGpa")} hint="Leave blank if your school doesn't weight." />
      <GpaField id="academics-collegePrep" label="College Prep GPA (if available)" value={value.collegePrepGpa} onChange={set("collegePrepGpa")} />
      <TextField id="academics-rank" label="Class rank (if known)" value={value.classRank} onChange={set("classRank")} maxLength={50} placeholder="e.g. 12 / 450, top 10%" />
    </div>
  );
}

function FieldDisplay({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-slate-600">{label}</p>
      <p className="flex h-9 items-center rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800">{value}</p>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Standardized tests
// ---------------------------------------------------------------------------

export function TestingForm({ value, onChange }: { value: DossierTesting; onChange: (v: DossierTesting) => void }) {
  const satRows = value.attempts.filter((a) => a.test === "SAT");
  const actRows = value.attempts.filter((a) => a.test === "ACT");
  const showSat = value.testType === "SAT" || value.testType === "Both";
  const showAct = value.testType === "ACT" || value.testType === "Both";

  const replaceRows = (test: "SAT" | "ACT", rows: TestAttempt[]) => {
    const withTotals =
      test === "SAT"
        ? rows.map((row) => {
            const ok = !satError(row.readingWriting) && !satError(row.math) && row.readingWriting && row.math;
            return { ...row, total: ok ? String(Number(row.readingWriting) + Number(row.math)) : "" };
          })
        : rows;
    onChange({ ...value, attempts: [...value.attempts.filter((a) => a.test !== test), ...withTotals] });
  };

  const satColumns: TableColumn<TestAttempt>[] = [
    { key: "date", label: "Attempt date", type: "date", width: "170px", validate: futureDateError },
    { key: "readingWriting", label: "Reading & Writing", type: "number", placeholder: "200–800", validate: satError },
    { key: "math", label: "Math", type: "number", placeholder: "200–800", validate: satError },
    { key: "total", label: "Total", readOnly: true, placeholder: "auto" },
  ];
  const actColumns: TableColumn<TestAttempt>[] = [
    { key: "date", label: "Attempt date", type: "date", width: "170px", validate: futureDateError },
    { key: "english", label: "English", type: "number", placeholder: "1–36", validate: actError },
    { key: "math", label: "Math", type: "number", placeholder: "1–36", validate: actError },
    { key: "reading", label: "Reading", type: "number", placeholder: "1–36", validate: actError },
    { key: "science", label: "Science", type: "number", placeholder: "1–36", validate: actError },
    { key: "total", label: "Composite", type: "number", placeholder: "1–36", validate: actError },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectField
          id="testing-status"
          label="Standardized tests"
          required
          options={TEST_STATUS_OPTIONS}
          value={value.status}
          onChange={(status) => onChange({ ...value, status: status as DossierTesting["status"], ...(status !== "taken" ? { testType: "", attempts: [] } : {}) })}
        />
        {value.status === "taken" && (
          <>
            <SelectField
              id="testing-type"
              label="Which test?"
              required
              options={TEST_TYPE_OPTIONS}
              value={value.testType}
              onChange={(testType) => {
                const keep = (a: TestAttempt) => testType === "Both" || a.test === testType;
                onChange({ ...value, testType: testType as DossierTesting["testType"], attempts: value.attempts.filter(keep) });
              }}
            />
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600">How many times?</p>
              <p className="flex h-9 items-center rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800">
                {value.attempts.length} {value.attempts.length === 1 ? "attempt" : "attempts"}
              </p>
              <p className="text-[11px] text-slate-400">Counts the rows you add below.</p>
            </div>
          </>
        )}
      </div>

      {value.status === "not_taken" && (
        <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          No problem. You can update this section after you take the SAT or ACT.
        </p>
      )}

      {showSat && (
        <SubSection title="SAT attempts" description="Total is added up for you.">
          <EditableTable
            idPrefix="sat"
            rows={satRows}
            columns={satColumns}
            onChange={(rows) => replaceRows("SAT", rows)}
            createRow={() => createEmptyTestAttempt("SAT", newRowId())}
            addLabel="Add SAT attempt"
            limit={DOSSIER_LIMITS.testAttempts - actRows.length}
          />
        </SubSection>
      )}
      {showAct && (
        <SubSection title="ACT attempts">
          <EditableTable
            idPrefix="act"
            rows={actRows}
            columns={actColumns}
            onChange={(rows) => replaceRows("ACT", rows)}
            createRow={() => createEmptyTestAttempt("ACT", newRowId())}
            addLabel="Add ACT attempt"
            limit={DOSSIER_LIMITS.testAttempts - satRows.length}
          />
        </SubSection>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Course rigor & progression
// ---------------------------------------------------------------------------

const courseColumns: TableColumn<CourseRow>[] = [
  { key: "subject", label: "Subject", width: "26%", placeholder: "e.g. AP Chemistry", maxLength: 120 },
  { key: "sem1Grade", label: "Sem 1 grade", placeholder: "A", maxLength: 8 },
  { key: "sem1Percent", label: "Sem 1 %", type: "number", placeholder: "0–100", validate: percentError },
  { key: "sem2Grade", label: "Sem 2 grade", placeholder: "A-", maxLength: 8 },
  { key: "sem2Percent", label: "Sem 2 %", type: "number", placeholder: "0–100", validate: percentError },
  { key: "finalGrade", label: "Final grade", placeholder: "A", maxLength: 8 },
  { key: "finalPercent", label: "Final %", type: "number", placeholder: "0–100", validate: percentError },
];

export function CourseworkForm({
  value,
  onChange,
  currentGrade,
}: {
  value: DossierCoursework;
  onChange: (v: DossierCoursework) => void;
  currentGrade: number | null;
}) {
  const visible = getVisibleGradeLevels(currentGrade);
  const setYear = (level: GradeLevel, patch: Partial<DossierCoursework["years"][GradeLevel]>) =>
    onChange({ ...value, years: { ...value.years, [level]: { ...value.years[level], ...patch } } });

  const completedColumns: TableColumn<ApIbCompletedRow>[] = [
    { key: "program", label: "AP / IB", type: "select", options: AP_IB_PROGRAMS, width: "90px" },
    { key: "subject", label: "Subject", placeholder: "e.g. AP World History", maxLength: 120 },
    { key: "gradeLevel", label: "Taken in", type: "select", options: GRADE_LEVELS.map((g) => ({ value: g, label: `Grade ${g}` })), width: "120px" },
    {
      key: "score",
      label: "Score",
      type: "number",
      width: "110px",
      placeholder: "AP 1–5 / IB 1–7",
      validate: (v, row) => rangeError(v, 1, AP_IB_MAX_SCORE[row.program], { integer: true }),
    },
  ];
  const currentColumns: TableColumn<ApIbCurrentRow>[] = [
    { key: "program", label: "AP / IB", type: "select", options: AP_IB_PROGRAMS, width: "90px" },
    { key: "subject", label: "Subject", placeholder: "e.g. AP Calculus BC", maxLength: 120 },
  ];
  const outsideColumns: TableColumn<OutsideCourseRow>[] = [
    { key: "name", label: "Course name", maxLength: 200 },
    { key: "provider", label: "Course taken from", placeholder: "e.g. Community college, Coursera", maxLength: 200 },
    { key: "finalExamDate", label: "Final exam date", type: "date", width: "170px" },
    { key: "grade", label: "Grade", width: "100px", maxLength: 20 },
  ];

  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        {currentGrade === null
          ? "Add your graduation year in Academic Information so we only ask for the grades you've reached."
          : currentGrade < 9
            ? `You're in ${describeGrade(currentGrade).toLowerCase()}, so there are no high school grades to enter yet.`
            : `Fill in grades ${visible[0]}–${visible[visible.length - 1]}: only what's available so far for ${describeGrade(currentGrade).toLowerCase()}.`}
      </p>

      {visible.map((level) => {
        const year = value.years[level];
        const inProgress = currentGrade !== null && Number(level) === currentGrade;
        return (
          <SubSection key={level} title={`Courses in Grade ${level}${inProgress ? " (current)" : ""}`} description={inProgress ? "Enter only the grades you have so far." : undefined}>
            <EditableTable
              idPrefix={`grade${level}`}
              rows={year.courses}
              columns={courseColumns}
              onChange={(courses) => setYear(level, { courses })}
              createRow={() => createEmptyCourseRow(newRowId())}
              addLabel={`Add Grade ${level} course`}
              limit={DOSSIER_LIMITS.coursesPerYear}
            />
            <div className="grid max-w-md grid-cols-2 gap-3">
              <TextField
                id={`grade${level}-gpa-unweighted`}
                label={`Grade ${level} GPA (unweighted)`}
                inputMode="decimal"
                value={year.gpaUnweighted}
                onChange={(gpaUnweighted) => setYear(level, { gpaUnweighted })}
                error={yearGpaError(year.gpaUnweighted)}
              />
              <TextField
                id={`grade${level}-gpa-weighted`}
                label={`Grade ${level} GPA (weighted)`}
                inputMode="decimal"
                value={year.gpaWeighted}
                onChange={(gpaWeighted) => setYear(level, { gpaWeighted })}
                error={yearGpaError(year.gpaWeighted)}
              />
            </div>
          </SubSection>
        );
      })}

      <SubSection title="AP / IB courses completed" description="AP scores are 1–5, IB scores are 1–7.">
        <EditableTable
          idPrefix="apib-done"
          rows={value.apIbCompleted}
          columns={completedColumns}
          onChange={(apIbCompleted) => onChange({ ...value, apIbCompleted })}
          createRow={(): ApIbCompletedRow => ({ id: newRowId(), program: "AP", subject: "", gradeLevel: "", score: "" })}
          addLabel="Add completed AP/IB course"
          limit={DOSSIER_LIMITS.apIbCompleted}
        />
      </SubSection>

      <SubSection title="AP / IB courses currently studying">
        <EditableTable
          idPrefix="apib-now"
          rows={value.apIbCurrent}
          columns={currentColumns}
          onChange={(apIbCurrent) => onChange({ ...value, apIbCurrent })}
          createRow={(): ApIbCurrentRow => ({ id: newRowId(), program: "AP", subject: "" })}
          addLabel="Add current AP/IB course"
          limit={DOSSIER_LIMITS.apIbCurrent}
        />
      </SubSection>

      <div className="max-w-xs">
        <TextField
          id="apib-planned"
          label="Total AP/IB courses planned by graduation"
          inputMode="numeric"
          value={value.apIbPlannedTotal}
          onChange={(apIbPlannedTotal) => onChange({ ...value, apIbPlannedTotal })}
          error={rangeError(value.apIbPlannedTotal, 0, 40, { integer: true })}
        />
      </div>

      <SubSection title="Outside-of-school courses">
        <EditableTable
          idPrefix="outside"
          rows={value.outsideCourses}
          columns={outsideColumns}
          onChange={(outsideCourses) => onChange({ ...value, outsideCourses })}
          createRow={() => ({ id: newRowId(), name: "", provider: "", finalExamDate: "", grade: "" })}
          addLabel="Add outside course"
          limit={DOSSIER_LIMITS.outsideCourses}
        />
      </SubSection>
    </div>
  );
}
