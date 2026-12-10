"use client";

import { Info, Lightbulb } from "lucide-react";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_DESCRIPTION_WORD_LIMIT,
  ActivityEntry,
  COLLEGE_CRITERIA,
  DOSSIER_LIMITS,
  DossierCollegePreferences,
  DossierCounselorNotes,
  DossierExtracurriculars,
  DossierMajorCareer,
  DossierProjects,
  ResearchProject,
  YES_NO_OPTIONS,
  countWords,
} from "@/lib/college-prep-dossier";
import { CardList, FieldShell, SelectField, SubSection, TextAreaField, TextField, newRowId, rangeError } from "./fields";

// ---------------------------------------------------------------------------
// Validation (blocks Save while any exist; the server also cleans the data)
// ---------------------------------------------------------------------------

const urlError = (value: string) => (value.trim() && !/^https?:\/\/\S+$/i.test(value.trim()) ? "Start with https://" : null);
const dateOrderError = (start: string, end: string) => (start && end && end < start ? "End date is before start date" : null);
const wordLimitError = (text: string) => {
  const words = countWords(text);
  return words > ACTIVITY_DESCRIPTION_WORD_LIMIT ? `${words}/${ACTIVITY_DESCRIPTION_WORD_LIMIT} words` : null;
};

function activityErrors(list: ActivityEntry[], label: string): string[] {
  const errors: string[] = [];
  list.forEach((a, i) => {
    const where = `${label} ${i + 1}`;
    const checks = [
      rangeError(a.weeksPerYear, 0, 52, { integer: true }) && "weeks/year 0–52",
      rangeError(a.hoursPerWeek, 0, 168) && "hours/week 0–168",
      rangeError(a.priority, 1, 10, { integer: true }) && "priority 1–10",
      dateOrderError(a.startDate, a.endDate),
      wordLimitError(a.description) && `description over ${ACTIVITY_DESCRIPTION_WORD_LIMIT} words`,
      urlError(a.evidenceLink) && "link must start with https://",
    ];
    for (const check of checks) if (check) errors.push(`${where}: ${check}`);
  });
  return errors;
}

/** Rank values used more than once (each criterion needs its own 1–8). */
export function duplicateRanks(ranking: Record<string, string>): Set<string> {
  const seen = new Map<string, number>();
  for (const value of Object.values(ranking)) if (value) seen.set(value, (seen.get(value) || 0) + 1);
  return new Set(Array.from(seen.entries()).filter(([, count]) => count > 1).map(([value]) => value));
}

export function getPhase2SectionErrors(section: string, value: unknown): string[] {
  if (section === "projects") {
    const p = value as DossierProjects;
    return urlError(p.blog.url) ? ["Blog link: start with https://"] : [];
  }
  if (section === "extracurriculars") {
    const e = value as DossierExtracurriculars;
    return [...activityErrors(e.clubs, "Club/leadership activity"), ...activityErrors(e.service, "Service activity")];
  }
  if (section === "collegePreferences") {
    const dupes = duplicateRanks((value as DossierCollegePreferences).criteriaRanking);
    return dupes.size ? [`Each rank can be used once (repeated: ${Array.from(dupes).sort().join(", ")})`] : [];
  }
  return [];
}

// ---------------------------------------------------------------------------
// III. Major & career intention
// ---------------------------------------------------------------------------

export function MajorCareerForm({ value, onChange }: { value: DossierMajorCareer; onChange: (v: DossierMajorCareer) => void }) {
  const set = <K extends keyof DossierMajorCareer>(key: K) => (v: DossierMajorCareer[K]) => onChange({ ...value, [key]: v });
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField id="major-primary" label="Primary major(s) of interest" required value={value.primaryMajors} onChange={set("primaryMajors")} maxLength={200} placeholder="e.g. Computer Science" />
        <TextField id="major-secondary" label="Secondary / alternative major interests" value={value.secondaryMajors} onChange={set("secondaryMajors")} maxLength={200} />
        <SelectField
          id="major-dictates"
          label="Will your desired major dictate your university selection?"
          required
          options={YES_NO_OPTIONS}
          value={value.majorDictatesSelection}
          onChange={set("majorDictatesSelection")}
          className="sm:col-span-2 sm:max-w-sm"
        />
      </div>
      <SubSection title="Top 3 meaningful activities that align with your major interest">
        <div className="space-y-3">
          {value.topActivities.map((activity, index) => (
            <TextAreaField
              key={index}
              id={`major-activity-${index}`}
              label={`${index + 1}.`}
              rows={2}
              maxLength={500}
              value={activity}
              onChange={(v) => set("topActivities")(value.topActivities.map((a, i) => (i === index ? v : a)))}
            />
          ))}
        </div>
      </SubSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// IV. Capstone projects & intellectual output
// ---------------------------------------------------------------------------

export function ProjectsForm({ value, onChange }: { value: DossierProjects; onChange: (v: DossierProjects) => void }) {
  const setBlog = <K extends keyof DossierProjects["blog"]>(key: K) => (v: DossierProjects["blog"][K]) =>
    onChange({ ...value, blog: { ...value.blog, [key]: v } });

  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Optional. Fill in what applies to you and update it after summer or senior-year projects.
      </p>

      <SubSection title="Research projects">
        <CardList<ResearchProject>
          rows={value.research}
          onChange={(research) => onChange({ ...value, research })}
          createRow={() => ({ id: newRowId(), title: "", mentor: "", methodologies: "", outputStatus: "" })}
          addLabel="Add research project"
          limit={DOSSIER_LIMITS.research}
          itemLabel={(row, i) => row.title || `Research project ${i + 1}`}
          emptyText="No research projects added."
          renderRow={(row, update, i) => (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField id={`research-${i}-title`} label="Research project title / core topic" value={row.title} onChange={(title) => update({ title })} maxLength={200} />
              <TextField id={`research-${i}-mentor`} label="Mentor" value={row.mentor} onChange={(mentor) => update({ mentor })} maxLength={200} />
              <TextAreaField id={`research-${i}-methods`} label="Methodologies or tools used" value={row.methodologies} onChange={(methodologies) => update({ methodologies })} maxLength={1000} className="sm:col-span-2" />
              <TextAreaField
                id={`research-${i}-status`}
                label="Final output status"
                rows={2}
                value={row.outputStatus}
                onChange={(outputStatus) => update({ outputStatus })}
                maxLength={500}
                placeholder="e.g. Working paper, submitted to (journal name), published, presented at AES symposium"
                className="sm:col-span-2"
              />
            </div>
          )}
        />
      </SubSection>

      <SubSection title="Blogs & websites (if any)">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField id="blog-url" label="Blog or website link" type="url" value={value.blog.url} onChange={setBlog("url")} error={urlError(value.blog.url)} placeholder="https://" />
          <TextField id="blog-theme" label="Core theme or focus" value={value.blog.theme} onChange={setBlog("theme")} maxLength={500} placeholder="e.g. AI ethics, climate change activism" />
          <TextAreaField id="blog-motivation" label="Why did you start it? What is your main goal or mission?" value={value.blog.motivation} onChange={setBlog("motivation")} maxLength={1000} className="sm:col-span-2" />
          <TextField id="blog-duration" label="How long have you run it, and how often do you post?" value={value.blog.duration} onChange={setBlog("duration")} maxLength={300} />
          <TextField id="blog-metrics" label="Key metrics" value={value.blog.metrics} onChange={setBlog("metrics")} maxLength={500} placeholder="e.g. 24 articles written, 10 planned" />
        </div>
        <div className="space-y-3 pt-1">
          <p className="text-xs font-medium text-slate-600">Your top 3 favorite or most impactful articles</p>
          {value.blog.articles.map((article, index) => (
            <div key={index} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-3">
              <TextField
                id={`article-${index}-title`}
                label={`Article ${index + 1} title`}
                value={article.title}
                maxLength={200}
                onChange={(title) => setBlog("articles")(value.blog.articles.map((a, i) => (i === index ? { ...a, title } : a)))}
              />
              <TextAreaField
                id={`article-${index}-summary`}
                label="Brief summary"
                rows={2}
                value={article.summary}
                maxLength={1000}
                onChange={(summary) => setBlog("articles")(value.blog.articles.map((a, i) => (i === index ? { ...a, summary } : a)))}
                className="sm:col-span-2"
              />
            </div>
          ))}
        </div>
      </SubSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// V. Extracurricular profile
// ---------------------------------------------------------------------------

const emptyActivity = (): ActivityEntry => ({
  id: newRowId(),
  activity: "",
  role: "",
  organization: "",
  startDate: "",
  endDate: "",
  weeksPerYear: "",
  hoursPerWeek: "",
  leadership: "",
  leadershipDetails: "",
  category: "",
  description: "",
  impact: "",
  awards: "",
  evidenceLink: "",
  priority: "",
});

export const totalHours = (a: Pick<ActivityEntry, "weeksPerYear" | "hoursPerWeek">) => {
  const weeks = Number(a.weeksPerYear);
  const hours = Number(a.hoursPerWeek);
  return a.weeksPerYear && a.hoursPerWeek && Number.isFinite(weeks * hours) ? Math.round(weeks * hours) : null;
};

function DescriptionTips() {
  return (
    <details className="group rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-900">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium">
        <Lightbulb className="h-3.5 w-3.5" />
        How to write a strong description
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>Give the context, your responsibilities, the skills you used, and measurable outcomes.</li>
        <li>Mention leadership, initiative or innovation, and what you learned.</li>
        <li>Start with a strong action verb (Led, Founded, Designed, Tutored, Managed).</li>
        <li>Say what you did, who you served or worked with, and one clear outcome (numbers when possible).</li>
        <li>Keep tense consistent: present for ongoing, past for finished.</li>
      </ul>
    </details>
  );
}

function ActivityList({
  idPrefix,
  rows,
  onChange,
  addLabel,
  noun,
}: {
  idPrefix: string;
  rows: ActivityEntry[];
  onChange: (rows: ActivityEntry[]) => void;
  addLabel: string;
  noun: string;
}) {
  return (
    <CardList<ActivityEntry>
      rows={rows}
      onChange={onChange}
      createRow={emptyActivity}
      addLabel={addLabel}
      limit={DOSSIER_LIMITS.activitiesPerCategory}
      itemLabel={(row, i) => row.activity || `${noun} ${i + 1}`}
      emptyText={`No ${noun.toLowerCase()} activities added.`}
      renderRow={(row, update, i) => {
        const id = `${idPrefix}-${i}`;
        const hours = totalHours(row);
        const words = countWords(row.description);
        return (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <TextField id={`${id}-activity`} label="Activity" value={row.activity} onChange={(activity) => update({ activity })} maxLength={200} className="lg:col-span-2" />
            <TextField id={`${id}-role`} label="Position / role" value={row.role} onChange={(role) => update({ role })} maxLength={200} />
            <SelectField id={`${id}-category`} label="Category" options={ACTIVITY_CATEGORIES} value={row.category} onChange={(category) => update({ category })} />
            <TextField id={`${id}-org`} label="Organization / team / employer" value={row.organization} onChange={(organization) => update({ organization })} maxLength={200} className="lg:col-span-2" />
            <TextField id={`${id}-start`} label="Start date" type="date" value={row.startDate} onChange={(startDate) => update({ startDate })} />
            <TextField id={`${id}-end`} label="End date" type="date" value={row.endDate} onChange={(endDate) => update({ endDate })} error={dateOrderError(row.startDate, row.endDate)} hint="Leave blank if ongoing." />
            <TextField
              id={`${id}-weeks`}
              label="Weeks / year"
              inputMode="numeric"
              value={row.weeksPerYear}
              onChange={(weeksPerYear) => update({ weeksPerYear })}
              error={rangeError(row.weeksPerYear, 0, 52, { integer: true })}
            />
            <TextField
              id={`${id}-hours`}
              label="Hours / week"
              inputMode="decimal"
              value={row.hoursPerWeek}
              onChange={(hoursPerWeek) => update({ hoursPerWeek })}
              error={rangeError(row.hoursPerWeek, 0, 168)}
            />
            <FieldShell id={`${id}-total`} label="Approx. total hours">
              <p id={`${id}-total`} className="flex h-9 items-center rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 text-sm font-semibold tabular-nums text-slate-800">
                {hours ?? "—"}
              </p>
            </FieldShell>
            <TextField
              id={`${id}-priority`}
              label="Priority (1–10, 10 = most important)"
              inputMode="numeric"
              value={row.priority}
              onChange={(priority) => update({ priority })}
              error={rangeError(row.priority, 1, 10, { integer: true })}
            />
            <SelectField id={`${id}-leadership`} label="Leadership?" options={YES_NO_OPTIONS} value={row.leadership} onChange={(leadership) => update({ leadership, ...(leadership !== "Yes" ? { leadershipDetails: "" } : {}) })} />
            {row.leadership === "Yes" && (
              <TextField id={`${id}-leadership-details`} label="Leadership title and when" value={row.leadershipDetails} onChange={(leadershipDetails) => update({ leadershipDetails })} maxLength={200} className="sm:col-span-2 lg:col-span-3" />
            )}
            <div className="space-y-2 sm:col-span-2 lg:col-span-4">
              <TextAreaField
                id={`${id}-description`}
                label="Expanded description (within 150 words)"
                rows={4}
                value={row.description}
                onChange={(description) => update({ description })}
                error={wordLimitError(row.description) ? `${words}/${ACTIVITY_DESCRIPTION_WORD_LIMIT} words. Please shorten it.` : null}
                hint={`${words}/${ACTIVITY_DESCRIPTION_WORD_LIMIT} words`}
                maxLength={1200}
              />
              <DescriptionTips />
            </div>
            <TextAreaField id={`${id}-impact`} label="Impact / results (quantify when possible)" rows={2} value={row.impact} onChange={(impact) => update({ impact })} maxLength={1000} className="sm:col-span-2" />
            <TextAreaField id={`${id}-awards`} label="Awards / recognition (if any)" rows={2} value={row.awards} onChange={(awards) => update({ awards })} maxLength={500} className="sm:col-span-2" />
            <TextField
              id={`${id}-evidence`}
              label="Supporting link / evidence"
              type="url"
              value={row.evidenceLink}
              onChange={(evidenceLink) => update({ evidenceLink })}
              error={urlError(row.evidenceLink)}
              placeholder="https://"
              className="sm:col-span-2 lg:col-span-4"
            />
          </div>
        );
      }}
    />
  );
}

export function ExtracurricularsForm({ value, onChange }: { value: DossierExtracurriculars; onChange: (v: DossierExtracurriculars) => void }) {
  const setAthletics = <K extends keyof DossierExtracurriculars["athletics"]>(key: K) => (v: string) =>
    onChange({ ...value, athletics: { ...value.athletics, [key]: v } });

  return (
    <div className="space-y-6">
      <SubSection title="School clubs & leadership" description="List in order of importance: your grade, role, and what you achieved.">
        <ActivityList idPrefix="club" rows={value.clubs} onChange={(clubs) => onChange({ ...value, clubs })} addLabel="Add club / leadership activity" noun="Club" />
      </SubSection>

      <SubSection title="Community service & volunteer activities" description="Organizations, nature of work, grade levels, and hours.">
        <ActivityList idPrefix="service" rows={value.service} onChange={(service) => onChange({ ...value, service })} addLabel="Add service activity" noun="Service" />
      </SubSection>

      <SubSection title="Athletics & varsity sports">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            id="athletics-varsity"
            label="Are you a varsity athlete?"
            required
            options={YES_NO_OPTIONS}
            value={value.athletics.isVarsity}
            onChange={(isVarsity) => onChange({ ...value, athletics: { ...value.athletics, isVarsity, ...(isVarsity !== "Yes" ? { sport: "" } : {}) } })}
          />
          {value.athletics.isVarsity === "Yes" && (
            <TextField id="athletics-sport" label="What sport?" value={value.athletics.sport} onChange={setAthletics("sport")} maxLength={200} />
          )}
          <SelectField id="athletics-ncaa" label="Planning to apply / recruit for NCAA athletics?" options={YES_NO_OPTIONS} value={value.athletics.ncaaRecruit} onChange={setAthletics("ncaaRecruit")} />
          <TextAreaField
            id="athletics-achievements"
            label="Level of participation / awards"
            rows={2}
            value={value.athletics.achievements}
            onChange={setAthletics("achievements")}
            maxLength={1000}
            placeholder="e.g. Captain, All-State, League MVP"
            className="sm:col-span-2"
          />
        </div>
      </SubSection>

      <SubSection title="Visual & performing arts" description="Type of instruction, instrument, performances, theater or art competitions, and years of involvement.">
        <TextAreaField id="arts" label="Arts involvement" rows={4} value={value.arts} onChange={(arts) => onChange({ ...value, arts })} maxLength={3000} />
      </SubSection>

      <SubSection
        title="Responsibilities towards family & society"
        description="e.g. tutoring younger siblings, contributing to family income, managing household care, a part-time job due to family needs."
      >
        <TextAreaField
          id="family"
          label="Responsibilities"
          rows={4}
          value={value.familyResponsibilities}
          onChange={(familyResponsibilities) => onChange({ ...value, familyResponsibilities })}
          maxLength={3000}
        />
      </SubSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// VI. College preferences
// ---------------------------------------------------------------------------

export function CollegePreferencesForm({ value, onChange }: { value: DossierCollegePreferences; onChange: (v: DossierCollegePreferences) => void }) {
  const dupes = duplicateRanks(value.criteriaRanking);
  const rankOptions = COLLEGE_CRITERIA.map((_, i) => String(i + 1));
  return (
    <div className="space-y-6">
      <SubSection title="Schools you're planning or hoping to apply to" description="Up to 5.">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {value.schools.map((school, index) => (
            <TextField
              key={index}
              id={`school-${index}`}
              label={`School ${index + 1}`}
              value={school}
              maxLength={200}
              onChange={(v) => onChange({ ...value, schools: value.schools.map((s, i) => (i === index ? v : s)) })}
            />
          ))}
        </div>
      </SubSection>

      <SubSection title="Rank your college selection criteria" description="Use 1 through 8, where 1 is your absolute top priority. Each number once.">
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {COLLEGE_CRITERIA.map((criterion) => {
            const rank = value.criteriaRanking[criterion.key];
            const isDupe = Boolean(rank) && dupes.has(rank);
            return (
              <li key={criterion.key} className="flex items-center justify-between gap-3 px-3 py-2">
                <label htmlFor={`rank-${criterion.key}`} className="min-w-0 text-sm text-slate-800">
                  {criterion.label}
                </label>
                <select
                  id={`rank-${criterion.key}`}
                  value={rank}
                  aria-invalid={isDupe}
                  onChange={(event) => onChange({ ...value, criteriaRanking: { ...value.criteriaRanking, [criterion.key]: event.target.value } })}
                  className={`h-9 w-20 shrink-0 rounded-md border bg-white px-2 text-sm tabular-nums shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-400 ${isDupe ? "border-red-400 text-red-700" : "border-slate-200 text-slate-900"}`}
                >
                  <option value="">—</option>
                  {rankOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
        {dupes.size > 0 && <p className="text-xs font-medium text-red-600">Each number can only be used once.</p>}
      </SubSection>
    </div>
  );
}

// ---------------------------------------------------------------------------
// VII. Additional notes & counselor context
// ---------------------------------------------------------------------------

export function CounselorNotesForm({ value, onChange }: { value: DossierCounselorNotes; onChange: (v: DossierCounselorNotes) => void }) {
  return (
    <TextAreaField
      id="counselor-notes"
      label="Is there anything else the counseling team needs to know about your background, personal challenges, unique talents, or specific questions about your application cycle?"
      rows={8}
      value={value.notes}
      onChange={(notes) => onChange({ notes })}
      maxLength={5000}
      hint="Optional."
    />
  );
}
