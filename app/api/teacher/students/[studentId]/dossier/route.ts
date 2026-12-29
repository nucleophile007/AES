import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromRequest, hasRole } from '@/lib/auth';
import {
  isCollegePrepProgramName,
  isDossierPhase2Enabled,
  normalizeDossier,
  summarizeDossierStatus,
} from '@/lib/college-prep-dossier';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (!hasRole(user, 'teacher')) {
      return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 });
    }

    const { studentId: studentIdRaw } = await params;
    const studentId = Number(studentIdRaw);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return NextResponse.json({ error: 'Invalid student ID' }, { status: 400 });
    }

    const teacher = await prisma.teacher.findUnique({
      where: { email: user.email },
      select: { id: true },
    });
    if (!teacher) {
      return NextResponse.json({ error: 'Teacher not found' }, { status: 404 });
    }

    // Only mentors linked to this student under College Prep / UACHIEVE College Prep may view the dossier.
    const links = await prisma.teacherStudent.findMany({
      where: { teacherId: teacher.id, studentId },
      select: { program: true },
    });
    const collegePrepLink = links.find((link) => isCollegePrepProgramName(link.program));
    if (!collegePrepLink) {
      return NextResponse.json(
        { error: 'Only College Prep / UACHIEVE mentors assigned to this student can view their dossier.' },
        { status: 403 },
      );
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        name: true,
        email: true,
        schoolName: true,
        grade: true,
        graduationYear: true,
        collegePrepDossier: true,
      },
    });
    if (!student) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    const row = student.collegePrepDossier;
    const dossier = normalizeDossier(row);
    const summary = summarizeDossierStatus(row, {
      fallbackGrade: student.grade,
      fallbackGraduationYear: student.graduationYear,
    });

    return NextResponse.json({
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        schoolName: student.schoolName,
        grade: student.grade,
        graduationYear: student.graduationYear,
        program: collegePrepLink.program,
      },
      dossier,
      summary,
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
      phase1SubmittedAt: row?.phase1SubmittedAt ? row.phase1SubmittedAt.toISOString() : null,
      phase2Enabled: isDossierPhase2Enabled(),
    });
  } catch (error) {
    console.error('Error loading student dossier for mentor:', error);
    return NextResponse.json({ error: 'Failed to load student dossier' }, { status: 500 });
  }
}
