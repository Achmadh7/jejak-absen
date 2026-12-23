import { NextResponse } from "next/server";
import { invalidateAdminOverviewCache } from "@/lib/admin-overview-cache";
import { parseLoginIdentifier } from "@/lib/attendance-rules";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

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
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur. Tambahkan key tersebut di Environment Variables Vercel terlebih dahulu.",
      },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return NextResponse.json(
      { error: "ID guru tidak valid." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as {
      username?: string;
      newPassword?: string;
    };

    const hasUsername = typeof body.username === "string" && body.username.trim() !== "";
    const hasPassword = typeof body.newPassword === "string" && body.newPassword !== "";

    if (!hasUsername && !hasPassword) {
      return NextResponse.json(
        { error: "Isi username baru atau kata sandi baru terlebih dahulu." },
        { status: 400 }
      );
    }

    const { data: existingTeacher, error: findErr } = await adminClient
      .from("teachers")
      .select("id, name, email, email_prefix, is_default_password")
      .eq("id", id)
      .maybeSingle();

    if (findErr) {
      return NextResponse.json({ error: findErr.message }, { status: 500 });
    }
    if (!existingTeacher) {
      return NextResponse.json(
        { error: "Akun guru tidak ditemukan." },
        { status: 404 }
      );
    }

    let nextUsername = existingTeacher.email_prefix as string;
    const teacherPatch: Record<string, string | boolean> = {};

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

      if (nextUsername !== existingTeacher.email_prefix) {
        const [{ data: conflictTeacher }, { data: conflictAdmin }] =
          await Promise.all([
            adminClient
              .from("teachers")
              .select("id")
              .eq("email_prefix", nextUsername)
              .neq("id", id)
              .maybeSingle(),
            adminClient
              .from("admin_users")
              .select("user_id")
              .eq("username", nextUsername)
              .maybeSingle(),
          ]);

        if (conflictTeacher || conflictAdmin) {
          return NextResponse.json(
            { error: `Username "${nextUsername}" sudah dipakai akun lain.` },
            { status: 409 }
          );
        }
        teacherPatch.email_prefix = nextUsername;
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
      teacherPatch.is_default_password = true;
    }

    let updatedTeacher = existingTeacher;
    if (Object.keys(teacherPatch).length > 0) {
      const { data: updated, error: updErr } = await adminClient
        .from("teachers")
        .update(teacherPatch)
        .eq("id", id)
        .select("*")
        .single();

      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }
      updatedTeacher = updated;
    }

    invalidateAdminOverviewCache();
    return NextResponse.json({
      ok: true,
      teacher: updatedTeacher,
      passwordReset: hasPassword,
      usernameChanged: nextUsername !== existingTeacher.email_prefix,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui kredensial akun guru." },
      { status: 500 }
    );
  }
}
