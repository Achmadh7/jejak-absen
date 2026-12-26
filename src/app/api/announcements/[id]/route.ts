import { NextResponse } from "next/server";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: "ID info tidak valid." },
      { status: 400 }
    );
  }

  try {
    const { data: existing } = await adminClient
      .from("school_announcements")
      .select("id, created_by_teacher_id")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Info atau tugas tidak ditemukan." },
        { status: 404 }
      );
    }

    if (existing.created_by_teacher_id !== auth.ctx.user.id) {
      return NextResponse.json(
        { error: "Anda hanya dapat menghapus info atau tugas yang Anda kirim sendiri." },
        { status: 403 }
      );
    }

    const { error } = await adminClient
      .from("school_announcements")
      .delete()
      .eq("id", id)
      .eq("created_by_teacher_id", auth.ctx.user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus info atau tugas." },
      { status: 500 }
    );
  }
}
