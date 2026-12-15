import { designTokens } from "@/lib/design-tokens";
import { appPath } from "@/lib/app-path";
import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: appPath("/"),
    name: "Crono Us",
    short_name: "Crono Us",
    description: "Coordinación de reuniones y equipos",
    start_url: appPath("/"),
    scope: appPath("/"),
    display: "standalone",
    background_color: designTokens.background.dark,
    theme_color: designTokens.background.dark,
    lang: "es-AR",
    icons: [
      {
        src: appPath("/icons/icon-192.png"),
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: appPath("/icons/icon-512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: appPath("/icons/maskable-512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
