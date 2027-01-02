import { RereadAfterSave } from "@/components/reread-after-save";
import { monthTitle } from "@/lib/availability/calendar";
import Link from "next/link";
import { isDbError } from "@/lib/db-errors";
import { ChevronLeft } from "lucide-react";
import { MeetingViews, TeamMeetingLink } from "@/components/meeting-views";
import { z } from "zod";
import {
  CalendarLegend,
  CalendarMonth,
  MonthNav,
} from "@/components/calendar/calendar-month";
import { argentinaDate } from "@/lib/schedule-list";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import {
  byDateAndTime,
  calendarFilter,
  calendarSnapshot,
  filterMeetings,
  monthRange,
  ownTurns,
  pastTurn,
} from "@/lib/calendar/model";
import {
  participantCoverageFailed,
  participantCoverageRows,
  withParticipants,
} from "@/lib/staffing/coverage";
import { NavPending } from "@/components/ui/nav-pending";
import { CalendarSubscription } from "@/components/calendar/calendar-subscription";
import { loadMyResponsibleTeams } from "@/lib/rehearsal-meeting";
import { permissionRpc } from "@/lib/permission-rpc";
const subscriptionStatus = z.object({
  canChurch: z.boolean(),
  personal: z.object({ version: z.number(), createdAt: z.string() }).nullable(),
  church: z.object({ version: z.number(), createdAt: z.string() }).nullable(),
});
export const metadata = { title: "Calendario" };
// Remembered for these seconds: coming back is immediate (DESIGN.md).
export const unstable_dynamicStaleTime = 30;

export default async function Calendar({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; filtro?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  // formatToParts avoids locale-dependent separators when choosing the current month.
  const parts = new Intl.DateTimeFormat("en", {
    year: "numeric",
    month: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  }).formatToParts(new Date());
  const month =
    query.month ??
    `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
  const filter = calendarFilter(query.filtro);
  let range;
  try {
    range = monthRange(month);
  } catch {
    notFound();
  }
  // La suscripción se lee aparte del calendario: sin la migración aplicada, la
  // pantalla sigue mostrando el mes y solo omite las tarjetas de enlaces.
  const [subscription, response] = await Promise.all([
    access.client.rpc("calendar_subscription_status", { p_org: access.orgId }),
    access.client.rpc("calendar_overview", {
      p_org: access.orgId,
      p_from: range.from,
      p_to: range.to,
    }),
  ]);
  const subscriptionData = subscriptionStatus.safeParse(subscription.data);
  const feeds =
    subscription.error || !subscriptionData.success
      ? null
      : subscriptionData.data;
  if (response.error) {
    if (isDbError(response.error, "forbidden"))
      return (
        <>
          <Link className="back-link" href="/inicio">
            <ChevronLeft size={18} aria-hidden="true" />
            Inicio
          </Link>
          <div className="page-heading">
            <h1>Reuniones</h1>
            <MeetingViews current="calendario" month={month} coverage={false} />
          </div>
          {feeds && (
            <CalendarSubscription
              personal={feeds.personal}
              church={feeds.church}
              canChurch={feeds.canChurch}
            />
          )}
          <p className="notice">
            No tenés permiso para ver el calendario. Pedíselo a Admin.
          </p>
        </>
      );
    throw new Error("No se pudo consultar el calendario.");
  }
  const data = calendarSnapshot.parse(response.data);
  // Same caller/RLS and published-first projection as the list; no notes or draft
  // revisions are fetched just to show a clock. Batch IDs to keep URLs bounded.
  const ids = [...new Set(data.meetings.map((meeting) => meeting.id))];
  const times = new Map<string, string>();
  // MC-9: the clocks, the team names, the participants and the permissions are
  // independent, so they are read together instead of in five stages.
  const loadTimes = async () => {
    for (let index = 0; index < ids.length; index += 100) {
      const result = await access.client
        .from("meeting_list")
        .select("id,start_local_time")
        .eq("org_id", access.orgId)
        .in("id", ids.slice(index, index + 100));
      if (result.error)
        throw new Error(
          "No se pudieron consultar los horarios del calendario.",
        );
      const rows = z
        .array(
          z.object({
            id: z.uuid(),
            start_local_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d/),
          }),
        )
        .parse(result.data);
      for (const row of rows)
        times.set(row.id, row.start_local_time.slice(0, 5));
    }
  };
  // Team meetings (rehearsals) carry their team's name. Both reads go through
  // the caller's RLS, so a rehearsal the caller cannot see never gets a label.
  const teamByMeeting = new Map<string, string>();
  const loadTeams = async () => {
    for (let index = 0; index < ids.length; index += 100) {
      const owned = await access.client
        .from("meetings")
        .select("id,owner_team_id")
        .eq("org_id", access.orgId)
        .not("owner_team_id", "is", null)
        .in("id", ids.slice(index, index + 100));
      if (owned.error)
        throw new Error("No se pudieron consultar los equipos del calendario.");
      const rows = z
        .array(z.object({ id: z.uuid(), owner_team_id: z.uuid() }))
        .parse(owned.data);
      if (!rows.length) continue;
      const names = await access.client
        .from("teams")
        .select("id,name")
        .eq("org_id", access.orgId)
        .in("id", [...new Set(rows.map((row) => row.owner_team_id))]);
      if (names.error)
        throw new Error("No se pudieron consultar los equipos del calendario.");
      const byId = new Map(
        z
          .array(z.object({ id: z.uuid(), name: z.string() }))
          .parse(names.data)
          .map((team) => [team.id, team.name]),
      );
      for (const row of rows)
        teamByMeeting.set(row.id, byId.get(row.owner_team_id) ?? "Equipo");
    }
  };
  // Participants and groups count in the coverage of Producción and Admin;
  // for everyone else the call is refused and the counts stay as they were.
  const [
    ,
    ,
    participants,
    { data: canCreate, error: permissionError },
    { data: canSeeCoverage },
    { data: coverageScope },
    own,
    leadsTeam,
  ] = await Promise.all([
    loadTimes(),
    loadTeams(),
    access.client.rpc("participant_coverage", {
      p_org: access.orgId,
      p_from: range.from,
      p_to: range.to,
    }),
    permissionRpc(access.client, "can_edit_meetings", { p_org: access.orgId }),
    access.client.rpc("can_view_coverage", { p_org: access.orgId }),
    access.client.rpc("coverage_scope", { p_org: access.orgId }),
    access.client.rpc("my_assignment_calendar"),
    // A failed read only leaves the button out.
    loadMyResponsibleTeams().then(
      (teams) => teams.length > 0,
      () => false,
    ),
  ]);
  const turns = own.error ? null : ownTurns(own.data);
  const extra = participantCoverageRows.safeParse(participants.data);
  const participantsFailed = participantCoverageFailed(
    participants.error,
    extra.success,
  );
  const extraRows = extra.success ? extra.data : [];
  const decorate = (list: (typeof data.meetings)[number][]) =>
    withParticipants(list, extraRows).map((meeting) => ({
      ...meeting,
      startLocalTime: times.get(meeting.id),
      teamName: teamByMeeting.get(meeting.id) ?? null,
      mine: turns?.get(meeting.id) ?? pastTurn(meeting),
    }));
  if (permissionError)
    throw new Error("No se pudieron verificar los permisos del calendario.");
  // Whoever leads a team but does not plan creates that team's meeting from
  // here too.
  const teamLeader = canCreate !== true && leadsTeam;
  const shownMeetings = filterMeetings(
    decorate(data.meetings).sort(byDateAndTime),
    filter,
  );
  const filters = [
    ["all", "Todas"],
    ["main", "Principales"],
    ["team", "Equipos"],
  ] as const;
  return (
    <>
      <RereadAfterSave />
      {participantsFailed && (
        <p className="notice" role="alert">
          No se pudieron incluir los participantes: la cobertura mostrada puede
          estar incompleta.
        </p>
      )}
      <div className="page-heading">
        <h1>Reuniones</h1>
        {teamLeader && <TeamMeetingLink />}
        <MeetingViews
          current="calendario"
          month={month}
          coverage={canSeeCoverage === true}
        />
      </div>
      <section
        className="panel calendar-panel"
        aria-label="Calendario mensual"
        data-nav-region=""
      >
        <div className="section-title">
          <h2>
            {monthTitle(
              Number(range.from.slice(0, 4)),
              Number(range.from.slice(5, 7)),
            )}
          </h2>
          <MonthNav
            previous={range.previous}
            next={range.next}
            filter={filter}
            isCurrent={month === argentinaDate().slice(0, 7)}
          />
        </div>
        {canSeeCoverage === true && (
          <CalendarLegend ownTeam={coverageScope === "team"} />
        )}
        {canCreate === true && (
          <nav aria-label="Filtrar reuniones" className="filter-pills">
            {filters.map(([value, label]) => (
              <Link
                key={value}
                href={`/calendario?month=${month}${value === "all" ? "" : `&filtro=${value}`}`}
                aria-current={filter === value ? "page" : undefined}
              >
                {label}
                <NavPending loading={`Cargando ${label}`} />
              </Link>
            ))}
          </nav>
        )}
        <CalendarMonth
          key={`${month}-${filter}`}
          meetings={shownMeetings}
          range={range}
          canCreate={Boolean(canCreate)}
          showCoverage={canSeeCoverage === true}
          ownTeam={coverageScope === "team"}
          today={argentinaDate()}
        />
        {!turns && (
          <p className="muted" role="status">
            No pudimos marcar cuáles te tocan. Reintentá.
          </p>
        )}
      </section>
      {feeds && (
        <details className="page-help">
          <summary>Ver en el calendario del teléfono</summary>
          <CalendarSubscription
            personal={feeds.personal}
            church={feeds.church}
            canChurch={feeds.canChurch}
          />
        </details>
      )}
    </>
  );
}
