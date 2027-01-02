import { NextResponse } from "next/server";
import { invalidateAdminOverviewCache } from "@/lib/admin-overview-cache";
import { normalizeClassKey } from "@/lib/attendance-rules";
import { requireAdminUser } from "@/lib/supabase/auth-guard";

export async function POST(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;

  try {
    const body = (await request.json()) as {
      class_name?: string;
      grade_level?: number;
    };

    const classKey = normalizeClassKey(body.class_name ?? "");
    const gradeLevel = Number(body.grade_level);

    if (!classKey || classKey.length > 20 || !/^[a-z0-9-]+$/.test(classKey)) {
      return NextResponse.json(
        { error: "Nama kelas wajib diisi (huruf/angka, contoh: 1B atau 4A)." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 6) {
      return NextResponse.json(
        { error: "Tingkat kelas harus antara 1 sampai 6." },
        { status: 400 }
      );
    }

    const className = classKey.toUpperCase();

    const { data: existing, error: checkErr } = await supabase
      .from("school_classes")
      .select("id, class_name")
      .eq("class_key", classKey)
      .maybeSingle();

    if (checkErr) {
      return NextResponse.json({ error: checkErr.message }, { status: 500 });
    }
    if (existing) {
      return NextResponse.json(
        { error: `Kelas ${existing.class_name} sudah terdaftar.` },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from("school_classes")
      .insert({
        class_key: classKey,
        class_name: className,
        grade_level: gradeLevel,
      })
      .select("*")
      .single();

    if (error) {
      const isDuplicate =
        error.code === "23505" || error.message.toLowerCase().includes("duplicate");
      return NextResponse.json(
        {
          error: isDuplicate
            ? `Kelas ${className} sudah terdaftar.`
            : error.message,
        },
        { status: isDuplicate ? 409 : 400 }
      );
    }

    invalidateAdminOverviewCache();
    return NextResponse.json({ schoolClass: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menambahkan kelas baru." },
      { status: 500 }
    );
  }
}
