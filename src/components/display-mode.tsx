"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { appBasePath } from "@/lib/app-path";
import { Button } from "./ui/button";
const storageKey = () => `crono-us-display:${appBasePath()}`;
const DisplayModeContext = createContext({
  desktop: false,
  mobile: false,
  toggle: () => {},
});
export function DisplayModeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [desktop, setDesktop] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const desktopQuery = matchMedia(
      "(min-width:1024px) and (hover:hover) and (pointer:fine)",
    );
    const standalone = matchMedia("(display-mode: standalone)");
    const sync = () => {
      setDesktop(desktopQuery.matches && !standalone.matches);
      try {
        setMobile(localStorage.getItem(storageKey()) === "mobile");
      } catch {
        /* Keep in-memory preference when storage is unavailable. */
      }
    };
    sync();
    desktopQuery.addEventListener("change", sync);
    standalone.addEventListener("change", sync);
    return () => {
      desktopQuery.removeEventListener("change", sync);
      standalone.removeEventListener("change", sync);
    };
  }, []);
  function toggle() {
    const next = !mobile;
    setMobile(next);
    try {
      localStorage.setItem(storageKey(), next ? "mobile" : "desktop");
    } catch {
      /* In-memory preference still works. */
    }
  }
  return (
    <DisplayModeContext.Provider
      value={{ desktop, mobile: desktop && mobile, toggle }}
    >
      {children}
    </DisplayModeContext.Provider>
  );
}
export const useDisplayMode = () => useContext(DisplayModeContext);
export function DisplayModeSelect() {
  const { desktop, mobile, toggle } = useDisplayMode();
  if (!desktop) return null;
  return (
    <section className="panel">
      <h2>Solo en computadora</h2>
      <div className="settings-row">
        <div>
          <h3>Probar vista móvil</h3>
          <p className="muted">
            Probá el formato móvil desde esta computadora. La elección queda en
            este navegador.
          </p>
        </div>
        <Button variant="outline" onClick={toggle} aria-pressed={mobile}>
          {mobile ? (
            <Smartphone size={18} aria-hidden="true" />
          ) : (
            <Monitor size={18} aria-hidden="true" />
          )}
          Vista {mobile ? "Mobile" : "Desktop"}
        </Button>
      </div>
    </section>
  );
}
