import type { Metadata, Viewport } from "next";
import { DM_Sans, Fraunces } from "next/font/google";
import { Splash } from "@/components/shell/Splash";
import { LAUNCH_BACKGROUND, LAUNCH_BOOT_SCRIPT, LAUNCH_SCREENS } from "@/core/brand/launch-screens";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const displayFont = Fraunces({ variable: "--font-display-face", subsets: ["latin"], display: "swap" });
const bodyFont = DM_Sans({ variable: "--font-body", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Komorebi", template: "%s · Komorebi" },
  description: "Un lector de manga personal y tranquilo.",
  appleWebApp: {
    capable: true,
    title: "Komorebi",
    statusBarStyle: "default",
    startupImage: LAUNCH_SCREENS.map(({ name, media }) => ({ url: `/splash/${name}`, media })),
  },
  // Next.js writes only the standard `mobile-web-app-capable`. iOS shows the
  // launch images above only with its own older name.
  other: { "apple-mobile-web-app-capable": "yes" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: LAUNCH_BACKGROUND.light },
    { media: "(prefers-color-scheme: dark)", color: LAUNCH_BACKGROUND.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${displayFont.variable} ${bodyFont.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_BOOT_SCRIPT};${LAUNCH_BOOT_SCRIPT}` }} />
      </head>
      <body className="min-h-full">
        <Splash />
        {children}
      </body>
    </html>
  );
}
