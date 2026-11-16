import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { requireAccess } from "@/lib/auth";
import {
  PAGE_SIZE,
  historyFilters,
  historyPage,
  historyRpcArgs,
  historySources,
  historyWords,
  type HistoryFilters,
  type HistoryQuery,
} from "@/lib/action-history";

import { ARGENTINA_ZONE } from "@/lib/schedule-list";
export const metadata = { title: "Historial" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    timeZone: ARGENTINA_ZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));

// Same query string, other page; empty filters stay out of the link.
const link = (f: HistoryFilters, page: number) => {
  const q = new URLSearchParams();
  if (f.team) q.set("equipo", f.team);
  if (f.source) q.set("fuente", f.source);
  if (f.from) q.set("desde", f.from);
  if (f.to) q.set("hasta", f.to);
  if (page > 1) q.set("pagina", String(page));
  const s = q.toString();
  return `/administracion/historial${s ? `?${s}` : ""}`;
};

export default async function History({
  searchParams,
}: {
  searchParams: Promise<HistoryQuery>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  // Administración reads everything; a Responsable only their own teams. The
  // database decides: «Forbidden» (neither) is the shared 404.
  const admin = await access.client.rpc("has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (admin.error) throw new Error("No se pudieron verificar los permisos.");
  const filters = historyFilters(await searchParams);
  const result = await access.client.rpc(
    "action_history",
    historyRpcArgs(access.orgId, filters),
  );
  if (result.error && /Forbidden/.test(result.error.message)) notFound();
  const parsed = result.error ? null : historyPage.safeParse(result.data);
  const page = parsed?.success ? parsed.data : null;
  const pages = page ? Math.max(1, Math.ceil(page.total / PAGE_SIZE)) : 1;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Historial</h1>
          <p className="muted">
            Qué pasó y quién lo hizo, de lo más reciente a lo más antiguo.
            {admin.data
              ? " Administración ve todo."
              : " Ves las acciones de tu equipo."}{" "}
            Es solo de consulta: nadie borra el historial desde la aplicación.
          </p>
        </div>
      </div>
      {admin.data && <AdminTabs current="historial" />}
      <form className="editor-toolbar report-range" aria-label="Filtros">
        <label className="field">
          <span>Tipo</span>
          <select name="fuente" defaultValue={filters.source ?? ""}>
            <option value="">Todos</option>
            {Object.entries(historySources).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Desde</span>
          <input type="date" name="desde" defaultValue={filters.from ?? ""} />
        </label>
        <label className="field">
          <span>Hasta</span>
          <input type="date" name="hasta" defaultValue={filters.to ?? ""} />
        </label>
        {filters.team && (
          <input type="hidden" name="equipo" value={filters.team} />
        )}
        <button className="button button-outline">Filtrar</button>
      </form>
      {!page ? (
        <p className="notice error" role="alert">
          No se pudo leer el historial. Probá de nuevo en un momento.
        </p>
      ) : !page.rows.length && page.total > 0 ? (
        <p className="notice" role="status">
          Esa página no existe: hay {pages} {pages === 1 ? "página" : "páginas"}
          . <Link href="/administracion/historial">Volver al principio</Link>
        </p>
      ) : !page.rows.length ? (
        <p className="muted">No hay acciones registradas con esos filtros.</p>
      ) : (
        <section className="panel report-table" aria-label="Acciones">
          <table>
            <caption>
              {page.total} {page.total === 1 ? "acción" : "acciones"} · página{" "}
              {filters.page} de {pages}
            </caption>
            <thead>
              <tr>
                <th scope="col">Cuándo</th>
                <th scope="col">Qué</th>
                <th scope="col">Quién</th>
                <th scope="col">Equipo y reunión</th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((r, i) => (
                <tr key={`${r.at}-${r.source}-${i}`}>
                  <td>{when(r.at)}</td>
                  <td>
                    {historyWords(r)}
                    {r.subject ? ` · ${r.subject}` : ""}
                  </td>
                  <td>{r.actorName ?? "Sistema"}</td>
                  <td>
                    {[r.teamName, r.meetingTitle].filter(Boolean).join(" · ") ||
                      "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <nav aria-label="Páginas del historial" className="editor-toolbar">
            {filters.page > 1 && (
              <Link
                className="button button-outline"
                href={link(filters, filters.page - 1)}
              >
                Anterior
              </Link>
            )}
            {filters.page < pages && (
              <Link
                className="button button-outline"
                href={link(filters, filters.page + 1)}
              >
                Siguiente
              </Link>
            )}
          </nav>
        </section>
      )}
    </>
  );
}
