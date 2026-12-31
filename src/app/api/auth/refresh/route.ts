import { NextResponse } from "next/server";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import { createAnonSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!isAndroidAppUserAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      {
        error:
          "Refresh token API hanya tersedia untuk aplikasi Android Jejak Absen.",
      },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as { refreshToken?: string };
    const refreshToken = body.refreshToken?.trim() ?? "";

    if (!refreshToken) {
      return NextResponse.json(
        { error: "Refresh token wajib disertakan." },
        { status: 400 }
      );
    }

    const supabase = createAnonSupabaseClient();
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session || !data.user) {
      return NextResponse.json(
        { error: "Sesi telah berakhir. Silakan masuk kembali." },
        { status: 401 }
      );
    }

    const [{ data: adminRow }, { data: parentRow }, { data: teacherRow }] =
      await Promise.all([
        supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", data.user.id)
          .maybeSingle(),
        supabase
          .from("parent_users")
          .select("user_id")
          .eq("user_id", data.user.id)
          .maybeSingle(),
        supabase
          .from("teachers")
          .select("id")
          .eq("id", data.user.id)
          .maybeSingle(),
      ]);

    if (adminRow) {
      return NextResponse.json(
        { error: "Akun Admin hanya dapat diakses melalui website browser." },
        { status: 403 }
      );
    }

    if (!parentRow && !teacherRow) {
      return NextResponse.json(
        { error: "Profil akun tidak ditemukan. Silakan masuk kembali." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      accountType: parentRow ? "PARENT" : "TEACHER",
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at ?? null,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui sesi login." },
      { status: 500 }
    );
  }
}
