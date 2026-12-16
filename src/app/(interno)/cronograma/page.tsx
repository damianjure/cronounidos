import { Plus, SlidersHorizontal, CalendarPlus } from "lucide-react";
import { weekdayDateLabel } from "@/lib/date-label";
import Link from "next/link";
import { MeetingViews, MonthCoverage } from "@/components/meeting-views";
import { appPath } from "@/lib/app-path";
import { calendarSnapshot, monthRange } from "@/lib/calendar/model";
import { peopleMatrix } from "@/lib/staffing/people-matrix";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { loadMyResponsibleTeams } from "@/lib/rehearsal-meeting";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import {
  listFilters,
  listHref,
  escapeSearch,
  statusLabel,
  statusesFor,
  titleHasDate,
  liveLabel,
} from "@/lib/schedule-list";
import { CancelMeetingForm } from "@/components/editor/cancel-meeting-form";
import { OverflowMenu } from "@/components/overflow-menu";
import { CronogramaTeams } from "@/components/meeting/cronograma-faces";
import {
  SCOPES,
  countUpcoming,
  loadFaces,
  loadMineIds,
  scopeFrom,
  withScope,
} from "@/lib/cronograma-header";
import { permissionRpc } from "@/lib/permission-rpc";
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
  let selectedMonth: string | undefined;
  if (typeof params.month === "string") {
    try {
      monthRange(params.month);
      selectedMonth = params.month;
    } catch {
      // Ignore invalid months rather than putting them into links or RPCs.
    }
  }
  const month = selectedMonth ?? filters.today.slice(0, 7);
  const pageSize = 25;
  // The pill «Mis reuniones · Todas». The ids come from reads the person
  // already has (their own assignments); a failed read is never «none».
  const scope = scopeFrom(params, filters.view);
  const mineIds =
    filters.view === "upcoming"
      ? await loadMineIds(a.client, a.orgId, filters.today, a.user?.id ?? "")
      : null;
  const scopeIds = scope === "mine" ? mineIds : undefined;
  if (scopeIds === null) throw new Error("No se pudo consultar el cronograma.");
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
  if (scopeIds?.length) query = query.in("id", scopeIds);
  const start = (filters.page - 1) * pageSize;
  const [
    rows,
    permission,
    noteTeams,
    upcomingCount,
    mineCount,
    coverage,
    mayPlan,
    mayReadAgenda,
  ] = await Promise.all([
    // A pill with no meetings of its own needs no list to know it is empty.
    scopeIds && scopeIds.length === 0
      ? Promise.resolve({ data: [] as never[], error: null })
      : query
          .order("date", { ascending: filters.view === "upcoming" })
          .order("id")
          .range(start, start + pageSize),
    permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
    permissionRpc(a.client, "team_note_editor_teams", { p_org: a.orgId }),
    countUpcoming(a.client, a.orgId, filters.today),
    mineIds
      ? countUpcoming(a.client, a.orgId, filters.today, mineIds)
      : Promise.resolve(null),
    // «Cobertura del mes» shows only what the role can open; a failed read
    // just leaves the links out.
    a.client.rpc("can_view_coverage", { p_org: a.orgId }),
    // `/cobertura` also asks for `plan` or `read_agenda` (calendar_overview):
    // without either it is a 404, so the link is not offered.
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "plan",
      p_team: null,
    }),
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "read_agenda",
      p_team: null,
    }),
  ]);
  const coverageOpens =
    coverage.data === true &&
    (mayPlan.data === true || mayReadAgenda.data === true);
  if (rows.error || permission.error || noteTeams.error)
    throw new Error("No se pudo consultar el cronograma.");
  // Match the destination's selected meeting and both of its authorization
  // checks; list rows can be filtered, paginated or from another month.
  let personasOpens = false;
  if (mayPlan.data === true || mayReadAgenda.data === true) {
    const range = monthRange(month);
    const calendar = await a.client.rpc("calendar_overview", {
      p_org: a.orgId,
      p_from: range.from,
      p_to: range.to,
    });
    const snapshot = calendarSnapshot.safeParse(calendar.data);
    if (!calendar.error && snapshot.success) {
      const selected = snapshot.data.meetings[0];
      if (!selected) {
        // The destination checks editor access instead when the month is empty.
        personasOpens = permission.data === true;
      } else {
        const canStaff = await permissionRpc(a.client, "can_staff_meeting", {
          p_meeting: selected.id,
        });
        if (!canStaff.error && canStaff.data === true) {
          const matrix = await a.client.rpc("people_matrix", {
            p_meeting: selected.id,
          });
          personasOpens =
            !matrix.error && peopleMatrix.safeParse(matrix.data).success;
        }
      }
    }
  }
  // Quien no planifica pero responde un equipo crea la reunión de su equipo
  // desde el mismo botón. Una lectura fallida solo deja el botón afuera.
  const teamLeader =
    !permission.data &&
    (await loadMyResponsibleTeams().then(
      (teams) => teams.length > 0,
      () => false,
    ));
  const editableTeams = z
    .array(z.object({ id: z.uuid(), name: z.string() }))
    .parse(noteTeams.data ?? []);
  const hasRows = Boolean(rows.data?.length);
  // With nothing to search, the search box and «Filtros» are noise (DESIGN.md,
  // Cronograma): show them only when there are rows or a filter/page is active.
  const showFilters =
    hasRows ||
    Boolean(filters.q) ||
    filters.status !== "all" ||
    filters.page > 1;
  const listed = rows.data?.slice(0, pageSize) ?? [];
  // The faces of who serves are read for whoever plans (they see every team);
  // for everyone else the detail of other people is not theirs to read.
  const faces =
    permission.data && filters.view === "upcoming"
      ? await loadFaces(
          a.client,
          listed
            .filter((m) => m.status === "draft" || m.status === "published")
            .map((m) => m.id),
        )
      : (new Map() as Awaited<ReturnType<typeof loadFaces>>);
  // The same pill travels through period, search and pages.
  const withMonth = (url: string) =>
    selectedMonth
      ? `${url}${url.includes("?") ? "&" : "?"}month=${selectedMonth}`
      : url;
  const href = (over: Partial<typeof filters> = {}, page = 1) =>
    withMonth(
      withScope(
        listHref({ ...filters, ...over }, page),
        over.view === "history" && scope === "mine" ? "all" : scope,
      ),
    );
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
  // With nothing upcoming, whoever plans gets one card: there is nothing to
  // switch, filter or cover. A church with past meetings also gets the way back
  // to them. A failed count keeps the plain list.
  let meetingCount: number | null = null;
  if (
    permission.data &&
    !rows.data?.length &&
    filters.view === "upcoming" &&
    scope === "all" &&
    !filters.q &&
    filters.status === "all" &&
    filters.page === 1
  ) {
    const any = await a.client
      .from("meetings")
      .select("id", { count: "exact", head: true })
      .eq("org_id", a.orgId)
      .is("parent_meeting_id", null);
    meetingCount = any.error ? null : any.count;
  }
  const nothingUpcoming = meetingCount !== null;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Reuniones</h1>
        </div>
        {teamLeader && (
          <div className="editor-toolbar">
            <Link className="button button-primary" href="/cronograma/nueva">
              <Plus size={18} aria-hidden="true" /> Reunión de equipo
            </Link>
          </div>
        )}
        {permission.data && (
          <div className="editor-toolbar">
            {!nothingUpcoming && (
              <Link className="button button-primary" href="/cronograma/nueva">
                <Plus size={18} aria-hidden="true" /> Crear
              </Link>
            )}
            <OverflowMenu label="Más opciones del cronograma">
              <Link href="/practica">Reunión de ejemplo</Link>
              <Link href="/cronograma/catalogos">Ajustes de reuniones</Link>
              <Link href="/recursos?tab=contenidos">Contenidos</Link>
            </OverflowMenu>
          </div>
        )}
      </div>
      {!nothingUpcoming && (
        <>
          <MeetingViews current="lista" month={selectedMonth} />
          <MonthCoverage
            month={month}
            showPuestos={coverageOpens}
            showPersonas={personasOpens}
          />
        </>
      )}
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
      {nothingUpcoming ? (
        <EmptyState
          framed
          className="first-meeting-empty"
          icon={<CalendarPlus size={30} />}
          title={
            meetingCount === 0
              ? "Armá tu primera reunión"
              : "Armá la próxima reunión"
          }
          hint="Elegís cuándo es y qué equipos participan."
          action={
            <>
              <Link
                className="button button-primary button-block"
                href="/cronograma/nueva"
              >
                Crear reunión
              </Link>
              {meetingCount !== 0 && (
                <Link
                  className="button button-outline button-block"
                  href={href({ view: "history" })}
                >
                  Ver historial
                </Link>
              )}
            </>
          }
        />
      ) : (
        <section className="panel" aria-label="Listado de reuniones">
          <nav className="folder-pills" aria-label="Qué reuniones ver">
            {SCOPES.filter(
              (option) => option.key !== "mine" || filters.view === "upcoming",
            ).map((option) => (
              <Link
                key={option.key}
                aria-current={scope === option.key ? "page" : undefined}
                href={withMonth(withScope(listHref(filters), option.key))}
              >
                {option.label}
                {filters.view === "upcoming" &&
                  (option.key === "mine" ? mineCount : upcomingCount) !==
                    null && (
                    <span className="folder-pill-count">
                      {option.key === "mine" ? mineCount : upcomingCount}
                    </span>
                  )}
              </Link>
            ))}
          </nav>
          <div className="schedule-bar">
            <div className="schedule-periods-row">
              <nav
                className="schedule-periods"
                aria-label="Período de reuniones"
              >
                <Link
                  className="button button-outline"
                  aria-current={
                    filters.view === "upcoming" ? "page" : undefined
                  }
                  href={href({ view: "upcoming" })}
                >
                  Próximas
                </Link>
                <Link
                  className="button button-outline"
                  aria-current={filters.view === "history" ? "page" : undefined}
                  href={href({ view: "history" })}
                >
                  Historial
                </Link>
              </nav>
            </div>
            {showFilters && (
              <form
                className="schedule-filters"
                action={appPath("/cronograma")}
              >
                <input type="hidden" name="view" value={filters.view} />
                {selectedMonth && (
                  <input type="hidden" name="month" value={selectedMonth} />
                )}
                {scope !== "all" && (
                  <input type="hidden" name="scope" value={scope} />
                )}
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
                        {statusesFor(filters.view).map((status) => (
                          <option key={status} value={status}>
                            {statusLabel(status)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button type="submit">Ver reuniones</Button>
                  </div>
                </details>
                {(filters.q || filters.status !== "all") && hasRows && (
                  <Link
                    className="button button-outline"
                    href={href({ q: "", status: "all" })}
                  >
                    Limpiar filtros
                  </Link>
                )}
              </form>
            )}
          </div>
          <ul className="member-list schedule-list">
            {listed.map((m) => {
              const cancelled = m.status === "cancelled";
              const open = !cancelled && m.status !== "finished";
              const cancellable = open && !startedLive.has(m.id);
              const live = m.published_revision_id && !cancelled;
              const teamContent = open && !permission.data ? editableTeams : [];
              const hasMenu = permission.data
                ? open || live || cancellable
                : teamContent.length > 0 || live;
              return (
                <li key={m.id} data-state={m.status}>
                  <div className="schedule-row">
                    <div className="schedule-row-main">
                      <div className="schedule-head">
                        <h2>
                          <Link href={`/cronograma/${m.id}/ver`}>
                            {m.title}
                          </Link>
                        </h2>
                        <span
                          className="pill schedule-state"
                          data-state={m.status}
                          data-tone={
                            m.status === "draft"
                              ? "pending"
                              : m.status === "cancelled"
                                ? "alert"
                                : m.status === "published"
                                  ? "success"
                                  : undefined
                          }
                        >
                          {m.status === "published" && (
                            <span aria-hidden="true">✓ </span>
                          )}
                          {statusLabel(m.status)}
                        </span>
                        {interruptedLive.has(m.id) && (
                          <span className="pill" data-tone="alert">
                            Jornada interrumpida
                          </span>
                        )}
                      </div>
                      {(!titleHasDate(m.title, m.date) ||
                        (m.draft_revision_id && m.published_revision_id)) && (
                        <p className="muted">
                          {!titleHasDate(m.title, m.date) && (
                            <time dateTime={m.date}>
                              {weekdayDateLabel(m.date)}
                            </time>
                          )}
                          {m.draft_revision_id && m.published_revision_id
                            ? `${titleHasDate(m.title, m.date) ? "" : " · "}Con cambios sin publicar`
                            : ""}
                        </p>
                      )}
                      {faces.get(m.id) && (
                        // The team's coverage, apart from the program's state.
                        <CronogramaTeams
                          summary={faces.get(m.id)!}
                          meetingId={m.id}
                        />
                      )}
                    </div>
                    {hasMenu && (
                      <div className="meeting-row-actions">
                        <OverflowMenu bare label={`Más opciones de ${m.title}`}>
                          {open && permission.data && (
                            <Link href={`/cronograma/${m.id}`}>
                              Abrir editor
                            </Link>
                          )}
                          {teamContent.map((team) => (
                            <Link
                              key={team.id}
                              href={`/cronograma/${m.id}/equipos/${team.id}`}
                            >
                              Contenido de {team.name}
                            </Link>
                          ))}
                          {live && (
                            <Link href={`/en-vivo/${m.id}`}>
                              {liveLabel(m.status)}
                            </Link>
                          )}
                          {permission.data && cancellable && (
                            <CancelMeetingForm id={m.id} version={m.version} />
                          )}
                        </OverflowMenu>
                      </div>
                    )}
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
                    href={href({ q: "", status: "all" })}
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
                  <Link className="button button-outline" href={href()}>
                    Ir a la primera página
                  </Link>
                }
              />
            ) : scope === "mine" ? (
              <EmptyState
                title="No tenés reuniones asignadas"
                hint="Cuando te asignen un puesto en una reunión publicada, la vas a ver acá."
                action={
                  <Link
                    className="button button-outline"
                    href={withScope(listHref(filters), "all")}
                  >
                    Ver todas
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
                  <Link
                    className="button button-outline"
                    href={href({ view: "history" })}
                  >
                    Ver historial
                  </Link>
                }
              />
            ) : (
              <EmptyState
                title="Todavía no hay reuniones en el historial"
                hint="Acá van a aparecer las reuniones que ya pasaron."
              />
            ))}
          {(filters.page > 1 || (rows.data?.length ?? 0) > pageSize) && (
            <nav
              className="schedule-pagination"
              aria-label="Paginación de reuniones"
            >
              {filters.page > 1 && (
                <Link
                  className="button button-outline"
                  href={href({}, filters.page - 1)}
                >
                  Página anterior
                </Link>
              )}
              <span>Página {filters.page}</span>
              {(rows.data?.length ?? 0) > pageSize && (
                <Link
                  className="button button-outline"
                  href={href({}, filters.page + 1)}
                >
                  Página siguiente
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </>
  );
}
