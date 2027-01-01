import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import {
  createServerSupabaseClient,
  getSupabasePublicEnv,
} from "@/lib/supabase/server";
import type { AdminProfile, ParentProfile } from "@/lib/types";

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
  isAndroidApp: boolean;
}

async function resolveUserAgent(request?: Request): Promise<string | null> {
  const fromReq = request?.headers.get("user-agent");
  if (fromReq) return fromReq;
  try {
    return (await headers()).get("user-agent");
  } catch {
    return null;
  }
}

export async function requireAuthenticatedSession(
  request?: Request
): Promise<
  | { ok: true; ctx: AuthenticatedContext }
  | { ok: false; response: NextResponse }
> {
  const userAgent = await resolveUserAgent(request);
  const isAndroidApp = isAndroidAppUserAgent(userAgent);
  const authHeader = request?.headers.get("authorization");

  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const { url, anonKey } = getSupabasePublicEnv();
      const supabase = createClient(url, anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      });
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data.user) {
        return { ok: true, ctx: { supabase, user: data.user, isAndroidApp } };
      }
    }
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi belum masuk atau sudah berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }

  return { ok: true, ctx: { supabase, user, isAndroidApp } };
}

export async function requireAuthenticatedTeacher(
  request?: Request
): Promise<
  | { ok: true; ctx: AuthenticatedContext }
  | { ok: false; response: NextResponse }
> {
  const session = await requireAuthenticatedSession(request);
  if (!session.ok) return session;

  if (!session.ctx.isAndroidApp) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Akses guru hanya tersedia melalui aplikasi Android Jejak Absen, bukan melalui website browser.",
        },
        { status: 403 }
      ),
    };
  }

  const [{ data: adminRow }, { data: teacherRow }] = await Promise.all([
    session.ctx.supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", session.ctx.user.id)
      .maybeSingle(),
    session.ctx.supabase
      .from("teachers")
      .select("id")
      .eq("id", session.ctx.user.id)
      .maybeSingle(),
  ]);

  if (adminRow) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Akun Admin hanya dapat digunakan pada website browser, bukan di aplikasi Android guru.",
        },
        { status: 403 }
      ),
    };
  }

  if (!teacherRow) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Akses ditolak. Fitur ini khusus untuk akun Guru yang terdaftar.",
        },
        { status: 403 }
      ),
    };
  }

  return session;
}

export async function requireAuthenticatedParent(
  request?: Request
): Promise<
  | { ok: true; ctx: AuthenticatedContext & { parent: ParentProfile } }
  | { ok: false; response: NextResponse }
> {
  const session = await requireAuthenticatedSession(request);
  if (!session.ok) return session;

  if (!session.ctx.isAndroidApp) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Portal Wali Murid hanya tersedia melalui aplikasi Android Jejak Absen.",
        },
        { status: 403 }
      ),
    };
  }

  const { data: parentRow } = await session.ctx.supabase
    .from("parent_users")
    .select("*")
    .eq("user_id", session.ctx.user.id)
    .maybeSingle();

  if (!parentRow) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Akses ditolak. Fitur ini khusus untuk akun Wali Murid di aplikasi Android.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      ...session.ctx,
      parent: parentRow as ParentProfile,
    },
  };
}

export async function requireAdminUser(
  request?: Request
): Promise<
  | { ok: true; ctx: AuthenticatedContext & { admin: AdminProfile } }
  | { ok: false; response: NextResponse }
> {
  const session = await requireAuthenticatedSession(request);
  if (!session.ok) return session;

  if (session.ctx.isAndroidApp) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Website Admin hanya dapat diakses melalui browser web, bukan dari aplikasi Android guru.",
        },
        { status: 403 }
      ),
    };
  }

  const { supabase, user } = session.ctx;
  const { data: adminRow } = await supabase
    .from("admin_users")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!adminRow) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak. Halaman website ini khusus untuk Administrator Sekolah." },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      ...session.ctx,
      admin: adminRow as AdminProfile,
    },
  };
}
