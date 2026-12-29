import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const authMocks = vi.hoisted(() => ({ getUserFromRequest: vi.fn(), hasRole: vi.fn() }));
const prismaMocks = vi.hoisted(() => ({
  teacher: { findUnique: vi.fn() },
  teacherStudent: { findMany: vi.fn() },
  student: { findUnique: vi.fn() },
}));

vi.mock('@/lib/auth', () => authMocks);
vi.mock('@/lib/prisma', () => ({ prisma: prismaMocks }));

import { GET } from './route';

const req = () => new NextRequest('http://localhost/api/teacher/students/7/dossier');
const ctx = (studentId = '7') => ({ params: Promise.resolve({ studentId }) });

describe('/api/teacher/students/[studentId]/dossier', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authMocks.getUserFromRequest.mockResolvedValue({ id: 3, email: 'mentor@example.com', role: 'teacher' });
    authMocks.hasRole.mockImplementation((user: { role: string } | null, role: string) => user?.role === role);
    prismaMocks.teacher.findUnique.mockResolvedValue({ id: 3 });
  });

  it('returns 401 when not logged in', async () => {
    authMocks.getUserFromRequest.mockResolvedValue(null);
    expect((await GET(req(), ctx())).status).toBe(401);
  });

  it('returns 403 for non-teachers', async () => {
    authMocks.getUserFromRequest.mockResolvedValue({ id: 7, email: 'kid@example.com', role: 'student' });
    expect((await GET(req(), ctx())).status).toBe(403);
  });

  it('returns 400 for invalid student ID', async () => {
    expect((await GET(req(), ctx('abc'))).status).toBe(400);
  });

  it('returns 403 if mentor is only assigned under a non-College-Prep program', async () => {
    prismaMocks.teacherStudent.findMany.mockResolvedValue([{ program: 'Tutoring' }, { program: 'AES Champions' }]);
    const response = await GET(req(), ctx());
    expect(response.status).toBe(403);
    expect(prismaMocks.student.findUnique).not.toHaveBeenCalled();
  });

  it('returns the student dossier for an assigned College Prep or UACHIEVE mentor', async () => {
    prismaMocks.teacherStudent.findMany.mockResolvedValue([{ program: 'Tutoring' }, { program: 'UACHIEVE College Prep' }]);
    prismaMocks.student.findUnique.mockResolvedValue({
      id: 7,
      name: 'Asha Rao',
      email: 'kid@example.com',
      schoolName: 'Lincoln High',
      grade: '11',
      graduationYear: 2028,
      collegePrepDossier: {
        personal: { firstName: 'Asha', lastName: 'Rao', city: 'San Jose', state: 'CA', country: 'US' },
        updatedAt: new Date('2026-12-20T10:00:00Z'),
        phase1SubmittedAt: new Date('2026-12-21T10:00:00Z'),
      },
    });

    const response = await GET(req(), ctx());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.student.program).toBe('UACHIEVE College Prep');
    expect(body.dossier.personal.country).toBe('US');
    expect(body.summary.status).toBe('submitted');
    expect(body.phase1SubmittedAt).toBe('2026-12-21T10:00:00.000Z');
  });
});
