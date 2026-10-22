"use client";
import { appPath } from "@/lib/app-path";
import { ThemeProvider, useTheme } from "next-themes";
import { useEffect } from "react";
import { z } from "zod";
import { DisplayModeProvider } from "./display-mode";
import { InstallProvider } from "./install-app";
import { Toaster } from "./ui/sonner";
// Sin compilación JIT: zod prueba `new Function` y la CSP (sin 'unsafe-eval')
// registraría esa prueba como violación aunque zod use su camino normal.
z.config({ jitless: true });
function BrowserThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    const color = resolvedTheme === "dark" ? "#101e29" : "#f1f5f7";
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => {
        meta.removeAttribute("media");
        meta.content = color;
      });
  }, [resolvedTheme]);
  return null;
}
export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register(appPath("/sw.js"), { scope: appPath("/") })
        .catch((error) => console.error("No se pudo registrar la PWA", error));
  }, []);
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <BrowserThemeColor />
      <DisplayModeProvider>
        <InstallProvider>{children}</InstallProvider>
        {/* Top center keeps toasts clear of the mobile navigation and action bars. */}
        <Toaster position="top-center" closeButton />
      </DisplayModeProvider>
    </ThemeProvider>
  );
}
