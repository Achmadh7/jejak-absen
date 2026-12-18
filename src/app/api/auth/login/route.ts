import { NextResponse } from "next/server";
import { parseLoginIdentifier } from "@/lib/attendance-rules";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import { getTeacherProfileAndClasses } from "@/lib/server-attendance";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      emailPrefix?: string;
      email?: string;
      password?: string;
    };

    const password = body.password ?? "";
    const rawIdentifier =
      body.username ?? body.emailPrefix ?? body.email ?? "";
    const parsed = parseLoginIdentifier(rawIdentifier);

    if (!parsed.valid || !password) {
      return NextResponse.json(
        { error: "Masukkan username dan kata sandi dengan benar." },
        { status: 400 }
      );
    }

    const isAndroidApp = isAndroidAppUserAgent(request.headers.get("user-agent"));
    const supabase = await createServerSupabaseClient();

    let loginEmail = parsed.normalized;
    if (parsed.kind === "username") {
      const { data: resolvedEmail, error: rpcError } = await supabase.rpc(
        "resolve_login_email",
        { p_username: parsed.normalized }
      );

      if (rpcError || typeof resolvedEmail !== "string" || !resolvedEmail) {
        return NextResponse.json(
          { error: "Username atau kata sandi salah." },
          { status: 401 }
        );
      }
      loginEmail = resolvedEmail;
    }

    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Username atau kata sandi salah." },
        { status: 401 }
      );
    }

    const { data: adminRow } = await supabase
      .from("admin_users")
      .select("*")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (adminRow) {
      if (isAndroidApp) {
        await supabase.auth.signOut();
        return NextResponse.json(
          {
            error:
              "Akun Admin hanya dapat diakses melalui website di browser, bukan dari aplikasi Android guru.",
          },
          { status: 403 }
        );
      }

      return NextResponse.json({
        accountType: "ADMIN",
        admin: adminRow,
      });
    }

    // Teacher account
    if (!isAndroidApp) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            "Akun Guru hanya dapat diakses melalui aplikasi Android Jejak Absen. Website ini khusus untuk Admin Sekolah.",
        },
        { status: 403 }
      );
    }

    const profileData = await getTeacherProfileAndClasses(
      supabase,
      authData.user.id
    );

    if (!profileData.teacher) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Profil akun belum terdaftar di database." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      accountType: "TEACHER",
      teacher: profileData.teacher,
      classes: profileData.classes,
      session: authData.session
        ? {
            accessToken: authData.session.access_token,
            refreshToken: authData.session.refresh_token,
            expiresAt: authData.session.expires_at ?? null,
          }
        : null,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses login." },
      { status: 500 }
    );
  }
}
