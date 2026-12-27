import { after, NextResponse } from "next/server";
import {
  getDateStringInTimeZone,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import { formatAttendanceSourceLabel, notifyStudentParents } from "@/lib/fcm";
import { isValidIsoDate } from "@/lib/parent-registration";
import {
  ensureAttendanceSession,
  resolveTeacherClassScope,
} from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { AttendanceStatus, StudentRecord } from "@/lib/types";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      classId?: string;
      studentId?: string;
      status?: AttendanceStatus;
      note?: string;
      sessionDate?: string;
    };

    const classId = body.classId?.trim() ?? "";
    const studentId = body.studentId?.trim() ?? "";
    const status = body.status;
    const note = body.note?.trim() ?? "";

    if (
      !classId ||
      !studentId ||
      !status ||
      !["H", "S", "I", "A"].includes(status)
    ) {
      return NextResponse.json(
        { error: "Data siswa, kelas, dan status kehadiran wajib valid." },
        { status: 400 }
      );
    }

    if (["S", "I", "A"].includes(status) && !note) {
      return NextResponse.json(
        {
          error:
            "Keterangan manual wajib diisi saat mencatat siswa Sakit, Izin, atau Alpa.",
        },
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
      .eq("id", studentId)
      .in("school_class_id", schoolClassIds)
      .eq("is_active", true)
      .maybeSingle();

    const student = studentData as StudentRecord | null;
    if (!student) {
      return NextResponse.json(
        { error: "Siswa tidak ditemukan dalam kelas milik Anda." },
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
        { error: sessionErr ?? "Gagal menyiapkan sesi tanggal tersebut." },
        { status: 500 }
      );
    }

    const recordedAt = now.toISOString();

    const { data: savedLog, error: upsertErr } = await supabase
      .from("attendance_logs")
      .upsert(
        {
          teacher_id: user.id,
          session_id: session.id,
          student_id: student.id,
          status,
          recorded_at: recordedAt,
          input_method: "MANUAL",
          note: note || "",
        },
        { onConflict: "session_id,student_id" }
      )
      .select("*")
      .single();

    if (upsertErr || !savedLog) {
      return NextResponse.json(
        { error: upsertErr?.message ?? "Gagal menyimpan absensi manual." },
        { status: 500 }
      );
    }

    const sourceLabel = formatAttendanceSourceLabel(
      targetClass.context_type,
      targetClass.subject_name
    );
    after(async () => {
      await notifyStudentParents(student.id, {
        key: `att:${savedLog.id}:${status}`,
        title: `Presensi ${student.full_name}: ${STATUS_LABELS[status]}`,
        body: `${sourceLabel} · ${sessionDate}`,
        channel: "ATTENDANCE",
      });
    });

    return NextResponse.json({
      message: `${student.full_name} berhasil dicatat ${STATUS_LABELS[status]}.`,
      student,
      log: savedLog,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyimpan keterangan manual siswa." },
      { status: 500 }
    );
  }
}
