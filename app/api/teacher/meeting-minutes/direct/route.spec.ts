import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const authMocks = vi.hoisted(() => ({ getUserFromRequest: vi.fn(), hasRole: vi.fn() }));
const notifyMocks = vi.hoisted(() => ({ sendAcademicNotification: vi.fn() }));
const prismaMocks = vi.hoisted(() => ({
  teacher: { findUnique: vi.fn() },
  classSchedule: { findUnique: vi.fn() },
  student: { findMany: vi.fn() },
  meetingMinuteMeeting: { upsert: vi.fn() },
  meetingMinuteRequest: { findMany: vi.fn(), upsert: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('@/lib/auth', () => authMocks);
vi.mock('@/lib/prisma', () => ({ prisma: prismaMocks }));
vi.mock('@/lib/google-calendar', () => ({ getCalendarEvent: vi.fn() }));
vi.mock('@/lib/teacher-calendar', () => ({ getTeacherCalendarCredentials: vi.fn() }));
vi.mock('@/lib/academic-notifications', () => ({
  sendAcademicNotification: notifyMocks.sendAcademicNotification,
  getApplicationUrl: (path: string) => `https://aes.test${path}`,
}));

import { POST } from './route';

const students = [
  { id: 1, name: 'Asha', email: 'asha@example.com', parentEmail: 'mom@example.com', parentName: 'Mom', parentAccount: null },
  // Parent account email wins over the stored parentEmail.
  { id: 2, name: 'Ben', email: 'ben@example.com', parentEmail: 'old@example.com', parentName: 'Old', parentAccount: { email: 'dad@example.com', name: 'Dad' } },
  // Parent shares the student's email: should only get the student copy.
  { id: 3, name: 'Cy', email: 'cy@example.com', parentEmail: 'CY@example.com', parentName: 'Same', parentAccount: null },
];

describe('POST /api/teacher/meeting-minutes/direct', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authMocks.getUserFromRequest.mockResolvedValue({ id: 9, email: 'mentor@example.com', role: 'teacher' });
    authMocks.hasRole.mockReturnValue(true);
    prismaMocks.teacher.findUnique.mockResolvedValue({ id: 9, name: 'Ms Mentor', email: 'mentor@example.com' });
    prismaMocks.classSchedule.findUnique.mockResolvedValue({
      id: 5, teacherId: 9, title: 'Weekly sync', date: new Date('2026-12-01'), startTime: '10:00', endTime: '11:00',
      student: students[0], group: { members: students.map((student) => ({ student })) },
    });
    prismaMocks.student.findMany.mockResolvedValue(students);
    prismaMocks.meetingMinuteMeeting.upsert.mockResolvedValue({ id: 77, title: 'Weekly sync' });
    prismaMocks.meetingMinuteRequest.findMany.mockResolvedValue([]);
    prismaMocks.$transaction.mockResolvedValue([]);
    notifyMocks.sendAcademicNotification.mockImplementation(async ({ recipients }) => ({
      attempted: recipients.length, sent: recipients.length, failed: 0,
    }));
  });

  it('emails students a student-dashboard link and parents a parent-dashboard link', async () => {
    const response = await POST(new NextRequest('http://localhost/api/teacher/meeting-minutes/direct', {
      method: 'POST',
      body: JSON.stringify({ googleCalendarEventId: 'aes:schedule:5', studentIds: [1, 2, 3], minutes: 'We covered essays and next steps.' }),
    }));
    expect(response.status).toBe(200);

    const calls = notifyMocks.sendAcademicNotification.mock.calls.map(([args]) => args);
    const studentCall = calls.find((args) => args.actionUrl.includes('/student-dashboard'));
    const parentCall = calls.find((args) => args.actionUrl.includes('/parent-dashboard'));

    expect(studentCall.actionUrl).toBe('https://aes.test/student-dashboard?tab=meeting-minutes');
    expect(studentCall.recipients.map((r: { email: string }) => r.email)).toEqual(['asha@example.com', 'ben@example.com', 'cy@example.com']);

    expect(parentCall.actionUrl).toBe('https://aes.test/parent-dashboard?tab=meeting-minutes');
    expect(parentCall.recipients.map((r: { email: string }) => r.email)).toEqual(['mom@example.com', 'dad@example.com']);
    expect(parentCall.subject).toBe(studentCall.subject);

    const payload = await response.json();
    expect(payload.notification).toEqual({ attempted: 5, sent: 5, failed: 0 });
    expect(payload.notificationWarning).toBeNull();
  });
});
