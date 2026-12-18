import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Source_Serif_4 } from "next/font/google";
import { LegadoThemeProvider } from "@/components/LegadoThemeProvider";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-mono",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "Jejak Hadir | Sistem Kehadiran Siswa SD",
  description:
    "Jejak Hadir adalah aplikasi absensi siswa SD Kelas 1 sampai 6 dengan scan barcode statis, pemantauan admin, dan ekspor Excel.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0D6E6E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${jetbrainsMono.variable} ${sourceSerif.variable}`}>
      <body className="min-h-screen antialiased">
        <LegadoThemeProvider>{children}</LegadoThemeProvider>
      </body>
    </html>
  );
}
