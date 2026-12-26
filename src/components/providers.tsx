"use client";
import { appPath } from "@/lib/app-path";
import { browserBarColor } from "@/lib/design-tokens";
import { ThemeProvider, useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { watchInvalidFields } from "@/lib/invalid-fields";
import { ensureOfflineShell } from "@/lib/pwa-shell";
import { z } from "zod";
import { DisplayModeProvider } from "./display-mode";
import { FORCE_DARK_EVENT } from "./force-dark-theme";
import { InstallProvider } from "./install-app";
import { Toaster } from "./ui/sonner";
// Sin compilación JIT: zod prueba `new Function` y la CSP (sin 'unsafe-eval')
// registraría esa prueba como violación aunque zod use su camino normal.
z.config({ jitless: true });
function BrowserThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    const paint = () => {
      const color = browserBarColor(
        resolvedTheme,
        !!document.querySelector("[data-force-dark]"),
      );
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((meta) => {
          if (!meta.media && meta.content === color) return;
          meta.removeAttribute("media");
          meta.content = color;
        });
    };
    paint();
    window.addEventListener(FORCE_DARK_EVENT, paint);
    // Every navigation writes these tags again for the phone's theme, not the
    // screen's: the bar turned light over a dark En vivo.
    const observer = new MutationObserver(paint);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      attributeFilter: ["content", "media"],
    });
    return () => {
      observer.disconnect();
      window.removeEventListener(FORCE_DARK_EVENT, paint);
    };
  }, [resolvedTheme]);
  return null;
}
export function Providers({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  useEffect(watchInvalidFields, []);
  useEffect(() => {
    ensureOfflineShell(path).catch(() => {});
  }, [path]);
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
        {/* 8 s, not Sonner's 4 s: the toast sits over the header and a late tap on
            «Deshacer» used to land on the bell once it had gone. */}
        <Toaster
          position="top-center"
          closeButton
          duration={8000}
          containerAriaLabel="Avisos"
          toastOptions={{ closeButtonAriaLabel: "Cerrar aviso" }}
        />
      </DisplayModeProvider>
    </ThemeProvider>
  );
}
