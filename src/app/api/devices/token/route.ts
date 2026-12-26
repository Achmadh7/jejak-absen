import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { requireAuthenticatedSession } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

const MIN_TOKEN_LENGTH = 20;
const MAX_TOKEN_LENGTH = 4096;

function normalizeToken(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedSession(request);
  if (!auth.ok) return auth.response;

  const { supabase, user, isAndroidApp } = auth.ctx;
  if (!isAndroidApp) {
    return NextResponse.json(
      { error: "Endpoint ini khusus untuk aplikasi Android Jejak Absen." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(`device-token:${user.id}`, {
    limit: 20,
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
    const body = (await request.json()) as { token?: unknown };
    const token = normalizeToken(body.token);
    if (token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH) {
      return NextResponse.json(
        { error: "Token perangkat tidak valid." },
        { status: 400 }
      );
    }

    const [{ data: teacherRow }, { data: parentRow }] = await Promise.all([
      supabase.from("teachers").select("id").eq("id", user.id).maybeSingle(),
      supabase.from("parent_users").select("user_id").eq("user_id", user.id).maybeSingle(),
    ]);

    const accountType = parentRow ? "PARENT" : teacherRow ? "TEACHER" : null;
    if (!accountType) {
      return NextResponse.json(
        { error: "Token notifikasi hanya untuk akun Guru atau Wali Murid." },
        { status: 403 }
      );
    }

    // Service role lets a shared phone cleanly reassign an existing FCM token to the newly logged-in user.
    const { error } = await adminClient.from("device_tokens").upsert(
      {
        token,
        user_id: user.id,
        account_type: accountType,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyimpan token notifikasi perangkat." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAuthenticatedSession(request);
  if (!auth.ok) return auth.response;

  const { user, isAndroidApp } = auth.ctx;
  if (!isAndroidApp) {
    return NextResponse.json(
      { error: "Endpoint ini khusus untuk aplikasi Android Jejak Absen." },
      { status: 403 }
    );
  }

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      { error: "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur." },
      { status: 503 }
    );
  }

  try {
    const url = new URL(request.url);
    let token = normalizeToken(url.searchParams.get("token"));
    if (!token) {
      const body = (await request.json().catch(() => ({}))) as { token?: unknown };
      token = normalizeToken(body.token);
    }

    if (token.length < MIN_TOKEN_LENGTH || token.length > MAX_TOKEN_LENGTH) {
      return NextResponse.json(
        { error: "Token perangkat tidak valid." },
        { status: 400 }
      );
    }

    const { error } = await adminClient
      .from("device_tokens")
      .delete()
      .eq("user_id", user.id)
      .eq("token", token);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus token notifikasi perangkat." },
      { status: 500 }
    );
  }
}
