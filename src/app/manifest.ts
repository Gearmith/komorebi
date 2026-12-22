import { APP_ICONS, LAUNCH_BACKGROUND } from "@/core/brand/launch-screens";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Komorebi",
    short_name: "Komorebi",
    description: "Un lector de manga personal y tranquilo.",
    id: "/",
    start_url: "/",
    display: "standalone",
    background_color: LAUNCH_BACKGROUND.light,
    theme_color: LAUNCH_BACKGROUND.light,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      ...APP_ICONS.map(({ name, size, purpose }) => ({ src: `/icons/${name}`, sizes: `${size}x${size}`, type: "image/png", purpose })),
    ],
  };
}
