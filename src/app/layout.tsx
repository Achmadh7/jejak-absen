import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { LegadoThemeProvider } from "@/components/LegadoThemeProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Jejak Absen | Sistem Kehadiran Siswa SD",
  description:
    "Jejak Absen adalah aplikasi absensi siswa SD Kelas 1 sampai 6 dengan scan barcode statis, pemantauan admin, dan ekspor Excel.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2A6DF4",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen antialiased">
        <LegadoThemeProvider>{children}</LegadoThemeProvider>
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
