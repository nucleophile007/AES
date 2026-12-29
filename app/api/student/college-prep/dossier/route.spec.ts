import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const authMocks = vi.hoisted(() => ({ getUserFromRequest: vi.fn(), hasRole: vi.fn() }));
const prismaMocks = vi.hoisted(() => ({
  student: { findUnique: vi.fn() },
  teacherStudent: { findMany: vi.fn() },
  collegePrepDossier: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
}));
const notificationMocks = vi.hoisted(() => ({
  sendAcademicNotification: vi.fn().mockResolvedValue({ attempted: 0, sent: 0, failed: 0 }),
  getApplicationUrl: vi.fn((path: string) => `https://acharyaes.com${path}`),
}));

vi.mock('@/lib/auth', () => authMocks);
vi.mock('@/lib/prisma', () => ({ prisma: prismaMocks }));
vi.mock('@/lib/academic-notifications', () => notificationMocks);

import { GET, POST, PUT } from './route';

const URL = 'http://localhost/api/student/college-prep/dossier';
const studentRecord = {
  id: 7,
  name: 'Asha Rao',
  email: 'kid@example.com',
  schoolName: 'Lincoln High',
  grade: '11',
  graduationYear: 2028,
  enrollments: [
    { program: 'Tutoring', isActive: true, access: 'unblocked' },
    { program: 'College Prep', isActive: true, access: 'unblocked' },
  ],
};

const jsonRequest = (method: 'PUT' | 'POST', body: unknown) =>
  new NextRequest(URL, { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

const completeRow = {
  personal: { firstName: 'Asha', lastName: 'Rao', gender: 'Female', dateOfBirth: '2010-04-02', contactNumber: '4085550123', city: 'San Jose', state: 'CA', country: 'United States' },
  academics: { highSchoolName: 'Lincoln', schoolDistrict: 'SJUSD', graduationYear: '2099', unweightedGpa: { value: '3.9', scale: '4' } },
  testing: { status: 'not_taken' },
  // Grad year 2099 → far below grade 9 → no course tables required.
  coursework: {},
  updatedAt: new Date('2026-12-10T10:00:00Z'),
  phase1SubmittedAt: null,
};

describe('/api/student/college-prep/dossier', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authMocks.getUserFromRequest.mockResolvedValue({ id: 7, email: 'kid@example.com', role: 'student' });
    authMocks.hasRole.mockImplementation((user: { role: string } | null, role: string) => user?.role === role);
    prismaMocks.student.findUnique.mockResolvedValue(studentRecord);
  });

  it('returns 401 when not logged in', async () => {
    authMocks.getUserFromRequest.mockResolvedValue(null);
    expect((await GET(new NextRequest(URL))).status).toBe(401);
  });

  it('returns 403 for non-students', async () => {
    authMocks.getUserFromRequest.mockResolvedValue({ id: 1, email: 't@example.com', role: 'teacher' });
    expect((await GET(new NextRequest(URL))).status).toBe(403);
  });

  it('returns 403 for students not enrolled in College Prep', async () => {
    prismaMocks.student.findUnique.mockResolvedValue({ ...studentRecord, enrollments: [{ program: 'Tutoring', isActive: true, access: 'unblocked' }] });
    expect((await GET(new NextRequest(URL))).status).toBe(403);
    expect((await PUT(jsonRequest('PUT', { section: 'personal', data: {} }))).status).toBe(403);
    expect(prismaMocks.collegePrepDossier.upsert).not.toHaveBeenCalled();
  });

  it('returns an empty dossier plus account details for prefilling', async () => {
    prismaMocks.collegePrepDossier.findUnique.mockResolvedValue(null);
    const response = await GET(new NextRequest(URL));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.updatedAt).toBeNull();
    expect(payload.phase1SubmittedAt).toBeNull();
    expect(payload.dossier.testing).toEqual({ status: '', testType: '', attempts: [] });
    expect(payload.student).toEqual({ name: 'Asha Rao', email: 'kid@example.com', schoolName: 'Lincoln High', grade: '11', graduationYear: 2028 });
    expect(payload.student).not.toHaveProperty('enrollments');
  });

  it('rejects unknown sections', async () => {
    expect((await PUT(jsonRequest('PUT', { section: 'password', data: 'x' }))).status).toBe(400);
    expect(prismaMocks.collegePrepDossier.upsert).not.toHaveBeenCalled();
  });

  it('hides Phase 2 by default: rejects Phase 2 saves and reports it off', async () => {
    delete process.env.DOSSIER_PHASE_2_ENABLED;
    expect((await PUT(jsonRequest('PUT', { section: 'collegePreferences', data: {} }))).status).toBe(403);
    expect(prismaMocks.collegePrepDossier.upsert).not.toHaveBeenCalled();
    prismaMocks.collegePrepDossier.findUnique.mockResolvedValue(null);
    expect((await (await GET(new NextRequest(URL))).json()).phase2Enabled).toBe(false);
  });

  it('saves a Phase 2 section when DOSSIER_PHASE_2_ENABLED=true', async () => {
    process.env.DOSSIER_PHASE_2_ENABLED = 'true';
    try {
      prismaMocks.collegePrepDossier.upsert.mockImplementation(async ({ create }) => ({ ...create, updatedAt: new Date(), phase1SubmittedAt: null }));
      const response = await PUT(
        jsonRequest('PUT', { section: 'collegePreferences', data: { schools: ['MIT', '', '', '', '', 'extra'], criteriaRanking: { majors: '1', cost: '9' } } }),
      );
      expect(response.status).toBe(200);
      const saved = prismaMocks.collegePrepDossier.upsert.mock.calls[0][0].update.collegePreferences;
      expect(saved.schools).toEqual(['MIT', '', '', '', '']);
      expect(saved.criteriaRanking).toMatchObject({ majors: '1', cost: '' });
      expect((await response.json()).phase2Enabled).toBe(true);
    } finally {
      delete process.env.DOSSIER_PHASE_2_ENABLED;
    }
  });

  it('saves one sanitized section for the logged-in student only', async () => {
    prismaMocks.collegePrepDossier.upsert.mockImplementation(async ({ create }) => ({ ...create, updatedAt: new Date(), phase1SubmittedAt: null }));
    const response = await PUT(
      jsonRequest('PUT', { section: 'academics', data: { highSchoolName: '  Lincoln  ', unweightedGpa: { value: '3.9', scale: '4' }, studentId: 999 } }),
    );
    expect(response.status).toBe(200);
    const call = prismaMocks.collegePrepDossier.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ studentId: 7 });
    expect(call.create.studentId).toBe(7);
    expect(call.update.academics).toMatchObject({ highSchoolName: 'Lincoln', unweightedGpa: { value: '3.9', scale: '4' } });
    expect(call.update).not.toHaveProperty('studentId');
  });

  it('refuses to submit Step 1 until it is complete', async () => {
    prismaMocks.collegePrepDossier.findUnique.mockResolvedValue({ ...completeRow, personal: {} });
    const response = await POST(jsonRequest('POST', { action: 'submit-phase-1' }));
    expect(response.status).toBe(400);
    expect(prismaMocks.collegePrepDossier.update).not.toHaveBeenCalled();
  });

  it('submits Step 1 when complete and notifies only College Prep / UACHIEVE mentors + admin emails', async () => {
    process.env.COLLEGE_PREP_ADMIN_EMAILS = 'admin@example.com, counsel@example.com';
    prismaMocks.collegePrepDossier.findUnique.mockResolvedValue(completeRow);
    prismaMocks.teacherStudent.findMany.mockResolvedValue([
      { program: 'Tutoring', teacher: { name: 'Tutor Bob', email: 'tutor@example.com' } },
      { program: 'College Prep', teacher: { name: 'Mentor One', email: 'm1@example.com' } },
      { program: 'UACHIEVE College Prep', teacher: { name: 'Mentor Two', email: 'm2@example.com' } },
    ]);
    const submittedAt = new Date('2026-12-10T12:00:00Z');
    prismaMocks.collegePrepDossier.update.mockResolvedValue({ ...completeRow, phase1SubmittedAt: submittedAt });
    const response = await POST(jsonRequest('POST', { action: 'submit-phase-1' }));
    expect(response.status).toBe(200);
    expect(prismaMocks.collegePrepDossier.update.mock.calls[0][0].where).toEqual({ studentId: 7 });
    expect((await response.json()).phase1SubmittedAt).toBe(submittedAt.toISOString());

    expect(notificationMocks.sendAcademicNotification).toHaveBeenCalledTimes(1);
    const args = notificationMocks.sendAcademicNotification.mock.calls[0][0];
    expect(args.subject).toBe('New Dossier Submitted: Asha Rao');
    expect(args.recipients.map((r: { email: string }) => r.email)).toEqual([
      'm1@example.com',
      'm2@example.com',
      'admin@example.com',
      'counsel@example.com',
    ]);
    expect(args.actionUrl).toBe('https://acharyaes.com/teacher-dashboard?tab=students&dossierStudentId=7');
    delete process.env.COLLEGE_PREP_ADMIN_EMAILS;
  });

  it('uses updated subject line when resubmitting Step 1', async () => {
    prismaMocks.collegePrepDossier.findUnique.mockResolvedValue({
      ...completeRow,
      phase1SubmittedAt: new Date('2026-12-09T10:00:00Z'),
    });
    prismaMocks.teacherStudent.findMany.mockResolvedValue([
      { program: 'College Prep', teacher: { name: 'Mentor One', email: 'm1@example.com' } },
    ]);
    prismaMocks.collegePrepDossier.update.mockResolvedValue({
      ...completeRow,
      phase1SubmittedAt: new Date('2026-12-10T12:00:00Z'),
    });
    const response = await POST(jsonRequest('POST', { action: 'submit-phase-1' }));
    expect(response.status).toBe(200);
    expect(notificationMocks.sendAcademicNotification.mock.calls[0][0].subject).toBe('Dossier Updated: Asha Rao');
  });

  it('rejects unknown actions', async () => {
    expect((await POST(jsonRequest('POST', { action: 'delete-everything' }))).status).toBe(400);
  });
});
