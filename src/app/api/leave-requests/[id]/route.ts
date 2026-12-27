import { after, NextResponse } from "next/server";
import { notifyStudentParents } from "@/lib/fcm";
import { ensureAttendanceSession } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedTeacher(request);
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

  const { id } = await context.params;
  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      action?: "APPROVE" | "REJECT";
      reviewNote?: string;
    };

    const action = body.action;
    if (action !== "APPROVE" && action !== "REJECT") {
      return NextResponse.json(
        { error: "Aksi wajib APPROVE atau REJECT." },
        { status: 400 }
      );
    }

    const { data: reqRow } = await adminClient
      .from("leave_requests")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!reqRow) {
      return NextResponse.json(
        { error: "Pengajuan izin tidak ditemukan." },
        { status: 404 }
      );
    }

    // Verify caller is a HOMEROOM teacher of this student's class
    const { data: homeroomClass } = await supabase
      .from("teacher_classes")
      .select("id, school_class_id, context_type")
      .eq("teacher_id", user.id)
      .eq("school_class_id", reqRow.school_class_id)
      .eq("context_type", "HOMEROOM")
      .maybeSingle();

    if (!homeroomClass) {
      return NextResponse.json(
        {
          error:
            "Hanya Wali Kelas dari kelas siswa ini yang dapat menyetujui atau menolak pengajuan izin.",
        },
        { status: 403 }
      );
    }

    if (action === "APPROVE") {
      const { data: studentRow } = await adminClient
        .from("students")
        .select("is_active")
        .eq("id", reqRow.student_id)
        .maybeSingle();

      if (!studentRow?.is_active) {
        return NextResponse.json(
          {
            error:
              "Tidak dapat menyetujui izin karena siswa sudah dinonaktifkan atau keluar.",
          },
          { status: 409 }
        );
      }
    }

    const reviewStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
    const reviewNote = body.reviewNote?.trim().slice(0, 300) ?? "";

    const { data: updatedReq, error: updErr } = await adminClient
      .from("leave_requests")
      .update({
        review_status: reviewStatus,
        reviewed_by_teacher_id: user.id,
        review_note: reviewNote,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 });
    }

    // Auto-record attendance log on approval for HOMEROOM session
    if (action === "APPROVE") {
      const { session, error: sessionErr } = await ensureAttendanceSession(
        adminClient,
        {
          teacherId: user.id,
          classId: homeroomClass.id,
          sessionDate: reqRow.request_date as string,
          contextType: "HOMEROOM",
        }
      );

      if (sessionErr || !session) {
        return NextResponse.json(
          {
            error:
              sessionErr ??
              "Pengajuan disetujui tetapi gagal membuat sesi presensi otomatis.",
          },
          { status: 500 }
        );
      }

      const logNote = `Izin online wali: ${reqRow.reason as string}`;
      const { error: logErr } = await adminClient
        .from("attendance_logs")
        .upsert(
          {
            teacher_id: user.id,
            session_id: session.id,
            student_id: reqRow.student_id,
            status: reqRow.status,
            recorded_at: new Date().toISOString(),
            input_method: "MANUAL",
            note: logNote.slice(0, 300),
          },
          { onConflict: "session_id,student_id" }
        );

      if (logErr) {
        return NextResponse.json(
          {
            error:
              "Pengajuan disetujui, tetapi gagal mencatat presensi otomatis: " +
              logErr.message,
          },
          { status: 500 }
        );
      }
    }

    const statusText = reviewStatus === "APPROVED" ? "Disetujui" : "Ditolak";
    after(async () => {
      await notifyStudentParents(
        reqRow.student_id as string,
        {
          key: `lr:${id}:${reviewStatus}`,
          title: `Pengajuan Izin ${statusText}`,
          body: `Tanggal ${reqRow.request_date}${reviewNote ? ` · ${reviewNote}` : ""}`,
          channel: "ATTENDANCE",
        },
        adminClient
      );
    });

    return NextResponse.json({
      ok: true,
      request: updatedReq,
      message:
        action === "APPROVE"
          ? "Pengajuan disetujui dan presensi otomatis tercatat."
          : "Pengajuan izin ditolak.",
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses pengajuan izin." },
      { status: 500 }
    );
  }
}
