import type { MetadataRoute } from "next"
import { THEME_COLORS } from "@/lib/theme"

/**
 * What a phone needs to put the site on its home screen (ADR 0070 of egg-backend): an iPhone lets a site notify only from there. The site
 * opens without the frame of the browser then; it works like any other page and needs the network as before.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "EGG — витрины творческих людей",
    short_name: "EGG",
    description: "Находите мастеров, смотрите их работы и договаривайтесь напрямую.",
    lang: "ru",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLORS.light,
    theme_color: THEME_COLORS.light,
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
