"use server";
import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { saveAccessInput } from "@/lib/area-roles";
import { isConfirmed } from "@/lib/confirmed";
import { fichaPath, withFlag } from "@/lib/personas-tabs";
import { permissionRpc } from "@/lib/permission-rpc";

// The «Equipos» block of the ficha: one place for taking part in a team and for
// the account's role in it. No new authority: the database still decides.

const input = z.object({
  personId: z.uuid(),
  // Empty when the person has no account (or the viewer is not Admin).
  userId: z.union([z.uuid(), z.literal("")]).default(""),
  teamId: z.uuid(),
  level: z.enum(["responsible", "collaborator", ""]).default(""),
});
type Input = z.infer<typeof input>;
type Approved = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

function read(form: FormData) {
  const parsed = input.safeParse({
    personId: form.get("personId"),
    userId: form.get("userId") ?? "",
    teamId: form.get("teamId"),
    level: form.get("level") ?? "",
  });
  if (!parsed.success) redirect("/personas?error=datos");
  return parsed.data;
}

// The roles the form was built from: a newer change is refused, not overwritten.
function expectedRoles(form: FormData) {
  try {
    const raw = JSON.parse(String(form.get("expected") ?? ""));
    const parsed = z.record(z.uuid(), z.string()).safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function back(data: Input, flag: string): never {
  revalidatePath("/personas");
  revalidatePath("/cronograma");
  redirect(withFlag(fichaPath(data.personId, data.userId), flag));
}

async function context(data: Input, permission: "list" | "administer") {
  const a = await requireAccess();
  if (a.state !== "approved") back(data, "error=acceso");
  // A team's list is edited by whoever `can_edit_team_list` says (the same rule
  // `add_team_members` and `remove_team_member` apply), not by «asignar».
  const { data: allowed, error } =
    permission === "list"
      ? await a.client.rpc("can_edit_team_list", {
          p_org: a.orgId,
          p_team: data.teamId,
        })
      : await permissionRpc(a.client, "has_permission", {
          p_org: a.orgId,
          p_permission: "administer",
          p_team: null,
        });
  if (error || !allowed) back(data, "error=acceso");
  return a;
}

// Saving access approves a pending account, so a role never goes through here
// unless the account is already approved and belongs to this person.
async function roleTarget(a: Approved, data: Input) {
  const [member, profile, special] = await Promise.all([
    a.client
      .from("memberships")
      .select("status")
      .eq("org_id", a.orgId)
      .eq("user_id", data.userId)
      .maybeSingle(),
    a.client
      .from("profiles")
      .select("person_id")
      .eq("org_id", a.orgId)
      .eq("user_id", data.userId)
      .maybeSingle(),
    a.client
      .from("special_roles")
      .select("role")
      .eq("org_id", a.orgId)
      .eq("user_id", data.userId)
      .maybeSingle(),
  ]);
  if (
    member.error ||
    profile.error ||
    special.error ||
    member.data?.status !== "approved" ||
    profile.data?.person_id !== data.personId
  )
    back(data, "error=ficha");
  return { special: (special.data?.role as string | undefined) ?? null };
}

/** Sets (or, with "", removes) the account's role in one team. Admin only. */
async function writeRole(
  data: Input,
  expected: Record<string, string> | null,
  level: string,
) {
  const a = await context(data, "administer");
  if (!expected || !data.userId) back(data, "error=datos");
  const { special } = await roleTarget(a, data);
  const next: Record<string, string> = { ...expected };
  if (level) next[data.teamId] = level;
  else delete next[data.teamId];
  const areas = saveAccessInput.shape.areas.safeParse(next);
  if (!areas.success) back(data, "error=datos");
  // `special` was read just now and is only carried along: the database refuses
  // the save if Admin was given or removed in between.
  const { error } = await a.client.rpc("save_member_access_guarded", {
    p_org: a.orgId,
    p_user: data.userId,
    p_person: null,
    p_special: special,
    p_areas: areas.data,
    p_pastor: null,
    p_expected: expected,
    p_expected_special: special,
  });
  if (error)
    back(
      data,
      `error=${
        isDbError(error, "tooManyResponsibles")
          ? "limite"
          : isDbError(error, "rolesChanged")
            ? "cambio"
            : "ficha"
      }`,
    );
}

export async function setPersonTeamRole(form: FormData) {
  const data = read(form);
  const expected = expectedRoles(form);
  const current = expected?.[data.teamId] ?? "";
  if (expected && current === data.level) back(data, "ok=sin-cambios");
  // Taking the Responsable role away asks first.
  if (current === "responsible" && !isConfirmed(form))
    back(data, "error=confirmar");
  // An empty level takes the role away and keeps the person in the team.
  await writeRole(data, expected, data.level);
  back(data, "ok=rol");
}

export async function addPersonToTeam(form: FormData) {
  const data = read(form);
  const a = await context(data, "list");
  // The database adds to the list and, with an account, gives member access.
  const { error } = await a.client.rpc("add_team_members", {
    p_org: a.orgId,
    p_team: data.teamId,
    p_people: [data.personId],
  });
  if (error) back(data, "error=guardar");
  // Two writes: if raising the role fails the person stays as a member, which
  // the ficha shows and lets the Admin retry.
  const expected = expectedRoles(form);
  if (data.level === "responsible" && data.userId)
    await writeRole(
      data,
      expected && { [data.teamId]: "collaborator", ...expected },
      data.level,
    );
  back(data, "ok=sumada");
}

export async function removePersonFromTeam(form: FormData) {
  const data = read(form);
  if (!isConfirmed(form)) back(data, "error=confirmar");
  const a = await context(data, "list");
  // One call: the database takes the person off the list and takes the access
  // away, and refuses to remove a Responsable the viewer may not unname.
  const { error } = await a.client.rpc("remove_team_member", {
    p_org: a.orgId,
    p_team: data.teamId,
    p_person: data.personId,
  });
  if (error)
    back(
      data,
      isDbError(error, "responsible") ? "error=responsable" : "error=guardar",
    );
  // A person without account may no longer be visible once out of the team.
  const still = await a.client
    .from("people")
    .select("id")
    .eq("org_id", a.orgId)
    .eq("id", data.personId)
    .maybeSingle();
  if (!still.error && !still.data) {
    revalidatePath("/personas");
    revalidatePath("/cronograma");
    redirect("/personas?view=personas&ok=quitada");
  }
  back(data, "ok=quitada");
}
