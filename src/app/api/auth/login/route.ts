import { NextResponse } from "next/server";
import { parseLoginIdentifier } from "@/lib/attendance-rules";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { getTeacherProfileAndClasses } from "@/lib/server-attendance";
import { getParentAndStudentContext } from "@/lib/server-parent";
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";
import type { AdminProfile, ParentProfile } from "@/lib/types";

export async function POST(request: Request) {
  const rl = checkRateLimit(`login:${getClientIp(request)}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.ok) {
    return rateLimitResponse(
      rl.retryAfterSec,
      "Terlalu banyak percobaan login. Tunggu sebentar lalu coba lagi."
    );
  }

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
    let prefetchedAdmin: AdminProfile | null = null;
    let prefetchedParent: ParentProfile | null = null;
    let matchedTeacherUserId: string | null = null;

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

      // Scope username lookup strictly by portal so Admin, Teacher, and Parent
      // can each use direct real names without prefixes like guru./wali.
      let resolvedEmail: string | null = null;
      if (!isAndroidApp) {
        const { data } = await serviceClient
          .from("admin_users")
          .select("*")
          .eq("username", parsed.normalized)
          .maybeSingle();
        prefetchedAdmin = (data as AdminProfile | null) ?? null;
        resolvedEmail = prefetchedAdmin?.email ?? null;
      } else if (expectedRole === "PARENT") {
        const { data } = await serviceClient
          .from("parent_users")
          .select("*")
          .eq("username", parsed.normalized)
          .maybeSingle();
        prefetchedParent = (data as ParentProfile | null) ?? null;
        resolvedEmail = prefetchedParent?.email ?? null;
      } else if (expectedRole === "TEACHER") {
        const { data } = await serviceClient
          .from("teachers")
          .select("id, email")
          .eq("email_prefix", parsed.normalized)
          .maybeSingle();
        matchedTeacherUserId = (data?.id as string | undefined) ?? null;
        resolvedEmail = (data?.email as string | undefined) ?? null;
      } else {
        const { data } = await serviceClient.rpc("resolve_login_email", {
          p_username: parsed.normalized,
        });
        resolvedEmail = typeof data === "string" ? data : null;
      }

      if (!resolvedEmail) {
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

    let adminRow: AdminProfile | null = null;
    let parentRow: ParentProfile | null = null;

    if (prefetchedAdmin && prefetchedAdmin.user_id === authData.user.id) {
      adminRow = prefetchedAdmin;
    } else if (
      prefetchedParent &&
      prefetchedParent.user_id === authData.user.id
    ) {
      parentRow = prefetchedParent;
    } else if (matchedTeacherUserId && matchedTeacherUserId === authData.user.id) {
      const { data } = await supabase
        .from("admin_users")
        .select("*")
        .eq("user_id", authData.user.id)
        .maybeSingle();
      adminRow = (data as AdminProfile | null) ?? null;
    } else {
      const [adminRes, parentRes] = await Promise.all([
        supabase
          .from("admin_users")
          .select("*")
          .eq("user_id", authData.user.id)
          .maybeSingle(),
        supabase
          .from("parent_users")
          .select("*")
          .eq("user_id", authData.user.id)
          .maybeSingle(),
      ]);
      adminRow = (adminRes.data as AdminProfile | null) ?? null;
      parentRow = (parentRes.data as ParentProfile | null) ?? null;
    }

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
        authData.user.id,
        { existingParent: parentRow }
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
