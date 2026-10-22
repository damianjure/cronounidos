import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { dateLabel } from "@/lib/date-label";
import { reportRange } from "@/lib/reports";
type Report = {
  teams: { team: string; required: number; confirmed: number }[];
  people: { person: string; assignments: number; declined: number }[];
};
const percent = (part: number, total: number) =>
  total ? `${Math.round((part / total) * 100)}%` : "—";
export default async function Reports({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const allowed = await access.client.rpc("has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (allowed.error || !allowed.data) notFound();
  const query = await searchParams;
  const { from, to } = reportRange(query);
  const { data, error } = await access.client.rpc("admin_report", {
    p_org: access.orgId,
    p_from: from,
    p_to: to,
  });
  const report = data as Report | null;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Reportes</h1>
          <p className="muted">
            Reuniones publicadas o finalizadas del {dateLabel(from)} al{" "}
            {dateLabel(to)}. Solo para administración.
          </p>
        </div>
      </div>
      <form className="editor-toolbar" aria-label="Período del reporte">
        <label className="field">
          Desde
          <input type="date" name="desde" defaultValue={from} required />
        </label>
        <label className="field">
          Hasta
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
          <section className="panel report-table">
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
          </section>
          <section className="panel report-table" style={{ marginTop: 20 }}>
            <table>
              <caption>Carga por persona</caption>
              <thead>
                <tr>
                  <th scope="col">Persona</th>
                  <th scope="col">Asignaciones</th>
                  <th scope="col">Respondió «No disponible»</th>
                </tr>
              </thead>
              <tbody>
                {report.people.map((row) => (
                  <tr key={row.person}>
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
          </section>
        </>
      )}
    </>
  );
}
