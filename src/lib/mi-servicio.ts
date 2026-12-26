import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { fetchMyTeamNames } from "@/app/cuenta/my-teams";
import { accountTeamsSummary } from "@/lib/account-teams";

const serviceRows = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    date: z.iso.date(),
    startsAt: z.string(),
    finished: z.boolean(),
    status: z.enum(["pending", "unsure", "confirmed", "unavailable"]),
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
  today: string,
) {
  // The database says which turns are in the published program: a member cannot
  // read the links that keep one given by activity in a later version.
  const result = await client.rpc("my_service_dates", { p_org: orgId });
  const parsed = serviceRows.safeParse(result.data);
  if (result.error || !parsed.success) return null;
  const past = new Map<string, ServiceDate>();
  const upcoming = new Map<string, ServiceDate>();
  for (const { id, title, date, startsAt, finished, status } of parsed.data) {
    if (status === "unavailable") continue;
    const isPast = date < today || (date === today && finished);
    if (isPast ? status !== "confirmed" : finished) continue;
    const dates = isPast ? past : upcoming;
    const previous = dates.get(id);
    if (previous && dateStatusOrder[previous.status] <= dateStatusOrder[status])
      continue;
    dates.set(id, { id, title, date, startsAt: Date.parse(startsAt), status });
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
