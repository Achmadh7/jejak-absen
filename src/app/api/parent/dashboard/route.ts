import { NextResponse } from "next/server";
import { getDateStringInTimeZone } from "@/lib/attendance-rules";
import { isValidIsoDate } from "@/lib/parent-registration";
import {
  getAnnouncementsForSchoolClass,
  getParentAndStudentContext,
  getParentDailyAttendance,
} from "@/lib/server-parent";
import { requireAuthenticatedParent } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedParent(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur oleh admin.",
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawDate = searchParams.get("date")?.trim();
  const dateStr =
    rawDate && isValidIsoDate(rawDate)
      ? rawDate
      : getDateStringInTimeZone(new Date());

  try {
    const ctx = await getParentAndStudentContext(
      adminClient,
      auth.ctx.parent.user_id,
      { existingParent: auth.ctx.parent }
    );
    if (!ctx.parent || !ctx.student) {
      return NextResponse.json(
        { error: "Data anak yang terhubung tidak ditemukan." },
        { status: 404 }
      );
    }

    const [daily, announcements] = await Promise.all([
      getParentDailyAttendance(adminClient, ctx.student.id, dateStr),
      getAnnouncementsForSchoolClass(
        adminClient,
        ctx.student.school_class_id,
        3
      ),
    ]);

    return NextResponse.json({
      date: dateStr,
      parent: ctx.parent,
      student: ctx.student,
      teachers: ctx.teachers,
      attendance: daily.items,
      leaveRequest: daily.leaveRequest,
      announcements,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat beranda kehadiran anak." },
      { status: 500 }
    );
  }
}
