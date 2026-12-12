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

export function accessOptions(teams: ProgramInviteTeam[]): AccessOption[] {
  const active = teams.filter((t) => t.active);
  return [
    { value: "pastor", label: "Pastor" },
    ...active.map((t) => ({
      value: `collaborator:${t.id}`,
      label: `Integrante de ${t.area_key === "program" ? "Coordinación" : t.name}`,
    })),
    // Programa names a Responsable only in its own teams, never a base one.
    ...active
      .filter((t) => t.program_managed && t.area_key === null)
      .map((t) => ({
        value: `responsible:${t.id}`,
        label: `Responsable de ${t.name}`,
      })),
  ];
}

/** A team Responsable's panel: Integrante of their own team, nothing else. */
export const teamAccessOptions = (team: {
  id: string;
  name: string;
}): AccessOption[] => [
  { value: `collaborator:${team.id}`, label: `Integrante de ${team.name}` },
];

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
