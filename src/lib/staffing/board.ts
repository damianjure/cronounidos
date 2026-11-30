import type { requireAccess } from "@/lib/auth";
import { unavailableOn } from "@/lib/availability/model";
import { isWaiting } from "@/lib/confirmations/model";
import { coverageProgress, type MatrixRow } from "./coverage";
import { blockStaffing, conflicts, staffing } from "./model";

export type ApprovedAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;
export type ParticipationLead = {
  teamId: string;
  personId: string | null;
  personName: string | null;
  chosen: boolean;
  canSet: boolean;
  candidates: { id: string; name: string }[];
};
export type LiveReplacement = {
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
) {
  const { data, error } = await access.client.rpc("get_meeting_staffing", {
    p_meeting: id,
  });
  if (error) {
    if (error.message.includes("Forbidden")) return null;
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
  ]);
  if (conflictResult.error)
    throw new Error("No se pudieron verificar los solapamientos.");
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
  const positionLabel = new Map(
    view.teams.flatMap((t) =>
      t.positions.map((x) => [x.id, `${x.role} ${x.index}`] as const),
    ),
  );
  // V2 · etapa 4: quienes dijeron «puedo» para esta fecha van primero. Solo lo
  // ve quien puede consultar al equipo; si la lectura falla, queda el orden de
  // siempre.
  const canSaid = new Set<string>();
  // Quienes ofrecieron ese día por adelantado («Ofrecer días») van junto a los
  // que dijeron «puedo»; también es una lectura opcional del equipo.
  const offered = new Set<string>();
  const [away] = await Promise.all([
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
            if (Array.isArray(r.data))
              for (const x of r.data as { person_id: string; answer: string }[])
                if (x.answer === "can") canSaid.add(x.person_id);
            if (Array.isArray(o.data))
              for (const x of o.data as { person_id: string; day: string }[])
                if (x.day === day) offered.add(x.person_id);
          }),
        )
      : null,
  ]);
  if (away.error) throw new Error("No se pudo consultar la disponibilidad.");
  const unavailable = day
    ? unavailableOn(away.data ?? [], day)
    : new Set<string>();
  let unscopedPeople: { id: string; name: string }[] = [];
  if (blockPeople.some((a) => a.teamId === null)) {
    const people = await access.client
      .from("people")
      .select("id,first_name,last_name")
      .eq("org_id", access.orgId)
      .eq("active", true)
      .order("first_name");
    if (people.error)
      throw new Error("No se pudieron consultar las personas autorizadas.");
    unscopedPeople = (people.data ?? []).map((p) => ({
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
    }));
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
  const rank = (personId: string) =>
    unavailable.has(personId)
      ? 2
      : canSaid.has(personId) || offered.has(personId)
        ? 0
        : 1;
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
    canSaid,
    offered,
    unscopedPeople,
    coverage,
    pendingLeaders,
    /** People who said «puedo» first, the unavailable ones last. */
    byAvailability: <T extends { id: string }>(people: T[]) =>
      [...people].sort((a, b) => rank(a.id) - rank(b.id)),
    personLabel: (p: { id: string; name: string }) =>
      unavailable.has(p.id)
        ? `${p.name} · no disponible ese día`
        : offered.has(p.id)
          ? `${p.name} · ofreció este día`
          : canSaid.has(p.id)
            ? `${p.name} · disponible`
            : p.name,
  };
}
export type PositionsBoard = NonNullable<
  Awaited<ReturnType<typeof loadPositionsBoard>>
>;
