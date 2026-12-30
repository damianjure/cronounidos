"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { isDbError } from "@/lib/db-errors";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";
import { teamMembersInput } from "@/lib/directory-input";
import { readAll } from "@/lib/read-all";

const REPEATED = "Ya hay un equipo con ese nombre.";
const teamInput = z.object({
  name: z.string().trim().min(1).max(60),
  roles: z
    .array(z.string().trim().max(100))
    .transform((roles) => roles.filter(Boolean))
    .refine((roles) => roles.length <= 30, "Hasta 30 funciones por vez."),
  saved: z.uuid().optional(),
  /** Whether the sheet goes on to add people. */
  people: z.boolean().default(true),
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
  if (!parsed.success) {
    const roles = parsed.error.issues.find((i) => i.path[0] === "roles");
    return { ok: false, message: roles?.message ?? "Escribí un nombre." };
  }
  const { name, saved } = parsed.data;
  const a = await requireApprovedAccess();
  if (!a) return { ok: false, message: "Tu sesión venció. Ingresá de nuevo." };
  let id = saved;
  if (!id) {
    // The database only refuses the very same spelling.
    const teams = await settle(
      a.client.from("teams").select("name").eq("org_id", a.orgId),
      lost,
    );
    if (teams.error) return { ok: false, message: teamProblem() };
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
  // From here on the team exists: a failure says what is missing, and a retry
  // goes on with it.
  const missing = (what: string): NewTeamResult => {
    revalidate();
    return {
      ok: false,
      message: `El equipo quedó creado. ${what}`,
      saved: id,
    };
  };
  const stored = saved
    ? await settle(
        a.client.from("roles").select("name").eq("team_id", saved),
        lost,
      )
    : { data: [], error: null };
  if (stored.error) return missing("Faltó guardar las funciones.");
  // One of each: the first spelling wins, and what a previous try stored stays.
  const taken = new Set(
    stored.data?.map((role) => normalizeDirectorySearch(role.name)),
  );
  const roles = parsed.data.roles.filter((role) => {
    const key = normalizeDirectorySearch(role);
    return !taken.has(key) && taken.add(key);
  });
  if (roles.length) {
    const { error } = await settle(
      a.client.from("roles").insert(
        roles.map((role) => ({
          org_id: a.orgId,
          team_id: id,
          name: role,
          active: true,
        })),
      ),
      lost,
    );
    if (error) return missing("Faltó guardar las funciones.");
  }
  if (!parsed.data.people) {
    revalidate();
    return { ok: true, team: { id, name }, people: null };
  }
  const [list, people] = await Promise.all([
    settle(
      a.client.rpc("can_edit_team_list", { p_org: a.orgId, p_team: id }),
      lost,
    ),
    settle(
      readAll(
        () =>
          a.client
            .from("people")
            .select("id,first_name,last_name")
            .eq("org_id", a.orgId)
            .eq("active", true)
            .order("first_name"),
        ["id"],
      ),
      lost,
    ),
  ]);
  if (list.error || people.error)
    return missing("Faltó traer la lista de personas.");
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
