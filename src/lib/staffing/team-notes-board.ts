import { z } from "zod";
import { teamResponsiblesSchema } from "@/components/editor/team-responsibles";
import { fieldDefinition } from "@/lib/editor/model";
import type { ApprovedAccess } from "./board";
import { permissionRpc } from "@/lib/permission-rpc";
import { isDbError } from "@/lib/db-errors";

const teamNotesSnapshot = z.object({
  meetingId: z.uuid(),
  version: z.number().int().positive(),
  // H47 (28/11/2026): el integrante del equipo lee en consulta. Se cierra por
  // defecto para que un snapshot viejo no muestre formularios de escritura.
  canEdit: z.boolean().default(false),
  title: z.string(),
  blocks: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      notes: z.string(),
      fieldSchema: z.array(fieldDefinition),
      customFields: z.record(
        z.string(),
        z.union([z.string(), z.number(), z.boolean(), z.null()]),
      ),
      resources: z.array(
        z.object({
          id: z.uuid(),
          title: z.string(),
          url: z.string().nullable(),
        }),
      ),
    }),
  ),
});

/**
 * One team's content in a meeting: notes, fields, links and, for who may edit
 * it, assign and read people, the responsibles. Null when the scoped read does not answer
 * for this team (the same «no encontrada» the team page gave); a failed read
 * of anything else throws.
 */
export async function loadTeamNotes(
  access: ApprovedAccess,
  id: string,
  teamId: string,
) {
  const { data, error } = await access.client.rpc("get_team_block_notes", {
    p_meeting: id,
    p_team: teamId,
  });
  const parsed = teamNotesSnapshot.safeParse(data);
  if (error || !parsed.success) return null;
  const snapshot = parsed.data;
  // The scoped RPC authorizes this team before we read its display name.
  const [team, permissions] = await Promise.all([
    access.client.from("teams").select("name").eq("id", teamId).maybeSingle(),
    Promise.all(
      ["assign", "read_people"].map((permission) =>
        permissionRpc(access.client, "has_permission", {
          p_org: access.orgId,
          p_permission: permission,
          p_team: teamId,
        }),
      ),
    ),
  ]);
  if (team.error) throw new Error("No se pudo consultar el nombre del equipo.");
  if (!team.data) return null;
  if (permissions.some((result) => result.error))
    throw new Error("No se pudieron verificar los permisos de asignación.");
  let responsibles = null;
  // Assigning is not editing: a member who may assign only reads this content,
  // and the database keeps the responsibles for who edits it.
  if (snapshot.canEdit && permissions.every((result) => result.data)) {
    const result = await access.client.rpc("get_team_block_responsibles", {
      p_meeting: id,
      p_team: teamId,
    });
    // It also asks for «read_content» on the team: a refusal is an answer.
    if (isDbError(result.error, "forbidden"))
      return { snapshot, teamName: team.data.name as string, responsibles };
    if (result.error)
      throw new Error("No se pudieron cargar las asignaciones del equipo.");
    responsibles = teamResponsiblesSchema.parse(result.data);
    if (responsibles.version !== snapshot.version)
      throw new Error(
        "La reunión cambió mientras se cargaba. Volvé a abrirla.",
      );
  }
  return { snapshot, teamName: team.data.name as string, responsibles };
}
export type TeamNotes = NonNullable<Awaited<ReturnType<typeof loadTeamNotes>>>;
