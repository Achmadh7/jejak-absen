import { NextResponse, type NextRequest } from "next/server";
import {
  isAdminOnlyPath,
  isAndroidAppUserAgent,
  isParentOnlyPath,
  isTeacherOnlyPath,
} from "@/lib/platform-guard";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAndroidApp = isAndroidAppUserAgent(request.headers.get("user-agent"));

  // Website browser: Admin only. Block all teacher/parent pages and APIs.
  if (!isAndroidApp && isParentOnlyPath(pathname)) {
    return NextResponse.json(
      {
        error:
          "Portal Wali Murid hanya tersedia melalui aplikasi Android Jejak Absen.",
      },
      { status: 403 }
    );
  }

  if (!isAndroidApp && isTeacherOnlyPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error:
            "Akses guru hanya tersedia melalui aplikasi Android Jejak Absen, bukan melalui website browser.",
        },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL("/app-only", request.url));
  }

  // Android APK: Teachers & Parents only. Block all admin pages and admin APIs.
  if (isAndroidApp && isAdminOnlyPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error:
            "Website Admin hanya dapat diakses melalui browser web, bukan dari aplikasi Android guru.",
        },
        { status: 403 }
      );
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/dashboard/:path*",
    "/scanner/:path*",
    "/students/:path*",
    "/history/:path*",
    "/settings/:path*",
    "/api/admin/:path*",
    "/api/attendance/:path*",
    "/api/students/:path*",
    "/api/classes/:path*",
    "/api/export/:path*",
    "/api/settings/:path*",
    "/api/ai/:path*",
    "/api/leave-requests/:path*",
    "/api/announcements/:path*",
    "/api/parent/:path*",
  ],
};
