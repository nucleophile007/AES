"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, Plus, Save, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type PrototypeStudent = {
  id: number;
  name: string;
  email: string;
  grade: string;
  enrollments?: Array<{ program: string; isActive?: boolean | null }>;
  program?: string;
  mainProgram?: string;
};

type PrototypeGroup = { id: string; name: string; studentIds: number[] };
type PrototypeConfig = { id: string; name: string; questions: string[]; groupId: string | null; studentId: number | null };

const DOSSIER_QUESTION_GROUPS = [
  {
    label: "Personal Information",
    questions: [
      ["personal.firstName", "First name"],
      ["personal.lastName", "Last name"],
      ["personal.gender", "Gender"],
      ["personal.dateOfBirth", "Date of birth"],
      ["personal.email", "Email"],
      ["personal.contactNumber", "Contact number"],
      ["personal.city", "City"],
      ["personal.state", "State"],
    ],
  },
  {
    label: "Academics",
    questions: [
      ["academics.highSchoolName", "High school name"],
      ["academics.schoolDistrict", "School district"],
      ["academics.graduationYear", "Graduation year"],
      ["academics.currentGrade", "Current grade"],
      ["academics.unweightedGpa", "Unweighted GPA"],
      ["academics.weightedGpa", "Weighted GPA"],
      ["academics.collegePrepGpa", "College Prep GPA"],
      ["academics.classRank", "Class rank"],
    ],
  },
  {
    label: "Standardized Tests",
    questions: [
      ["testing.status", "Taken / not taken"],
      ["testing.testType", "Which test?"],
      ["testing.attemptCount", "Number of attempts"],
      ["testing.sat.attemptDate", "SAT attempt date"],
      ["testing.sat.readingWriting", "SAT Reading & Writing"],
      ["testing.sat.math", "SAT Math"],
      ["testing.sat.total", "SAT Total"],
      ["testing.act.attemptDate", "ACT attempt date"],
      ["testing.act.english", "ACT English"],
      ["testing.act.math", "ACT Math"],
      ["testing.act.reading", "ACT Reading"],
      ["testing.act.science", "ACT Science"],
      ["testing.act.total", "ACT Composite"],
    ],
  },
  {
    label: "Course Rigor & Progression",
    questions: [
      ["coursework.gradeCourses.subject", "Course subject"],
      ["coursework.gradeCourses.sem1Grade", "Semester 1 grade"],
      ["coursework.gradeCourses.sem1Percent", "Semester 1 percentage"],
      ["coursework.gradeCourses.sem2Grade", "Semester 2 grade"],
      ["coursework.gradeCourses.sem2Percent", "Semester 2 percentage"],
      ["coursework.gradeCourses.finalGrade", "Final grade"],
      ["coursework.gradeCourses.finalPercent", "Final percentage"],
      ["coursework.gradeGpaUnweighted", "Grade GPA (unweighted)"],
      ["coursework.gradeGpaWeighted", "Grade GPA (weighted)"],
      ["coursework.apIbCompleted.program", "Completed AP / IB program"],
      ["coursework.apIbCompleted.subject", "Completed AP / IB subject"],
      ["coursework.apIbCompleted.gradeLevel", "Completed AP / IB taken in grade"],
      ["coursework.apIbCompleted.score", "Completed AP / IB score"],
      ["coursework.apIbCurrent.program", "Current AP / IB program"],
      ["coursework.apIbCurrent.subject", "Current AP / IB subject"],
      ["coursework.apIbPlannedTotal", "Total AP / IB courses planned"],
      ["coursework.outsideCourses.name", "Outside course name"],
      ["coursework.outsideCourses.provider", "Course taken from"],
      ["coursework.outsideCourses.finalExamDate", "Outside course final exam date"],
      ["coursework.outsideCourses.grade", "Outside course grade"],
    ],
  },
] as const;

const ALL_DOSSIER_QUESTIONS = DOSSIER_QUESTION_GROUPS.flatMap((group) => group.questions);

const STORAGE_KEY = "aes:dev:uachieve-mentor-prototype:v1";

const isUachieveStudent = (student: PrototypeStudent) => {
  const names = [student.program, student.mainProgram, ...(student.enrollments || []).map((item) => item.program)];
  return names.some((name) => {
    const normalized = name?.trim().toLowerCase() || "";
    return normalized.includes("uachieve") && normalized.includes("college prep");
  });
};

export default function UachieveMentorPrototype({ students }: { students: PrototypeStudent[] }) {
  const [groups, setGroups] = useState<PrototypeGroup[]>([]);
  const [configs, setConfigs] = useState<PrototypeConfig[]>([]);
  const [cardStudentIds, setCardStudentIds] = useState<number[]>([]);
  const [cardStudentId, setCardStudentId] = useState("");
  const [groupName, setGroupName] = useState("");
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [configName, setConfigName] = useState("");
  const [editingConfigId, setEditingConfigId] = useState<string | null>(null);
  const [configQuestions, setConfigQuestions] = useState<string[]>(ALL_DOSSIER_QUESTIONS.map(([id]) => id));
  const [assignTarget, setAssignTarget] = useState<"group" | "student">("group");
  const [assignId, setAssignId] = useState("");
  const [expandedStudent, setExpandedStudent] = useState<number | null>(null);

  const eligibleStudents = useMemo(() => students.filter(isUachieveStudent), [students]);
  const studentById = useMemo(() => new Map(eligibleStudents.map((student) => [student.id, student])), [eligibleStudents]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
      if (Array.isArray(saved.groups)) setGroups(saved.groups);
      if (Array.isArray(saved.configs)) setConfigs(saved.configs);
      if (Array.isArray(saved.cardStudentIds)) setCardStudentIds(saved.cardStudentIds);
    } catch {
      // Prototype storage is disposable; fall back to an empty workspace.
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ groups, configs, cardStudentIds }));
  }, [groups, configs, cardStudentIds]);

  const resetConfigEditor = () => {
    setConfigName("");
    setEditingConfigId(null);
    setConfigQuestions(ALL_DOSSIER_QUESTIONS.map(([id]) => id));
    setAssignTarget("group");
    setAssignId("");
  };

  const saveGroup = () => {
    const name = groupName.trim();
    if (!name) return;
    if (editingGroupId) {
      setGroups((current) => current.map((group) => (group.id === editingGroupId ? { ...group, name } : group)));
    } else {
      setGroups((current) => [...current, { id: crypto.randomUUID(), name, studentIds: [] }]);
    }
    setGroupName("");
    setEditingGroupId(null);
  };

  const toggleGroupStudent = (groupId: string, studentId: number) => {
    setGroups((current) => current.map((group) => {
      if (group.id !== groupId) return group;
      const studentIds = group.studentIds.includes(studentId)
        ? group.studentIds.filter((id) => id !== studentId)
        : [...group.studentIds, studentId];
      return { ...group, studentIds };
    }));
  };

  const saveConfig = () => {
    const name = configName.trim();
    if (!name || configQuestions.length === 0) return;
    const mapping = assignTarget === "group"
      ? { groupId: assignId || null, studentId: null }
      : { groupId: null, studentId: assignId ? Number(assignId) : null };
    if (editingConfigId) {
      setConfigs((current) => current.map((config) => config.id === editingConfigId ? { ...config, name, questions: configQuestions, ...mapping } : config));
    } else {
      setConfigs((current) => [...current, { id: crypto.randomUUID(), name, questions: configQuestions, ...mapping }]);
    }
    resetConfigEditor();
  };

  const editConfig = (config: PrototypeConfig) => {
    setEditingConfigId(config.id);
    setConfigName(config.name);
    setConfigQuestions(config.questions);
    setAssignTarget(config.groupId ? "group" : "student");
    setAssignId(config.groupId || (config.studentId ? String(config.studentId) : ""));
  };

  const effectiveConfigForStudent = (studentId: number) => {
    const direct = configs.find((config) => config.studentId === studentId);
    if (direct) return direct;
    const group = groups.find((item) => item.studentIds.includes(studentId));
    return group ? configs.find((config) => config.groupId === group.id) : undefined;
  };

  const ungroupedStudents = eligibleStudents.filter((student) => !groups.some((group) => group.studentIds.includes(student.id)));
  const studentCards = eligibleStudents.filter((student) => cardStudentIds.includes(student.id));

  if (process.env.NODE_ENV === "production") return null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-sky-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-lg font-semibold text-slate-900"><Users className="h-5 w-5 text-amber-600" /> UACHIEVE workspace</div>
            <p className="mt-1 text-sm text-slate-600">Development prototype. Changes are stored only in this browser and are not written to production.</p>
          </div>
          <Badge className="border border-amber-300 bg-amber-100 text-amber-900">DEV ONLY</Badge>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div><CardTitle>UACHIEVE groups</CardTitle><p className="mt-1 text-sm text-slate-500">Only students enrolled in UACHIEVE College Prep are available.</p></div>
          <div className="flex gap-2"><Input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Group name" className="w-44" /><Button onClick={saveGroup}><Plus className="mr-1.5 h-4 w-4" />{editingGroupId ? "Save group" : "Create group"}</Button></div>
        </CardHeader>
        <CardContent className="space-y-3">
          {groups.map((group) => (
            <div key={group.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="font-medium text-slate-900">{group.name} <span className="text-xs text-slate-500">({group.studentIds.length})</span></div><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => { setEditingGroupId(group.id); setGroupName(group.name); }}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button><Button variant="ghost" size="sm" className="text-rose-600" onClick={() => { setGroups((current) => current.filter((item) => item.id !== group.id)); setConfigs((current) => current.map((config) => config.groupId === group.id ? { ...config, groupId: null } : config)); }}><Trash2 className="mr-1 h-3.5 w-3.5" />Delete</Button></div></div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{eligibleStudents.map((student) => <label key={student.id} className="flex items-center gap-2 rounded-md bg-slate-50 px-2 py-1.5 text-sm"><input type="checkbox" checked={group.studentIds.includes(student.id)} onChange={() => toggleGroupStudent(group.id, student.id)} />{student.name}</label>)}</div>
            </div>
          ))}
          {groups.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-slate-500">Create a UACHIEVE group to organize students.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Dossier configurations</CardTitle><p className="mt-1 text-sm text-slate-500">Pick the questions students should see from Profile and Academics, then map the config to a group or student. Selection—not ordering—controls the configuration.</p></CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-3"><Input value={configName} onChange={(event) => setConfigName(event.target.value)} placeholder="Configuration name" /><div className="space-y-4 rounded-lg border border-dashed border-slate-300 p-3">{DOSSIER_QUESTION_GROUPS.map((group) => <div key={group.label}><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.label}</p><div className="space-y-2">{group.questions.map(([id, label]) => <label key={id} className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm"><input type="checkbox" checked={configQuestions.includes(id)} onChange={(event) => setConfigQuestions((current) => event.target.checked ? [...current, id] : current.filter((question) => question !== id))} /><span>{label}</span></label>)}</div></div>)}</div><div className="flex gap-2"><Button onClick={saveConfig} disabled={!configName.trim() || configQuestions.length === 0}><Save className="mr-1.5 h-4 w-4" />{editingConfigId ? "Update config" : "Save config"}</Button>{editingConfigId && <Button variant="outline" onClick={resetConfigEditor}>Cancel</Button>}</div></div>
          <div className="space-y-3"><div className="flex gap-2"><Button size="sm" variant={assignTarget === "group" ? "default" : "outline"} onClick={() => { setAssignTarget("group"); setAssignId(""); }}>Map to group</Button><Button size="sm" variant={assignTarget === "student" ? "default" : "outline"} onClick={() => { setAssignTarget("student"); setAssignId(""); }}>Map to student</Button></div><select className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" value={assignId} onChange={(event) => setAssignId(event.target.value)}><option value="">Choose {assignTarget}</option>{assignTarget === "group" ? groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>) : eligibleStudents.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}</select>{configs.map((config) => <div key={config.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3"><div><p className="font-medium text-slate-900">{config.name}</p><p className="text-xs text-slate-500">{config.questions.length} questions · {config.groupId ? `group: ${groups.find((group) => group.id === config.groupId)?.name || "unassigned"}` : config.studentId ? `student: ${studentById.get(config.studentId)?.name || "unassigned"}` : "unmapped"}</p></div><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={() => editConfig(config)}><Pencil className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setConfigs((current) => current.filter((item) => item.id !== config.id))}><Trash2 className="h-3.5 w-3.5" /></Button></div></div>)}</div>
        </CardContent>
      </Card>

      <div><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-semibold text-slate-900">UACHIEVE student cards <span className="text-sm font-normal text-slate-500">({studentCards.length})</span></h3><p className="mt-1 text-sm text-slate-500">Create a card only for the students you want to manage here.</p></div><div className="flex gap-2"><select className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm" value={cardStudentId} onChange={(event) => setCardStudentId(event.target.value)}><option value="">Select UACHIEVE student</option>{eligibleStudents.filter((student) => !cardStudentIds.includes(student.id)).map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}</select><Button disabled={!cardStudentId} onClick={() => { setCardStudentIds((current) => [...current, Number(cardStudentId)]); setCardStudentId(""); }}><Plus className="mr-1.5 h-4 w-4" />Create card</Button></div></div><div className="grid gap-4 xl:grid-cols-2">{studentCards.map((student) => { const config = effectiveConfigForStudent(student.id); const open = expandedStudent === student.id; return <Card key={student.id} className="border-slate-200"><CardHeader className="flex flex-row items-center justify-between gap-3 pb-3"><CardTitle className="text-base">{student.name}<span className="ml-2 text-xs font-normal text-slate-500">Grade {student.grade}</span></CardTitle><div className="flex items-center gap-1"><Button variant="ghost" size="sm" onClick={() => setExpandedStudent(open ? null : student.id)}>{open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button><Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setCardStudentIds((current) => current.filter((id) => id !== student.id))}><Trash2 className="h-4 w-4" /></Button></div></CardHeader>{open && <CardContent className="grid gap-3 sm:grid-cols-3"><div className="rounded-lg border border-amber-200 bg-amber-50 p-3"><p className="font-medium text-amber-950">Dossier</p><p className="mt-1 text-xs text-amber-800">{config ? `${config.name} · ${config.questions.length} questions` : "No configuration mapped"}</p></div><div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="font-medium text-slate-700">Application checklist</p><Badge className="mt-2 bg-slate-200 text-slate-600">Coming soon</Badge></div><div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="font-medium text-slate-700">University list</p><Badge className="mt-2 bg-slate-200 text-slate-600">Coming soon</Badge></div></CardContent>}</Card>; })}</div>{eligibleStudents.length === 0 && <Card><CardContent className="py-10 text-center text-sm text-slate-500">No enrolled UACHIEVE College Prep students are assigned to you.</CardContent></Card>}{eligibleStudents.length > 0 && studentCards.length === 0 && <Card><CardContent className="py-10 text-center text-sm text-slate-500">Select an enrolled UACHIEVE student above to create the first card.</CardContent></Card>}</div>
    </div>
  );
}
