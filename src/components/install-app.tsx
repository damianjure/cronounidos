"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Download } from "lucide-react";
import { Button } from "./ui/button";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
type Platform = "ios" | "android" | "desktop";
const subscribePlatform = () => () => {};
function platformSnapshot(): Platform {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    ? "ios"
    : /Android/.test(navigator.userAgent)
      ? "android"
      : "desktop";
}
const InstallContext = createContext<{
  ready: InstallEvent | null;
  installed: boolean;
  platform: Platform;
  consume: () => void;
}>({ ready: null, installed: false, platform: "desktop", consume: () => {} });
// Capture before visiting Settings. Installation is only requested from an explicit user click.
export function InstallProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const platform = useSyncExternalStore(
    subscribePlatform,
    platformSnapshot,
    () => "desktop" as Platform,
  );
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)");
    const sync = () =>
      setInstalled(
        standalone.matches ||
          Boolean(
            (navigator as Navigator & { standalone?: boolean }).standalone,
          ),
      );
    sync();
    const capture = (event: Event) => {
      const candidate = event as InstallEvent;
      if (typeof candidate.prompt !== "function" || !candidate.userChoice)
        return;
      event.preventDefault();
      setReady(candidate);
    };
    const complete = () => {
      setInstalled(true);
      setReady(null);
    };
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", complete);
    standalone.addEventListener("change", sync);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", complete);
      standalone.removeEventListener("change", sync);
    };
  }, []);
  return (
    <InstallContext.Provider
      value={{ ready, installed, platform, consume: () => setReady(null) }}
    >
      {children}
    </InstallContext.Provider>
  );
}
export function InstallApp() {
  const { ready, installed, platform, consume } = useContext(InstallContext);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Platform | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) guide.current?.focus();
  }, [open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  async function install() {
    if (!ready || busy) return;
    setBusy(true);
    setMessage("");
    consume();
    try {
      await ready.prompt();
      const { outcome } = await ready.userChoice;
      setMessage(
        outcome === "accepted"
          ? "Solicitud aceptada. Completá la instalación en el navegador; el aviso final aparecerá cuando este la confirme."
          : "Cancelaste la instalación. Podés seguir usando la web o usar los pasos del menú del navegador.",
      );
    } catch {
      setMessage(
        "El navegador no pudo abrir el instalador. Usá los pasos manuales de abajo o volvé a intentarlo más tarde.",
      );
    } finally {
      setBusy(false);
    }
  }
  const selected = choice ?? platform;
  return (
    <div className="install-app">
      <div className="settings-row">
        <div>
          <h3>Instalar la aplicación</h3>
          <p className="muted">
            Agregá Crono US a tu dispositivo. Primero te mostramos los pasos;
            vos confirmás.
          </p>
        </div>
        <Button
          ref={trigger}
          variant="outline"
          aria-expanded={open}
          aria-controls="install-guide"
          onClick={() => (open ? close() : setOpen(true))}
        >
          <Download size={18} aria-hidden="true" />
          {open ? "Ocultar pasos" : "Instalar app"}
        </Button>
      </div>
      {open && (
        <div
          id="install-guide"
          className="install-guide"
          role="region"
          aria-labelledby="install-guide-title"
          ref={guide}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
        >
          <h3 id="install-guide-title">Instalar Crono US, paso a paso</h3>
          {installed ? (
            <p className="notice" role="status">
              Crono US está instalada o abierta como aplicación en este
              dispositivo.
            </p>
          ) : (
            <>
              <p>
                Se agregará un icono para abrir Crono US como aplicación. No
                cambia tu cuenta ni tus permisos; los datos del equipo siguen
                necesitando conexión.
              </p>
              <ol className="install-steps">
                <li>
                  Revisá que estés en la dirección de Crono US que querés
                  instalar.
                </li>
                <li>
                  Abrí el instalador o seguí los pasos de tu navegador indicados
                  abajo.
                </li>
                <li>
                  Confirmá «Instalar» o «Agregar» en el navegador. Podés
                  cancelar sin cambiar tu cuenta.
                </li>
                <li>
                  Abrí Crono US desde el nuevo icono. Si pide acceso, ingresá
                  con tu cuenta.
                </li>
              </ol>
              {ready && (
                <Button onClick={install} disabled={busy}>
                  {busy
                    ? "Esperando al navegador…"
                    : "Continuar con instalación"}
                </Button>
              )}
              {message && (
                <p className="notice" role="status">
                  {message}
                </p>
              )}
              {!ready && !message && (
                <p className="muted">
                  Este navegador no ofreció un instalador automático. Podés usar
                  su menú; si ya está instalada, puede que no aparezca la
                  opción.
                </p>
              )}
              <label className="field install-device">
                Ver pasos para
                <select
                  aria-label="Ver pasos para"
                  value={selected}
                  onChange={(e) => setChoice(e.target.value as Platform)}
                >
                  <option value="ios">iPhone o iPad</option>
                  <option value="android">Android</option>
                  <option value="desktop">Computadora</option>
                </select>
              </label>
              {selected === "ios" ? (
                <ol className="install-steps">
                  <li>Abrí esta dirección en Safari.</li>
                  <li>
                    Tocá Compartir y después «Agregar a inicio» o «Agregar a
                    pantalla de inicio». Si no aparece, revisá «Editar
                    acciones».
                  </li>
                  <li>
                    Si aparece «Abrir como app web», dejalo activado y confirmá
                    «Agregar».
                  </li>
                </ol>
              ) : selected === "android" ? (
                <ol className="install-steps">
                  <li>Abrí esta dirección en Chrome.</li>
                  <li>
                    Abrí el menú de tres puntos y buscá «Instalar aplicación» o
                    «Agregar a pantalla principal».
                  </li>
                  <li>Confirmá la opción que muestre el navegador.</li>
                </ol>
              ) : (
                <ol className="install-steps">
                  <li>
                    En Chrome o Edge, buscá el icono de instalación en la barra
                    de direcciones o la opción de instalar en su menú.
                  </li>
                  <li>
                    En Safari para Mac, buscá «Agregar al Dock» en Archivo o
                    Compartir.
                  </li>
                  <li>
                    Revisá el nombre Crono US y confirmá. Las opciones dependen
                    del navegador.
                  </li>
                </ol>
              )}
              <p className="muted">
                La instalación requiere HTTPS (o localhost para pruebas). No
                habilita notificaciones. Sin conexión solo verías una copia de
                solo lectura de lo que ya abriste.
              </p>
            </>
          )}
          <Button variant="outline" onClick={close}>
            Cerrar guía
          </Button>
        </div>
      )}
    </div>
  );
}
