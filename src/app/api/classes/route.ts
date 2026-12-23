import { NextResponse } from "next/server";
import { assignTeacherClass } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { SessionContext } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const { data, error } = await supabase
    .from("teacher_classes")
    .select("*")
    .eq("teacher_id", user.id)
    .order("context_type", { ascending: true })
    .order("grade_level", { ascending: true })
    .order("class_name", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ classes: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      grade_level?: number;
      class_name?: string;
      subject_name?: string | null;
      context_type?: SessionContext;
    };

    const gradeLevel = Number(body.grade_level);
    const className = body.class_name?.trim() ?? "";
    const subjectName = body.subject_name?.trim() || null;
    const contextType: SessionContext =
      body.context_type === "SUBJECT" ? "SUBJECT" : "HOMEROOM";

    if (!className || !Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 6) {
      return NextResponse.json(
        { error: "Nama kelas dan tingkat (1 sampai 6) wajib diisi." },
        { status: 400 }
      );
    }

    if (contextType === "HOMEROOM") {
      return NextResponse.json(
        {
          error:
            "Penetapan Wali Kelas hanya dapat dilakukan oleh Admin sekolah. Guru hanya dapat menambahkan kelas bidang secara mandiri.",
        },
        { status: 403 }
      );
    }

    if (contextType === "SUBJECT" && !subjectName) {
      return NextResponse.json(
        { error: "Nama mata pelajaran wajib diisi untuk sesi Guru Bidang." },
        { status: 400 }
      );
    }

    const result = await assignTeacherClass(supabase, {
      teacherId: user.id,
      className,
      gradeLevel,
      subjectName,
      contextType,
    });

    if (result.error || !result.teacherClass) {
      return NextResponse.json(
        { error: result.error ?? "Gagal menambah kelas guru." },
        { status: result.status }
      );
    }

    return NextResponse.json(
      { teacherClass: result.teacherClass },
      { status: result.status }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal menambah kelas guru." },
      { status: 500 }
    );
  }
}
