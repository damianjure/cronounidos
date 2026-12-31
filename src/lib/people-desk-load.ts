import "server-only";
import type { accessContext } from "@/lib/auth";
import {
  contactLinks,
  lastServedByPerson,
  ownDates,
  personDates,
  type DatedMeeting,
  type LastServed,
  type PersonPanel,
} from "@/lib/people-desk";
import { loadServiceDates } from "@/lib/mi-servicio";
import { permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";
import { loadServed } from "@/lib/staffing/served";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;
type Membership = { team_id: string; person_id: string };

/**
 * The teams whose assignments this reader may see because they staff them, and
 * the reader's own person, whose assignments they always see.
 */
async function readableTeams({ client, orgId, user }: Access) {
  const may = async (team: string | null) => {
    const { data, error } = await permissionRpc(client, "has_permission", {
      p_org: orgId,
      p_permission: "assign",
      p_team: team,
    });
    if (error) throw new Error("permission");
    return Boolean(data);
  };
  const [teams, everywhere, own] = await Promise.all([
    client.from("teams").select("id").eq("org_id", orgId),
    may(null),
    client
      .from("profiles")
      .select("person_id")
      .eq("org_id", orgId)
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  if (teams.error || own.error) throw new Error("teams");
  const ids = (teams.data ?? []).map((team) => team.id as string);
  const allowed = everywhere
    ? ids
    : (
        await Promise.all(ids.map(async (id) => ((await may(id)) ? id : null)))
      ).filter((id) => id !== null);
  return {
    teams: new Set(allowed),
    self: (own.data?.person_id ?? null) as string | null,
  };
}

/**
 * The reader's own dates. They cannot be read from the posts, which RLS hides
 * from a plain member, so they come from the same read as «Mi servicio».
 */
async function readOwnDates({ client, orgId }: Access, day: string) {
  const own = await loadServiceDates(client, orgId, day);
  return own ? ownDates(own, day) : "failed";
}

/**
 * What only the computer's list shows.
 * `last`: «Última vez», only for whom the reader can see assignments of; null
 * means of nobody, so the column is not drawn.
 * `partial`: whose date may miss teams this reader does not staff.
 * `counts`: people per team, only for the teams the reader reads in full, by the
 * same rule as «Equipos»: of the others only a few rows arrive.
 */
export async function loadPeopleList(access: Access, day: string) {
  const [readable, members, teamRows] = await Promise.all([
    readableTeams(access),
    readAll(
      () =>
        access.client
          .from("team_memberships")
          .select("id,team_id,person_id")
          .eq("org_id", access.orgId),
      ["id"],
    ),
    access.client.from("teams").select("id,active").eq("org_id", access.orgId),
  ]);
  if (members.error || teamRows.error) throw new Error("members");
  const rows = (members.data ?? []) as unknown as Membership[];
  const ownTeams = new Set(
    rows.filter((r) => r.person_id === readable.self).map((r) => r.team_id),
  );
  const counts = await teamCounts(
    access,
    (teamRows.data ?? []) as { id: string; active: boolean }[],
    rows,
    ownTeams,
  );
  const { self } = readable;
  const persons = new Set(
    rows
      .filter((row) => readable.teams.has(row.team_id))
      .map((row) => row.person_id),
  );
  if (self) persons.delete(self);
  if (!persons.size && !self) return { last: null, partial: [], counts };
  const [served, own] = await Promise.all([
    loadServed(access.client, [...readable.teams], day),
    self ? readOwnDates(access, day) : null,
  ]);
  if (!served) throw new Error("served");
  const last: LastServed = lastServedByPerson(served, [...persons]);
  if (self && own) last[self] = own === "failed" ? own : own.last;
  const partial = [...persons].filter((id) =>
    rows.some((r) => r.person_id === id && !readable.teams.has(r.team_id)),
  );
  return { last, partial, counts };
}

async function teamCounts(
  { client, orgId }: Access,
  teams: { id: string; active: boolean }[],
  rows: Membership[],
  ownTeams: Set<string>,
) {
  const reads = async (team: string | null) => {
    const { data, error } = await permissionRpc(client, "has_permission", {
      p_org: orgId,
      p_permission: "read_people",
      p_team: team,
    });
    // A failed read is not a «no»: the figure would vanish without a word.
    if (error) throw new Error("permission");
    return data === true;
  };
  const everywhere = await reads(null);
  const counted = await Promise.all(
    teams.map(async ({ id, active }) =>
      everywhere || (active && ownTeams.has(id)) || (await reads(id))
        ? ([id, rows.filter((r) => r.team_id === id).length] as const)
        : null,
    ),
  );
  return Object.fromEntries(counted.filter((c) => c !== null));
}

async function readDates(
  access: Access,
  personId: string,
  day: string,
): Promise<PersonPanel["dates"]> {
  const [readable, members] = await Promise.all([
    readableTeams(access),
    access.client
      .from("team_memberships")
      .select("team_id")
      .eq("org_id", access.orgId)
      .eq("person_id", personId),
  ]);
  if (readable.self === personId) return readOwnDates(access, day);
  if (members.error) return "failed";
  const own = (members.data ?? []).map((row) => row.team_id as string);
  if (!own.some((team) => readable.teams.has(team))) return null;
  const teams = [...readable.teams];
  // The same six months as `loadServed`, so list and panel agree.
  const since = new Date(Date.parse(day) - 183 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const read = await readAll(
    () =>
      access.client
        .from("meetings")
        .select(
          "id,date,title,status,assignments!inner(status,meeting_required_positions!inner(team_id))",
        )
        .eq("org_id", access.orgId)
        .eq("assignments.person_id", personId)
        .in("assignments.meeting_required_positions.team_id", teams)
        .is("assignments.replaced_by_id", null)
        .gte("date", since),
    ["id"],
  );
  if (read.error || !read.data) return "failed";
  return {
    ...personDates(read.data as unknown as DatedMeeting[], day),
    partial: own.some((team) => !readable.teams.has(team)),
  };
}

/**
 * The chosen person, with the reads their ficha already makes with this user's
 * client. Null: not visible to this reader.
 */
export async function loadPersonPanel(
  access: Access,
  personId: string,
  day: string,
): Promise<PersonPanel | null> {
  const { client, orgId } = access;
  const [view, admin] = await Promise.all([
    client.rpc("can_view_people", { p_org: orgId }),
    permissionRpc(client, "has_permission", {
      p_org: orgId,
      p_permission: "administer",
      p_team: null,
    }),
  ]);
  if (view.error || admin.error) throw new Error("permission");
  if (!view.data && !admin.data) return null;
  const person = await client
    .from("people")
    .select("id")
    .eq("org_id", orgId)
    .eq("id", personId)
    .maybeSingle();
  if (person.error) throw new Error("person");
  if (!person.data) return null;
  const [contact, dates] = await Promise.all([
    client
      .from("person_contacts")
      .select("email,phone")
      .eq("org_id", orgId)
      .eq("person_id", personId)
      .maybeSingle(),
    readDates(access, personId, day).catch(() => "failed" as const),
  ]);
  return {
    contact: contact.error
      ? "failed"
      : contactLinks(contact.data?.phone ?? null, contact.data?.email ?? null),
    dates,
  };
}
