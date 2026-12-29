// College Prep Dossier: the onboarding questionnaire for College Prep students.
// Shared by the student API route and the dashboard UI.
//
// Phase 1 (live): personal info, academic info, standardized tests, course rigor & progression.
// Phase 2 (built, hidden until the DOSSIER_PHASE_2_ENABLED env var is "true"): major & career, projects, extracurriculars,
// college preferences, counselor notes.

import { normalizeCountryCode } from "@/lib/countries";

export const COLLEGE_PREP_PROGRAM = 'College Prep';
export const UACHIEVE_COLLEGE_PREP_PROGRAM = 'UACHIEVE College Prep';
export const COLLEGE_PREP_PROGRAM_NAMES = [COLLEGE_PREP_PROGRAM, UACHIEVE_COLLEGE_PREP_PROGRAM].map((program) => program.toLowerCase());

/** True when a program label matches College Prep or UACHIEVE College Prep (case-insensitive, trimmed). */
export function isCollegePrepProgramName(program: string | null | undefined): boolean {
  return COLLEGE_PREP_PROGRAM_NAMES.includes((program || '').trim().toLowerCase());
}

/**
 * Phase 2 (Steps 2–4) stays hidden until Phase 1 has rolled out successfully.
 * Turn it on without a code change by setting the server env var DOSSIER_PHASE_2_ENABLED=true
 * (e.g. in Vercel → Settings → Environment Variables) and redeploying.
 * While it is off, Steps 2–4 show as "Coming soon" and the API only accepts Phase 1 sections.
 */
export function isDossierPhase2Enabled(): boolean {
  return process.env.DOSSIER_PHASE_2_ENABLED === 'true';
}

type EnrollmentLike = {
  program?: string | null;
  isActive?: boolean | null;
  access?: string | null;
};

/** True when the student has an active, unblocked College Prep or UACHIEVE College Prep enrollment. */
export function hasCollegePrepAccess(enrollments: readonly EnrollmentLike[] | null | undefined): boolean {
  if (!Array.isArray(enrollments)) return false;
  return enrollments.some(
    (enrollment) =>
      isCollegePrepProgramName(enrollment.program) &&
      enrollment.isActive !== false &&
      (enrollment.access || 'unblocked') !== 'blocked',
  );
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export const GENDER_OPTIONS = ['Female', 'Male', 'Non-binary', 'Prefer not to say', 'Other'] as const;

export const GPA_SCALES = [
  { value: '4', label: 'Out of 4.0' },
  { value: '5', label: 'Out of 5.0' },
  { value: '100', label: 'Percentage (out of 100)' },
] as const;
export type GpaScale = (typeof GPA_SCALES)[number]['value'];

export const TEST_STATUS_OPTIONS = [
  { value: 'taken', label: 'Taken' },
  { value: 'not_taken', label: 'Not taken' },
] as const;
export const TEST_TYPE_OPTIONS = ['SAT', 'ACT', 'Both'] as const;
export type StandardTest = 'SAT' | 'ACT';

export const GRADE_LEVELS = ['9', '10', '11', '12'] as const;
export type GradeLevel = (typeof GRADE_LEVELS)[number];

export const AP_IB_PROGRAMS = ['AP', 'IB'] as const;
export type ApIbProgram = (typeof AP_IB_PROGRAMS)[number];
export const AP_IB_MAX_SCORE: Record<ApIbProgram, number> = { AP: 5, IB: 7 };

export const SAT_SECTION_RANGE = { min: 200, max: 800 } as const;
export const ACT_SCORE_RANGE = { min: 1, max: 36 } as const;

// Phase 2 options
export const YES_NO_OPTIONS = ['Yes', 'No'] as const;
export const ACTIVITY_CATEGORIES = ['Research', 'Volunteer', 'Job', 'Sport', 'Arts', 'Academic/Competition', 'Other'] as const;
export const COLLEGE_CRITERIA = [
  { key: 'majors', label: 'Majors / Academic Programs Offered' },
  { key: 'neighborhood', label: 'Campus Neighborhood (Urban, Suburban, Rural)' },
  { key: 'diversity', label: 'Diversity & Student Demographics' },
  { key: 'location', label: 'Geographic Location / Climate' },
  { key: 'studentLife', label: 'Student Life & Campus Culture' },
  { key: 'cost', label: 'Tuition Cost & Financial Aid Availability' },
  { key: 'prestige', label: 'Prestige & National Ranking' },
  { key: 'size', label: 'Population Size' },
] as const;
export type CollegeCriterionKey = (typeof COLLEGE_CRITERIA)[number]['key'];

// ---------------------------------------------------------------------------
// Types: Phase 1
// ---------------------------------------------------------------------------

export type DossierPersonal = {
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string; // YYYY-MM-DD
  contactNumber: string;
  city: string;
  state: string;
  country: string;
};

export type GpaEntry = { value: string; scale: GpaScale | '' };

export type DossierAcademics = {
  highSchoolName: string;
  schoolDistrict: string;
  graduationYear: string;
  unweightedGpa: GpaEntry;
  weightedGpa: GpaEntry;
  collegePrepGpa: GpaEntry;
  classRank: string;
};

export type TestAttempt = {
  id: string;
  test: StandardTest;
  date: string;
  // SAT
  readingWriting: string;
  // SAT (200-800) or ACT (1-36)
  math: string;
  // ACT
  english: string;
  reading: string;
  science: string;
  /** SAT total (computed) or ACT composite (entered). */
  total: string;
};

export type DossierTesting = {
  status: 'taken' | 'not_taken' | '';
  testType: 'SAT' | 'ACT' | 'Both' | '';
  attempts: TestAttempt[];
};

export type CourseRow = {
  id: string;
  subject: string;
  sem1Grade: string;
  sem1Percent: string;
  sem2Grade: string;
  sem2Percent: string;
  finalGrade: string;
  finalPercent: string;
};

export type GradeYearRecord = {
  courses: CourseRow[];
  gpaUnweighted: string;
  gpaWeighted: string;
};

export type ApIbCompletedRow = { id: string; program: ApIbProgram; subject: string; gradeLevel: GradeLevel | ''; score: string };
export type ApIbCurrentRow = { id: string; program: ApIbProgram; subject: string };
export type OutsideCourseRow = { id: string; name: string; provider: string; finalExamDate: string; grade: string };

export type DossierCoursework = {
  years: Record<GradeLevel, GradeYearRecord>;
  apIbCompleted: ApIbCompletedRow[];
  apIbCurrent: ApIbCurrentRow[];
  apIbPlannedTotal: string;
  outsideCourses: OutsideCourseRow[];
};

// ---------------------------------------------------------------------------
// Types: Phase 2
// ---------------------------------------------------------------------------

export type DossierMajorCareer = {
  primaryMajors: string;
  secondaryMajors: string;
  majorDictatesSelection: string; // Yes / No
  topActivities: string[]; // 3
};

export type ResearchProject = { id: string; title: string; mentor: string; methodologies: string; outputStatus: string };
export type BlogArticle = { title: string; summary: string };
export type DossierProjects = {
  research: ResearchProject[];
  blog: {
    url: string;
    theme: string;
    motivation: string;
    duration: string;
    metrics: string;
    articles: BlogArticle[]; // 3
  };
};

export type ActivityEntry = {
  id: string;
  activity: string;
  role: string;
  organization: string;
  startDate: string;
  endDate: string;
  weeksPerYear: string;
  hoursPerWeek: string;
  leadership: string; // Yes / No
  leadershipDetails: string;
  category: string;
  description: string; // within 150 words
  impact: string;
  awards: string;
  evidenceLink: string;
  priority: string; // 1-10
};

export type DossierExtracurriculars = {
  clubs: ActivityEntry[];
  service: ActivityEntry[];
  athletics: { isVarsity: string; sport: string; ncaaRecruit: string; achievements: string };
  arts: string;
  familyResponsibilities: string;
};

export type DossierCollegePreferences = {
  schools: string[]; // 5
  criteriaRanking: Record<CollegeCriterionKey, string>; // 1-8
};

export type DossierCounselorNotes = { notes: string };

export type CollegePrepDossierData = {
  personal: DossierPersonal;
  academics: DossierAcademics;
  testing: DossierTesting;
  coursework: DossierCoursework;
  majorCareer: DossierMajorCareer;
  projects: DossierProjects;
  extracurriculars: DossierExtracurriculars;
  collegePreferences: DossierCollegePreferences;
  counselorNotes: DossierCounselorNotes;
};

export type DossierSectionKey = keyof CollegePrepDossierData;

export const PHASE_1_SECTIONS = ['personal', 'academics', 'testing', 'coursework'] as const;
export const PHASE_2_SECTIONS = ['majorCareer', 'projects', 'extracurriculars', 'collegePreferences', 'counselorNotes'] as const;
export type Phase1SectionKey = (typeof PHASE_1_SECTIONS)[number];
export const DOSSIER_SECTION_KEYS: readonly DossierSectionKey[] = [...PHASE_1_SECTIONS, ...PHASE_2_SECTIONS];

export const DOSSIER_SECTION_LABELS: Record<DossierSectionKey, string> = {
  personal: 'Personal Information',
  academics: 'Academic Information',
  testing: 'Standardized Tests',
  coursework: 'Course Rigor & Progression',
  majorCareer: 'Major & Career Intention',
  projects: 'Capstone Projects & Intellectual Output',
  extracurriculars: 'Extracurricular Profile',
  collegePreferences: 'College Preferences & Initial List',
  counselorNotes: 'Additional Notes & Counselor Context',
};

/** Steps shown in the dossier header. Step 1 is Phase 1; the rest are Phase 2. */
export const DOSSIER_STEPS: ReadonlyArray<{ title: string; sections: readonly DossierSectionKey[] }> = [
  { title: 'Profile & Academics', sections: PHASE_1_SECTIONS },
  { title: 'Major & Projects', sections: ['majorCareer', 'projects'] },
  { title: 'Activities', sections: ['extracurriculars'] },
  { title: 'College Preferences', sections: ['collegePreferences', 'counselorNotes'] },
];

export const DOSSIER_LIMITS = {
  testAttempts: 12,
  coursesPerYear: 15,
  apIbCompleted: 30,
  apIbCurrent: 15,
  outsideCourses: 15,
  research: 3,
  activitiesPerCategory: 10,
} as const;

export function editableDossierSections(phase2Enabled = isDossierPhase2Enabled()): readonly DossierSectionKey[] {
  return phase2Enabled ? DOSSIER_SECTION_KEYS : PHASE_1_SECTIONS;
}

// ---------------------------------------------------------------------------
// Empty values
// ---------------------------------------------------------------------------

const emptyGpa = (): GpaEntry => ({ value: '', scale: '' });
const emptyYear = (): GradeYearRecord => ({ courses: [], gpaUnweighted: '', gpaWeighted: '' });

export function createEmptyDossier(): CollegePrepDossierData {
  return {
    personal: { firstName: '', lastName: '', gender: '', dateOfBirth: '', contactNumber: '', city: '', state: '', country: '' },
    academics: {
      highSchoolName: '',
      schoolDistrict: '',
      graduationYear: '',
      unweightedGpa: emptyGpa(),
      weightedGpa: emptyGpa(),
      collegePrepGpa: emptyGpa(),
      classRank: '',
    },
    testing: { status: '', testType: '', attempts: [] },
    coursework: {
      years: { '9': emptyYear(), '10': emptyYear(), '11': emptyYear(), '12': emptyYear() },
      apIbCompleted: [],
      apIbCurrent: [],
      apIbPlannedTotal: '',
      outsideCourses: [],
    },
    majorCareer: { primaryMajors: '', secondaryMajors: '', majorDictatesSelection: '', topActivities: ['', '', ''] },
    projects: {
      research: [],
      blog: { url: '', theme: '', motivation: '', duration: '', metrics: '', articles: [0, 1, 2].map(() => ({ title: '', summary: '' })) },
    },
    extracurriculars: {
      clubs: [],
      service: [],
      athletics: { isVarsity: '', sport: '', ncaaRecruit: '', achievements: '' },
      arts: '',
      familyResponsibilities: '',
    },
    collegePreferences: {
      schools: ['', '', '', '', ''],
      criteriaRanking: Object.fromEntries(COLLEGE_CRITERIA.map((c) => [c.key, ''])) as Record<CollegeCriterionKey, string>,
    },
    counselorNotes: { notes: '' },
  };
}

export function createEmptyTestAttempt(test: StandardTest, id: string): TestAttempt {
  return { id, test, date: '', readingWriting: '', math: '', english: '', reading: '', science: '', total: '' };
}

export function createEmptyCourseRow(id: string): CourseRow {
  return { id, subject: '', sem1Grade: '', sem1Percent: '', sem2Grade: '', sem2Percent: '', finalGrade: '', finalPercent: '' };
}

// ---------------------------------------------------------------------------
// Sanitizing helpers (input is untrusted JSON from the client or the DB)
// ---------------------------------------------------------------------------

const SHORT = 200;
const LONG = 3000;

const str = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : typeof value === 'number' && Number.isFinite(value) ? String(value).slice(0, max) : '';

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const rowId = (value: unknown, index: number): string => {
  const id = str(value, 64);
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : `row-${index}-${Date.now().toString(36)}`;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: unknown): string => {
  const v = str(value, 10);
  if (!DATE_RE.test(v)) return '';
  const parsed = new Date(`${v}T00:00:00Z`);
  // Reject dates JS would roll over (e.g. Feb 31 → Mar 3).
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v ? v : '';
};

const oneOf = <T extends string>(value: unknown, options: readonly T[]): T | '' => {
  const v = str(value, SHORT);
  return (options as readonly string[]).includes(v) ? (v as T) : '';
};

const url = (value: unknown): string => {
  const v = str(value, 500);
  return /^https?:\/\/\S+$/i.test(v) ? v : '';
};

/** A number within [min, max] as a normalized string, or '' when missing/invalid. */
export function numberInRange(value: unknown, min: number, max: number, opts: { integer?: boolean; decimals?: number } = {}): string {
  const raw = typeof value === 'number' ? String(value) : str(value, 20);
  if (!raw) return '';
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return '';
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return '';
  if (opts.integer) return Number.isInteger(n) ? String(n) : '';
  const decimals = opts.decimals ?? 2;
  return String(Math.round(n * 10 ** decimals) / 10 ** decimals);
}

/** Letter / pass-fail style grades: "A+", "B-", "P", "93". */
const letterGrade = (value: unknown): string => str(value, 8);
const percent = (value: unknown): string => numberInRange(value, 0, 100, { decimals: 2 });

function list<T>(value: unknown, limit: number, mapRow: (row: Record<string, unknown>, index: number) => T): T[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, limit).map((raw, index) => mapRow(asRecord(raw), index));
}

function fixedStrings(value: unknown, length: number, max: number): string[] {
  const arr = Array.isArray(value) ? value : [];
  return Array.from({ length }, (_, i) => str(arr[i], max));
}

function gpa(value: unknown): GpaEntry {
  const r = asRecord(value);
  const scale = oneOf(r.scale, GPA_SCALES.map((s) => s.value));
  const max = scale ? Number(scale) : 100;
  return { scale, value: numberInRange(r.value, 0, max, { decimals: 2 }) };
}

/** Phase 1 validation used by the UI to show inline errors. Returns a message or null. */
export function validateGpaInput(value: string, scale: GpaScale | ''): string | null {
  if (!value.trim()) return null;
  if (!scale) return 'Choose a scale';
  return numberInRange(value, 0, Number(scale)) ? null : `Enter a number from 0 to ${scale}`;
}

// ---------------------------------------------------------------------------
// Section sanitizers
// ---------------------------------------------------------------------------

function sanitizeAttempt(raw: Record<string, unknown>, index: number, testType: DossierTesting['testType']): TestAttempt {
  const test: StandardTest = testType === 'SAT' || testType === 'ACT' ? testType : oneOf(raw.test, ['SAT', 'ACT'] as const) || 'SAT';
  const attempt = createEmptyTestAttempt(test, rowId(raw.id, index));
  attempt.date = date(raw.date);
  if (test === 'SAT') {
    attempt.readingWriting = numberInRange(raw.readingWriting, SAT_SECTION_RANGE.min, SAT_SECTION_RANGE.max, { integer: true });
    attempt.math = numberInRange(raw.math, SAT_SECTION_RANGE.min, SAT_SECTION_RANGE.max, { integer: true });
    attempt.total = attempt.readingWriting && attempt.math ? String(Number(attempt.readingWriting) + Number(attempt.math)) : '';
  } else {
    const act = (v: unknown) => numberInRange(v, ACT_SCORE_RANGE.min, ACT_SCORE_RANGE.max, { integer: true });
    attempt.english = act(raw.english);
    attempt.math = act(raw.math);
    attempt.reading = act(raw.reading);
    attempt.science = act(raw.science);
    attempt.total = act(raw.total); // composite
  }
  return attempt;
}

function sanitizeCourse(r: Record<string, unknown>, index: number): CourseRow {
  return {
    id: rowId(r.id, index),
    subject: str(r.subject, 120),
    sem1Grade: letterGrade(r.sem1Grade),
    sem1Percent: percent(r.sem1Percent),
    sem2Grade: letterGrade(r.sem2Grade),
    sem2Percent: percent(r.sem2Percent),
    finalGrade: letterGrade(r.finalGrade),
    finalPercent: percent(r.finalPercent),
  };
}

function sanitizeActivity(r: Record<string, unknown>, index: number): ActivityEntry {
  return {
    id: rowId(r.id, index),
    activity: str(r.activity, SHORT),
    role: str(r.role, SHORT),
    organization: str(r.organization, SHORT),
    startDate: date(r.startDate),
    endDate: date(r.endDate),
    weeksPerYear: numberInRange(r.weeksPerYear, 0, 52, { integer: true }),
    hoursPerWeek: numberInRange(r.hoursPerWeek, 0, 168, { decimals: 1 }),
    leadership: oneOf(r.leadership, YES_NO_OPTIONS),
    leadershipDetails: str(r.leadershipDetails, SHORT),
    category: oneOf(r.category, ACTIVITY_CATEGORIES),
    description: str(r.description, 1200), // ~150 words
    impact: str(r.impact, 1000),
    awards: str(r.awards, 500),
    evidenceLink: url(r.evidenceLink),
    priority: numberInRange(r.priority, 1, 10, { integer: true }),
  };
}

type Sanitizers = { [K in DossierSectionKey]: (value: unknown) => CollegePrepDossierData[K] };

const sanitizers: Sanitizers = {
  personal: (value) => {
    const r = asRecord(value);
    return {
      firstName: str(r.firstName, 100),
      lastName: str(r.lastName, 100),
      gender: oneOf(r.gender, GENDER_OPTIONS),
      dateOfBirth: date(r.dateOfBirth),
      contactNumber: str(r.contactNumber, 30).replace(/[^\d+()\-.\s]/g, ''),
      city: str(r.city, 100),
      state: str(r.state, 100),
      country: normalizeCountryCode(r.country),
    };
  },
  academics: (value) => {
    const r = asRecord(value);
    return {
      highSchoolName: str(r.highSchoolName, SHORT),
      schoolDistrict: str(r.schoolDistrict, SHORT),
      graduationYear: numberInRange(r.graduationYear, 2000, 2100, { integer: true }),
      unweightedGpa: gpa(r.unweightedGpa),
      weightedGpa: gpa(r.weightedGpa),
      collegePrepGpa: gpa(r.collegePrepGpa),
      classRank: str(r.classRank, 50),
    };
  },
  testing: (value) => {
    const r = asRecord(value);
    const status = oneOf(r.status, ['taken', 'not_taken'] as const);
    const testType = status === 'taken' ? oneOf(r.testType, TEST_TYPE_OPTIONS) : '';
    return {
      status,
      testType,
      attempts: status === 'taken' ? list(r.attempts, DOSSIER_LIMITS.testAttempts, (row, i) => sanitizeAttempt(row, i, testType)) : [],
    };
  },
  coursework: (value) => {
    const r = asRecord(value);
    const years = asRecord(r.years);
    const sanitizeYear = (raw: unknown): GradeYearRecord => {
      const y = asRecord(raw);
      return {
        courses: list(y.courses, DOSSIER_LIMITS.coursesPerYear, sanitizeCourse),
        gpaUnweighted: numberInRange(y.gpaUnweighted, 0, 100),
        gpaWeighted: numberInRange(y.gpaWeighted, 0, 100),
      };
    };
    return {
      years: { '9': sanitizeYear(years['9']), '10': sanitizeYear(years['10']), '11': sanitizeYear(years['11']), '12': sanitizeYear(years['12']) },
      apIbCompleted: list(r.apIbCompleted, DOSSIER_LIMITS.apIbCompleted, (row, i) => {
        const program = oneOf(row.program, AP_IB_PROGRAMS) || 'AP';
        return {
          id: rowId(row.id, i),
          program,
          subject: str(row.subject, 120),
          gradeLevel: oneOf(row.gradeLevel, GRADE_LEVELS),
          score: numberInRange(row.score, 1, AP_IB_MAX_SCORE[program], { integer: true }),
        };
      }),
      apIbCurrent: list(r.apIbCurrent, DOSSIER_LIMITS.apIbCurrent, (row, i) => ({
        id: rowId(row.id, i),
        program: oneOf(row.program, AP_IB_PROGRAMS) || 'AP',
        subject: str(row.subject, 120),
      })),
      apIbPlannedTotal: numberInRange(r.apIbPlannedTotal, 0, 40, { integer: true }),
      outsideCourses: list(r.outsideCourses, DOSSIER_LIMITS.outsideCourses, (row, i) => ({
        id: rowId(row.id, i),
        name: str(row.name, SHORT),
        provider: str(row.provider, SHORT),
        finalExamDate: date(row.finalExamDate),
        grade: str(row.grade, 20),
      })),
    };
  },
  majorCareer: (value) => {
    const r = asRecord(value);
    return {
      primaryMajors: str(r.primaryMajors, SHORT),
      secondaryMajors: str(r.secondaryMajors, SHORT),
      majorDictatesSelection: oneOf(r.majorDictatesSelection, YES_NO_OPTIONS),
      topActivities: fixedStrings(r.topActivities, 3, 500),
    };
  },
  projects: (value) => {
    const r = asRecord(value);
    const blog = asRecord(r.blog);
    const articles = Array.isArray(blog.articles) ? blog.articles : [];
    return {
      research: list(r.research, DOSSIER_LIMITS.research, (row, i) => ({
        id: rowId(row.id, i),
        title: str(row.title, SHORT),
        mentor: str(row.mentor, SHORT),
        methodologies: str(row.methodologies, 1000),
        outputStatus: str(row.outputStatus, 500),
      })),
      blog: {
        url: url(blog.url),
        theme: str(blog.theme, 500),
        motivation: str(blog.motivation, 1000),
        duration: str(blog.duration, 300),
        metrics: str(blog.metrics, 500),
        articles: [0, 1, 2].map((i) => {
          const a = asRecord(articles[i]);
          return { title: str(a.title, SHORT), summary: str(a.summary, 1000) };
        }),
      },
    };
  },
  extracurriculars: (value) => {
    const r = asRecord(value);
    const athletics = asRecord(r.athletics);
    return {
      clubs: list(r.clubs, DOSSIER_LIMITS.activitiesPerCategory, sanitizeActivity),
      service: list(r.service, DOSSIER_LIMITS.activitiesPerCategory, sanitizeActivity),
      athletics: {
        isVarsity: oneOf(athletics.isVarsity, YES_NO_OPTIONS),
        sport: str(athletics.sport, SHORT),
        ncaaRecruit: oneOf(athletics.ncaaRecruit, YES_NO_OPTIONS),
        achievements: str(athletics.achievements, 1000),
      },
      arts: str(r.arts, LONG),
      familyResponsibilities: str(r.familyResponsibilities, LONG),
    };
  },
  collegePreferences: (value) => {
    const r = asRecord(value);
    const ranking = asRecord(r.criteriaRanking);
    return {
      schools: fixedStrings(r.schools, 5, SHORT),
      criteriaRanking: Object.fromEntries(
        COLLEGE_CRITERIA.map((c) => [c.key, numberInRange(ranking[c.key], 1, COLLEGE_CRITERIA.length, { integer: true })]),
      ) as Record<CollegeCriterionKey, string>,
    };
  },
  counselorNotes: (value) => ({ notes: str(asRecord(value).notes, 5000) }),
};

export function isDossierSectionKey(value: unknown): value is DossierSectionKey {
  return typeof value === 'string' && (DOSSIER_SECTION_KEYS as readonly string[]).includes(value);
}

export function sanitizeDossierSection<K extends DossierSectionKey>(section: K, value: unknown): CollegePrepDossierData[K] {
  return sanitizers[section](value) as CollegePrepDossierData[K];
}

/** Normalizes a DB row (or partial object) into a full dossier. */
export function normalizeDossier(raw: unknown): CollegePrepDossierData {
  const record = asRecord(raw);
  const result = {} as Record<DossierSectionKey, unknown>;
  for (const key of DOSSIER_SECTION_KEYS) result[key] = sanitizeDossierSection(key, record[key]);
  return result as CollegePrepDossierData;
}

// ---------------------------------------------------------------------------
// Grade level
// ---------------------------------------------------------------------------

/** US school year rolls over on Aug 1: in Dec 2026 the class of 2028 is in grade 11. */
export function getCurrentGradeFromGraduationYear(graduationYear: number, now: Date = new Date()): number {
  const schoolYearEnd = now.getMonth() >= 7 ? now.getFullYear() + 1 : now.getFullYear();
  return 12 - (graduationYear - schoolYearEnd);
}

export type GradeContext = { graduationYear?: string | number | null; fallbackGrade?: string | null; now?: Date };

/**
 * Current grade from the graduation year, falling back to the grade on the student record.
 * Returns null when neither is known.
 */
export function resolveCurrentGrade({ graduationYear, fallbackGrade, now }: GradeContext): number | null {
  const year = Number(graduationYear);
  if (Number.isInteger(year) && year >= 2000 && year <= 2100) return getCurrentGradeFromGraduationYear(year, now);
  const parsed = Number.parseInt(String(fallbackGrade ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Grade levels the student fills course tables for: 9 up to the current grade (max 12). */
export function getVisibleGradeLevels(currentGrade: number | null): GradeLevel[] {
  if (currentGrade === null) return [...GRADE_LEVELS];
  return GRADE_LEVELS.filter((level) => Number(level) <= Math.min(currentGrade, 12));
}

export function describeGrade(currentGrade: number | null): string {
  if (currentGrade === null) return 'Unknown';
  if (currentGrade > 12) return 'Graduated';
  if (currentGrade < 1) return 'Pre-K / K';
  return `Grade ${currentGrade}`;
}

// ---------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------

const filled = (value: string) => value.trim().length > 0;

export type SectionContext = { fallbackGrade?: string | null; fallbackGraduationYear?: string | number | null; now?: Date };

export function currentGradeForDossier(dossier: CollegePrepDossierData, ctx: SectionContext = {}): number | null {
  return resolveCurrentGrade({
    graduationYear: dossier.academics.graduationYear || ctx.fallbackGraduationYear,
    fallbackGrade: ctx.fallbackGrade,
    now: ctx.now,
  });
}

/** Sections students may leave empty; they never block progress. */
export const DOSSIER_OPTIONAL_SECTIONS: readonly DossierSectionKey[] = ['projects', 'counselorNotes'];
export const isOptionalSection = (section: DossierSectionKey) => DOSSIER_OPTIONAL_SECTIONS.includes(section);

/** Words in a piece of text (for the 150-word activity description limit). */
export const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);
export const ACTIVITY_DESCRIPTION_WORD_LIMIT = 150;

/** What's still missing in a section (empty array = complete). Optional sections are never missing anything. */
export function getMissingFields(dossier: CollegePrepDossierData, section: DossierSectionKey, ctx: SectionContext = {}): string[] {
  const missing: string[] = [];
  if (section === 'personal') {
    const p = dossier.personal;
    const required: Array<[keyof DossierPersonal, string]> = [
      ['firstName', 'First name'],
      ['lastName', 'Last name'],
      ['gender', 'Gender'],
      ['dateOfBirth', 'Date of birth'],
      ['contactNumber', 'Contact number'],
      ['city', 'City'],
      ['state', 'State'],
      ['country', 'Country'],
    ];
    for (const [key, label] of required) if (!filled(p[key])) missing.push(label);
  } else if (section === 'academics') {
    const a = dossier.academics;
    if (!filled(a.highSchoolName)) missing.push('High school name');
    if (!filled(a.schoolDistrict)) missing.push('School district');
    if (!filled(a.graduationYear)) missing.push('Graduation year');
    if (!filled(a.unweightedGpa.value) || !a.unweightedGpa.scale) missing.push('Unweighted GPA');
  } else if (section === 'testing') {
    const t = dossier.testing;
    if (!t.status) missing.push('Taken / not taken');
    else if (t.status === 'taken') {
      if (!t.testType) missing.push('SAT or ACT');
      if (!t.attempts.some((attempt) => filled(attempt.date) && filled(attempt.total))) missing.push('At least one attempt with date and score');
    }
  } else if (section === 'coursework') {
    const visible = getVisibleGradeLevels(currentGradeForDossier(dossier, ctx));
    for (const level of visible) {
      if (!dossier.coursework.years[level].courses.some((course) => filled(course.subject))) missing.push(`Grade ${level} courses`);
    }
  } else if (section === 'majorCareer') {
    const m = dossier.majorCareer;
    if (!filled(m.primaryMajors)) missing.push('Primary major(s)');
    if (!m.majorDictatesSelection) missing.push('Will your major decide your university?');
    if (!m.topActivities.some(filled)) missing.push('Top meaningful activities');
  } else if (section === 'extracurriculars') {
    const e = dossier.extracurriculars;
    const hasActivity = [...e.clubs, ...e.service].some((a) => filled(a.activity));
    if (!hasActivity) missing.push('At least one club, leadership or service activity');
    if (!e.athletics.isVarsity) missing.push('Varsity athlete (Yes/No)');
  } else if (section === 'collegePreferences') {
    const c = dossier.collegePreferences;
    if (!c.schools.some(filled)) missing.push('At least one school');
    if (COLLEGE_CRITERIA.some((criterion) => !filled(c.criteriaRanking[criterion.key]))) missing.push('Rank all 8 criteria');
  }
  return missing;
}

export function isSectionComplete(dossier: CollegePrepDossierData, section: DossierSectionKey, ctx: SectionContext = {}): boolean {
  return getMissingFields(dossier, section, ctx).length === 0;
}

/** True when an optional section has anything filled in. */
export function hasSectionContent(dossier: CollegePrepDossierData, section: DossierSectionKey): boolean {
  return JSON.stringify(dossier[section]) !== JSON.stringify(createEmptyDossier()[section]);
}

/** Progress of one header step, counting only its required sections. */
export function getStepProgress(dossier: CollegePrepDossierData, stepIndex: number, ctx: SectionContext = {}) {
  const required = (DOSSIER_STEPS[stepIndex]?.sections || []).filter((section) => !isOptionalSection(section));
  const completed = required.filter((section) => isSectionComplete(dossier, section, ctx)).length;
  const total = required.length;
  return { completed, total, percent: total ? Math.round((completed / total) * 100) : 100, isComplete: completed === total };
}

/** Progress across every required section of the whole dossier. */
export function getOverallProgress(dossier: CollegePrepDossierData, ctx: SectionContext = {}) {
  const required = DOSSIER_SECTION_KEYS.filter((section) => !isOptionalSection(section));
  const completed = required.filter((section) => isSectionComplete(dossier, section, ctx)).length;
  return { completed, total: required.length, percent: Math.round((completed / required.length) * 100) };
}

export function isPhase1SectionComplete(dossier: CollegePrepDossierData, section: Phase1SectionKey, ctx: SectionContext = {}): boolean {
  return getMissingFields(dossier, section, ctx).length === 0;
}

export function getPhase1Progress(dossier: CollegePrepDossierData, ctx: SectionContext = {}) {
  const completed = PHASE_1_SECTIONS.filter((section) => isPhase1SectionComplete(dossier, section, ctx)).length;
  const total = PHASE_1_SECTIONS.length;
  return { completed, total, percent: Math.round((completed / total) * 100), isComplete: completed === total };
}

// ---------------------------------------------------------------------------
// Summary helpers
// ---------------------------------------------------------------------------

/** Highest-total attempt for a test, or null. */
export function getBestAttempt(testing: DossierTesting, test: StandardTest): TestAttempt | null {
  const attempts = testing.attempts.filter((attempt) => attempt.test === test && filled(attempt.total));
  if (!attempts.length) return null;
  return attempts.reduce((best, attempt) => (Number(attempt.total) > Number(best.total) ? attempt : best));
}

export function formatGpa(entry: GpaEntry): string {
  if (!filled(entry.value)) return '—';
  if (entry.scale === '100') return `${entry.value}%`;
  return entry.scale ? `${entry.value} / ${entry.scale}` : entry.value;
}

export type DossierSummaryStatus = 'not_started' | 'in_progress' | 'submitted';

export type DossierCardSummary = {
  status: DossierSummaryStatus;
  completedSections: number;
  totalSections: number;
  percent: number;
  phase1SubmittedAt: string | null;
  updatedAt: string | null;
};

type DossierRowMeta = {
  phase1SubmittedAt?: Date | string | null;
  updatedAt?: Date | string | null;
} | null | undefined;

const toIso = (value: Date | string | null | undefined): string | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Compact status summary for mentor student cards and the read-only dossier modal header. */
export function summarizeDossierStatus(row: unknown, ctx: SectionContext = {}): DossierCardSummary {
  const meta = (row && typeof row === 'object' ? row : null) as DossierRowMeta;
  const phase1SubmittedAt = toIso(meta?.phase1SubmittedAt);
  const updatedAt = toIso(meta?.updatedAt);
  const normalized = normalizeDossier(row);
  const progress = getPhase1Progress(normalized, ctx);
  const hasAnyContent = DOSSIER_SECTION_KEYS.some((section) => hasSectionContent(normalized, section));

  const status: DossierSummaryStatus = phase1SubmittedAt
    ? 'submitted'
    : hasAnyContent || progress.completed > 0
      ? 'in_progress'
      : 'not_started';

  return {
    status,
    completedSections: progress.completed,
    totalSections: progress.total,
    percent: progress.percent,
    phase1SubmittedAt,
    updatedAt,
  };
}
