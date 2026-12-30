import "server-only";
import { isDbError } from "@/lib/db-errors";
import { cache } from "react";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { rehearsalLabel } from "@/lib/rehearsal";
import { markReach, type SendableTeam } from "@/lib/team-reach";

// Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): el
// ensayo dejó de tener pantalla propia; estas lecturas son lo que la reunión
// necesita para mostrarlo y para invitar equipos desde «Personas». Toda la
// regla vive en la base (`owner_team_id`, `private.rehearsal_ok`,
// `can_edit_rehearsal`); acá solo se lee lo que ya está permitido.

export type RehearsalInfo = {
  /** Nombre del equipo dueño: la etiqueta «Reunión · <equipo>». */
  teamName: string;
  label: string;
  /** El Responsable de ese equipo (o Administración): edita e invita. */
  manages: boolean;
  closed: boolean;
};

const uuid = z.uuid();
const teamRow = z.object({ name: z.string() });

/**
 * Null when the meeting is not a rehearsal (no owner team) or the person cannot
 * read it. A failed read is not «no es un ensayo»: it throws so the screen can
 * say it could not load instead of showing a common meeting.
 */
export const loadRehearsalInfo = cache(
  async (meetingId: string): Promise<RehearsalInfo | null> => {
    if (!uuid.safeParse(meetingId).success) return null;
    const access = await requireAccess();
    if (access.state !== "approved") return null;
    const meeting = await access.client
      .from("meetings")
      .select("owner_team_id,status")
      .eq("id", meetingId)
      .eq("org_id", access.orgId)
      .maybeSingle();
    if (meeting.error) throw new Error("No se pudo consultar el ensayo.");
    const owner = (meeting.data as { owner_team_id: string | null } | null)
      ?.owner_team_id;
    if (!owner) return null;
    const [team, canEdit] = await Promise.all([
      access.client
        .from("teams")
        .select("name")
        .eq("id", owner)
        .eq("org_id", access.orgId)
        .maybeSingle(),
      access.client.rpc("can_edit_rehearsal", { p_meeting: meetingId }),
    ]);
    if (team.error)
      throw new Error("No se pudo consultar el equipo del ensayo.");
    const name = teamRow.safeParse(team.data);
    const teamName = name.success ? name.data.name : "su equipo";
    return {
      teamName,
      label: rehearsalLabel(teamName),
      // A failed permission read fails closed: it never grants the editor.
      manages: !canEdit.error && canEdit.data === true,
      closed: ["finished", "cancelled"].includes(
        (meeting.data as { status: string }).status,
      ),
    };
  },
);

const invitationRow = z.object({
  invitation_id: uuid,
  team_id: uuid,
  team_name: z.string(),
  status: z.string(),
  responded_by_name: z.string().nullable(),
  previous_date: z.string().nullish(),
});
export type RehearsalInvitation = {
  id: string;
  teamId: string;
  teamName: string;
  status: string;
  respondedByName: string | null;
  // Accepted for another day: the answer for the new one is still missing.
  askedAgain: boolean;
};

/**
 * Las invitaciones de un ensayo. Null when the caller may not see the panel
 * («Forbidden» is the database saying «no es tuyo», not a failure). Un fallo
 * real se propaga para que «Personas» no muestre la sección vacía.
 */
export const loadRehearsalInvitations = cache(
  async (
    meetingId: string,
  ): Promise<{
    invitations: RehearsalInvitation[];
    teams: SendableTeam[];
    ownerTeamName: string;
  } | null> => {
    const info = await loadRehearsalInfo(meetingId);
    if (!info) return null;
    const access = await requireAccess();
    if (access.state !== "approved") return null;
    const [rows, teams] = await Promise.all([
      access.client.rpc("rehearsal_invitations_for", {
        p_meeting: meetingId,
      }),
      // Held as a value: «not yours» below comes before a failed team list.
      loadActiveTeams().catch(() => null),
    ]);
    if (rows.error) {
      if (isDbError(rows.error, "forbidden")) return null;
      throw new Error("No se pudieron consultar las invitaciones.");
    }
    if (!teams) throw new Error("No se pudieron consultar los equipos.");
    const parsed = z.array(invitationRow).safeParse(rows.data ?? []);
    if (!parsed.success)
      throw new Error("No se pudieron leer las invitaciones del ensayo.");
    return {
      ownerTeamName: info.teamName,
      invitations: parsed.data.map((row) => ({
        id: row.invitation_id,
        teamId: row.team_id,
        teamName: row.team_name,
        status: row.status,
        respondedByName: row.responded_by_name,
        askedAgain: Boolean(row.previous_date),
      })),
      teams,
    };
  },
);

/**
 * Los equipos que la persona responde: únicos equipos de los que puede crear o
 * editar un ensayo. Es la misma fuente que usaba `/ensayos/nuevo`
 * (`area_roles.level='responsible'` de la sesión).
 */
export const loadMyResponsibleTeams = cache(async () => {
  const access = await requireAccess();
  if (access.state !== "approved") return [];
  const mine = await access.client
    .from("area_roles")
    .select("team_id,teams(name)")
    .eq("user_id", access.user.id)
    .eq("level", "responsible");
  if (mine.error) throw new Error("No se pudieron consultar tus equipos.");
  const rows = (
    (mine.data ?? []) as unknown as {
      team_id: string;
      teams: { name: string } | { name: string }[] | null;
    }[]
  ).map((row) => ({
    id: row.team_id,
    name:
      (Array.isArray(row.teams) ? row.teams[0]?.name : row.teams?.name) ??
      "Equipo",
  }));
  // Una fila válida que además sea única: el mismo equipo no se repite.
  const unique = new Map<string, string>();
  for (const team of rows)
    if (!unique.has(team.id)) unique.set(team.id, team.name);
  return [...unique].map(([id, name]) => ({ id, name }));
});

// Teams a team meeting can invite: every active one of the church, not only the
// ones the person leads. Those nobody would answer from come marked.
export async function loadActiveTeams(): Promise<SendableTeam[]> {
  const access = await requireAccess();
  if (access.state !== "approved") return [];
  const teams = access.client
    .from("teams")
    .select("id,name")
    .eq("org_id", access.orgId)
    .eq("active", true)
    .order("name")
    .then(({ data, error }) => {
      if (error) throw new Error("No se pudieron consultar los equipos.");
      return (data ?? []).map((t) => ({
        id: String(t.id),
        name: String(t.name),
      }));
    });
  return markReach(access.client, access.orgId, teams, "invitations");
}
