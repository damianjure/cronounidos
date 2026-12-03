"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { saveAccessInput } from "@/lib/area-roles";
import { isConfirmed } from "@/lib/confirmed";
import { fichaPath, withFlag } from "@/lib/personas-tabs";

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

async function context(data: Input, permission: "assign" | "administer") {
  const a = await requireAccess();
  if (a.state !== "approved") back(data, "error=acceso");
  const { data: allowed, error } = await a.client.rpc("has_permission", {
    p_org: a.orgId,
    p_permission: permission,
    p_team: permission === "assign" ? data.teamId : null,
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
  const { error } = await a.client.rpc("save_member_access_checked", {
    p_org: a.orgId,
    p_user: data.userId,
    p_person: null,
    p_special: special,
    p_areas: areas.data,
    p_pastor: null,
    p_expected: expected,
  });
  if (error)
    back(
      data,
      `error=${
        error.message.includes("Too many responsibles")
          ? "limite"
          : error.message.includes("Roles changed")
            ? "cambio"
            : "ficha"
      }`,
    );
}

// The account's roles as they are now. Only an Admin can read them (RLS): for
// anyone else the list comes back empty and no role is touched.
async function currentRoles(a: Approved, data: Input) {
  const rows = await a.client
    .from("area_roles")
    .select("team_id,level")
    .eq("org_id", a.orgId)
    .eq("user_id", data.userId);
  if (rows.error) back(data, "error=guardar");
  return Object.fromEntries(
    (rows.data ?? []).map((r) => [r.team_id as string, r.level as string]),
  );
}

async function isSuspended(
  a: Awaited<ReturnType<typeof context>>,
  data: ReturnType<typeof read>,
) {
  const { data: member } = await a.client
    .from("memberships")
    .select("status")
    .eq("org_id", a.orgId)
    .eq("user_id", data.userId)
    .maybeSingle();
  return member?.status === "suspended";
}

export async function setPersonTeamRole(form: FormData) {
  const data = read(form);
  // An empty level takes the role away and keeps the person in the team.
  await writeRole(data, expectedRoles(form), data.level);
  back(data, "ok=ficha");
}

export async function addPersonToTeam(form: FormData) {
  const data = read(form);
  const a = await context(data, "assign");
  // Same rule as the team list (ADM-12): an inactive person is not added.
  const person = await a.client
    .from("people")
    .select("id")
    .eq("org_id", a.orgId)
    .eq("id", data.personId)
    .eq("active", true)
    .maybeSingle();
  if (person.error || !person.data) back(data, "error=datos");
  const { error } = await a.client.from("team_memberships").insert({
    org_id: a.orgId,
    team_id: data.teamId,
    person_id: data.personId,
  });
  if (error) back(data, "error=guardar");
  // Two writes: if the role fails the person stays in the team without one,
  // which the ficha shows and lets the Admin retry.
  if (data.level && data.userId)
    await writeRole(data, expectedRoles(form), data.level);
  back(data, "ok=ficha");
}

export async function removePersonFromTeam(form: FormData) {
  const data = read(form);
  if (!isConfirmed(form)) back(data, "error=confirmar");
  const a = await context(data, "assign");
  // The database only drops the Integrante role. A Responsable would stay as such
  // in a team they left, so an Admin removes that too, and nothing is removed if
  // that second step could not be done. A suspended account takes no role change:
  // it only leaves the team and the ficha keeps showing the role.
  const roles = data.userId ? await currentRoles(a, data) : {};
  const lead =
    roles[data.teamId] === "responsible" && !(await isSuspended(a, data));
  if (lead) await roleTarget(a, data);
  const { error } = await a.client.rpc("remove_team_member", {
    p_org: a.orgId,
    p_team: data.teamId,
    p_person: data.personId,
  });
  if (error) back(data, "error=guardar");
  if (lead) await writeRole(data, roles, "");
  back(data, "ok=ficha");
}
