import { NextResponse } from "next/server";
import { requireAuthenticatedSession } from "@/lib/supabase/auth-guard";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedSession(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };

    const currentPassword = body.currentPassword ?? "";
    const newPassword = body.newPassword?.trim() ?? "";

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Kata sandi lama dan baru wajib diisi." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "Kata sandi baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: "Kata sandi baru harus berbeda dari kata sandi lama." },
        { status: 400 }
      );
    }

    if (!user.email) {
      return NextResponse.json(
        { error: "Email guru tidak ditemukan pada sesi." },
        { status: 400 }
      );
    }

    // Re-authenticate with current password before updating
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });

    if (verifyError) {
      return NextResponse.json(
        { error: "Kata sandi lama tidak sesuai." },
        { status: 401 }
      );
    }

    const { error: updateAuthError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateAuthError) {
      return NextResponse.json(
        { error: updateAuthError.message },
        { status: 400 }
      );
    }

    const [{ data: teacherRow }, { data: parentRow }] = await Promise.all([
      supabase.from("teachers").select("id").eq("id", user.id).maybeSingle(),
      supabase
        .from("parent_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    if (teacherRow || parentRow) {
      const { createServiceRoleSupabaseClient } = await import(
        "@/lib/supabase/server"
      );
      const adminClient = createServiceRoleSupabaseClient();
      if (adminClient) {
        if (teacherRow) {
          const { error: updateTeacherError } = await adminClient
            .from("teachers")
            .update({ is_default_password: false })
            .eq("id", user.id);

          if (updateTeacherError) {
            return NextResponse.json(
              {
                error:
                  "Kata sandi berhasil diperbarui, tetapi status profil gagal diperbarui.",
              },
              { status: 500 }
            );
          }
        } else if (parentRow) {
          await adminClient
            .from("parent_users")
            .update({ is_default_password: false })
            .eq("user_id", user.id);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      message: "Kata sandi berhasil diperbarui.",
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mengubah kata sandi." },
      { status: 500 }
    );
  }
}
