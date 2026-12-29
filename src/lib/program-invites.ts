import type { NavContext } from "./nav";

// What the Responsable de Programa may invite from Personas. This only chooses
// what to show: private.user_may_invite decides again when the invitation is
// created, claimed and managed.
export type ProgramInviteTeam = {
  id: string;
  name: string;
  active: boolean;
  area_key: string | null;
  program_managed: boolean;
};
export type AccessOption = { value: string; label: string };

/** Only the Responsable de Programa sees the option (Administración has its own screen). */
export const canInviteProgramAccess = (
  ctx: Pick<NavContext, "programLevel"> | null | undefined,
) => ctx?.programLevel === "responsible";

/** What is not asked to a team: Pastor, and who leads a team Coordinación runs. */
export function accessOptions(teams: ProgramInviteTeam[]): AccessOption[] {
  return [
    { value: "pastor", label: "Pastor" },
    // Programa names a Responsable only in its own teams, never a base one.
    ...teams
      .filter((t) => t.active && t.program_managed && t.area_key === null)
      .map((t) => ({
        value: `responsible:${t.id}`,
        label: `Responsable de ${t.name}`,
      })),
  ];
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses the «access» field into the arguments of invite_person_access. */
export function parseAccess(value: unknown): {
  special: "consulta" | null;
  levels: { team: string; level: "collaborator" | "responsible" }[];
} | null {
  if (value === "pastor") return { special: "consulta", levels: [] };
  const [level, team, extra] = String(value ?? "").split(":");
  if (extra !== undefined || !team || !uuid.test(team)) return null;
  if (level !== "collaborator" && level !== "responsible") return null;
  return { special: null, levels: [{ team, level }] };
}
