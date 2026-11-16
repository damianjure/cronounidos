import { dateLabel } from "@/lib/date-label";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { z } from "zod";
import {
  CalendarLegend,
  CalendarMonth,
  MeetingLink,
  MonthNav,
} from "@/components/calendar/calendar-month";
import { argentinaDate } from "@/lib/schedule-list";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import {
  calendarFilter,
  calendarSnapshot,
  filterMeetings,
  monthRange,
} from "@/lib/calendar/model";
import {
  participantCoverageFailed,
  participantCoverageRows,
  withParticipants,
} from "@/lib/staffing/coverage";
export const metadata = { title: "Calendario" };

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
  const response = await access.client.rpc("calendar_overview", {
    p_org: access.orgId,
    p_from: range.from,
    p_to: range.to,
  });
  if (response.error) {
    if (response.error.message.includes("Forbidden"))
      return (
        <>
          <h1>Calendario</h1>
          <p className="notice">
            Necesitás permiso de agenda o planificación para ver el calendario.
          </p>
        </>
      );
    throw new Error("No se pudo consultar el calendario.");
  }
  const data = calendarSnapshot.parse(response.data);
  // Same caller/RLS and published-first projection as the list; no notes or draft
  // revisions are fetched just to show a clock. Batch IDs to keep URLs bounded.
  const ids = [
    ...new Set(
      [...data.meetings, ...data.upcoming].map((meeting) => meeting.id),
    ),
  ];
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
  ] = await Promise.all([
    loadTimes(),
    loadTeams(),
    access.client.rpc("participant_coverage", {
      p_org: access.orgId,
      p_from: range.from,
      p_to: range.to,
    }),
    access.client.rpc("can_edit_meetings", { p_org: access.orgId }),
    access.client.rpc("can_view_coverage", { p_org: access.orgId }),
  ]);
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
    }));
  data.meetings = decorate(data.meetings);
  data.upcoming = decorate(data.upcoming);
  if (permissionError)
    throw new Error("No se pudieron verificar los permisos del calendario.");
  const shownMeetings = filterMeetings(data.meetings, filter);
  const filters = [
    ["all", "Todas"],
    ["main", "Reuniones principales"],
    ["team", "Reuniones de equipo"],
  ] as const;
  const monthTitle = new Intl.DateTimeFormat("es-AR", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${range.from}T12:00:00Z`));
  return (
    <>
      {participantsFailed && (
        <p className="notice" role="alert">
          No se pudieron incluir los participantes: la cobertura mostrada puede
          estar incompleta.
        </p>
      )}
      <div className="page-heading">
        <div>
          <h1>Calendario</h1>
          <p className="muted">
            Tipo de reunión y cobertura de puestos requeridos; no incluye los
            opcionales.
          </p>
          {canSeeCoverage === true && (
            <Link
              className="forward-link heading-link"
              href={`/cobertura?month=${month}`}
            >
              Ver matriz de cobertura
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      <section className="panel calendar-panel" aria-label="Calendario mensual">
        <div className="section-title">
          <h2>{monthTitle}</h2>
          <MonthNav previous={range.previous} next={range.next} />
        </div>
        <CalendarLegend />
        {canCreate === true && (
          <nav aria-label="Filtrar reuniones" className="calendar-filter">
            {filters.map(([value, label]) => (
              <Link
                key={value}
                href={`/calendario?month=${month}${value === "all" ? "" : `&filtro=${value}`}`}
                aria-current={filter === value ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
        <CalendarMonth
          key={`${month}-${filter}`}
          meetings={shownMeetings}
          range={range}
          canCreate={Boolean(canCreate)}
          initialDay={
            range.days.includes(argentinaDate())
              ? argentinaDate()
              : (data.meetings[0]?.date ?? range.from)
          }
        />
      </section>
      <section
        className="panel"
        style={{ marginTop: 24 }}
        aria-label="Próximas tres reuniones"
      >
        <h2>Próximas tres reuniones</h2>
        {!data.upcoming.length && (
          <p className="muted">No hay próximas reuniones disponibles.</p>
        )}
        <ul className="member-list">
          {data.upcoming.map((meeting) => (
            <li key={meeting.id}>
              <p>
                <time dateTime={meeting.date}>{dateLabel(meeting.date)}</time>
              </p>
              <MeetingLink meeting={meeting} />
              <p className="muted">
                Confirmados: {meeting.confirmed} · Pendientes: {meeting.pending}{" "}
                · No disponibles: {meeting.unavailable} · Vacantes:{" "}
                {meeting.vacant}
              </p>
              {meeting.hasDraftChanges && (
                <p className="muted">
                  Hay cambios sin publicar; esta cobertura usa el plan vigente.
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
