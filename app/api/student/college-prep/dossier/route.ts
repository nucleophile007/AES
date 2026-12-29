import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/generated/prisma';
import { getUserFromRequest, hasRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  isDossierPhase2Enabled,
  editableDossierSections,
  getPhase1Progress,
  hasCollegePrepAccess,
  isCollegePrepProgramName,
  isDossierSectionKey,
  normalizeDossier,
  sanitizeDossierSection,
} from '@/lib/college-prep-dossier';
import { getApplicationUrl, sendAcademicNotification } from '@/lib/academic-notifications';

export const dynamic = 'force-dynamic';

type StudentInfo = {
  id: number;
  name: string;
  email: string;
  schoolName: string;
  grade: string;
  graduationYear: number | null;
};

type AccessResult = { ok: true; student: StudentInfo } | { ok: false; response: NextResponse };

async function requireCollegePrepStudent(request: NextRequest): Promise<AccessResult> {
  const user = await getUserFromRequest(request);
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }) };
  }
  if (!hasRole(user, 'student')) {
    return { ok: false, response: NextResponse.json({ error: 'Unauthorized access' }, { status: 403 }) };
  }

  const student = await prisma.student.findUnique({
    where: { email: user.email },
    select: {
      id: true,
      name: true,
      email: true,
      schoolName: true,
      grade: true,
      graduationYear: true,
      enrollments: { select: { program: true, isActive: true, access: true } },
    },
  });
  if (!student) {
    return { ok: false, response: NextResponse.json({ error: 'Student not found' }, { status: 404 }) };
  }
  if (!hasCollegePrepAccess(student.enrollments)) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'The dossier is available to students enrolled in College Prep or UACHIEVE College Prep.' }, { status: 403 }),
    };
  }
  const { enrollments: _enrollments, ...info } = student;
  return { ok: true, student: info };
}

type DossierRow = Record<string, unknown> & { updatedAt: Date; phase1SubmittedAt: Date | null };

function buildPayload(row: DossierRow | null, student: StudentInfo) {
  return {
    success: true,
    dossier: normalizeDossier(row),
    updatedAt: row ? row.updatedAt.toISOString() : null,
    phase1SubmittedAt: row?.phase1SubmittedAt ? row.phase1SubmittedAt.toISOString() : null,
    phase2Enabled: isDossierPhase2Enabled(),
    // Used by the form to prefill empty fields and to work out the current grade.
    student: {
      name: student.name,
      email: student.email,
      schoolName: student.schoolName,
      grade: student.grade,
      graduationYear: student.graduationYear,
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const access = await requireCollegePrepStudent(request);
    if (!access.ok) return access.response;

    const row = await prisma.collegePrepDossier.findUnique({ where: { studentId: access.student.id } });
    return NextResponse.json(buildPayload(row, access.student));
  } catch (error) {
    console.error('Error loading college prep dossier:', error);
    return NextResponse.json({ error: 'Failed to load dossier' }, { status: 500 });
  }
}

/** Saves one section at a time: body `{ section, data }`. */
export async function PUT(request: NextRequest) {
  try {
    const access = await requireCollegePrepStudent(request);
    if (!access.ok) return access.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { section, data } = (body && typeof body === 'object' ? body : {}) as { section?: unknown; data?: unknown };
    if (!isDossierSectionKey(section)) {
      return NextResponse.json({ error: 'Unknown dossier section' }, { status: 400 });
    }
    if (!editableDossierSections().includes(section)) {
      return NextResponse.json({ error: 'This part of the dossier is not open yet' }, { status: 403 });
    }

    const value = sanitizeDossierSection(section, data) as Prisma.InputJsonValue;
    const studentId = access.student.id;
    const row = await prisma.collegePrepDossier.upsert({
      where: { studentId },
      create: { studentId, [section]: value },
      update: { [section]: value },
    });

    return NextResponse.json(buildPayload(row, access.student));
  } catch (error) {
    console.error('Error saving college prep dossier:', error);
    return NextResponse.json({ error: 'Failed to save dossier' }, { status: 500 });
  }
}

/** Marks Phase 1 as submitted: body `{ action: "submit-phase-1" }`. Only allowed when every Phase 1 section is complete. */
export async function POST(request: NextRequest) {
  try {
    const access = await requireCollegePrepStudent(request);
    if (!access.ok) return access.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }
    if ((body as { action?: unknown } | null)?.action !== 'submit-phase-1') {
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }

    const studentId = access.student.id;
    const existing = await prisma.collegePrepDossier.findUnique({ where: { studentId } });
    const progress = getPhase1Progress(normalizeDossier(existing), {
      fallbackGrade: access.student.grade,
      fallbackGraduationYear: access.student.graduationYear,
    });
    if (!existing || !progress.isComplete) {
      return NextResponse.json({ error: 'Complete and save every Step 1 section before submitting.' }, { status: 400 });
    }

    const isResubmission = Boolean(existing.phase1SubmittedAt);
    const row = await prisma.collegePrepDossier.update({
      where: { studentId },
      data: { phase1SubmittedAt: new Date() },
    });

    // Notify all College Prep / UACHIEVE mentors assigned to this student + optional admin emails (best-effort).
    try {
      const links = await prisma.teacherStudent.findMany({
        where: { studentId },
        include: {
          teacher: { select: { name: true, email: true } },
        },
      });
      const mentorRecipients = links
        .filter((link) => isCollegePrepProgramName(link.program))
        .map((link) => ({ name: link.teacher.name, email: link.teacher.email }));
      const adminRecipients = (process.env.COLLEGE_PREP_ADMIN_EMAILS || '')
        .split(',')
        .map((email) => email.trim())
        .filter(Boolean)
        .map((email) => ({ email, name: 'Counseling Team' }));
      const recipients = [...mentorRecipients, ...adminRecipients];

      if (recipients.length > 0) {
        await sendAcademicNotification({
          recipients,
          subject: `${isResubmission ? 'Dossier Updated' : 'New Dossier Submitted'}: ${access.student.name}`,
          heading: isResubmission ? 'UACHIEVE Dossier Resubmitted' : 'UACHIEVE Dossier Submitted',
          message: isResubmission
            ? `${access.student.name} updated and resubmitted Step 1 of their UACHIEVE Dashboard dossier.`
            : `${access.student.name} completed and submitted Step 1 of their UACHIEVE Dashboard dossier.`,
          details: [
            { label: 'Student', value: access.student.name },
            { label: 'Email', value: access.student.email },
            { label: 'School', value: access.student.schoolName },
            { label: 'Grade', value: access.student.grade },
          ],
          actionLabel: 'View Dossier',
          actionUrl: getApplicationUrl(`/teacher-dashboard?tab=students&dossierStudentId=${studentId}`),
          replyTo: access.student.email,
        });
      }
    } catch (notifyError) {
      console.error('Failed to send dossier submission notification:', notifyError);
    }

    return NextResponse.json(buildPayload(row, access.student));
  } catch (error) {
    console.error('Error submitting college prep dossier:', error);
    return NextResponse.json({ error: 'Failed to submit dossier' }, { status: 500 });
  }
}
