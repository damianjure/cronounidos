import { SlidersHorizontal } from "lucide-react";
import { dateLabel } from "@/lib/date-label";
import Link from "next/link";
import { appPath } from "@/lib/app-path";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import {
  listFilters,
  listHref,
  escapeSearch,
  statusLabel,
  stateHint,
  titleHasDate,
  liveLabel,
} from "@/lib/schedule-list";
import { CancelMeetingForm } from "@/components/editor/cancel-meeting-form";
import { OverflowMenu } from "@/components/overflow-menu";
export const metadata = { title: "Cronograma" };

export default async function Schedule({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const filters = listFilters(params);
  const pageSize = 25;
  let query = a.client
    .from("meeting_list")
    .select(
      "id,title,date,status,version,draft_revision_id,published_revision_id",
    )
    .eq("org_id", a.orgId);
  query =
    filters.view === "history"
      ? query.or(`date.lt.${filters.today},status.in.(finished,cancelled)`)
      : query.gte("date", filters.today).in("status", ["draft", "published"]);
  if (filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.q) query = query.ilike("title", `%${escapeSearch(filters.q)}%`);
  const start = (filters.page - 1) * pageSize;
  const [rows, permission, noteTeams] = await Promise.all([
    query
      .order("date", { ascending: filters.view === "upcoming" })
      .order("id")
      .range(start, start + pageSize),
    a.client.rpc("can_edit_meetings", { p_org: a.orgId }),
    a.client.rpc("team_note_editor_teams", { p_org: a.orgId }),
  ]);
  if (rows.error || permission.error || noteTeams.error)
    throw new Error("No se pudo consultar el cronograma.");
  const editableTeams = z
    .array(z.object({ id: z.uuid(), name: z.string() }))
    .parse(noteTeams.data ?? []);
  const hasRows = Boolean(rows.data?.length);
  // A meeting that already started live is frozen: the database refuses to
  // cancel it, so the list must not offer it. A failed read keeps the button;
  // the action then explains the refusal.
  const startedLive = new Set<string>();
  const interruptedLive = new Set<string>();
  if (rows.data?.length) {
    const live = await a.client
      .from("meeting_live_state")
      .select("meeting_id, status")
      .in(
        "meeting_id",
        rows.data.map((row) => row.id),
      );
    for (const entry of live.data ?? []) {
      startedLive.add(entry.meeting_id);
      if (entry.status === "interrupted") interruptedLive.add(entry.meeting_id);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Cronograma</h1>
          {permission.data && (
            <p className="muted">
              Prepará cada encuentro sin cambiar lo que ya está publicado.
            </p>
          )}
        </div>
        {permission.data && (
          <div className="editor-toolbar">
            <Button asChild>
              <Link href="/cronograma/nueva">+ Nueva reunión</Link>
            </Button>
            <OverflowMenu label="Más opciones del cronograma">
              <Link href="/cronograma/catalogos">Tipos y plantillas</Link>
              <Link href="/cronograma/contenidos">Contenidos</Link>
            </OverflowMenu>
          </div>
        )}
      </div>
      {params.error && (
        <p className="notice error" role="alert">
          {params.error === "cancelar"
            ? "No se pudo cancelar la reunión. Revisá permisos o cambios recientes."
            : "Datos inválidos."}
        </p>
      )}
      {typeof params.serie === "string" && /^\d{1,2}$/.test(params.serie) && (
        <p className="notice" role="status">
          Se crearon {params.serie} reuniones como borrador. Revisalas y
          publicalas cuando estén listas.
        </p>
      )}
      {params.cancelled && (
        <p className="notice" role="status">
          Reunión cancelada. Ya no aparece en la agenda pública.
        </p>
      )}
      <section className="panel" aria-label="Listado de reuniones">
        <div className="schedule-bar">
          <nav className="schedule-periods" aria-label="Período de reuniones">
            <Link
              className="button button-outline"
              aria-current={filters.view === "upcoming" ? "page" : undefined}
              href={listHref({ ...filters, view: "upcoming" })}
            >
              Próximas
            </Link>
            <Link
              className="button button-outline"
              aria-current={filters.view === "history" ? "page" : undefined}
              href={listHref({ ...filters, view: "history" })}
            >
              Historial
            </Link>
          </nav>
          <form className="schedule-filters" action={appPath("/cronograma")}>
            <input type="hidden" name="view" value={filters.view} />
            <label className="field schedule-search">
              <span className="visually-hidden">Buscar reunión</span>
              <input
                name="q"
                defaultValue={filters.q}
                maxLength={100}
                placeholder="Buscar reunión…"
              />
            </label>
            <details className="schedule-more-filters">
              <summary>
                <SlidersHorizontal size={18} aria-hidden="true" />
                {filters.status !== "all" ? "Filtros · 1" : "Filtros"}
              </summary>
              <div className="schedule-filter-sheet">
                <label className="field">
                  Estado
                  <select name="status" defaultValue={filters.status}>
                    <option value="all">Todos los estados</option>
                    <option value="draft">Borrador</option>
                    <option value="published">Publicada</option>
                    <option value="finished">Finalizada</option>
                    <option value="cancelled">Cancelada</option>
                  </select>
                </label>
                <Button type="submit">Ver reuniones</Button>
              </div>
            </details>
            {(filters.q || filters.status !== "all") && hasRows && (
              <Link
                className="button button-outline"
                href={listHref({ ...filters, q: "", status: "all" })}
              >
                Limpiar filtros
              </Link>
            )}
          </form>
        </div>
        <ul className="member-list">
          {rows.data?.slice(0, pageSize).map((m) => {
            const cancelled = m.status === "cancelled";
            const open = !cancelled && m.status !== "finished";
            const cancellable = open && !startedLive.has(m.id);
            return (
              <li key={m.id} data-state={m.status}>
                <div className="schedule-row">
                  <div className="schedule-row-main">
                    <h2>
                      <Link href={`/cronograma/${m.id}/ver`}>{m.title}</Link>
                    </h2>
                    <p className="muted">
                      {!titleHasDate(m.title, m.date) && (
                        <time dateTime={m.date}>{dateLabel(m.date)}</time>
                      )}{" "}
                      <span
                        className="pill schedule-state"
                        data-state={m.status}
                        data-tone={
                          m.status === "draft"
                            ? "pending"
                            : m.status === "cancelled"
                              ? "alert"
                              : undefined
                        }
                      >
                        {statusLabel(m.status)}
                      </span>
                      {interruptedLive.has(m.id) && (
                        <span className="pill" data-tone="alert">
                          Jornada interrumpida
                        </span>
                      )}
                      {m.draft_revision_id && m.published_revision_id
                        ? " · Con cambios sin publicar"
                        : ""}
                    </p>
                    <p className="schedule-state-hint">{stateHint(m.status)}</p>
                  </div>
                  <div className="meeting-row-actions">
                    {open && permission.data && (
                      <Button asChild variant="outline">
                        <Link href={`/cronograma/${m.id}`}>Abrir editor</Link>
                      </Button>
                    )}
                    {!permission.data && (
                      <Button asChild variant="outline">
                        <Link href={`/cronograma/${m.id}/ver`}>
                          Ver cronograma
                        </Link>
                      </Button>
                    )}
                    {open &&
                      !permission.data &&
                      editableTeams.map((team) => (
                        <Button asChild variant="outline" key={team.id}>
                          <Link href={`/cronograma/${m.id}/equipos/${team.id}`}>
                            Contenido de {team.name}
                          </Link>
                        </Button>
                      ))}
                    {!permission.data &&
                      m.published_revision_id &&
                      !cancelled && (
                        <Button asChild variant="outline">
                          <Link href={`/en-vivo/${m.id}`}>
                            {liveLabel(m.status)}
                          </Link>
                        </Button>
                      )}
                    {permission.data && (
                      <OverflowMenu label={`Más opciones de ${m.title}`}>
                        <Link href={`/cronograma/${m.id}/ver`}>
                          Ver cronograma
                        </Link>
                        {m.published_revision_id && !cancelled && (
                          <Link href={`/en-vivo/${m.id}`}>
                            {liveLabel(m.status)}
                          </Link>
                        )}
                        {cancellable && (
                          <CancelMeetingForm id={m.id} version={m.version} />
                        )}
                      </OverflowMenu>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {!rows.data?.length &&
          (filters.q || filters.status !== "all" ? (
            <EmptyState
              title="No hay reuniones con esos filtros"
              hint="Probá con otro nombre o con otro estado."
              action={
                <Link
                  className="button button-outline"
                  href={listHref({ ...filters, q: "", status: "all", page: 1 })}
                >
                  Limpiar filtros
                </Link>
              }
            />
          ) : filters.page > 1 ? (
            <EmptyState
              title="No hay más reuniones"
              hint="Volvé a la primera página."
              action={
                <Link
                  className="button button-outline"
                  href={listHref({ ...filters, page: 1 })}
                >
                  Ir a la primera página
                </Link>
              }
            />
          ) : filters.view === "upcoming" ? (
            <EmptyState
              title="Todavía no hay reuniones próximas"
              hint={
                permission.data
                  ? "Creá una o mirá el historial."
                  : "Cuando se publique una, la vas a ver acá."
              }
              action={
                permission.data ? (
                  <Link
                    className="button button-primary"
                    href="/cronograma/nueva"
                  >
                    Crear reunión
                  </Link>
                ) : (
                  <Link
                    className="button button-outline"
                    href={listHref({ ...filters, view: "history" })}
                  >
                    Ver historial
                  </Link>
                )
              }
            />
          ) : (
            <EmptyState
              title="Todavía no hay reuniones en el historial"
              hint="Acá van a aparecer las reuniones que ya pasaron."
            />
          ))}
        <nav
          className="schedule-pagination"
          aria-label="Paginación de reuniones"
        >
          {filters.page > 1 && (
            <Link
              className="button button-outline"
              href={listHref(filters, filters.page - 1)}
            >
              Página anterior
            </Link>
          )}
          <span>Página {filters.page}</span>
          {(rows.data?.length ?? 0) > pageSize && (
            <Link
              className="button button-outline"
              href={listHref(filters, filters.page + 1)}
            >
              Página siguiente
            </Link>
          )}
        </nav>
      </section>
    </>
  );
}
