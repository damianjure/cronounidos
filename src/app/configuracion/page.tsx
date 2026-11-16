import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { DisplayModeSelect } from "@/components/display-mode";
import { InstallApp } from "@/components/install-app";
import { ThemeSelect } from "@/components/theme-select";
import { SubmitButton } from "@/components/submit-button";
import { accessContext } from "@/lib/auth";
import { savePrimaryFunction, saveReminderHour } from "./actions";

// Settings must keep working even if the session cannot be checked: every
// block below treats «no approved session» and «auth is down» the same way.
async function approvedAccess() {
  try {
    const access = await accessContext();
    return access.state === "approved" ? access : null;
  } catch {
    return null;
  }
}

// The caller's own hour for task reminders; null shows the default (17:00).
async function myReminderHour() {
  const access = await approvedAccess();
  if (!access) return null;
  const { data, error } = await access.client.rpc("my_task_reminder_hour");
  return error || typeof data !== "number" ? 17 : data;
}

type MyFunction = {
  team_id: string;
  team_name: string;
  role_id: string;
  role_name: string;
  is_primary: boolean;
  person_id: string;
};
// The caller's team functions (E18 T5); a failed lookup shows nothing.
async function myFunctions(): Promise<{
  person: string;
  rows: MyFunction[];
} | null> {
  const access = await approvedAccess();
  if (!access) return null;
  const { data, error } = await access.client.rpc("my_team_functions");
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return {
    person: (data[0] as MyFunction).person_id,
    rows: data as MyFunction[],
  };
}

// Only administrators get the link; a failed lookup shows nothing rather than guessing.
async function canSeeSystemStatus() {
  const access = await approvedAccess();
  if (!access) return false;
  const { data, error } = await access.client.rpc("has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  return !error && Boolean(data);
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
  const functions = await myFunctions();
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
      {functions && (
        <section className="panel" aria-labelledby="primary-title">
          <h2 id="primary-title">Mi función principal</h2>
          {params.ok === "funcion" && (
            <p role="status" className="notice">
              Función principal guardada.
            </p>
          )}
          {params.error === "funcion" && (
            <p role="alert" className="notice error">
              No se pudo guardar la función principal. Probá de nuevo.
            </p>
          )}
          {[...new Set(functions.rows.map((r) => r.team_id))].map((teamId) => {
            const rows = functions.rows.filter((r) => r.team_id === teamId);
            return (
              <form
                key={teamId}
                action={savePrimaryFunction}
                className="settings-row"
              >
                <input type="hidden" name="team" value={teamId} />
                <input type="hidden" name="person" value={functions.person} />
                <label>
                  {rows[0].team_name}
                  <select
                    name="role"
                    defaultValue={rows.find((r) => r.is_primary)?.role_id ?? ""}
                  >
                    <option value="">Sin función principal</option>
                    {rows.map((r) => (
                      <option key={r.role_id} value={r.role_id}>
                        {r.role_name}
                      </option>
                    ))}
                  </select>
                </label>
                <SubmitButton variant="outline">Guardar</SubmitButton>
              </form>
            );
          })}
          <p className="muted">
            Al decir que estás disponible para una reunión, se te asigna al
            puesto de tu función principal si ya existe.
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
