import { after, NextResponse } from "next/server";
import { notifyAnnouncementParents } from "@/lib/fcm";
import { isValidIsoDate } from "@/lib/parent-registration";
import { getAnnouncementsForSchoolClass } from "@/lib/server-parent";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import type { SchoolAnnouncementCategory } from "@/lib/types";

const ALLOWED_CATEGORIES: SchoolAnnouncementCategory[] = [
  "INFO",
  "TUGAS",
  "KEGIATAN",
  "LIBUR",
  "PENTING",
];

export async function GET(request: Request) {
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

  try {
    const announcements = await getAnnouncementsForSchoolClass(
      adminClient,
      null,
      50
    );
    return NextResponse.json({ announcements });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat pengumuman sekolah." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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

  try {
    const body = (await request.json()) as {
      title?: string;
      body?: string;
      category?: SchoolAnnouncementCategory;
      target_school_class_id?: string | null;
      due_date?: string | null;
      is_pinned?: boolean;
    };

    const title = body.title?.trim() ?? "";
    const content = body.body?.trim() ?? "";
    const category =
      body.category && ALLOWED_CATEGORIES.includes(body.category)
        ? body.category
        : "INFO";
    const targetClassId = body.target_school_class_id?.trim() || null;
    const rawDueDate = body.due_date?.trim() ?? "";
    if (rawDueDate && !isValidIsoDate(rawDueDate)) {
      return NextResponse.json(
        { error: "Format tanggal tenggat tidak valid (YYYY-MM-DD)." },
        { status: 400 }
      );
    }
    const dueDate = rawDueDate || null;

    if (title.length < 3 || title.length > 120) {
      return NextResponse.json(
        { error: "Judul pengumuman harus antara 3 hingga 120 karakter." },
        { status: 400 }
      );
    }
    if (content.length < 5 || content.length > 1000) {
      return NextResponse.json(
        { error: "Isi pengumuman harus antara 5 hingga 1000 karakter." },
        { status: 400 }
      );
    }

    const { data: inserted, error } = await adminClient
      .from("school_announcements")
      .insert({
        title,
        body: content,
        category,
        target_school_class_id: targetClassId,
        due_date: dueDate,
        created_by_admin_id: auth.ctx.admin.user_id,
        is_pinned: Boolean(body.is_pinned),
        published_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    after(async () => {
      await notifyAnnouncementParents(
        targetClassId,
        {
          key: `ann:${inserted.id}`,
          title: `Pengumuman: ${title}`,
          body: content.slice(0, 140),
          channel: "SCHOOL",
        },
        adminClient
      );
    });

    return NextResponse.json({ announcement: inserted }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menerbitkan pengumuman sekolah." },
      { status: 500 }
    );
  }
}
