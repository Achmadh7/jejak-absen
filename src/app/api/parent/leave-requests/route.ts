import { after, NextResponse } from "next/server";
import { getDateStringInTimeZone } from "@/lib/attendance-rules";
import { notifyClassHomeroomTeachers } from "@/lib/fcm";
import {
  validateLeaveRequestInput,
  type CreateLeaveRequestPayload,
} from "@/lib/parent-registration";
import { getParentAndStudentContext } from "@/lib/server-parent";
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

  try {
    const { data, error } = await adminClient
      .from("leave_requests")
      .select(
        "id, parent_id, student_id, school_class_id, request_date, status, reason, review_status, reviewed_by_teacher_id, review_note, reviewed_at, created_at"
      )
      .eq("parent_id", auth.ctx.parent.user_id)
      .eq("student_id", auth.ctx.parent.student_id)
      .order("request_date", { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = data ?? [];
    const reviewerIds = [
      ...new Set(
        rows
          .map((r) => r.reviewed_by_teacher_id as string | null)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    const reviewerMap = new Map<string, string>();
    if (reviewerIds.length > 0) {
      const { data: reviewers } = await adminClient
        .from("teachers")
        .select("id, name")
        .in("id", reviewerIds);
      for (const t of reviewers ?? []) {
        reviewerMap.set(t.id as string, t.name as string);
      }
    }

    return NextResponse.json({
      requests: rows.map((r) => ({
        ...r,
        reviewed_by_name: r.reviewed_by_teacher_id
          ? (reviewerMap.get(r.reviewed_by_teacher_id as string) ?? "Wali Kelas")
          : null,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat daftar pengajuan izin." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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

  try {
    const body = (await request.json()) as CreateLeaveRequestPayload;
    const parsed = validateLeaveRequestInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const todayStr = getDateStringInTimeZone(new Date());
    if (parsed.data.requestDate < todayStr) {
      return NextResponse.json(
        {
          error:
            "Tanggal pengajuan izin tidak boleh sebelum hari ini. Hubungi Wali Kelas untuk koreksi tanggal lampau.",
        },
        { status: 400 }
      );
    }

    const ctx = await getParentAndStudentContext(
      adminClient,
      auth.ctx.parent.user_id
    );
    if (!ctx.student || !ctx.student.is_active) {
      return NextResponse.json(
        { error: "Data siswa aktif tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: existing } = await adminClient
      .from("leave_requests")
      .select("id, review_status")
      .eq("student_id", ctx.student.id)
      .eq("request_date", parsed.data.requestDate)
      .maybeSingle();

    if (existing && existing.review_status === "APPROVED") {
      return NextResponse.json(
        {
          error:
            "Pengajuan izin untuk tanggal tersebut sudah disetujui oleh Wali Kelas.",
        },
        { status: 409 }
      );
    }

    const payload = {
      parent_id: auth.ctx.parent.user_id,
      student_id: ctx.student.id,
      school_class_id: ctx.student.school_class_id,
      request_date: parsed.data.requestDate,
      status: parsed.data.status,
      reason: parsed.data.reason,
      review_status: "PENDING",
      reviewed_by_teacher_id: null,
      review_note: "",
      reviewed_at: null,
    };

    const { data: saved, error } = existing
      ? await adminClient
          .from("leave_requests")
          .update(payload)
          .eq("id", existing.id)
          .select("*")
          .single()
      : await adminClient
          .from("leave_requests")
          .insert(payload)
          .select("*")
          .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const kind = parsed.data.status === "S" ? "Sakit" : "Izin";
    const schoolClassId = ctx.student.school_class_id;
    const studentName = ctx.student.full_name;
    after(async () => {
      await notifyClassHomeroomTeachers(
        schoolClassId,
        {
          key: `tlr:${saved.id}`,
          title: `Pengajuan ${kind} Baru`,
          body: `${studentName} · ${parsed.data.requestDate}`,
          channel: "ATTENDANCE",
        },
        adminClient
      );
    });

    return NextResponse.json(
      {
        message: "Pengajuan berhasil dikirim ke Wali Kelas.",
        request: saved,
      },
      { status: existing ? 200 : 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal mengirim pengajuan izin." },
      { status: 500 }
    );
  }
}
