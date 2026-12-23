import { NextResponse } from "next/server";
import { invalidateAdminOverviewCache } from "@/lib/admin-overview-cache";
import {
  buildAdminStudentInsertPayload,
  formatStudentConstraintError,
  type AdminCreateStudentInput,
} from "@/lib/student-admin";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import type { SchoolClass } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const schoolClassId = searchParams.get("schoolClassId")?.trim() ?? "";
  const includeInactive = searchParams.get("includeInactive") === "1";

  let query = supabase
    .from("students")
    .select("*")
    .order("is_active", { ascending: false })
    .order("grade_level", { ascending: true })
    .order("full_name", { ascending: true });

  if (schoolClassId) {
    query = query.eq("school_class_id", schoolClassId);
  }
  if (!includeInactive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ students: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;

  try {
    const body = (await request.json()) as AdminCreateStudentInput;
    const schoolClassId = body.school_class_id?.trim() ?? "";

    if (!schoolClassId) {
      return NextResponse.json(
        { error: "Kelas tujuan wajib dipilih." },
        { status: 400 }
      );
    }

    const { data: scRow, error: scErr } = await supabase
      .from("school_classes")
      .select("id, class_name, grade_level")
      .eq("id", schoolClassId)
      .maybeSingle();

    if (scErr || !scRow) {
      return NextResponse.json(
        { error: "Kelas sekolah tidak ditemukan." },
        { status: 404 }
      );
    }

    const schoolClass = scRow as Pick<SchoolClass, "id" | "class_name" | "grade_level">;
    const built = buildAdminStudentInsertPayload(body, schoolClass);
    if (!built.ok) {
      return NextResponse.json({ error: built.error }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("students")
      .insert(built.payload)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        {
          error: formatStudentConstraintError(error.message, built.payload.nis),
        },
        { status: 400 }
      );
    }

    invalidateAdminOverviewCache();
    return NextResponse.json({ student: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menambahkan siswa baru." },
      { status: 500 }
    );
  }
}
