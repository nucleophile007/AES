import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const rows = await prisma.testimonial.findMany({
      where: {
        beforeAfterApproved: true,
        beforeExpectations: {
          not: null,
        },
        afterChanges: {
          not: null,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const stories = rows
      .filter((row) => row.beforeExpectations?.trim() && row.afterChanges?.trim())
      .slice(0, 4)
      .map((row) => ({
        id: row.id,
        title: row.title?.trim() || null,
        studentName: row.studentName,
        before: row.beforeExpectations?.trim() || "",
        after: row.afterChanges?.trim() || "",
        school: row.school,
        grade: row.grade,
      }));

    return NextResponse.json({
      success: true,
      stories,
    });
  } catch (error) {
    console.error("BeforeAfter API error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Student stories are temporarily unavailable. Please try again in a moment.",
      },
      { status: 500 }
    );
  }
}
