"use server";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import {
  addPeopleSchema,
  addRows,
  type AddableTeam,
  type AddPeople,
} from "@/lib/add-person";
import { z } from "zod";

/**
 * What «Agregar persona» shows for one team. The database decides whom this
 * account may see and add (team_add_people); null means it could not be read.
 */
export async function loadAddPeople(
  team: Pick<AddableTeam, "id" | "mode" | "invite">,
): Promise<AddPeople | null> {
  const id = z.uuid().safeParse(team?.id);
  if (!id.success) return null;
  const a = await requireApprovedAccess();
  if (!a) return null;
  const lost = { data: null, error: true };
  const [people, roles] = await Promise.all([
    settle(
      a.client.rpc("team_add_people", { p_org: a.orgId, p_team: id.data }),
      lost,
    ),
    settle(
      a.client
        .from("roles")
        .select("id,team_id,name")
        .eq("org_id", a.orgId)
        .eq("active", true)
        .or(`team_id.is.null,team_id.eq.${id.data}`)
        .order("name"),
      lost,
    ),
  ]);
  const parsed = addPeopleSchema.safeParse(people.data);
  if (people.error || !parsed.success) return null;
  return {
    // The mode only chooses the button: every write is checked again.
    rows: addRows(
      {
        mode: team.mode === "ask" ? "ask" : "direct",
        invite: team.invite === true,
      },
      parsed.data,
    ),
    roles: ((roles.data ?? []) as { id: string; name: string }[]).map((r) => ({
      id: r.id,
      name: r.name,
    })),
  };
}
