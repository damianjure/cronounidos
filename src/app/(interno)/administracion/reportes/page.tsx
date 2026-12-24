import { AdminTabs } from "@/components/admin/admin-tabs";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { requireAdminPage } from "@/lib/admin-page";
import { dateLabel, timeLabel } from "@/lib/date-label";
import {
  durationLabel,
  reportRange,
  timingReport,
  timingRows,
} from "@/lib/reports";
import { ARGENTINA_ZONE } from "@/lib/schedule-list";
import { coveragePercent } from "@/lib/staffing/coverage";
type Report = {
  teams: { team: string; required: number; confirmed: number }[];
  people: { person: string; assignments: number; declined: number }[];
};
const zone = ARGENTINA_ZONE;
// Signed duration, with a true minus sign: "+2 min", "−4 min", "+2 d 3 h".
const signed = (value: number | null) =>
  value === null
    ? "—"
    : `${value > 0 ? "+" : value < 0 ? "−" : ""}${durationLabel(value)}`;
// "28 de 30 min" while both are short; otherwise each side gets its unit.
const ranOf = (actual: number, planned: number) =>
  actual < 60 && planned < 60
    ? `${actual} de ${planned} min`
    : `${durationLabel(actual)} de ${durationLabel(planned)}`;
// Same rule as the calendar, the matrix and the Puestos bar (rounds down).
const percent = (part: number, total: number) => {
  const value = coveragePercent(part, total);
  return value === null ? "—" : `${value}%`;
};
type Figure = { state: "ok" | "warn" | "bad" | "none"; text: string };
// Every figure carries its own sentence; color is only a reinforcement.
function figures(report: Report): Figure[] {
  const required = report.teams.reduce((n, t) => n + t.required, 0);
  const confirmed = report.teams.reduce((n, t) => n + t.confirmed, 0);
  const assignments = report.people.reduce((n, p) => n + p.assignments, 0);
  const declined = report.people.reduce((n, p) => n + p.declined, 0);
  const ratio = required ? (confirmed / required) * 100 : null;
  return [
    ratio === null
      ? {
          state: "none",
          text: "Cobertura: sin puestos requeridos en el período",
        }
      : {
          state: ratio < 60 ? "bad" : ratio < 90 ? "warn" : "ok",
          text: `Cobertura: ${percent(confirmed, required)} (${confirmed} de ${required} puestos requeridos confirmados)`,
        },
    {
      state: "none",
      text: `${assignments} ${assignments === 1 ? "participación" : "participaciones"}, ${declined} ${declined === 1 ? "respondió" : "respondieron"} «No puedo»`,
    },
  ];
}
export const metadata = { title: "Reportes" };

export default async function Reports({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const access = await requireAdminPage();
  if (!access) return null;
  const query = await searchParams;
  const { from, to } = reportRange(query);
  // ADM-14: both reports are independent, so they are requested together.
  const args = { p_org: access.orgId, p_from: from, p_to: to };
  const [{ data, error }, timingResult] = await Promise.all([
    access.client.rpc("admin_report", args),
    access.client.rpc("timing_report", args),
  ]);
  const report = data as Report | null;
  const timing = timingReport.safeParse(timingResult.data);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Reportes</h1>
        </div>
      </div>
      <AdminTabs current="reportes" />
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <p className="muted">
          Reuniones publicadas o finalizadas del {dateLabel(from)} al{" "}
          {dateLabel(to)}. Solo para Admin.
        </p>
        <p className="muted">
          Puntualidad: una actividad está a tiempo si duró hasta 1 minuto más de
          lo previsto.
        </p>
      </details>
      <form
        className="editor-toolbar report-range"
        aria-label="Período del reporte"
      >
        <RequiredLegend />
        <label className="field">
          <RequiredLabel>Desde</RequiredLabel>
          <input type="date" name="desde" defaultValue={from} required />
        </label>
        <label className="field">
          <RequiredLabel>Hasta</RequiredLabel>
          <input type="date" name="hasta" defaultValue={to} required />
        </label>
        <button className="button button-outline">Actualizar</button>
      </form>
      {error || !report ? (
        <p className="notice error" role="alert">
          No se pudo generar el reporte. Revisá que el período tenga hasta dos
          años y que la fecha final no sea anterior a la inicial.
        </p>
      ) : (
        <>
          <section className="diag-figures" aria-label="Cifras del período">
            <h2 className="visually-hidden">Cifras del período</h2>
            <ul>
              {figures(report).map((f) => (
                <li key={f.text} data-state={f.state}>
                  {f.text}
                </li>
              ))}
            </ul>
          </section>
          <details className="panel report-table">
            <summary>Cobertura por equipo ({report.teams.length})</summary>
            <table>
              <caption>Cobertura por equipo</caption>
              <thead>
                <tr>
                  <th scope="col">Equipo</th>
                  <th scope="col">Puestos requeridos</th>
                  <th scope="col">Confirmados</th>
                  <th scope="col">Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {report.teams.map((row) => (
                  <tr key={row.team}>
                    <td>{row.team}</td>
                    <td>{row.required}</td>
                    <td>{row.confirmed}</td>
                    <td>{percent(row.confirmed, row.required)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!report.teams.length && (
              <p className="muted">No hay puestos requeridos en el período.</p>
            )}
            <p className="muted">
              Cuenta puestos críticos y requeridos; los opcionales no suman.
            </p>
          </details>
          <details className="panel report-table">
            <summary>Carga por persona ({report.people.length})</summary>
            <table>
              <caption>Carga por persona</caption>
              <thead>
                <tr>
                  <th scope="col">Persona</th>
                  <th scope="col">Reuniones</th>
                  <th scope="col">Respondió «No puede»</th>
                </tr>
              </thead>
              <tbody>
                {/* Names repeat: the position keeps the key unique. */}
                {report.people.map((row, index) => (
                  <tr key={`${index}-${row.person}`}>
                    <td>{row.person}</td>
                    <td>{row.assignments}</td>
                    <td>{row.declined}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!report.people.length && (
              <p className="muted">Nadie tuvo asignaciones en el período.</p>
            )}
            <p className="muted">
              Cada reunión cuenta una vez por persona, aunque tenga más de una
              tarea.
            </p>
          </details>
        </>
      )}
      <section className="panel report-table">
        <h2>Puntualidad</h2>
        <p className="muted">
          Previsto contra real, en las reuniones cerradas en vivo.
        </p>
        {!timing.success ? (
          <p className="notice error" role="alert">
            No se pudo calcular la puntualidad del período.
          </p>
        ) : !timing.data.length ? (
          <p className="muted">
            No hay reuniones cerradas desde el modo en vivo en el período.
          </p>
        ) : (
          timing.data.map((meeting) => {
            const { rows, summary } = timingRows(meeting);
            return (
              <details key={meeting.meetingId}>
                <summary className="timing-summary">
                  <span className="timing-title">
                    <strong>{meeting.title}</strong>
                    <span className="muted">
                      {dateLabel(meeting.date)}
                      {meeting.closedBy ? ` · Cerró ${meeting.closedBy}` : ""}
                    </span>
                  </span>
                  <span className="timing-metrics">
                    <span>
                      <span className="muted">A tiempo</span>
                      <strong>
                        {summary.onTime} de {summary.total}
                      </strong>
                      <span className="muted">actividades</span>
                    </span>
                    <span>
                      <span className="muted">Empezó</span>
                      <strong>{signed(summary.startDiff)}</strong>
                    </span>
                    <span>
                      <span className="muted">Duró</span>
                      <strong>
                        {ranOf(summary.actualMinutes, summary.plannedMinutes)}
                      </strong>
                      <span className="muted">{signed(summary.totalDiff)}</span>
                    </span>
                  </span>
                </summary>
                <table>
                  <caption>Actividades de {meeting.title}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Actividad</th>
                      <th scope="col">Inicio previsto</th>
                      <th scope="col">Inicio real</th>
                      <th scope="col">Diferencia de inicio</th>
                      <th scope="col">Duración prevista</th>
                      <th scope="col">Duración real</th>
                      <th scope="col">Diferencia de duración</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i}>
                        <td>{row.name}</td>
                        <td>{timeLabel(row.plannedStart, zone)}</td>
                        <td>
                          {row.actualStart
                            ? timeLabel(row.actualStart, zone)
                            : "No ejecutada"}
                        </td>
                        <td>{signed(row.startDiff)}</td>
                        <td>{durationLabel(row.plannedMinutes)}</td>
                        <td>
                          {row.actualMinutes === null
                            ? "—"
                            : durationLabel(row.actualMinutes)}
                          {row.endedByClose && (
                            <span className="muted">
                              {" "}
                              · terminó por el cierre de la reunión
                            </span>
                          )}
                        </td>
                        <td>{signed(row.durationDiff)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            );
          })
        )}
      </section>
    </>
  );
}
