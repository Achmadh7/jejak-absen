import { NextResponse } from "next/server";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import {
  validateTeacherRegistrationInput,
  verifyRegistrationCode,
  type RegisterTeacherPayload,
} from "@/lib/registration";
import {
  assignTeacherClass,
  getTeacherProfileAndClasses,
} from "@/lib/server-attendance";
import {
  createAnonSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";

export async function POST(request: Request) {
  const rl = checkRateLimit(`register:${getClientIp(request)}`, {
    limit: 5,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    return rateLimitResponse(
      rl.retryAfterSec,
      "Terlalu banyak percobaan pendaftaran. Coba lagi beberapa menit lagi."
    );
  }

  if (!isAndroidAppUserAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      {
        error:
          "Pendaftaran akun guru hanya tersedia melalui aplikasi Android Jejak Absen.",
      },
      { status: 403 }
    );
  }

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server pendaftaran (SUPABASE_SERVICE_ROLE_KEY) belum diatur oleh admin.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as RegisterTeacherPayload;

    const codeCheck = verifyRegistrationCode(
      body.registrationCode,
      process.env.TEACHER_REGISTRATION_CODE
    );
    if (!codeCheck.ok) {
      return NextResponse.json(
        { error: codeCheck.error },
        { status: codeCheck.status }
      );
    }

    const parsed = validateTeacherRegistrationInput(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const input = parsed.data;

    // Username is scoped to teachers portal; email must stay globally unique for Supabase Auth
    const [
      { data: teacherByUser },
      { data: teacherByEmail },
      { data: adminByEmail },
      { data: parentByEmail },
    ] = await Promise.all([
      adminClient
        .from("teachers")
        .select("id")
        .eq("email_prefix", input.username)
        .maybeSingle(),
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
        .eq("email", input.email)
        .maybeSingle(),
    ]);

    if (teacherByEmail || adminByEmail || parentByEmail) {
      return NextResponse.json(
        { error: `Email ${input.email} sudah terdaftar.` },
        { status: 409 }
      );
    }

    if (teacherByUser) {
      return NextResponse.json(
        { error: `Username ${input.username} sudah dipakai akun guru lain.` },
        { status: 409 }
      );
    }

    // SEC-01: Prevent hijacking an existing class's single HOMEROOM teacher slot
    const homeroomAssignment = input.assignments.find(
      (a) => a.contextType === "HOMEROOM"
    );
    if (homeroomAssignment) {
      const { normalizeClassKey } = await import("@/lib/attendance-rules");
      const classKey = normalizeClassKey(homeroomAssignment.className);
      const { data: existingSc } = await adminClient
        .from("school_classes")
        .select("id")
        .eq("class_key", classKey)
        .maybeSingle();

      if (existingSc) {
        const { data: existingHomeroom } = await adminClient
          .from("teacher_classes")
          .select("id")
          .eq("school_class_id", existingSc.id)
          .eq("context_type", "HOMEROOM")
          .maybeSingle();

        if (existingHomeroom) {
          return NextResponse.json(
            {
              error: `Kelas ${homeroomAssignment.className} sudah memiliki Wali Kelas. Hubungi Admin sekolah untuk perubahan penugasan.`,
            },
            { status: 409 }
          );
        }
      }
    }

    const { data: createdAuth, error: createAuthErr } =
      await adminClient.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        user_metadata: {
          name: input.name,
          username: input.username,
        },
      });

    if (createAuthErr || !createdAuth.user) {
      const msg = createAuthErr?.message?.toLowerCase().includes("already")
        ? `Email ${input.email} sudah terdaftar.`
        : createAuthErr?.message ?? "Gagal membuat akun auth guru.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const userId = createdAuth.user.id;

    // Insert teacher profile and class assignments; rollback auth user on failure
    const { error: teacherInsertErr } = await adminClient
      .from("teachers")
      .insert({
        id: userId,
        name: input.name,
        email_prefix: input.username,
        email: input.email,
        role_type: input.roleCategory,
        homeroom_class_name: input.homeroomClassName,
        homeroom_grade: input.homeroomGrade,
        is_default_password: false,
      });

    if (teacherInsertErr) {
      await adminClient.auth.admin.deleteUser(userId);
      return NextResponse.json(
        { error: teacherInsertErr.message },
        { status: 400 }
      );
    }

    for (const item of input.assignments) {
      const assigned = await assignTeacherClass(adminClient, {
        teacherId: userId,
        className: item.className,
        gradeLevel: item.gradeLevel,
        subjectName: item.subjectName,
        contextType: item.contextType,
      });
      if (assigned.error) {
        await adminClient.auth.admin.deleteUser(userId);
        return NextResponse.json(
          { error: assigned.error },
          { status: assigned.status }
        );
      }
    }

    // Sign in right away so the app receives Bearer tokens and syncs immediately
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
            "Akun berhasil dibuat, namun gagal masuk otomatis. Silakan login dengan username dan kata sandi Anda.",
        },
        { status: 500 }
      );
    }

    const profileData = await getTeacherProfileAndClasses(adminClient, userId);

    return NextResponse.json(
      {
        accountType: "TEACHER",
        teacher: profileData.teacher,
        classes: profileData.classes,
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
      { error: "Gagal memproses pendaftaran akun guru." },
      { status: 500 }
    );
  }
}
