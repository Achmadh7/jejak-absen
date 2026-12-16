import { headers } from "next/headers";
import { LoginClient } from "@/app/login/LoginClient";
import { isAndroidAppUserAgent } from "@/lib/platform-guard";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const userAgent = (await headers()).get("user-agent");
  const isAndroidApp = isAndroidAppUserAgent(userAgent);
  return <LoginClient isAndroidApp={isAndroidApp} />;
}
