import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { DisplayModeSelect } from "@/components/display-mode";
import { InstallApp } from "@/components/install-app";
import { ThemeSelect } from "@/components/theme-select";
import { accessContext } from "@/lib/auth";

// Only administrators get the link; a failed lookup shows nothing rather than guessing.
async function canSeeSystemStatus() {
  try {
    const access = await accessContext();
    if (access.state !== "approved") return false;
    const { data, error } = await access.client.rpc("has_permission", {
      p_org: access.orgId,
      p_permission: "administer",
      p_team: null,
    });
    return !error && Boolean(data);
  } catch {
    // Settings must keep working even if the session cannot be checked.
    return false;
  }
}
export const metadata = { title: "Configuración" };

export default async function Settings() {
  const system = await canSeeSystemStatus();
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Configuración</h1>
          <p className="muted">Tu espacio de trabajo, a tu manera.</p>
        </div>
      </div>
      <section className="panel">
        <h2>Este dispositivo</h2>
        <div className="settings-row">
          <div>
            <h3>Tema</h3>
            <p className="muted">
              La elección queda guardada en este navegador.
            </p>
          </div>
          <ThemeSelect />
        </div>
        <div className="settings-row">
          <div>
            <h3>Zona horaria</h3>
            <p className="muted">Buenos Aires (GMT−3)</p>
          </div>
          <span className="muted">Se usa para mostrar los horarios.</span>
        </div>
        <InstallApp />
      </section>
      <DisplayModeSelect />
      {system && (
        <section className="panel">
          <h2>Estado del sistema</h2>
          <div className="settings-row">
            <p className="muted">Conexión, correo y migraciones</p>
            <Link
              className="button button-outline"
              href="/administracion/diagnostico"
            >
              Abrir
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
