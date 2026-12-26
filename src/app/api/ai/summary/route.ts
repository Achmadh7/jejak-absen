import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  AI_SUMMARY_SYSTEM_PROMPT,
  buildAttendanceAiPrompt,
  buildAttendanceAiSnapshot,
  runAiChat,
} from "@/lib/server-ai";
import { fetchTeacherMonthlyExportData } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";

/**
 * POST /api/ai/summary — generates a MaikaVerse AI narrative summary of a
 * teacher's monthly attendance recap. Teacher channel only (Android APK).
 */
export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const rl = checkRateLimit(`ai-summary:${user.id}`, {
    limit: 6,
    windowMs: 60_000,
  });
  if (!rl.ok) {
    return rateLimitResponse(
      rl.retryAfterSec,
      "Permintaan ringkasan AI terlalu sering. Coba lagi sebentar."
    );
  }

  let body: { classId?: unknown; month?: unknown; year?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Body JSON tidak valid." },
      { status: 400 }
    );
  }

  const classId =
    typeof body.classId === "string" ? body.classId.trim() : "";
  const now = new Date();
  const month = Number(body.month ?? now.getMonth() + 1);
  const year = Number(body.year ?? now.getFullYear());

  if (
    !classId ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(year) ||
    year < 2020 ||
    year > 2100
  ) {
    return NextResponse.json(
      {
        error: "Parameter classId, month (1-12), dan year wajib valid.",
      },
      { status: 400 }
    );
  }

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

  const snapshot = buildAttendanceAiSnapshot({
    className: data.teacherClass.class_name,
    contextType: data.teacherClass.context_type,
    subjectName: data.teacherClass.subject_name,
    month,
    year,
    students: data.students.map((s) => ({
      id: s.id,
      full_name: s.full_name,
    })),
    logs: data.logs,
  });

  const result = await runAiChat([
    { role: "system", content: AI_SUMMARY_SYSTEM_PROMPT },
    { role: "user", content: buildAttendanceAiPrompt(snapshot) },
  ]);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }

  return NextResponse.json({
    summary: result.text,
    model: result.model,
    snapshot,
  });
}