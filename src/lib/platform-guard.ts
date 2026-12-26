export type ClientChannel = "ANDROID_APP" | "WEB";

export const ANDROID_APP_UA_TOKEN = "JejakHadirApp/";

export function isAndroidAppUserAgent(
  userAgent: string | null | undefined
): boolean {
  if (!userAgent) return false;
  return userAgent.includes(ANDROID_APP_UA_TOKEN);
}

export function classifyClientChannel(
  userAgent: string | null | undefined
): ClientChannel {
  return isAndroidAppUserAgent(userAgent) ? "ANDROID_APP" : "WEB";
}

const TEACHER_ONLY_PREFIXES = [
  "/dashboard",
  "/scanner",
  "/students",
  "/history",
  "/settings",
  "/api/attendance",
  "/api/students",
  "/api/classes",
  "/api/export",
  "/api/settings",
  "/api/ai",
  "/api/leave-requests",
  "/api/announcements",
];

const PARENT_ONLY_PREFIXES = ["/api/parent"];

const ADMIN_ONLY_PREFIXES = ["/admin", "/api/admin"];

export function isTeacherOnlyPath(pathname: string): boolean {
  return TEACHER_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isParentOnlyPath(pathname: string): boolean {
  return PARENT_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isAdminOnlyPath(pathname: string): boolean {
  return ADMIN_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
