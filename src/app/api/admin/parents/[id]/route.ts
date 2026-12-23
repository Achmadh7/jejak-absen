import { NextResponse } from "next/server";
import {
  getDateStringInTimeZone,
  parseLoginIdentifier,
} from "@/lib/attendance-rules";
import {
  getParentAndStudentContext,
  getParentMonthlyHistory,
} from "@/lib/server-parent";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import type {
  AdminParentDetailPayload,
  BarcodeFormat,
  LeaveRequestRecord,
} from "@/lib/types";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur di Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: "ID akun wali murid tidak valid." },
      { status: 400 }
    );
  }

  const todayStr = getDateStringInTimeZone(new Date());
  const [defaultYear, defaultMonth] = todayStr.split("-").map(Number);
  const { searchParams } = new URL(request.url);
  const rawMonth = Number(searchParams.get("month"));
  const rawYear = Number(searchParams.get("year"));
  const month =
    Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12
      ? rawMonth
      : defaultMonth;
  const year =
    Number.isInteger(rawYear) && rawYear >= 2020 && rawYear <= 2100
      ? rawYear
      : defaultYear;

  try {
    const ctx = await getParentAndStudentContext(adminClient, id);
    if (!ctx.parent) {
      return NextResponse.json(
        { error: "Akun Wali Murid tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!ctx.student) {
      const payload: AdminParentDetailPayload = {
        parent: ctx.parent,
        student: null,
        teachers: [],
        month,
        year,
        monthlySummary: {
          totalRecorded: 0,
          hadirCount: 0,
          sakitCount: 0,
          izinCount: 0,
          alpaCount: 0,
          presentPercentage: 0,
        },
        recentLogs: [],
        leaveRequests: [],
      };
      return NextResponse.json(payload, {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const [{ data: barcodeRow }, history, { data: leaveData }] =
      await Promise.all([
        adminClient
          .from("students")
          .select("barcode_value, barcode_format")
          .eq("id", ctx.student.id)
          .maybeSingle(),
        getParentMonthlyHistory(adminClient, ctx.student.id, month, year),
        adminClient
          .from("leave_requests")
          .select("*")
          .eq("student_id", ctx.student.id)
          .order("request_date", { ascending: false })
          .limit(10),
      ]);

    const rawLeaves = (leaveData as LeaveRequestRecord[] | null) ?? [];
    const reviewerIds = [
      ...new Set(
        rawLeaves
          .map((l) => l.reviewed_by_teacher_id)
          .filter((tid): tid is string => Boolean(tid))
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

    const leaveRequests: LeaveRequestRecord[] = rawLeaves.map((l) => ({
      ...l,
      reviewed_by_name: l.reviewed_by_teacher_id
        ? (reviewerMap.get(l.reviewed_by_teacher_id) ?? null)
        : null,
    }));

    const payload: AdminParentDetailPayload = {
      parent: ctx.parent,
      student: {
        ...ctx.student,
        barcode_value: (barcodeRow?.barcode_value as string) ?? "-",
        barcode_format: ((barcodeRow?.barcode_format as BarcodeFormat) ??
          "QR_CODE") as BarcodeFormat,
      },
      teachers: ctx.teachers,
      month,
      year,
      monthlySummary: history.summary,
      recentLogs: history.items.slice(0, 30),
      leaveRequests,
    };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat detail Wali Murid dan anak." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur di Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: "ID akun wali murid tidak valid." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      newPassword?: string;
    };

    const hasUsername =
      typeof body.username === "string" && body.username.trim() !== "";
    const hasPassword =
      typeof body.newPassword === "string" && body.newPassword !== "";

    if (!hasUsername && !hasPassword) {
      return NextResponse.json(
        { error: "Isi username baru atau kata sandi baru terlebih dahulu." },
        { status: 400 }
      );
    }

    const { data: existingParent, error: findErr } = await adminClient
      .from("parent_users")
      .select("*")
      .eq("user_id", id)
      .maybeSingle();

    if (findErr) {
      return NextResponse.json({ error: findErr.message }, { status: 500 });
    }
    if (!existingParent) {
      return NextResponse.json(
        { error: "Akun Wali Murid tidak ditemukan." },
        { status: 404 }
      );
    }

    let nextUsername = existingParent.username as string;
    const patch: Record<string, string | boolean> = {};

    if (hasUsername) {
      const parsed = parseLoginIdentifier(body.username!);
      if (!parsed.valid || parsed.kind !== "username") {
        return NextResponse.json(
          {
            error:
              "Username tidak valid (2-64 karakter, boleh memakai spasi, tanpa @).",
          },
          { status: 400 }
        );
      }
      nextUsername = parsed.normalized;

      if (nextUsername !== existingParent.username) {
        const [
          { data: conflictTeacher },
          { data: conflictAdmin },
          { data: conflictParent },
        ] = await Promise.all([
          adminClient
            .from("teachers")
            .select("id")
            .eq("email_prefix", nextUsername)
            .maybeSingle(),
          adminClient
            .from("admin_users")
            .select("user_id")
            .eq("username", nextUsername)
            .maybeSingle(),
          adminClient
            .from("parent_users")
            .select("user_id")
            .eq("username", nextUsername)
            .neq("user_id", id)
            .maybeSingle(),
        ]);

        if (conflictTeacher || conflictAdmin || conflictParent) {
          return NextResponse.json(
            { error: `Username "${nextUsername}" sudah dipakai akun lain.` },
            { status: 409 }
          );
        }
        patch.username = nextUsername;
      }
    }

    if (hasPassword) {
      const newPassword = body.newPassword!;
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Kata sandi baru minimal 6 karakter." },
          { status: 400 }
        );
      }

      const { error: pwErr } = await adminClient.auth.admin.updateUserById(id, {
        password: newPassword,
      });
      if (pwErr) {
        return NextResponse.json({ error: pwErr.message }, { status: 400 });
      }
      patch.is_default_password = true;
    }

    let updated = existingParent;
    if (Object.keys(patch).length > 0) {
      const { data: updatedRow, error: updErr } = await adminClient
        .from("parent_users")
        .update(patch)
        .eq("user_id", id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }
      updated = updatedRow;
    }

    return NextResponse.json({
      ok: true,
      parent: updated,
      passwordReset: hasPassword,
      usernameChanged: nextUsername !== existingParent.username,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui akun Wali Murid." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur di Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: "ID akun wali murid tidak valid." },
      { status: 400 }
    );
  }

  try {
    const { data: existing } = await adminClient
      .from("parent_users")
      .select("user_id, full_name")
      .eq("user_id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Akun Wali Murid tidak ditemukan." },
        { status: 404 }
      );
    }

    // Deleting the Auth user cascades to parent_users and frees up student_id for re-activation
    const { error: delErr } = await adminClient.auth.admin.deleteUser(id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      message: `Akun Wali Murid ${existing.full_name} berhasil dihapus dan tautan NIS dibuka kembali.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus akun Wali Murid." },
      { status: 500 }
    );
  }
}
