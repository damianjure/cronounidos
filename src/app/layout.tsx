import { designTokens } from "@/lib/design-tokens";
import { appPath } from "@/lib/app-path";
import type { Metadata, Viewport } from "next";
import { Nunito, Nunito_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";
import { loadShellStart } from "@/lib/nav-initial-server";
import "./globals.css";
// Self-hosted at build time: same type on Apple, Android and Windows, with no
// runtime request to a third party (keeps the CSP and privacy unchanged).
const sans = Nunito_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-nunito-sans",
});
// The rounded sister, only for the clock and titles of En vivo: not preloaded,
// the other screens never ask for it.
const rounded = Nunito({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-nunito",
});
export const metadata: Metadata = {
  title: { default: "Crono US", template: "%s · Crono US" },
  description:
    "Planificación y coordinación de reuniones de Unidos para Servir.",
  manifest: appPath("/manifest.webmanifest"),
  appleWebApp: {
    capable: true,
    title: "Crono US",
    statusBarStyle: "default",
  },
  // Chrome for Android ignores the system font size unless the page asks for it.
  other: { "text-scale": "scale" },
  icons: {
    icon: appPath("/icons/icon-192.png"),
    apple: appPath("/icons/apple-touch-icon.png"),
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    {
      media: "(prefers-color-scheme:light)",
      color: designTokens.browserChrome,
    },
    {
      media: "(prefers-color-scheme:dark)",
      color: designTokens.background.dark,
    },
  ],
};
export default function Layout({ children }: { children: React.ReactNode }) {
  // The menu comes with the page: loaded in the browser it appeared after the
  // first paint and pushed the content 248 px aside on desktop.
  // Not awaited here: awaiting it kept the page itself from starting until the
  // menu was ready. The shell waits for it, so nothing paints without the menu.
  const start = loadShellStart();
  return (
    <html
      lang="es-AR"
      className={`${sans.variable} ${rounded.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets the saved theme before first paint: next-themes' own script sits
            inside <body>, so a dark-theme visit flashed light until hydration. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.style.colorScheme=d?"dark":"light"}catch(_){}`,
          }}
        />
      </head>
      <body>
        <Providers>
          <Shell start={start}>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
