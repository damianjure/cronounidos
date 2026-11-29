import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { fetchMyTeamNames } from "@/app/cuenta/my-teams";
import { accountTeamsSummary } from "@/lib/account-teams";

const block = z.object({ revision_id: z.uuid() }).nullable();
const assignmentRows = z.array(
  z.object({
    meeting_id: z.uuid(),
    status: z.enum(["pending", "unsure", "confirmed", "unavailable"]),
    position_id: z.uuid().nullable(),
    anchor: block,
    block_assignment_links: z.array(z.object({ block })),
    meeting: z.object({
      status: z.enum(["published", "finished"]),
      title: z.string(),
      date: z.iso.date(),
      revision: z.object({
        id: z.uuid(),
        title: z.string().nullable(),
        local_date: z.iso.date().nullable(),
        scheduled_start: z.string(),
      }),
    }),
  }),
);

const dateStatusOrder = { pending: 0, unsure: 1, confirmed: 2 };
export type ServiceDate = {
  id: string;
  title: string;
  date: string;
  startsAt: number;
  status: keyof typeof dateStatusOrder;
};

export async function loadServiceDates(
  client: SupabaseClient,
  orgId: string,
  personId: string | null,
  today: string,
) {
  const past = new Map<string, ServiceDate>();
  const upcoming = new Map<string, ServiceDate>();
  if (personId) {
    // Use the caller's RLS and the published revision, never a draft projection.
    // The iCalendar RPC only returns upcoming rows, so it can't supply history.
    const size = 500;
    for (let offset = 0; ; offset += size) {
      const result = await client
        .from("assignments")
        .select(
          `meeting_id,status,position_id,
          anchor:meeting_blocks!assignments_org_id_block_id_fkey(revision_id),
          block_assignment_links(block:meeting_blocks(revision_id)),
          meeting:meetings!inner(status,title,date,
            revision:meeting_revisions!meetings_id_published_revision_id_fkey!inner(id,title,local_date,scheduled_start))`,
        )
        .eq("org_id", orgId)
        .eq("person_id", personId)
        .is("replaced_by_id", null)
        .in("meeting.status", ["published", "finished"])
        .order("id")
        .range(offset, offset + size - 1);
      const parsed = assignmentRows.safeParse(result.data);
      if (result.error || !parsed.success) return null;
      for (const row of parsed.data) {
        const { meeting, status, anchor } = row;
        if (status === "unavailable") continue;
        const { revision } = meeting;
        // A planner can also read draft anchors. Don't count those unless the
        // assignment is linked into the published version. If the historic
        // anchor is invisible, the assignment's own RLS already scopes its read.
        if (
          !row.position_id &&
          anchor &&
          anchor.revision_id !== revision.id &&
          !row.block_assignment_links.some(
            (link) => link.block?.revision_id === revision.id,
          )
        )
          continue;
        const date = revision.local_date ?? meeting.date;
        const isPast =
          date < today || (date === today && meeting.status === "finished");
        if (isPast ? status !== "confirmed" : meeting.status !== "published")
          continue;
        const dates = isPast ? past : upcoming;
        const previous = dates.get(row.meeting_id);
        if (
          previous &&
          dateStatusOrder[previous.status] <= dateStatusOrder[status]
        )
          continue;
        dates.set(row.meeting_id, {
          id: row.meeting_id,
          title: revision.title ?? meeting.title,
          date,
          startsAt: Date.parse(revision.scheduled_start),
          status,
        });
      }
      if (parsed.data.length < size) break;
    }
  }
  const compare = (a: ServiceDate, b: ServiceDate) =>
    a.date.localeCompare(b.date) ||
    a.startsAt - b.startsAt ||
    a.id.localeCompare(b.id);
  const pastDates = [...past.values()].sort((a, b) => compare(b, a));
  return {
    past: pastDates,
    upcoming: [...upcoming.values()].sort(compare),
  };
}

const participationCount = z.number().int().nonnegative();

/**
 * «Veces este año»: reuniones del año en las que la persona participó según el
 * registro de su equipo (RPC security definer). Nunca asignaciones confirmadas,
 * y un fallo no se muestra como 0: devuelve null para «No se pudo cargar».
 */
export async function loadParticipationCount(
  client: SupabaseClient,
  orgId: string,
  today: string,
) {
  const result = await client.rpc("my_participation_count", {
    p_org: orgId,
    p_year: Number(today.slice(0, 4)),
  });
  const parsed = participationCount.safeParse(result.data);
  if (result.error || !parsed.success) return null;
  return parsed.data;
}

const functions = z.array(
  z.object({
    team_id: z.uuid(),
    team_name: z.string(),
    role_name: z.string(),
    is_primary: z.boolean(),
  }),
);

export type ServiceTeam = {
  key: string;
  name: string;
  roles: { name: string; primary: boolean }[];
};

export async function loadServiceTeams(
  client: SupabaseClient,
  personId: string | null,
) {
  const [result, member] = await Promise.all([
    client.rpc("my_team_functions"),
    fetchMyTeamNames(client, personId),
  ]);
  const parsed = functions.safeParse(result.data);
  const failed = !!result.error || !parsed.success;
  const rows = failed ? [] : (parsed.data ?? []);
  const teams = new Map<string, ServiceTeam>();
  for (const row of rows) {
    const team = teams.get(row.team_id) ?? {
      key: row.team_id,
      name: row.team_name,
      roles: [],
    };
    team.roles.push({ name: row.role_name, primary: row.is_primary });
    teams.set(row.team_id, team);
  }
  const { withoutFunction } = accountTeamsSummary({
    withFunction: rows.map((row) => row.team_name),
    member,
  });
  return {
    failed,
    teams: [
      ...teams.values(),
      ...withoutFunction.map((name) => ({ key: name, name, roles: [] })),
    ].sort((a, b) => a.name.localeCompare(b.name, "es")),
  };
}
