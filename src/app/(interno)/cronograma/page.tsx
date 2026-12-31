import { RereadAfterSave } from "@/components/reread-after-save";
import { DateTile } from "@/components/date-tile";
import { shortDayLabel } from "@/lib/home-emphasis";
import { warm } from "@/components/meeting/warm-tabs";
import {
  CalendarPlus,
  ChevronRight,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { weekdayDateLabel } from "@/lib/date-label";
import { Fragment } from "react";
import Link from "next/link";
import { ScheduleFilterRow } from "@/components/schedule-filter-row";
import { appPath } from "@/lib/app-path";
import { monthRange } from "@/lib/calendar/model";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { loadMyResponsibleTeams } from "@/lib/rehearsal-meeting";
import { Button } from "@/components/ui/button";
import { BackDetails } from "@/components/ui/back-details";
import { EmptyState } from "@/components/empty-state";
import {
  listFilters,
  listHref,
  escapeSearch,
  statusLabel,
  statusesFor,
  liveLabel,
} from "@/lib/schedule-list";
import { CancelMeetingForm } from "@/components/editor/cancel-meeting-form";
import { OverflowMenu } from "@/components/overflow-menu";
import { CronogramaTeams } from "@/components/meeting/cronograma-faces";
import { MeetingViews, TeamMeetingLink } from "@/components/meeting-views";
import {
  DeskLink,
  DeskStrip,
  MeetingDesk,
} from "@/components/meeting/meeting-desk";
import { weekLabel } from "@/lib/meeting-desk";
import {
  countUpcoming,
  type Scope,
  loadFaces,
  loadMineIds,
  scopeFrom,
  withScope,
} from "@/lib/cronograma-header";
import { permissionRpc } from "@/lib/permission-rpc";
import { loadLedDrafts } from "@/lib/agenda/led-draft";
export const metadata = { title: "Reuniones" };
// Remembered for these seconds: coming back is immediate (DESIGN.md).
export const unstable_dynamicStaleTime = 30;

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
  const pageSize = 25;
  // The pill «Mis reuniones · Todas». The ids come from reads the person
  // already has (their own assignments); a failed read is never «none».
  const scope = scopeFrom(params, filters.view);
  const mineRead =
    filters.view === "upcoming"
      ? loadMineIds(a.client, a.orgId, filters.today, a.user?.id ?? "")
      : Promise.resolve(null);
  // Only «Mías» needs them to ask for the list; otherwise they just feed a count.
  const scopeIds = scope === "mine" ? await mineRead : undefined;
  if (scopeIds === null)
    throw new Error("No se pudieron consultar las reuniones.");
  let query = a.client
    .from("meeting_list")
    .select(
      "id,title,date,start_local_time,status,version,draft_revision_id,published_revision_id",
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
  // The drafts a team Responsable may read go among the upcoming ones, by date,
  // so every page is cut after joining both.
  const upcoming = filters.view === "upcoming";
  const from = upcoming ? 0 : start;
  // The number of «Mías» is only drawn: the coverage below does not wait for it.
  const mineCountRead = mineRead.then((ids) =>
    ids ? countUpcoming(a.client, a.orgId, filters.today, ids) : null,
  );
  warm(mineCountRead);
  const [rows, permission, noteTeams, visibleCount, led, coverage] =
    await Promise.all([
      // A pill with no meetings of its own needs no list to know it is empty.
      scopeIds && scopeIds.length === 0
        ? Promise.resolve({ data: [] as never[], error: null })
        : query
            .order("date", { ascending: filters.view === "upcoming" })
            .order("start_local_time", {
              ascending: filters.view === "upcoming",
            })
            .order("id")
            .range(from, start + pageSize),
      permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
      permissionRpc(a.client, "team_note_editor_teams", { p_org: a.orgId }),
      countUpcoming(a.client, a.orgId, filters.today),
      upcoming ? loadLedDrafts(a.client, a.orgId) : [],
      // A failed read only leaves the «Cobertura» tab out.
      a.client.rpc("can_view_coverage", { p_org: a.orgId }),
    ]);
  if (rows.error || permission.error || noteTeams.error)
    throw new Error("No se pudieron consultar las reuniones.");
  // Quien no planifica pero responde un equipo crea la reunión de su equipo
  // desde el mismo botón. Una lectura fallida solo deja el botón afuera.
  const drafts = permission.data ? [] : led;
  const upcomingCount =
    visibleCount === null ? null : visibleCount + drafts.length;
  const search = filters.q.toLowerCase();
  const seen = new Set((rows.data ?? []).map((m) => m.id));
  const readOnly = new Set<string>();
  const shownDrafts =
    scope === "all" && ["all", "draft"].includes(filters.status)
      ? drafts.filter(
          (d) => !seen.has(d.id) && d.title.toLowerCase().includes(search),
        )
      : [];
  for (const draft of shownDrafts) readOnly.add(draft.id);
  const found = [
    ...(rows.data ?? []),
    ...shownDrafts.map((d) => ({
      id: d.id,
      title: d.title,
      date: d.date,
      start_local_time: d.startLocalTime,
      status: "draft",
      version: 0,
      draft_revision_id: null,
      published_revision_id: null,
    })),
  ];
  if (shownDrafts.length)
    found.sort(
      (x, y) =>
        x.date.localeCompare(y.date) ||
        (x.start_local_time ?? "24").localeCompare(
          y.start_local_time ?? "24",
        ) ||
        x.id.localeCompare(y.id),
    );
  const page = found.slice(start - from, start - from + pageSize + 1);
  const listed = page.slice(0, pageSize);
  const [teamLeader, faces, live, mineCount] = await Promise.all([
    permission.data
      ? false
      : loadMyResponsibleTeams().then(
          (teams) => teams.length > 0,
          () => false,
        ),
    // The faces of who serves are read for whoever plans (they see every team);
    // for everyone else the detail of other people is not theirs to read.
    permission.data && filters.view === "upcoming"
      ? loadFaces(
          a.client,
          a.orgId,
          listed.filter(
            (m) => m.status === "draft" || m.status === "published",
          ),
        )
      : (new Map() as Awaited<ReturnType<typeof loadFaces>>),
    // A meeting that already started live is frozen: the database refuses to
    // cancel it, so the list must not offer it. A failed read keeps the button;
    // the action then explains the refusal.
    page.length
      ? a.client
          .from("meeting_live_state")
          .select("meeting_id, status")
          .in(
            "meeting_id",
            page.map((row) => row.id),
          )
      : null,
    mineCountRead,
  ]);
  const editableTeams = z
    .array(z.object({ id: z.uuid(), name: z.string() }))
    .parse(noteTeams.data ?? []);
  const hasRows = page.length > 0;
  // With nothing to search, the search box and «Filtros» are noise (DESIGN.md,
  // Cronograma): show them only when there are rows or a filter/page is active.
  const showFilters =
    hasRows ||
    Boolean(filters.q) ||
    filters.status !== "all" ||
    filters.page > 1;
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
  const startedLive = new Set<string>();
  const interruptedLive = new Set<string>();
  for (const entry of live?.data ?? []) {
    startedLive.add(entry.meeting_id);
    if (entry.status === "interrupted") interruptedLive.add(entry.meeting_id);
  }
  // With nothing upcoming, whoever plans gets one card: there is nothing to
  // switch, filter or cover. A church with past meetings also gets the way back
  // to them. A failed count keeps the plain list.
  let meetingCount: number | null = null;
  if (
    permission.data &&
    !hasRows &&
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
  // One choice of what to list; «Mías» only narrows «Próximas».
  const pills: {
    label: string;
    view: "upcoming" | "history";
    scope: Scope;
  }[] = [
    { label: "Próximas", view: "upcoming", scope: "all" },
    ...(filters.view === "upcoming"
      ? [{ label: "Mías", view: "upcoming" as const, scope: "mine" as const }]
      : []),
    { label: "Historial", view: "history", scope: "all" },
  ];
  // The list already comes ordered by date: each day is one run of rows.
  const days: { date: string; meetings: typeof listed }[] = [];
  for (const meeting of listed) {
    const day = days.at(-1);
    if (day && day.date === meeting.date) day.meetings.push(meeting);
    else days.push({ date: meeting.date, meetings: [meeting] });
  }
  // On a computer the days also read by week.
  const weeks: { label: string; days: typeof days }[] = [];
  for (const day of days) {
    const label = weekLabel(day.date, filters.today);
    const week = weeks.at(-1);
    if (week?.label === label) week.days.push(day);
    else weeks.push({ label, days: [day] });
  }
  const headerActions = (
    <>
      {teamLeader && <TeamMeetingLink />}
      {permission.data && (
        <>
          {!nothingUpcoming && (
            <Link className="button button-primary" href="/cronograma/nueva">
              <Plus size={18} aria-hidden="true" />
              <span className="action-word">Crear</span>
            </Link>
          )}
          <OverflowMenu>
            <Link href="/practica">Reunión de ejemplo</Link>
            <Link href="/cronograma/catalogos">Ajustes de reuniones</Link>
            <Link href="/recursos?tab=contenidos">Contenidos</Link>
          </OverflowMenu>
        </>
      )}
    </>
  );
  const searchForm = showFilters ? (
    <form className="schedule-filters" action={appPath("/cronograma")}>
      <input type="hidden" name="view" value={filters.view} />
      {selectedMonth && (
        <input type="hidden" name="month" value={selectedMonth} />
      )}
      {scope !== "all" && <input type="hidden" name="scope" value={scope} />}
      <label className="field schedule-search">
        <span className="visually-hidden">Buscar reunión</span>
        <input
          name="q"
          defaultValue={filters.q}
          maxLength={100}
          placeholder="Buscar reunión…"
        />
      </label>
      <BackDetails className="schedule-more-filters">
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
      </BackDetails>
      {(filters.q || filters.status !== "all") && hasRows && (
        <Link
          className="button button-outline"
          href={href({ q: "", status: "all" })}
        >
          Limpiar filtros
        </Link>
      )}
    </form>
  ) : null;
  return (
    <>
      <RereadAfterSave />
      <div className="page-heading">
        <h1>Reuniones</h1>
        <div className="page-heading-actions">{headerActions}</div>
        {!nothingUpcoming && (
          <MeetingViews
            current="lista"
            month={selectedMonth}
            coverage={coverage.data === true}
          />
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
          Reunión cancelada.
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
        <MeetingDesk ids={listed.map((m) => m.id)}>
          <section className="panel" aria-label="Listado de reuniones">
            {/* One row, one choice: what to list (tanda 7 of the UI/UX plan).
              «Mías» only narrows «Próximas», so the history never offers it. */}
            <ScheduleFilterRow
              search={searchForm}
              active={Boolean(filters.q) || filters.status !== "all"}
            >
              <nav className="filter-pills" aria-label="Qué reuniones ver">
                {pills.map((option) => {
                  const current =
                    filters.view === option.view &&
                    (option.view === "history" || scope === option.scope);
                  const count =
                    // Counts only mean something while looking at what is coming.
                    filters.view !== "upcoming" || option.view === "history"
                      ? null
                      : option.scope === "mine"
                        ? mineCount
                        : upcomingCount;
                  return (
                    <Link
                      key={option.label}
                      aria-current={current ? "page" : undefined}
                      href={withMonth(
                        withScope(
                          listHref({ ...filters, view: option.view }),
                          option.scope,
                        ),
                      )}
                    >
                      {option.label}
                      {count !== null && (
                        <span className="folder-pill-count">{count}</span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </ScheduleFilterRow>
            <div className="schedule-days">
              {weeks.map((week) => (
                <Fragment key={week.label}>
                  <p className="desk-week" aria-hidden="true">
                    {week.label}
                  </p>
                  {week.days.map((day) => (
                    <section key={day.date} className="schedule-day-group">
                      <DateTile date={day.date} />
                      <span className="desk-date" aria-hidden="true">
                        <strong>{Number(day.date.slice(8))}</strong>
                        {weekdayDateLabel(day.date).slice(0, 3)}
                      </span>
                      <h2 className="schedule-day visually-hidden">
                        <time dateTime={day.date}>
                          {weekdayDateLabel(day.date)}
                        </time>
                      </h2>
                      <ul className="member-list schedule-list">
                        {day.meetings.map((m) => {
                          const cancelled = m.status === "cancelled";
                          const open = !cancelled && m.status !== "finished";
                          const cancellable = open && !startedLive.has(m.id);
                          const live = m.published_revision_id && !cancelled;
                          const teamContent =
                            open && !permission.data && !readOnly.has(m.id)
                              ? editableTeams
                              : [];
                          const hasMenu = permission.data
                            ? open || live || cancellable
                            : teamContent.length > 0 || live;
                          const summary = faces.get(m.id);
                          const changes =
                            permission.data &&
                            open &&
                            m.draft_revision_id &&
                            m.published_revision_id;
                          const startTime = m.start_local_time?.slice(0, 5);
                          return (
                            <li key={m.id} data-state={m.status}>
                              <div className="schedule-row">
                                <div className="schedule-row-main">
                                  <h3>
                                    <DeskLink id={m.id}>{m.title}</DeskLink>
                                  </h3>
                                  <div className="schedule-meta">
                                    <span className="muted">
                                      <span className="schedule-meta-day">
                                        {shortDayLabel(day.date)}
                                        {startTime && " · "}
                                      </span>
                                      {startTime && (
                                        <time dateTime={startTime}>
                                          {startTime}
                                        </time>
                                      )}
                                    </span>
                                    {/* «Publicada» is the normal state: only what is
                            out of the ordinary gets a pill. */}
                                    {m.status !== "published" && (
                                      <span
                                        className="st schedule-state"
                                        data-state={m.status}
                                        data-tone={
                                          m.status === "draft"
                                            ? "warn"
                                            : m.status === "cancelled"
                                              ? "bad"
                                              : undefined
                                        }
                                      >
                                        {statusLabel(m.status)}
                                      </span>
                                    )}
                                    {changes && (
                                      <span className="st" data-tone="warn">
                                        Con cambios sin publicar
                                      </span>
                                    )}
                                    {interruptedLive.has(m.id) && (
                                      <span className="st" data-tone="bad">
                                        Reunión interrumpida
                                      </span>
                                    )}
                                    {/* The team's coverage, apart from the program's state. */}
                                    {summary && (
                                      <CronogramaTeams
                                        summary={summary}
                                        meetingId={m.id}
                                      />
                                    )}
                                    {summary === null && (
                                      <span className="muted">Sin puestos</span>
                                    )}
                                  </div>
                                </div>
                                {hasMenu && (
                                  <div className="meeting-row-actions">
                                    <OverflowMenu
                                      bare
                                      label={`Más acciones de ${m.title}`}
                                    >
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
                                        <CancelMeetingForm
                                          id={m.id}
                                          version={m.version}
                                          published={m.status === "published"}
                                          past={m.date < filters.today}
                                        />
                                      )}
                                    </OverflowMenu>
                                  </div>
                                )}
                                {!hasMenu && (
                                  <ChevronRight
                                    className="schedule-chevron"
                                    size={18}
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <DeskStrip id={m.id} />
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </Fragment>
              ))}
            </div>
            {!hasRows &&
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
            {(filters.page > 1 || page.length > pageSize) && (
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
                {page.length > pageSize && (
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
        </MeetingDesk>
      )}
    </>
  );
}
