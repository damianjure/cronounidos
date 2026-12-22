import Link from "next/link";
import { isDbError } from "@/lib/db-errors";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { OpenSheetButton, SheetDialog } from "@/components/account-sheet";
import { HistoryDays } from "@/components/admin/history-days";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { requireAccess } from "@/lib/auth";
import {
  PAGE_SIZE,
  historyFilters,
  historyPage,
  historyRpcArgs,
  historyGroups,
  type HistoryGroup,
  type HistoryFilters,
  type HistoryQuery,
} from "@/lib/action-history";
import { permissionRpc } from "@/lib/permission-rpc";

export const metadata = { title: "Historial" };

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
  const admin = await permissionRpc(access.client, "has_permission", {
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
  if (isDbError(result.error, "forbidden")) notFound();
  const parsed = result.error ? null : historyPage.safeParse(result.data);
  const page = parsed?.success ? parsed.data : null;
  const pages = page ? Math.max(1, Math.ceil(page.total / PAGE_SIZE)) : 1;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Historial</h1>
          <p className="muted">
            Quién hizo qué y cuándo.
            {admin.data ? " Admin ve todo." : " Ves las acciones de tu equipo."}
          </p>
        </div>
      </div>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <p className="muted">
          Es solo de consulta: nadie borra el historial desde la aplicación.
        </p>
      </details>
      {admin.data && <AdminTabs current="historial" />}
      <div className="history-filters">
        <nav className="filter-pills" aria-label="Tipo de acción">
          <Link
            href={link({ ...filters, source: null, page: 1 }, 1)}
            aria-current={filters.source ? undefined : "page"}
          >
            Todo
          </Link>
          {Object.entries(historyGroups).map(([key, { label }]) => (
            <Link
              key={key}
              href={link(
                { ...filters, source: key as HistoryGroup, page: 1 },
                1,
              )}
              aria-current={filters.source === key ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <OpenSheetButton
          target="sheet-fechas"
          className="button button-outline history-dates"
        >
          <CalendarDays size={18} aria-hidden="true" />
          {filters.from || filters.to
            ? `${filters.from ?? "…"} a ${filters.to ?? "…"}`
            : "Fechas"}
        </OpenSheetButton>
      </div>
      <SheetDialog id="fechas" title="Fechas">
        <form className="stack" aria-label="Filtros">
          <label className="field">
            <span>Desde</span>
            <input type="date" name="desde" defaultValue={filters.from ?? ""} />
          </label>
          <label className="field">
            <span>Hasta</span>
            <input type="date" name="hasta" defaultValue={filters.to ?? ""} />
          </label>
          {filters.source && (
            <input type="hidden" name="fuente" value={filters.source} />
          )}
          {filters.team && (
            <input type="hidden" name="equipo" value={filters.team} />
          )}
          <button className="button button-primary">Filtrar</button>
        </form>
      </SheetDialog>
      {!page ? (
        <p className="notice error" role="alert">
          No se pudo cargar el historial. Reintentá.
        </p>
      ) : !page.rows.length && page.total > 0 ? (
        <p className="notice" role="status">
          Esa página no existe: hay {pages} {pages === 1 ? "página" : "páginas"}
          . <Link href="/administracion/historial">Volver al principio</Link>
        </p>
      ) : !page.rows.length ? (
        <p className="muted">No hay acciones registradas con esos filtros.</p>
      ) : (
        <section aria-label="Acciones" className="history">
          <p className="muted history-count">
            {page.total} {page.total === 1 ? "acción" : "acciones"} · página{" "}
            {filters.page} de {pages}
          </p>
          <HistoryDays rows={page.rows} />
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
