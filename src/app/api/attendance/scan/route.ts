import { after, NextResponse } from "next/server";
import {
  determineScanStatus,
  getDateStringInTimeZone,
  parseStudentBarcode,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import { formatAttendanceSourceLabel, notifyStudentParents } from "@/lib/fcm";
import { isValidIsoDate } from "@/lib/parent-registration";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  ensureAttendanceSession,
  resolveTeacherClassScope,
} from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { AttendanceLog, StudentRecord } from "@/lib/types";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const rl = checkRateLimit(`scan:${user.id}`, {
    limit: 120,
    windowMs: 60_000,
  });
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);

  try {
    const body = (await request.json()) as {
      classId?: string;
      rawBarcode?: string;
      sessionDate?: string;
    };

    const classId = body.classId?.trim() ?? "";
    const parsedBarcode = parseStudentBarcode(body.rawBarcode ?? "");

    if (!classId || !parsedBarcode.valid) {
      return NextResponse.json(
        { error: "Barcode tidak valid atau belum terbaca dengan jelas." },
        { status: 400 }
      );
    }

    const scope = await resolveTeacherClassScope(supabase, user.id, classId);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.error }, { status: scope.status });
    }

    const schoolClassIds = [
      ...new Set(scope.scopedClasses.map((c) => c.school_class_id)),
    ];

    const { data: studentData } = await supabase
      .from("students")
      .select("*")
      .in("school_class_id", schoolClassIds)
      .eq("is_active", true)
      .or(
        `barcode_value.eq.${parsedBarcode.normalizedBarcode},nis.eq.${parsedBarcode.nisCandidate}`
      )
      .maybeSingle();

    const student = studentData as StudentRecord | null;
    if (!student) {
      return NextResponse.json(
        {
          error: `Barcode ${parsedBarcode.normalizedBarcode} tidak ditemukan pada kelas yang Anda pilih.`,
        },
        { status: 404 }
      );
    }

    const targetClass =
      scope.scopedClasses.find(
        (c) => c.school_class_id === student.school_class_id
      ) ?? scope.scopedClasses[0];

    const now = new Date();
    const rawSessionDate = body.sessionDate?.trim() ?? "";
    if (rawSessionDate && !isValidIsoDate(rawSessionDate)) {
      return NextResponse.json(
        { error: "Format tanggal sesi tidak valid (YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    const sessionDate = rawSessionDate || getDateStringInTimeZone(now);
    const { session, error: sessionErr } = await ensureAttendanceSession(
      supabase,
      {
        teacherId: user.id,
        classId: targetClass.id,
        sessionDate,
        contextType: targetClass.context_type,
      }
    );

    if (!session || sessionErr) {
      return NextResponse.json(
        { error: sessionErr ?? "Gagal membuat sesi absensi." },
        { status: 500 }
      );
    }

    const { data: existingLog } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("teacher_id", user.id)
      .eq("session_id", session.id)
      .eq("student_id", student.id)
      .maybeSingle();

    if (existingLog) {
      const log = existingLog as AttendanceLog;
      return NextResponse.json({
        duplicate: true,
        message: `${student.full_name} sudah tercatat ${STATUS_LABELS[log.status]} pada sesi ini.`,
        student,
        log,
      });
    }

    const status = determineScanStatus(
      now,
      scope.teacher.late_cutoff_time,
      targetClass.context_type
    );
    const recordedAt = now.toISOString();

    const { data: insertedLog, error: logErr } = await supabase
      .from("attendance_logs")
      .insert({
        teacher_id: user.id,
        session_id: session.id,
        student_id: student.id,
        status,
        recorded_at: recordedAt,
        input_method: "BARCODE_SCAN",
        note: "",
      })
      .select("*")
      .single();

    if (logErr || !insertedLog) {
      return NextResponse.json(
        { error: logErr?.message ?? "Gagal menyimpan absensi scan." },
        { status: 500 }
      );
    }

    const sourceLabel = formatAttendanceSourceLabel(
      targetClass.context_type,
      targetClass.subject_name
    );
    const timeStr = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    after(async () => {
      await notifyStudentParents(student.id, {
        key: `att:${insertedLog.id}:${status}`,
        title: `Presensi ${student.full_name}: ${STATUS_LABELS[status]}`,
        body: `${sourceLabel} · ${sessionDate} pukul ${timeStr} WIB`,
        channel: "ATTENDANCE",
      });
    });

    return NextResponse.json(
      {
        duplicate: false,
        message: `${student.full_name} tercatat ${STATUS_LABELS[status]}.`,
        student,
        log: insertedLog,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses hasil scan barcode." },
      { status: 500 }
    );
  }
}
