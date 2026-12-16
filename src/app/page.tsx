import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const userAgent = (await headers()).get("user-agent");
  const isAndroidApp = isAndroidAppUserAgent(userAgent);
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: adminRow } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminRow && !isAndroidApp) {
      redirect("/admin");
    }
    if (!adminRow && isAndroidApp) {
      redirect("/dashboard");
    }
  }

  redirect("/login");
}
