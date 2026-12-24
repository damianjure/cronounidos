"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { isDbError } from "@/lib/db-errors";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";
import { teamMembersInput } from "@/lib/directory-input";

const REPEATED = "Ya hay un equipo con ese nombre.";
const teamInput = z.object({
  name: z.string().trim().min(1).max(60),
  roles: z.array(z.string().trim().max(100)).max(30),
  saved: z.uuid().optional(),
});
/** `saved` is the team a previous try left created without its roles. */
type NewTeam = z.input<typeof teamInput>;
type NewTeamResult =
  | {
      ok: true;
      team: { id: string; name: string };
      /** Who can be added; null when this account cannot edit the team's list. */
      people: { id: string; name: string }[] | null;
    }
  | { ok: false; message: string; saved?: string };

const lost = { data: null, error: { code: "", message: "" } };

function teamProblem(error?: { code?: string; message?: string } | null) {
  // 23505 is Postgres' own unique_violation: it is not in DB_ERRORS.
  if (error?.code === "23505") return REPEATED;
  if (isDbError(error, "invalidName"))
    return "Ese nombre está reservado. Elegí otro.";
  if (isDbError(error, "forbidden"))
    return "No tenés permiso para este cambio.";
  return "No se pudo crear el equipo. Reintentá.";
}

/** A new team with its roles. The database decides who may do each part. */
export async function createTeam(input: NewTeam): Promise<NewTeamResult> {
  const parsed = teamInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Escribí un nombre." };
  const { name, saved } = parsed.data;
  const a = await requireApprovedAccess();
  if (!a) return { ok: false, message: "Volvé a ingresar." };
  let id = saved;
  if (!id) {
    // The database only refuses the very same spelling.
    const teams = await settle(
      a.client.from("teams").select("name").eq("org_id", a.orgId),
      lost,
    );
    const wanted = normalizeDirectorySearch(name);
    if (teams.data?.some((t) => normalizeDirectorySearch(t.name) === wanted))
      return { ok: false, message: REPEATED };
    let created: { data: unknown; error: typeof lost.error | null } =
      await settle(
        a.client.rpc("create_team", { p_org: a.orgId, p_name: name }),
        lost,
      );
    // create_team is for Admin and the Responsable de Programa; whoever has
    // «edit_roles» for the whole organization creates it under the table's rule.
    if (isDbError(created.error, "forbidden")) {
      const row = await settle(
        a.client
          .from("teams")
          .insert({ org_id: a.orgId, name, active: true })
          .select("id")
          .single(),
        lost,
      );
      created = { data: row.data?.id, error: row.error };
    }
    const made = z.uuid().safeParse(created.data);
    if (created.error || !made.success)
      return { ok: false, message: teamProblem(created.error) };
    id = made.data;
  }
  const roles = new Map(
    parsed.data.roles
      .filter(Boolean)
      .map((role) => [normalizeDirectorySearch(role), role] as const)
      .reverse(),
  );
  if (roles.size) {
    const stored = await settle(
      a.client.from("roles").insert(
        [...roles.values()]
          .reverse()
          .map((role) => ({
            org_id: a.orgId,
            team_id: id,
            name: role,
            active: true,
          })),
      ),
      lost,
    );
    // All or nothing: repeated on a retry means the first try did save them.
    if (stored.error && !(saved && stored.error.code === "23505")) {
      revalidate();
      return {
        ok: false,
        message: "El equipo quedó creado. Faltó guardar los roles.",
        saved: id,
      };
    }
  }
  const [list, people] = await Promise.all([
    settle(
      a.client.rpc("can_edit_team_list", { p_org: a.orgId, p_team: id }),
      lost,
    ),
    settle(
      a.client
        .from("people")
        .select("id,first_name,last_name")
        .eq("org_id", a.orgId)
        .eq("active", true)
        .order("first_name"),
      lost,
    ),
  ]);
  revalidate();
  return {
    ok: true,
    team: { id, name },
    people:
      list.data && people.data?.length
        ? people.data.map((p) => ({
            id: p.id,
            name: `${p.first_name} ${p.last_name}`,
          }))
        : null,
  };
}

/** Adds the chosen people in one statement: all of them or none. */
export async function joinTeam(input: {
  team: string;
  people: string[];
}): Promise<boolean> {
  const parsed = teamMembersInput.safeParse({
    teamId: input.team,
    personIds: input.people,
  });
  if (!parsed.success) return false;
  const a = await requireApprovedAccess();
  if (!a) return false;
  const { error } = await settle(
    a.client.rpc("add_team_members", {
      p_org: a.orgId,
      p_team: parsed.data.teamId,
      p_people: parsed.data.personIds,
    }),
    lost,
  );
  if (error) return false;
  revalidate();
  return true;
}

function revalidate() {
  for (const path of ["/personas", "/mi-area/equipo", "/cronograma"])
    revalidatePath(path);
}
