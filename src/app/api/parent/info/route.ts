import { NextResponse } from "next/server";
import {
  getAnnouncementsForSchoolClass,
  getParentAndStudentContext,
} from "@/lib/server-parent";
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
    const ctx = await getParentAndStudentContext(
      adminClient,
      auth.ctx.parent.user_id,
      { existingParent: auth.ctx.parent }
    );
    if (!ctx.student) {
      return NextResponse.json(
        { error: "Data anak yang terhubung tidak ditemukan." },
        { status: 404 }
      );
    }

    const announcements = await getAnnouncementsForSchoolClass(
      adminClient,
      ctx.student.school_class_id,
      30
    );

    return NextResponse.json({
      student: ctx.student,
      teachers: ctx.teachers,
      announcements,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat info sekolah dan kontak guru." },
      { status: 500 }
    );
  }
}
