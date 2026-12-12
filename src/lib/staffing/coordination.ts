import type { ApprovedAccess, PositionsBoard } from "./board";

const PREFIX = "Responsable · ";

export type TeamCoordination = {
  responsible: string | null;
  canAsk: boolean;
};

/**
 * For whoever plans the meeting: which teams someone else leads, and who. A
 * team maps to null when it has no Responsable. Teams the viewer leads are left
 * out, and the map is empty when either reading fails, so the screen never
 * claims something it could not check.
 */
export async function loadCoordination(
  access: ApprovedAccess,
  view: PositionsBoard["view"],
) {
  const none = new Map<string, TeamCoordination>();
  const [references, own, sender] = await Promise.all([
    access.client.rpc("directory_team_references", { p_org: access.orgId }),
    access.client
      .from("area_roles")
      .select("team_id")
      .eq("user_id", access.user.id)
      .eq("level", "responsible"),
    // Refuses whoever may not send a «Pedido», as the requests screen relies on.
    access.client.rpc("pastor_recipients", { p_org: access.orgId }),
  ]);
  if (!Array.isArray(references.data) || own.error) return none;
  const mine = new Set((own.data ?? []).map((r) => r.team_id as string));
  const leads = references.data as { person_id: string; label: string }[];
  return new Map(
    view.teams
      .filter((team) => !mine.has(team.id))
      .map((team) => {
        const ids = new Set(
          leads
            .filter((l) => l.label === `${PREFIX}${team.name}`)
            .map((l) => l.person_id),
        );
        const names = team.people.filter((p) => ids.has(p.id));
        return [
          team.id,
          {
            responsible: ids.size
              ? names.map((p) => p.name).join(" y ") || "otra persona"
              : null,
            canAsk: !sender.error,
          },
        ];
      }),
  );
}
