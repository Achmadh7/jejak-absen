import { NextResponse } from "next/server";
import { buildAttendanceWorkbookBuffer } from "@/lib/excel-export";
import { fetchTeacherMonthlyExportData } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId")?.trim() ?? "";
  const now = new Date();
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const year = Number(searchParams.get("year") ?? now.getFullYear());

  const data = await fetchTeacherMonthlyExportData(
    supabase,
    user.id,
    classId,
    month,
    year
  );
  if (!data.ok) {
    return NextResponse.json({ error: data.error }, { status: data.status });
  }

  const buffer = await buildAttendanceWorkbookBuffer({
    teacher: data.teacher,
    teacherClass: data.teacherClass,
    month,
    year,
    students: data.students,
    logs: data.logs,
  });

  const filename = `${data.filenameBase}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
