import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jejak Hadir",
    short_name: "Jejak Hadir",
    description: "Jejak Hadir: Absensi scan barcode statis dan input manual untuk guru SD.",
    start_url: "/login",
    display: "standalone",
    background_color: "#FEFCF7",
    theme_color: "#0D6E6E",
  };
}
