import { z } from "zod";
import type { ApprovedAccess } from "@/lib/staffing/board";

/**
 * Plan 6.1 (DECISIONS 25/11/2026, «Formaciones del Responsable y «Equipo
 * listo»»): en «Mi equipo» el Responsable guarda formaciones con nombre y
 * personas con su función, y puede «Consultar a esta formación». La consulta no
 * asigna: a cada persona le llega la consulta de disponibilidad de siempre, con
 * su función marcada, y quien dice «puedo» queda asignado por ese camino.
 */
export const MAX_FORMATION_NAME = 60;
export const MAX_FORMATION_MEMBERS = 40;

export const formationMemberSchema = z.object({
  personId: z.uuid(),
  name: z.string(),
  roleId: z.uuid(),
  roleName: z.string(),
});
export type FormationMember = z.infer<typeof formationMemberSchema>;

export const teamFormationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  members: z.array(formationMemberSchema),
});
export type TeamFormation = z.infer<typeof teamFormationSchema>;

/** `canKeep` falso = la persona gestiona el equipo pero no es su Responsable. */
export const teamFormationsRead = z.object({
  canKeep: z.boolean(),
  formations: z.array(teamFormationSchema),
});
export type TeamFormationsRead = z.infer<typeof teamFormationsRead>;

/** Una persona del equipo con las funciones que tiene en él. */
export type FormationCandidate = {
  id: string;
  name: string;
  roles: { id: string; name: string; primary: boolean }[];
};

const askableRow = z.object({
  person_id: z.uuid(),
  name: z.string(),
  role_id: z.uuid().nullish(),
  role_name: z.string().nullish(),
  is_primary: z.boolean(),
});

/** `team_askable_people` agrupado por persona: la misma lista que la consulta. */
export function formationCandidates(rows: unknown): FormationCandidate[] {
  const parsed = z.array(askableRow).safeParse(rows);
  if (!parsed.success) return [];
  const byPerson = new Map<string, FormationCandidate>();
  for (const row of parsed.data) {
    const entry = byPerson.get(row.person_id) ?? {
      id: row.person_id,
      name: row.name,
      roles: [],
    };
    if (row.role_id && row.role_name)
      entry.roles.push({
        id: row.role_id,
        name: row.role_name,
        primary: row.is_primary,
      });
    byPerson.set(row.person_id, entry);
  }
  return [...byPerson.values()];
}

/**
 * Lo que manda el formulario de la formación: `<persona>` marcada y su función
 * en `fn-<persona>`. Una función que no sea de la persona no entra: se usa su
 * principal, que es el valor que el selector muestra por defecto.
 */
export function formationMembers(
  candidates: FormationCandidate[],
  get: (name: string) => unknown,
) {
  const members: { personId: string; roleId: string }[] = [];
  for (const person of candidates) {
    if (!get(`miembro-${person.id}`)) continue;
    const chosen = z.uuid().safeParse(get(`fn-${person.id}`));
    const role =
      (chosen.success
        ? person.roles.find((r) => r.id === chosen.data)
        : undefined) ??
      person.roles.find((r) => r.primary) ??
      person.roles[0];
    if (!role) continue;
    members.push({ personId: person.id, roleId: role.id });
  }
  return members;
}

/** Nombre de la formación: recortado, de 1 a 60 letras. */
export const formationName = z.string().trim().min(1).max(MAX_FORMATION_NAME);

/** Las formaciones del equipo y si quien mira puede guardarlas (es su Responsable). */
export async function loadTeamFormations(
  access: ApprovedAccess,
  teamId: string,
): Promise<TeamFormationsRead | null> {
  const { data, error } = await access.client.rpc("list_team_formations", {
    p_team: teamId,
  });
  if (error) return null;
  const parsed = teamFormationsRead.safeParse(data);
  return parsed.success ? parsed.data : null;
}

/** Las personas del equipo con sus funciones, para armar la formación. */
export async function loadFormationCandidates(
  access: ApprovedAccess,
  teamId: string,
) {
  const { data, error } = await access.client.rpc("team_askable_people", {
    p_team: teamId,
  });
  return error ? [] : formationCandidates(data);
}
