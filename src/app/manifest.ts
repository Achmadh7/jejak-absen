import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jejak Absen",
    short_name: "Jejak Absen",
    description: "Jejak Absen: Absensi scan barcode statis dan input manual untuk guru SD.",
    start_url: "/login",
    display: "standalone",
    background_color: "#FEFCF7",
    theme_color: "#0D6E6E",
  };
}
