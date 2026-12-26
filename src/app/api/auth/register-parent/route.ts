import { NextResponse } from "next/server";
import {
  phonesMatch,
  validateParentRegistrationInput,
  type RegisterParentPayload,
} from "@/lib/parent-registration";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { getParentAndStudentContext } from "@/lib/server-parent";
import {
  createAnonSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";

export async function POST(request: Request) {
  const rl = checkRateLimit(`register-parent:${getClientIp(request)}`, {
    limit: 5,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    return rateLimitResponse(
      rl.retryAfterSec,
      "Terlalu banyak percobaan aktivasi akun. Coba lagi beberapa menit lagi."
    );
  }

  if (!isAndroidAppUserAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      {
        error:
          "Aktivasi akun Wali Murid hanya tersedia melalui aplikasi Android Jejak Absen.",
      },
      { status: 403 }
    );
  }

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
    const body = (await request.json()) as RegisterParentPayload;
    const parsed = validateParentRegistrationInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const input = parsed.data;

    // 1. Username is scoped to parent_users portal; email must stay globally unique for Supabase Auth
    const [
      { data: teacherByEmail },
      { data: adminByEmail },
      { data: parentByUser },
      { data: parentByEmail },
    ] = await Promise.all([
      adminClient
        .from("teachers")
        .select("id")
        .eq("email", input.email)
        .maybeSingle(),
      adminClient
        .from("admin_users")
        .select("user_id")
        .eq("email", input.email)
        .maybeSingle(),
      adminClient
        .from("parent_users")
        .select("user_id")
        .eq("username", input.username)
        .maybeSingle(),
      adminClient
        .from("parent_users")
        .select("user_id")
        .eq("email", input.email)
        .maybeSingle(),
    ]);

    if (teacherByEmail || adminByEmail || parentByEmail) {
      return NextResponse.json(
        { error: `Email ${input.email} sudah terdaftar.` },
        { status: 409 }
      );
    }

    if (parentByUser) {
      return NextResponse.json(
        { error: `Username "${input.username}" sudah dipakai akun wali murid lain.` },
        { status: 409 }
      );
    }

    // 2. Verify NIS + registered parent WhatsApp number (anti-enumeration generic message)
    const { data: studentRow } = await adminClient
      .from("students")
      .select("id, nis, full_name, parent_wa_number, is_active")
      .eq("nis", input.nis)
      .eq("is_active", true)
      .maybeSingle();

    if (
      !studentRow ||
      !studentRow.parent_wa_number?.trim() ||
      !phonesMatch(studentRow.parent_wa_number, input.parentWaNumber)
    ) {
      return NextResponse.json(
        {
          error:
            "NIS atau Nomor WhatsApp Wali tidak cocok dengan data sekolah. Pastikan nomor WA orang tua sudah didaftarkan oleh Wali Kelas atau Admin.",
        },
        { status: 400 }
      );
    }

    // 3. Enforce 1 student = 1 parent account
    const { data: existingClaim } = await adminClient
      .from("parent_users")
      .select("user_id")
      .eq("student_id", studentRow.id)
      .maybeSingle();

    if (existingClaim) {
      return NextResponse.json(
        {
          error:
            "NIS siswa ini sudah terhubung dengan akun Wali Murid lain. Hubungi Admin sekolah jika perlu mereset akun.",
        },
        { status: 409 }
      );
    }

    // 4. Create Supabase Auth user & parent_users record (rollback auth user on failure)
    const { data: createdAuth, error: createAuthErr } =
      await adminClient.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        user_metadata: {
          name: input.fullName,
          username: input.username,
          account_type: "PARENT",
        },
      });

    if (createAuthErr || !createdAuth.user) {
      const msg = createAuthErr?.message?.toLowerCase().includes("already")
        ? `Email ${input.email} sudah terdaftar.`
        : createAuthErr?.message ?? "Gagal membuat akun Wali Murid.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const userId = createdAuth.user.id;

    const { error: insertErr } = await adminClient
      .from("parent_users")
      .insert({
        user_id: userId,
        student_id: studentRow.id,
        username: input.username,
        email: input.email,
        full_name: input.fullName,
        phone_number: input.parentWaNumber,
        is_default_password: false,
      });

    if (insertErr) {
      await adminClient.auth.admin.deleteUser(userId);
      const msg = insertErr.message.toLowerCase().includes("student_id")
        ? "NIS siswa ini sudah terhubung dengan akun Wali Murid lain."
        : insertErr.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    // 5. Sign in right away to issue Bearer session tokens
    const anonClient = createAnonSupabaseClient();
    const { data: signInData, error: signInErr } =
      await anonClient.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });

    if (signInErr || !signInData.session) {
      return NextResponse.json(
        {
          error:
            "Akun berhasil diaktivasi, namun gagal masuk otomatis. Silakan login dengan username dan kata sandi Anda.",
        },
        { status: 500 }
      );
    }

    const ctx = await getParentAndStudentContext(adminClient, userId);

    return NextResponse.json(
      {
        accountType: "PARENT",
        parent: ctx.parent,
        student: ctx.student,
        session: {
          accessToken: signInData.session.access_token,
          refreshToken: signInData.session.refresh_token,
          expiresAt: signInData.session.expires_at ?? null,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses aktivasi akun Wali Murid." },
      { status: 500 }
    );
  }
}
