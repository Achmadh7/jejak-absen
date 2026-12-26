import { NextResponse } from "next/server";
import { getDateStringInTimeZone, STATUS_LABELS } from "@/lib/attendance-rules";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { requireAuthenticatedSession } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/lib/types";

interface NotifPingEvent {
  key: string;
  title: string;
  body: string;
  channel: "ATTENDANCE" | "SCHOOL";
}

const TIME_FMT = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export async function GET(request: Request) {
  const auth = await requireAuthenticatedSession(request);
  if (!auth.ok) return auth.response;

  const { supabase, user, isAndroidApp } = auth.ctx;
  if (!isAndroidApp) {
    return NextResponse.json(
      { error: "Endpoint ini khusus untuk aplikasi Android Jejak Absen." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(`notif-ping:${user.id}`, {
    limit: 12,
    windowMs: 60_000,
  });
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);

  const { data: parentRow } = await supabase
    .from("parent_users")
    .select("user_id, student_id")
    .eq("user_id", user.id)
    .maybeSingle();

  const events: NotifPingEvent[] = [];

  if (parentRow) {
    const adminClient = createServiceRoleSupabaseClient();
    if (!adminClient) {
      return NextResponse.json(
        { error: "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur." },
        { status: 503 }
      );
    }

    const today = getDateStringInTimeZone(new Date());
    const [{ data: student }, { data: sessions }, { data: leaves }] =
      await Promise.all([
        adminClient
          .from("students")
          .select("id, full_name, school_class_id")
          .eq("id", parentRow.student_id)
          .maybeSingle(),
        adminClient
          .from("attendance_sessions")
          .select("id, context_type, class_id")
          .eq("session_date", today),
        adminClient
          .from("leave_requests")
          .select("id, request_date, review_status, review_note")
          .eq("student_id", parentRow.student_id)
          .in("review_status", ["APPROVED", "REJECTED"])
          .order("reviewed_at", { ascending: false })
          .limit(10),
      ]);

    if (student) {
      const studentName = (student.full_name as string | null) || "Ananda";
      const sessionRows = (sessions ?? []) as Array<{
        id: string;
        context_type: string;
        class_id: string;
      }>;
      const sessionIds = sessionRows.map((s) => s.id);
      const sessionById = new Map(sessionRows.map((s) => [s.id, s]));

      const [{ data: logs }, { data: announcements }] = await Promise.all([
        sessionIds.length > 0
          ? adminClient
              .from("attendance_logs")
              .select("id, session_id, status, recorded_at")
              .eq("student_id", student.id)
              .in("session_id", sessionIds)
          : Promise.resolve({ data: [] }),
        adminClient
          .from("school_announcements")
          .select("id, title, body")
          .or(
            `target_school_class_id.is.null,target_school_class_id.eq.${student.school_class_id}`
          )
          .order("published_at", { ascending: false })
          .limit(5),
      ]);

      for (const log of logs ?? []) {
        const statusCode = log.status as AttendanceStatus;
        const label = STATUS_LABELS[statusCode] ?? statusCode;
        const sess = sessionById.get(log.session_id as string);
        const source =
          sess?.context_type === "SUBJECT" ? "Guru Bidang" : "Wali Kelas";
        const timeStr = TIME_FMT.format(new Date(log.recorded_at as string));
        events.push({
          key: `att:${log.id}:${statusCode}`,
          title: `Presensi ${studentName}: ${label}`,
          body: `${source} · ${today} pukul ${timeStr} WIB`,
          channel: "ATTENDANCE",
        });
      }

      for (const ann of announcements ?? []) {
        events.push({
          key: `ann:${ann.id}`,
          title: `Pengumuman: ${ann.title}`,
          body: String(ann.body ?? "").slice(0, 140),
          channel: "SCHOOL",
        });
      }
    }

    for (const lr of leaves ?? []) {
      const statusText =
        lr.review_status === "APPROVED" ? "Disetujui" : "Ditolak";
      const note = String(lr.review_note ?? "").trim();
      events.push({
        key: `lr:${lr.id}:${lr.review_status}`,
        title: `Pengajuan Izin ${statusText}`,
        body: `Tanggal ${lr.request_date}${note ? ` · ${note}` : ""}`,
        channel: "ATTENDANCE",
      });
    }

    return NextResponse.json(
      { accountType: "PARENT", accountKey: `PARENT_${user.id}`, events },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Teacher: pending leave requests across homeroom classes only
  const { data: homeroomClasses } = await supabase
    .from("teacher_classes")
    .select("school_class_id, class_name")
    .eq("teacher_id", user.id)
    .eq("context_type", "HOMEROOM");

  const classMap = new Map(
    (homeroomClasses ?? []).map((c) => [
      c.school_class_id as string,
      c.class_name as string,
    ])
  );
  const schoolClassIds = [...classMap.keys()];

  if (schoolClassIds.length > 0) {
    const adminClient = createServiceRoleSupabaseClient();
    if (!adminClient) {
      return NextResponse.json(
        { error: "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur." },
        { status: 503 }
      );
    }

    const { data: pending } = await adminClient
      .from("leave_requests")
      .select("id, student_id, school_class_id, request_date, status")
      .in("school_class_id", schoolClassIds)
      .eq("review_status", "PENDING")
      .order("created_at", { ascending: false })
      .limit(20);

    const pendingRows = pending ?? [];
    const studentIds = [
      ...new Set(pendingRows.map((r) => r.student_id as string)),
    ];
    const { data: studentRows } =
      studentIds.length > 0
        ? await adminClient
            .from("students")
            .select("id, full_name")
            .in("id", studentIds)
        : { data: [] };
    const studentNames = new Map(
      (studentRows ?? []).map((s) => [s.id as string, s.full_name as string])
    );

    for (const lr of pendingRows) {
      const className = classMap.get(lr.school_class_id as string) ?? "";
      const studentName = studentNames.get(lr.student_id as string) || "Siswa";
      const kind = lr.status === "S" ? "Sakit" : "Izin";
      events.push({
        key: `tlr:${lr.id}`,
        title: className
          ? `Pengajuan ${kind} Baru (${className})`
          : `Pengajuan ${kind} Baru`,
        body: `${studentName} · ${lr.request_date}`,
        channel: "ATTENDANCE",
      });
    }
  }

  return NextResponse.json(
    { accountType: "TEACHER", accountKey: `TEACHER_${user.id}`, events },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
