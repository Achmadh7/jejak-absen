import { after, NextResponse } from "next/server";
import {
  validateTeacherAnnouncementInput,
  type CreateTeacherAnnouncementPayload,
} from "@/lib/announcements";
import { notifyAnnouncementParents } from "@/lib/fcm";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { resolveTeacherClassScope } from "@/lib/server-attendance";
import { getAnnouncementsForSchoolClass } from "@/lib/server-parent";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

const CATEGORY_PREFIX: Record<string, string> = {
  TUGAS: "Tugas",
  INFO: "Info",
  KEGIATAN: "Kegiatan",
  PENTING: "Penting",
};

export async function GET(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId")?.trim() ?? "";
  if (!classId) {
    return NextResponse.json(
      { error: "Parameter classId wajib diisi." },
      { status: 400 }
    );
  }

  const scope = await resolveTeacherClassScope(auth.ctx.supabase, auth.ctx.user.id, classId);
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: scope.status });
  }

  try {
    const targetClass = scope.scopedClasses[0];
    const announcements = await getAnnouncementsForSchoolClass(
      adminClient,
      targetClass.school_class_id,
      30
    );
    return NextResponse.json(
      { announcements },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat info & tugas kelas." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const rl = checkRateLimit(`teacher-ann:${user.id}`, {
    limit: 15,
    windowMs: 60_000,
  });
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSec);

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur." },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as CreateTeacherAnnouncementPayload;
    const parsed = validateTeacherAnnouncementInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const scope = await resolveTeacherClassScope(supabase, user.id, parsed.data.classId);
    if (!scope.ok) {
      return NextResponse.json({ error: scope.error }, { status: scope.status });
    }

    const targetClass = scope.scopedClasses[0];
    const { data: inserted, error } = await adminClient
      .from("school_announcements")
      .insert({
        title: parsed.data.title,
        body: parsed.data.body,
        category: parsed.data.category,
        target_school_class_id: targetClass.school_class_id,
        due_date: parsed.data.dueDate,
        created_by_teacher_id: user.id,
        is_pinned: false,
        published_at: new Date().toISOString(),
      })
      .select(
        "id, title, body, category, target_school_class_id, due_date, created_by_teacher_id, is_pinned, published_at, created_at"
      )
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { error: error?.message ?? "Gagal mengirim info ke wali murid." },
        { status: 400 }
      );
    }

    const prefix = CATEGORY_PREFIX[parsed.data.category] ?? "Info";
    const dueLabel = parsed.data.dueDate ? ` · Tenggat ${parsed.data.dueDate}` : "";
    const pushTitle = `${prefix} ${targetClass.class_name}: ${parsed.data.title}`;
    const pushBody = `${parsed.data.body.slice(0, 140)}${dueLabel}`;

    after(async () => {
      await notifyAnnouncementParents(
        targetClass.school_class_id,
        {
          key: `ann:${inserted.id}`,
          title: pushTitle,
          body: pushBody,
          channel: "SCHOOL",
        },
        adminClient
      );
    });

    return NextResponse.json(
      {
        announcement: {
          ...inserted,
          target_class_name: targetClass.class_name,
          author_name: scope.teacher.name,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal mengirim info ke wali murid." },
      { status: 500 }
    );
  }
}
