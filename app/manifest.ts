import type { MetadataRoute } from "next";

import { BG } from "@/lib/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "BagiBareng: Split the bill, not the friendship",
    short_name: "BagiBareng",
    description:
      "Snap the receipt, AI sorts it out, everyone pays exactly their share. No cap.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: BG,
    background_color: BG,
    lang: "en",
    categories: ["finance", "utilities"],
    icons: [
      { src: "/pwa-64x64.png", sizes: "64x64", type: "image/png" },
      { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
