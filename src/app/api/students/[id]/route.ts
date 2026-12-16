import { NextResponse } from "next/server";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { BarcodeFormat } from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;
  const { id } = await context.params;

  try {
    const body = (await request.json()) as {
      full_name?: string;
      nis?: string;
      grade_level?: number;
      barcode_format?: BarcodeFormat;
      parent_name?: string | null;
      parent_wa_number?: string | null;
      is_active?: boolean;
    };

    const patch: Record<string, string | number | boolean | null> = {};
    if (typeof body.full_name === "string" && body.full_name.trim()) {
      patch.full_name = body.full_name.trim();
    }
    if (typeof body.nis === "string" && body.nis.trim()) {
      patch.nis = body.nis.trim();
      patch.barcode_value = `STD:${body.nis.trim()}`;
    }
    if (
      typeof body.grade_level === "number" &&
      body.grade_level >= 1 &&
      body.grade_level <= 6
    ) {
      patch.grade_level = body.grade_level;
    }
    if (body.barcode_format === "QR_CODE" || body.barcode_format === "CODE_128") {
      patch.barcode_format = body.barcode_format;
    }
    if (body.parent_name !== undefined) {
      patch.parent_name = body.parent_name?.trim() || "";
    }
    if (body.parent_wa_number !== undefined) {
      const normalized = normalizeIndonesianPhone(body.parent_wa_number);
      patch.parent_wa_number =
        normalized || body.parent_wa_number?.trim() || "";
    }
    if (typeof body.is_active === "boolean") {
      patch.is_active = body.is_active;
    }

    const { data, error } = await supabase
      .from("students")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (!data) {
      return NextResponse.json(
        {
          error:
            "Siswa tidak ditemukan atau hanya Wali Kelas / Admin yang dapat mengubah data siswa.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ student: data });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui data siswa." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;
  const { id } = await context.params;

  const { data, error } = await supabase
    .from("students")
    .update({ is_active: false })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      {
        error:
          error?.message ??
          "Hanya Wali Kelas kelas ini atau Admin sekolah yang dapat menonaktifkan siswa.",
      },
      { status: 403 }
    );
  }

  return NextResponse.json({ ok: true });
}
