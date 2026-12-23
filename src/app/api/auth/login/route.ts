import { NextResponse } from "next/server";
import { parseLoginIdentifier } from "@/lib/attendance-rules";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import { getTeacherProfileAndClasses } from "@/lib/server-attendance";
import { getParentAndStudentContext } from "@/lib/server-parent";
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      emailPrefix?: string;
      email?: string;
      password?: string;
      expectedRole?: "TEACHER" | "PARENT";
    };

    const password = body.password ?? "";
    const expectedRole =
      body.expectedRole === "TEACHER" || body.expectedRole === "PARENT"
        ? body.expectedRole
        : undefined;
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
      const serviceClient = createServiceRoleSupabaseClient();
      if (!serviceClient) {
        return NextResponse.json(
          {
            error:
              "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur oleh admin.",
          },
          { status: 503 }
        );
      }

      const { data: resolvedEmail, error: rpcError } = await serviceClient.rpc(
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

    // Check parent_users first if exists, or teachers
    const { data: parentRow } = await supabase
      .from("parent_users")
      .select("user_id")
      .eq("user_id", authData.user.id)
      .maybeSingle();

    if (parentRow) {
      if (!isAndroidApp) {
        await supabase.auth.signOut();
        return NextResponse.json(
          {
            error:
              "Akun Wali Murid hanya dapat diakses melalui aplikasi Android Jejak Absen.",
          },
          { status: 403 }
        );
      }

      if (expectedRole === "TEACHER") {
        await supabase.auth.signOut();
        return NextResponse.json(
          {
            error:
              "Akun ini terdaftar sebagai Wali Murid. Silakan kembali dan pilih menu Masuk sebagai Wali Murid.",
          },
          { status: 403 }
        );
      }

      const adminClient = createServiceRoleSupabaseClient();
      if (!adminClient) {
        await supabase.auth.signOut();
        return NextResponse.json(
          {
            error:
              "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur oleh admin.",
          },
          { status: 503 }
        );
      }

      const parentCtx = await getParentAndStudentContext(
        adminClient,
        authData.user.id
      );
      if (!parentCtx.parent || !parentCtx.student) {
        await supabase.auth.signOut();
        return NextResponse.json(
          {
            error:
              "Data anak yang terhubung dengan akun ini tidak ditemukan. Hubungi admin sekolah.",
          },
          { status: 404 }
        );
      }

      return NextResponse.json({
        accountType: "PARENT",
        parent: parentCtx.parent,
        student: parentCtx.student,
        session: authData.session
          ? {
              accessToken: authData.session.access_token,
              refreshToken: authData.session.refresh_token,
              expiresAt: authData.session.expires_at ?? null,
            }
          : null,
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

    if (expectedRole === "PARENT") {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error:
            "Akun ini terdaftar sebagai Guru. Silakan kembali dan pilih menu Masuk sebagai Guru.",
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
