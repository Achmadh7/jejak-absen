import { NextResponse } from "next/server";
import { getTeacherProfileAndClasses } from "@/lib/server-attendance";
import { requireAuthenticatedSession } from "@/lib/supabase/auth-guard";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedSession(request);
  if (!auth.ok) return auth.response;

  const { supabase, user, isAndroidApp } = auth.ctx;

  const { data: adminRow } = await supabase
    .from("admin_users")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminRow) {
    if (isAndroidApp) {
      return NextResponse.json(
        { error: "Akun Admin hanya dapat diakses melalui website browser." },
        { status: 403 }
      );
    }
    return NextResponse.json({
      accountType: "ADMIN",
      admin: adminRow,
    });
  }

  if (!isAndroidApp) {
    return NextResponse.json(
      { error: "Akun Guru hanya dapat diakses melalui aplikasi Android Jejak Absen." },
      { status: 403 }
    );
  }

  const profileData = await getTeacherProfileAndClasses(supabase, user.id);

  if (!profileData.teacher) {
    return NextResponse.json(
      { error: "Profil guru tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    accountType: "TEACHER",
    teacher: profileData.teacher,
    classes: profileData.classes,
    privateSettings: {
      wa_gateway_url: profileData.privateSettings?.wa_gateway_url ?? "",
      has_gateway_token: Boolean(profileData.privateSettings?.wa_gateway_token),
    },
  });
}
