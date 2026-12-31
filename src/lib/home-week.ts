import type { ApprovedAccess } from "@/lib/action-guards";
import { faceSummary } from "@/lib/cronograma-header";
import { loadStrips } from "@/lib/meeting-desk-load";
import type { StripBlock } from "@/lib/meeting-desk";
import { argentinaDate } from "@/lib/schedule-list";
import { coverageRanges, matrixRows } from "@/lib/staffing/coverage";
import { addDays, weekDays } from "@/lib/home-days";

export type WeekMeeting = {
  id: string;
  title: string;
  date: string;
  time: string;
  /** «5 de 12 confirmados», «Borrador»; null when it cannot be read. */
  state: string | null;
  strip: StripBlock[];
};
export type HomeWeek = { week: WeekMeeting[]; later: WeekMeeting[] };

const LATER = 3;

function stateOf(
  status: string,
  summary: ReturnType<typeof faceSummary> | undefined,
) {
  if (status === "draft") return "Borrador";
  if (summary === undefined) return null;
  if (summary === null) return "Sin puestos";
  if (summary.unavailable > 0)
    return `${summary.unavailable} no ${summary.unavailable === 1 ? "puede" : "pueden"}`;
  return `${summary.confirmed} de ${summary.total} confirmados`;
}

/**
 * The next seven days of Inicio on a computer and the three meetings after
 * them. `null`: the list could not be read, never an empty week.
 */
export async function loadHomeWeek(
  access: ApprovedAccess,
  now = new Date(),
): Promise<HomeWeek | null> {
  const today = argentinaDate(now);
  const last = weekDays(today).at(-1)!;
  const list = (from: string, to: string | null, limit: number) => {
    const query = access.client
      .from("meeting_list")
      .select("id,title,date,start_local_time,status")
      .eq("org_id", access.orgId)
      .in("status", ["draft", "published"])
      .gte("date", from);
    return (to ? query.lte("date", to) : query)
      .order("date")
      .order("start_local_time")
      .order("id")
      .limit(limit);
  };
  const [week, later] = await Promise.all([
    list(today, last, 20),
    list(addDays(last, 1), null, LATER),
  ]);
  if (week.error || later.error) return null;
  const rows = [...(week.data ?? []), ...(later.data ?? [])];
  const [strips, coverage] = await Promise.all([
    loadStrips(
      access,
      rows.map((row) => row.id),
    ),
    Promise.all(
      coverageRanges(rows.map((row) => row.date).sort()).map((range) =>
        access.client.rpc("coverage_matrix", { p_org: access.orgId, ...range }),
      ),
    ),
  ]);
  const read = coverage.map((r) =>
    matrixRows.safeParse(r.error ? null : r.data),
  );
  // A failed or refused read leaves the count out, never «Sin puestos».
  const posts = read.every((r) => r.success)
    ? read.flatMap((r) => r.data ?? [])
    : null;
  const shown = rows.map((row) => ({
    id: row.id,
    title: row.title,
    date: row.date,
    time: String(row.start_local_time).slice(0, 5),
    state: stateOf(
      row.status,
      posts
        ? faceSummary(
            [],
            posts.filter((post) => post.meetingId === row.id),
          )
        : undefined,
    ),
    strip: strips[row.id] ?? [],
  }));
  return {
    week: shown.filter((row) => row.date <= last),
    later: shown.filter((row) => row.date > last),
  };
}
