import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jejak Absen - SDS KUSUMA BANGSA II",
    short_name: "Jejak Absen",
    description: "Absensi scan barcode statis dan input manual SDS KUSUMA BANGSA II.",
    start_url: "/login",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#D4281F",
    icons: [
      {
        src: "/app-icon.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
