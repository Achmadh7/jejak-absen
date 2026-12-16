import { NextResponse } from "next/server";
import {
  fetchAllStudentsForSchoolClass,
  fetchStudentsForSchoolClasses,
  getOwnedClass,
  resolveTeacherClassScope,
} from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { BarcodeFormat } from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId");
  const q = searchParams.get("q")?.trim() ?? "";

  if (classId) {
    if (classId === "ALL") {
      const scope = await resolveTeacherClassScope(supabase, user.id, "ALL");
      if (!scope.ok) {
        return NextResponse.json(
          { error: scope.error },
          { status: scope.status }
        );
      }
      const { students, error } = await fetchStudentsForSchoolClasses(
        supabase,
        scope.scopedClasses.map((c) => c.school_class_id),
        q
      );
      if (error) {
        return NextResponse.json({ error }, { status: 500 });
      }
      return NextResponse.json({ students });
    }

    const ownedClass = await getOwnedClass(supabase, user.id, classId);
    if (!ownedClass) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan atau bukan milik Anda." },
        { status: 404 }
      );
    }

    const { students, error } = await fetchAllStudentsForSchoolClass(
      supabase,
      ownedClass.school_class_id,
      q
    );
    if (error) {
      return NextResponse.json({ error }, { status: 500 });
    }
    return NextResponse.json({ students });
  }

  // Fallback across all classes assigned to this teacher (RLS enforces class membership)
  let query = supabase
    .from("students")
    .select("*")
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  if (q) {
    const safeQ = q.replace(/[%_,()]/g, "");
    if (safeQ) {
      query = query.or(`full_name.ilike.%${safeQ}%,nis.ilike.%${safeQ}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ students: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      class_id?: string;
      nis?: string;
      full_name?: string;
      grade_level?: number;
      barcode_format?: BarcodeFormat;
      parent_name?: string;
      parent_wa_number?: string;
    };

    const classId = body.class_id?.trim() ?? "";
    const nis = body.nis?.trim() ?? "";
    const fullName = body.full_name?.trim() ?? "";

    if (!classId || !nis || !fullName) {
      return NextResponse.json(
        { error: "Kelas, NIS, dan Nama Siswa wajib diisi." },
        { status: 400 }
      );
    }

    const ownedClass = await getOwnedClass(supabase, user.id, classId);
    if (!ownedClass) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan atau bukan milik akun Anda." },
        { status: 404 }
      );
    }

    if (ownedClass.context_type !== "HOMEROOM") {
      return NextResponse.json(
        {
          error:
            "Penambahan data master siswa hanya dapat dilakukan oleh Wali Kelas kelas ini atau Admin sekolah.",
        },
        { status: 403 }
      );
    }

    const gradeLevel =
      body.grade_level && body.grade_level >= 1 && body.grade_level <= 6
        ? body.grade_level
        : ownedClass.grade_level;

    const barcodeFormat: BarcodeFormat =
      body.barcode_format === "CODE_128" ? "CODE_128" : "QR_CODE";

    const normalizedWa = normalizeIndonesianPhone(body.parent_wa_number);

    const { data, error } = await supabase
      .from("students")
      .insert({
        teacher_id: user.id,
        class_id: classId,
        school_class_id: ownedClass.school_class_id,
        grade_level: gradeLevel,
        nis,
        full_name: fullName,
        barcode_value: `STD:${nis}`,
        barcode_format: barcodeFormat,
        parent_name: body.parent_name?.trim() || "",
        parent_wa_number: normalizedWa || body.parent_wa_number?.trim() || "",
      })
      .select("*")
      .single();

    if (error) {
      const message = error.message.includes("uq_students")
        ? `Siswa dengan NIS ${nis} sudah terdaftar.`
        : error.message;
      return NextResponse.json({ error: message }, { status: 400 });
    }

    return NextResponse.json({ student: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menambahkan siswa baru." },
      { status: 500 }
    );
  }
}
