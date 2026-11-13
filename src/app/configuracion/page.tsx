import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { DisplayModeSelect } from "@/components/display-mode";
import { InstallApp } from "@/components/install-app";
import { ThemeSelect } from "@/components/theme-select";
import { SubmitButton } from "@/components/submit-button";
import { accessContext } from "@/lib/auth";
import { saveReminderHour } from "./actions";

// The caller's own hour for task reminders; null shows the default (17:00).
async function myReminderHour() {
  try {
    const access = await accessContext();
    if (access.state !== "approved") return null;
    const { data, error } = await access.client.rpc("my_task_reminder_hour");
    return error || typeof data !== "number" ? 17 : data;
  } catch {
    return null;
  }
}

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

export default async function Settings({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const system = await canSeeSystemStatus();
  const reminderHour = await myReminderHour();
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
      {reminderHour !== null && (
        <section className="panel" aria-labelledby="reminder-title">
          <h2 id="reminder-title">Recordatorios de tareas</h2>
          {params.ok === "hora" && (
            <p role="status" className="notice">
              Hora guardada.
            </p>
          )}
          {params.error === "hora" && (
            <p role="alert" className="notice error">
              No se pudo guardar la hora. Probá de nuevo.
            </p>
          )}
          <form action={saveReminderHour} className="settings-row">
            <label>
              Avisarme el día anterior a las
              <select name="hour" defaultValue={String(reminderHour)}>
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton variant="outline">Guardar</SubmitButton>
          </form>
          <p className="muted">
            Hora de Buenos Aires. Por defecto son las 17:00. Las tareas con
            fecha límite también avisan cuando se vencen.
          </p>
        </section>
      )}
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
