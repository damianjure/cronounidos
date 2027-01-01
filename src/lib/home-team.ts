import { z } from "zod";
import type { MatrixRow } from "@/lib/staffing/coverage";

/** Who stepped down from the team's posts (rpc team_stepped_down). */
export const steppedDownRows = z.array(
  z.object({
    personName: z.string(),
    roleName: z.string(),
    // Taken out of the team, not their own answer.
    leftTeam: z.boolean().optional(),
  }),
);
export type SteppedDown = z.infer<typeof steppedDownRows>;

/**
 * «Ana Ficticia se bajó de Bajo» / «Se bajaron: Ana F. (Bajo), Beto G. (Voz 2)»;
 * who was taken out of the team reads «dejó el equipo (Bajo)»; null with nobody.
 */
export function steppedDownLine(list: SteppedDown) {
  if (list.length === 0) return null;
  if (list.length === 1)
    return list[0].leftTeam
      ? `${list[0].personName} dejó el equipo (${list[0].roleName})`
      : `${list[0].personName} se bajó de ${list[0].roleName}`;
  const shown = list
    .slice(0, 3)
    .map(
      (s) =>
        `${s.personName} (${s.roleName}${s.leftTeam ? ", dejó el equipo" : ""})`,
    )
    .join(", ");
  const rest = list.length - 3;
  return `Se bajaron: ${shown}${rest > 0 ? ` y ${rest} más` : ""}`;
}

/**
 * How a team stands for one meeting, from the coverage matrix: required posts
 * confirmed out of required posts, and the names of the ones still missing.
 * `null` when the team has no required post in that meeting.
 */
export function teamStaffing(
  rows: MatrixRow[],
  teamId: string,
  meetingId: string,
) {
  const required = rows.filter(
    (r) =>
      r.teamId === teamId &&
      r.meetingId === meetingId &&
      r.priority !== "optional",
  );
  if (required.length === 0) return null;
  const roles = (match: (status: MatrixRow["status"]) => boolean) =>
    required.filter((r) => match(r.status)).map((r) => r.roleName);
  const missing = roles((status) => status !== "confirmed");
  return {
    confirmed: required.length - missing.length,
    total: required.length,
    missing,
    // A post whose person said no has nobody either.
    vacant: roles((status) => status === null || status === "unavailable"),
    waiting: roles((status) => status === "pending" || status === "unsure"),
  };
}

/**
 * The meeting the team card is about, among the upcoming ones in date order
 * (`meetings`, the nearest ones, and then `later`): the first with a required
 * post that has nobody, which is what the Responsable can solve; without one,
 * the first of the nearest that waits for an answer; and with nothing missing,
 * the next meeting. `null` when that one has no required post of the team.
 */
export function nextTeamStaffing(
  rows: MatrixRow[],
  teamId: string,
  meetings: { id: string }[],
  later: { id: string }[] = [],
) {
  const first = (
    among: { id: string }[],
    lacks: (s: NonNullable<ReturnType<typeof teamStaffing>>) => boolean,
  ) => {
    for (const meeting of among) {
      const staffing = teamStaffing(rows, teamId, meeting.id);
      if (staffing && lacks(staffing))
        return { meetingId: meeting.id, staffing };
    }
    return null;
  };
  const found =
    first([...meetings, ...later], (s) => s.vacant.length > 0) ??
    first(meetings, (s) => s.missing.length > 0);
  if (found) return found;
  const next = meetings[0];
  if (!next) return null;
  const staffing = teamStaffing(rows, teamId, next.id);
  return staffing ? { meetingId: next.id, staffing } : null;
}

/**
 * The team has a post with nobody in a meeting before the draft that asks for
 * people: the nearest one is solved first. Dates are ISO days.
 */
export function vacancySooner(
  staffing: { vacant: string[] } | null,
  meetingDate: string | undefined,
  draftDate: string | undefined,
) {
  return (
    !!staffing?.vacant.length &&
    !!meetingDate &&
    !!draftDate &&
    meetingDate < draftDate
  );
}

/** «Bajo y Voz 2»; at most three names. */
function nameList(all: string[]) {
  const names = all.slice(0, 3);
  const rest = all.length - names.length;
  return rest > 0
    ? `${names.join(", ")} y ${rest} más`
    : names.length > 1
      ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`
      : names[0];
}

/** «Faltan Bajo y Voz 2» / «Falta Bajo»; lists at most three names. */
export function missingLine(missing: string[]) {
  if (missing.length === 0) return "Puestos cubiertos";
  return `${missing.length === 1 ? "Falta" : "Faltan"} ${nameList(missing)}`;
}

/** «Sin nadie: Bajo · Sin responder: Voz 1 y Voz 2» (owner, 31/12/2026). */
export function openPostsLine({
  vacant,
  waiting,
}: {
  vacant: string[];
  waiting: string[];
}) {
  const parts = [
    vacant.length > 0 && `Sin nadie: ${nameList(vacant)}`,
    waiting.length > 0 && `Sin responder: ${nameList(waiting)}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Puestos cubiertos";
}
