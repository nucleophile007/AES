"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, ClipboardCheck, GraduationCap, ListChecks, MapPin, Save, School } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const STORAGE_KEY = "aes:dev:uachieve-student-prototype:v1";

const sections = [
  {
    label: "Personal Information",
    questions: ["First name", "Last name", "Gender", "Date of birth", "Contact number", "City", "State"],
  },
  {
    label: "Academic Information",
    questions: ["High school name", "School district", "Graduation year", "Current grade", "Unweighted GPA", "Weighted GPA", "Class rank"],
  },
  {
    label: "Standardized Tests",
    questions: ["Taken / not taken", "Which test?", "SAT scores", "ACT scores"],
  },
  {
    label: "Course Rigor & Progression",
    questions: ["Course grades", "Grade GPAs", "AP / IB courses", "Outside-of-school courses"],
  },
] as const;

const checklistItems = [
  "Create your college application account",
  "Request your transcript",
  "Confirm recommendation requests",
  "Review application deadlines",
];

type UachieveView = "home" | "dossier" | "application" | "college";

const viewItems: Array<{ id: Exclude<UachieveView, "home">; label: string; description: string; icon: typeof ClipboardCheck; cardClass: string; iconClass: string }> = [
  { id: "dossier", label: "Dossier", description: "Complete your mentor-selected profile and academic questions.", icon: ClipboardCheck, cardClass: "from-sky-500 to-cyan-600", iconClass: "bg-white/20 text-white" },
  { id: "application", label: "Application Checklist", description: "Track the preparation steps for your applications.", icon: ListChecks, cardClass: "from-amber-400 to-orange-500", iconClass: "bg-white/25 text-white" },
  { id: "college", label: "College List", description: "Review and plan the universities shared with you.", icon: School, cardClass: "from-indigo-500 to-violet-600", iconClass: "bg-white/20 text-white" },
];

export default function UachieveStudentPrototype() {
  const router = useRouter();
  const [completedQuestions, setCompletedQuestions] = useState<string[]>([]);
  const [checkedItems, setCheckedItems] = useState<string[]>([]);
  const [universities, setUniversities] = useState<string[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [activeView, setActiveView] = useState<UachieveView>("home");
  const [universityDraft, setUniversityDraft] = useState("");

  useEffect(() => {
    const syncViewFromUrl = () => {
      const section = new URLSearchParams(window.location.search).get("section");
      setActiveView(section === "dossier" || section === "application" || section === "college" ? section : "home");
    };
    syncViewFromUrl();
    window.addEventListener("popstate", syncViewFromUrl);
    return () => window.removeEventListener("popstate", syncViewFromUrl);
  }, []);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
      if (Array.isArray(saved.completedQuestions)) setCompletedQuestions(saved.completedQuestions);
      if (Array.isArray(saved.checkedItems)) setCheckedItems(saved.checkedItems);
      if (Array.isArray(saved.universities)) setUniversities(saved.universities);
      if (saved.formValues && typeof saved.formValues === "object") setFormValues(saved.formValues);
    } catch {
      // Disposable prototype state.
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ completedQuestions, checkedItems, universities, formValues }));
  }, [completedQuestions, checkedItems, universities, formValues]);

  const allQuestions = useMemo(() => sections.flatMap((section) => section.questions), []);
  const dossierProgress = Math.round((completedQuestions.length / allQuestions.length) * 100);
  const checklistProgress = Math.round((checkedItems.length / checklistItems.length) * 100);

  const setView = (view: UachieveView) => {
    setActiveView(view);
    const query = view === "home" ? "?tab=uachieve" : `?tab=uachieve&section=${view}`;
    router.push(`/student-dashboard${query}`, { scroll: false });
  };
  const setField = (section: string, question: string, value: string) => {
    const key = `${section}:${question}`;
    setFormValues((current) => ({ ...current, [key]: value }));
    setCompletedQuestions((current) => current.includes(key) || !value.trim() ? current : [...current, key]);
  };

  const toggleChecklist = (item: string) => {
    setCheckedItems((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item]);
  };

  if (process.env.NODE_ENV === "production") return null;

  const renderDossier = () => (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader className="border-b border-slate-100 pb-4"><CardTitle className="flex items-center gap-2 text-lg"><ClipboardCheck className="h-5 w-5 text-sky-700" /> Dossier</CardTitle><p className="text-sm text-slate-500">Fill in the questions assigned by your mentor. This is a separate prototype form.</p></CardHeader>
      <CardContent className="space-y-4 p-4 sm:p-6">
        {sections.map((section) => (
          <div key={section.label} className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><p className="font-semibold text-slate-900">{section.label}</p><Badge variant="outline">{section.questions.filter((question) => completedQuestions.includes(`${section.label}:${question}`)).length}/{section.questions.length}</Badge></div>
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              {section.questions.map((question) => {
                const key = `${section.label}:${question}`;
                return <label key={question} className="space-y-1.5 text-sm font-medium text-slate-700"><span>{question}</span><Input value={formValues[key] || ""} onChange={(event) => setField(section.label, question, event.target.value)} placeholder={`Enter ${question.toLowerCase()}`} /></label>;
              })}
            </div>
          </div>
        ))}
        <Button variant="outline" className="gap-2"><Save className="h-4 w-4" /> Save prototype progress</Button>
      </CardContent>
    </Card>
  );

  const renderApplication = () => (
    <Card className="border-amber-200"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><ListChecks className="h-5 w-5 text-amber-700" /> Application Checklist</CardTitle><p className="text-sm text-slate-500">Track preparation tasks shared by your mentor.</p></CardHeader><CardContent className="space-y-2">{checklistItems.map((item) => <button key={item} type="button" onClick={() => toggleChecklist(item)} className="flex w-full items-center gap-3 rounded-lg border border-slate-100 px-3 py-3 text-left text-sm hover:bg-amber-50"><CheckCircle2 className={checkedItems.includes(item) ? "h-5 w-5 text-emerald-600" : "h-5 w-5 text-slate-300"} /><span className={checkedItems.includes(item) ? "text-slate-500 line-through" : "text-slate-700"}>{item}</span></button>)}</CardContent></Card>
  );

  const renderCollege = () => (
    <Card className="border-indigo-200"><CardHeader><CardTitle className="flex items-center gap-2 text-lg"><School className="h-5 w-5 text-indigo-700" /> College List</CardTitle><p className="text-sm text-slate-500">Universities shared by your mentor will appear here.</p></CardHeader><CardContent className="space-y-3"><div className="flex gap-2"><Input value={universityDraft} onChange={(event) => setUniversityDraft(event.target.value)} placeholder="Prototype: add a university" /><Button onClick={() => { if (!universityDraft.trim()) return; setUniversities((current) => [...current, universityDraft.trim()]); setUniversityDraft(""); }}>Add</Button></div>{universities.length === 0 ? <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-6 text-center"><MapPin className="mx-auto h-6 w-6 text-indigo-600" /><p className="mt-2 text-sm font-medium text-slate-800">No universities added yet</p><p className="mt-1 text-xs text-slate-500">This prototype is ready for mentor-shared recommendations.</p></div> : <div className="space-y-2">{universities.map((university, index) => <div key={`${university}-${index}`} className="flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-3 text-sm text-slate-800"><MapPin className="h-4 w-4 text-indigo-600" />{university}</div>)}</div>}</CardContent></Card>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-50 p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
          <div>
            <Badge className="mb-3 bg-sky-100 text-sky-800 hover:bg-sky-100">Development prototype</Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">UACHIEVE College Prep</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">Your personalized workspace for dossier questions, application preparation, and university planning.</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-white/80 px-4 py-3 text-sm text-slate-600">
            <div className="flex items-center gap-2 font-semibold text-slate-900"><GraduationCap className="h-4 w-4 text-sky-700" /> UACHIEVE student view</div>
            <p className="mt-1 text-xs">Mentor-assigned content will appear here.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="h-fit rounded-2xl border border-slate-200 bg-white p-2 shadow-sm" aria-label="UACHIEVE sections">
          <button type="button" onClick={() => setView("home")} className={`mb-2 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold ${activeView === "home" ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-50"}`}><GraduationCap className="h-4 w-4" /> UACHIEVE home</button>
          {viewItems.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => setView(item.id)} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ${activeView === item.id ? "bg-sky-50 text-sky-800" : "text-slate-600 hover:bg-slate-50"}`}><Icon className="h-4 w-4" />{item.label}</button>; })}
        </nav>

        <div className="min-w-0 space-y-5">
          {activeView === "home" && <>
            <div><h2 className="text-xl font-bold text-slate-950">Your UACHIEVE workspace</h2><p className="mt-1 text-sm text-slate-500">Choose a section to continue.</p></div>
            <div className="grid gap-5 md:grid-cols-3">
              {viewItems.map((item) => { const Icon = item.icon; const metric = item.id === "dossier" ? `${dossierProgress}% complete` : item.id === "application" ? `${checkedItems.length}/${checklistItems.length} complete` : `${universities.length} saved`; return <button key={item.id} type="button" onClick={() => setView(item.id)} className={`group min-h-[220px] rounded-2xl bg-gradient-to-br ${item.cardClass} p-6 text-left text-white shadow-lg transition hover:-translate-y-1 hover:shadow-xl`}><div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${item.iconClass}`}><Icon className="h-6 w-6" /></div><h3 className="mt-8 text-xl font-bold">{item.label}</h3><p className="mt-2 text-sm leading-6 text-white/85">{item.description}</p><div className="mt-5 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-white/90"><span>{metric}</span><span className="text-lg transition group-hover:translate-x-1">→</span></div></button>; })}
            </div>
          </>}
          {activeView !== "home" && <div className="flex items-center justify-between"><div><Badge className="mb-2 bg-sky-100 text-sky-800 hover:bg-sky-100">UACHIEVE prototype</Badge><h2 className="text-xl font-bold text-slate-950">{viewItems.find((item) => item.id === activeView)?.label}</h2></div><Button variant="outline" onClick={() => setView("home")} className="gap-2"><ArrowLeft className="h-4 w-4" /> Back</Button></div>}
          {activeView === "dossier" && renderDossier()}
          {activeView === "application" && renderApplication()}
          {activeView === "college" && renderCollege()}
        </div>
      </div>
    </div>
  );
}
