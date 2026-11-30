import { designTokens } from "@/lib/design-tokens";
import { appPath } from "@/lib/app-path";
import type { Metadata, Viewport } from "next";
import { Nunito_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import { Shell } from "@/components/shell";
import "./globals.css";
// Self-hosted at build time: same type on Apple, Android and Windows, with no
// runtime request to a third party (keeps the CSP and privacy unchanged).
const sans = Nunito_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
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
  return (
    <html lang="es-AR" className={sans.variable} suppressHydrationWarning>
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
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
