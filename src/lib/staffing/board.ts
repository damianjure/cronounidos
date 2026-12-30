import type { requireAccess } from "@/lib/auth";
import { isDbError } from "@/lib/db-errors";
import { unavailableOn } from "@/lib/availability/model";
import { isWaiting, saidNoTo } from "@/lib/confirmations/model";
import { assignList, availabilityOf, servedSummary } from "./assign-list";
import { coverageProgress, type MatrixRow } from "./coverage";
import { blockStaffing, conflicts, staffing } from "./model";
import { readAll } from "@/lib/read-all";

export type ApprovedAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;
type StaffingRead = {
  data: unknown;
  error: { message: string } | null;
};
type ParticipationLead = {
  teamId: string;
  personId: string | null;
  personName: string | null;
  chosen: boolean;
  /** The Responsable of the team leads because they said «puedo»; nobody picked. */
  deduced?: boolean;
  canSet: boolean;
  candidates: { id: string; name: string }[];
};
type DeclinedPost = Parameters<typeof saidNoTo>[0] & {
  person_id: string;
  meeting_required_positions: { team_id: string };
};
type ServedMeeting = {
  id: string;
  date: string;
  assignments: {
    person_id: string;
    meeting_required_positions: { team_id: string };
  }[];
};
type LiveReplacement = {
  id: string;
  team_id: string;
  position_id: string;
  assignment_id: string;
  original_person_id: string;
  status: "needed" | "proposed" | "accepted";
  reason: string | null;
  proposed_person_id: string | null;
  manual: boolean;
  requested_at: string;
};

type Person = { id: string; name: string };
type LeadService = {
  team_id: string;
  person_id: string;
  /** Null until it is answered for the meeting's day. */
  serves: boolean | null;
  ask: boolean;
  day: string;
};

/**
 * Everything the staffing sections of a meeting read, in one place: Puestos and
 * the unified Personas screen draw the same board from it. `day` is the day the
 * database checks availability against; the caller reads it. Null when the
 * database says «Forbidden» (no access to the meeting's staffing).
 */
export async function loadPositionsBoard(
  access: ApprovedAccess,
  id: string,
  day: string | undefined,
  /** The same `get_meeting_staffing` read when the caller already started it. */
  staffingRead?: PromiseLike<StaffingRead>,
) {
  const { data, error } = await (staffingRead ??
    access.client.rpc("get_meeting_staffing", { p_meeting: id }));
  if (error) {
    if (isDbError(error, "forbidden")) return null;
    throw new Error("No se pudieron consultar los puestos.");
  }
  const view = staffing.parse(data);
  // CRONO-10: everything below that needs only the meeting id goes in one
  // round; the checks keep their original order afterwards.
  const [
    conflictResult,
    blockResult,
    leadResult,
    linkStatus,
    replacementsResult,
    declinedResult,
    leadServiceResult,
  ] = await Promise.all([
    access.client.rpc("get_staffing_conflicts", { p_meeting: id }),
    access.client.rpc("get_block_staffing", { p_meeting: id }),
    // E17 T11: Responsable de participación por equipo. Si la lectura falla, la
    // pantalla sigue sin esa parte (no bloquea nada).
    access.client.rpc("participation_leads", { p_meeting: id }),
    // E18 T10: respuestas de disponibilidad del día que no se vincularon.
    access.client.rpc("availability_link_status", { p_meeting: id }),
    // E18 T8: pedidos de reemplazo de la reunión (la política de lectura filtra).
    access.client
      .from("live_replacements")
      .select(
        "id,team_id,position_id,assignment_id,original_person_id,status,reason,proposed_person_id,manual,requested_at",
      )
      .eq("meeting_id", id)
      .in("status", ["needed", "proposed", "accepted"])
      .order("requested_at"),
    // Every «No puedo» to a post of this meeting, also the ones already covered
    // by somebody else (the read policy filters by team).
    access.client
      .from("assignments")
      .select(
        "person_id,responded_at,meeting_required_positions!inner(team_id),assignment_events(event,at)",
      )
      .eq("meeting_id", id)
      .eq("status", "unavailable"),
    // «¿Vos también vas a servir?». An addition: if it fails nobody is asked
    // and nobody is hidden.
    access.client.rpc("meeting_lead_service", { p_meeting: id }),
  ]);
  if (conflictResult.error)
    throw new Error("No se pudieron verificar los choques de horario.");
  const overlaps = conflicts.parse(conflictResult.data);
  if (blockResult.error)
    throw new Error("No se pudieron consultar los responsables.");
  const blockPeople = blockStaffing.parse(blockResult.data);
  const leadByTeam = new Map(
    (Array.isArray(leadResult.data)
      ? (leadResult.data as ParticipationLead[])
      : []
    ).map((l) => [l.teamId, l]),
  );
  const unlinkedAvailability = Array.isArray(linkStatus.data)
    ? Number(
        (linkStatus.data[0] as { pending?: number } | undefined)?.pending ?? 0,
      )
    : 0;
  const replacements = (replacementsResult.data ?? []) as LiveReplacement[];
  const staffNames = new Map(
    view.teams.flatMap((t) => t.people.map((x) => [x.id, x.name] as const)),
  );
  const leadService = Array.isArray(leadServiceResult.data)
    ? (leadServiceResult.data as LeadService[])
    : [];
  // «Sí» is for the meeting's own day: it says nothing about another date (the
  // copy preview reads the source meeting for the new one).
  const serving = (teamId: string) =>
    leadService
      .filter((l) => l.team_id === teamId && l.serves && l.day === day)
      .map((l) => l.person_id);
  // A Responsable who only organizes this meeting is not offered to be picked.
  // Their own row says so: «Carla (vos)».
  const teamPeople = (team: { id: string; people: Person[] }): Person[] =>
    team.people.flatMap((p) => {
      const lead = leadService.find(
        (l) => l.team_id === team.id && l.person_id === p.id,
      );
      if (lead?.serves === false) return [];
      return lead?.ask ? { ...p, name: `${p.name} (vos)` } : p;
    });
  const positionLabel = new Map(
    view.teams.flatMap((t) =>
      t.positions.map((x) => [x.id, `${x.role} ${x.index}`] as const),
    ),
  );
  // The assignment sheet, everything per team: who said «puedo», «no puedo» or
  // not sure, who offered the day («Ofrecer días») and when each person last
  // served. Only whoever may ask the team reads the answers. `asked` stays null
  // when they cannot be read, so the sheet never claims that nobody was asked.
  const canByTeam = new Map<string, Set<string>>();
  const offeredByTeam = new Map<string, Set<string>>();
  // Teams whose answers the database was asked for and returned.
  const answeredTeams = new Set<string>();
  // A reading that broke (not a «Forbidden»): the sheet says so and retries.
  const uncheckedTeams = new Set<string>(
    declinedResult.error ? view.teams.map((t) => t.id) : [],
  );
  // Who said «No puedo» to a post of this meeting and holds no other one. As
  // every answer, it counts only in the team it was given to.
  const holding = new Set(
    view.teams
      .flatMap((t) => t.positions)
      .flatMap((p) =>
        p.assignment && p.assignment.status !== "unavailable"
          ? [p.assignment.personId]
          : [],
      ),
  );
  const declined = ((declinedResult.data ?? []) as unknown as DeclinedPost[])
    .filter((row) => saidNoTo(row) && !holding.has(row.person_id))
    .map((row) => ({
      teamId: row.meeting_required_positions.team_id,
      personId: row.person_id,
    }));
  const askedByTeam = new Map<string, boolean | null>();
  const cannotByTeam = new Map<string, Set<string>>();
  const unsureByTeam = new Map<string, Set<string>>();
  const servedByTeam = new Map<string, ReturnType<typeof servedSummary>>();
  // Who is known to have no account, with their function. The answers of the day
  // carry it for the people asked; on a published meeting `unreachable_people`
  // adds everybody else (without a function) and names the blocked accounts.
  const noAccountByTeam = new Map<string, Map<string, string | null>>();
  // Six months is enough to tell who has not served lately, and bounds the read.
  const since = day
    ? new Date(Date.parse(day) - 183 * 86_400_000).toISOString().slice(0, 10)
    : "";
  // A «puedo» only confirms when the published date is that same day.
  const meetingRead = day
    ? Promise.resolve(
        access.client
          .from("meetings")
          .select("date,start_local_time,status")
          .eq("id", id)
          .maybeSingle(),
      )
    : null;
  // One read for every team, from the meetings of those months: asked from
  // `assignments`, the database checked who may see every assignment ever made
  // before looking at its date.
  const servedRead =
    day && view.teams.length
      ? readAll(
          // Same rows the person already reads (assign or confirm).
          () =>
            access.client
              .from("meetings")
              .select(
                "id,date,assignments!inner(person_id,meeting_required_positions!inner(team_id))",
              )
              .in(
                "assignments.meeting_required_positions.team_id",
                view.teams.map((t) => t.id),
              )
              .eq("assignments.status", "confirmed")
              .is("assignments.replaced_by_id", null)
              .gte("date", since)
              .lt("date", day),
          ["id"],
        )
      : null;
  const [away, , published, unreachable, served] = await Promise.all([
    day
      ? access.client
          .from("person_unavailability")
          .select("person_id,starts_on,ends_on")
          .lte("starts_on", day)
          .gte("ends_on", day)
      : { data: [], error: null },
    day
      ? Promise.all(
          view.teams.map(async (t) => {
            const [r, o] = await Promise.all([
              access.client.rpc("team_availability", {
                p_team: t.id,
                p_dates: [day],
              }),
              access.client.rpc("team_offered_days", { p_team: t.id }),
            ]);
            const broke = (read: {
              error?: { code?: string; message: string } | null;
            }) => Boolean(read.error) && !isDbError(read.error, "forbidden");
            const answers = Array.isArray(r.data)
              ? (r.data as {
                  person_id: string;
                  answer: string;
                  has_account?: boolean;
                  role_name?: string | null;
                }[])
              : null;
            noAccountByTeam.set(
              t.id,
              new Map(
                (answers ?? [])
                  .filter((x) => x.has_account === false)
                  .map((x) => [x.person_id, x.role_name ?? null]),
              ),
            );
            // Either reading broken leaves the groups unproven.
            const unchecked = broke(r) || broke(o);
            if (unchecked) uncheckedTeams.add(t.id);
            if (answers) answeredTeams.add(t.id);
            askedByTeam.set(
              t.id,
              answers && !unchecked ? answers.length > 0 : null,
            );
            const said = (answer: string) =>
              new Set(
                (answers ?? [])
                  .filter((x) => x.answer === answer)
                  .map((x) => x.person_id),
              );
            canByTeam.set(t.id, said("can"));
            cannotByTeam.set(t.id, said("cannot"));
            unsureByTeam.set(t.id, said("unsure"));
            if (answers && Array.isArray(o.data))
              offeredByTeam.set(
                t.id,
                new Set(
                  (o.data as { person_id: string; day: string }[])
                    .filter((x) => x.day === day)
                    .map((x) => x.person_id),
                ),
              );
          }),
        )
      : null,
    meetingRead,
    // Blocked accounts are never offered. Failing leaves what the answers of
    // the day already say.
    readAll(
      () => access.client.rpc("unreachable_people", { p_org: access.orgId }),
      ["person_id"],
    ),
    servedRead,
  ]);
  if (day && served?.data) {
    const rows = (served.data as unknown as ServedMeeting[]).flatMap(
      ({ assignments, ...meetings }) =>
        assignments.map((post) => ({ ...post, meetings })),
    );
    for (const t of view.teams)
      servedByTeam.set(
        t.id,
        servedSummary(
          rows.filter((x) => x.meeting_required_positions.team_id === t.id),
          day,
        ),
      );
  }
  const unreachableRows = Array.isArray(unreachable?.data)
    ? (unreachable.data as { person_id: string; reason: string }[])
    : [];
  const reasonOf = new Map(
    unreachableRows.map((row) => [row.person_id, row.reason]),
  );
  const reachable = (p: Person) => reasonOf.get(p.id) !== "blocked";
  if (away.error) throw new Error("No se pudo consultar la disponibilidad.");
  const unavailable = day
    ? unavailableOn(away.data ?? [], day)
    : new Set<string>();
  const meetingRow = published?.data as {
    date?: string;
    start_local_time?: string;
    status?: string;
  } | null;
  // Only a published meeting notifies, so only then is «no account» told.
  const notifies = meetingRow?.status === "published";
  const publishedDate = meetingRow?.date;
  const sameDay = publishedDate ? publishedDate === day : undefined;
  // The database only returns answers from today on.
  const pastDay = Boolean(day && day < new Date().toISOString().slice(0, 10));
  const teamFacts = (teamId: string) => ({
    canSaid: new Set([...(canByTeam.get(teamId) ?? []), ...serving(teamId)]),
    offered: offeredByTeam.get(teamId) ?? new Set<string>(),
    cannot: new Set([
      ...(cannotByTeam.get(teamId) ?? []),
      ...declined
        .filter((row) => row.teamId === teamId)
        .map((row) => row.personId),
    ]).difference(new Set(serving(teamId))),
    unsure: (unsureByTeam.get(teamId) ?? new Set<string>()).difference(
      new Set(serving(teamId)),
    ),
    away: unavailable,
  });
  let unscopedPeople: { id: string; name: string }[] = [];
  if (blockPeople.some((a) => a.teamId === null)) {
    const people = await readAll(
      () =>
        access.client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", access.orgId)
          .eq("active", true)
          .order("first_name"),
      ["id"],
    );
    if (people.error)
      throw new Error("No se pudieron consultar las personas autorizadas.");
    unscopedPeople = (people.data ?? [])
      .map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}` }))
      .filter(reachable);
  }
  const coverage = coverageProgress(
    view.teams.flatMap((team): MatrixRow[] =>
      team.positions.map((p) => ({
        meetingId: id,
        teamId: team.id,
        teamName: team.name,
        roleId: p.id,
        roleName: p.role,
        priority: p.priority,
        status: p.assignment?.status ?? null,
      })),
    ),
  );
  // Coverage counts required posts only. When there are none but activity
  // leaders still wait for an answer, say it so both read as one picture.
  const pendingLeaders = blockPeople.filter((a) => isWaiting(a.status)).length;
  const listFacts = (teamId: string) => {
    const otherRoles = new Map<string, string[]>();
    for (const post of view.teams.flatMap((t) => t.positions)) {
      const holder = post.assignment;
      if (!holder || holder.status === "unavailable") continue;
      otherRoles.set(holder.personId, [
        ...(otherRoles.get(holder.personId) ?? []),
        post.role,
      ]);
    }
    return {
      ...teamFacts(teamId),
      asked: askedByTeam.get(teamId) ?? false,
      otherRoles,
      lastServed: servedByTeam.get(teamId)?.lastServed ?? new Map(),
      recent: servedByTeam.get(teamId)?.recent,
    };
  };
  return {
    view,
    overlaps,
    blockPeople,
    leadByTeam,
    unlinkedAvailability,
    replacements,
    staffNames,
    positionLabel,
    unavailable,
    unscopedPeople,
    coverage,
    pendingLeaders,
    teamPeople,
    /** The caller's own question for a team; undefined when it is not asked. */
    ownService: (teamId: string) =>
      leadService.find((l) => l.team_id === teamId && l.ask),
    /** The assignment sheet of one post: the team without its current holder. */
    assignGroups: (teamId: string, positionId: string) => {
      const team = view.teams.find((t) => t.id === teamId);
      if (!team) return [];
      const position = team.positions.find((p) => p.id === positionId);
      const otherRoles = new Map<string, string[]>();
      for (const other of view.teams.flatMap((t) => t.positions)) {
        const holder = other.assignment;
        if (other.id === positionId || !holder) continue;
        if (holder.status === "unavailable") continue;
        otherRoles.set(holder.personId, [
          ...(otherRoles.get(holder.personId) ?? []),
          other.role,
        ]);
      }
      return assignList(
        teamPeople(team).filter(
          (p) => p.id !== position?.assignment?.personId && reachable(p),
        ),
        {
          ...teamFacts(teamId),
          asked: askedByTeam.get(teamId) ?? false,
          answersRead: answeredTeams.has(teamId) && !pastDay,
          sameDay,
          otherRoles,
          lastServed: servedByTeam.get(teamId)?.lastServed ?? new Map(),
          recent: servedByTeam.get(teamId)?.recent,
        },
      );
    },
    /** People of a team known to have no account, with their function. */
    withoutAccount: (teamId: string) => {
      const known = new Map<string, string | null>(noAccountByTeam.get(teamId));
      for (const p of view.teams.find((t) => t.id === teamId)?.people ?? [])
        if (notifies && reasonOf.get(p.id) === "none" && !known.has(p.id))
          known.set(p.id, null);
      return known;
    },
    /** Suspended or deleted account: a notice would reach nobody. */
    accountBlocked: (personId: string) => reasonOf.get(personId) === "blocked",
    /** The list of an activity's «Responsables», per team. */
    pickerTeams: () =>
      view.teams.map((t) => ({
        id: t.id,
        unchecked: uncheckedTeams.has(t.id),
        groups: assignList(teamPeople(t), listFacts(t.id)),
      })),
    /** True only when the reading worked and nobody was asked for the day. */
    nobodyAsked: (teamId: string) => askedByTeam.get(teamId) === false,
    /** True when who can that day could not be read: offer to retry. */
    unchecked: (teamId: string) => uncheckedTeams.has(teamId),
    day,
    /** What is known of one person of a team for `day`. */
    availability: (personId: string, teamId: string) =>
      availabilityOf(personId, teamFacts(teamId)),
    /** «10:00», or undefined when the meeting could not be read. */
    startTime: meetingRow?.start_local_time?.slice(0, 5),
    /** A person of one team in a `<select>`; without a team nothing is known. */
    personLabel: (
      p: { id: string; name: string },
      teamId: string | null,
    ): string => {
      const state = availabilityOf(p.id, teamFacts(teamId ?? ""));
      const note = {
        away: "no disponible ese día",
        cannot: "dijo que no puede",
        can: "disponible",
        offered: "ofreció este día",
        unsure: null,
        none: null,
      }[state];
      return note ? `${p.name} · ${note}` : p.name;
    },
  };
}
export type PositionsBoard = NonNullable<
  Awaited<ReturnType<typeof loadPositionsBoard>>
>;
