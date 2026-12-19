// What needs attention in a meeting, with the state it is in and where it gets
// fixed (owner review 08/12/2026). The summary RPC only says «kind + label» and
// caps the list; the tasks come from their own table (read policy of the area)
// so «Vencida» is decided by the real due date, never by the title.
import { z } from "zod";
import { listFilters } from "@/lib/schedule-list";
import type { MeetingSummaryData } from "@/lib/summary-meeting";
import type { ApprovedAccess } from "@/lib/staffing/board";

export type AttentionTask = {
  id: string;
  title: string;
  team_id: string;
  due_date: string | null;
  required: boolean;
  done: boolean;
};
export type MissingLead = { teamId?: string; teamName: string };
export type AttentionRow = {
  key: string;
  /** The state in words: «Vencida», «Por confirmar», «Pendiente»… */
  label: string;
  /** Red for what is overdue or critical, yellow for what waits on someone. */
  tone: "alert" | "pending";
  title: string;
  /** The team, as a muted second line. */
  team?: string;
  href: string;
};

const taskRows = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    team_id: z.string(),
    due_date: z.string().nullable(),
    required: z.boolean(),
    done: z.boolean(),
  }),
);
const teamRows = z.array(z.object({ id: z.string(), name: z.string() }));
const leadRows = z.array(
  z.object({
    teamId: z.string().optional(),
    teamName: z.string(),
    chosen: z.boolean(),
  }),
);

/** «Guitarra · Música · 2 sin asignar» → role, team, how many, which state. */
const POSITION = /^(.+) · (.+) · (?:(\d+) )?(sin asignar|por confirmar)$/;

export const personasHref = (id: string, estado?: string) =>
  `/cronograma/${id}/personas${estado ? `?estado=${estado}` : ""}`;
export const tasksHref = (id: string, team?: string) =>
  `/mi-area?${team ? `area=${team}&` : ""}meeting=${id}`;

export function attentionRows({
  id,
  summary,
  tasks,
  teams,
  leads,
  today,
}: {
  id: string;
  summary: Pick<MeetingSummaryData, "attention">;
  /** Null when the tasks could not be read: the summary's own lines stand in. */
  tasks: AttentionTask[] | null;
  teams: Map<string, string>;
  leads: MissingLead[];
  /** yyyy-mm-dd in Buenos Aires. */
  today: string;
}): AttentionRow[] {
  const rows: AttentionRow[] = [];
  summary.attention.forEach((item, index) => {
    if (item.kind === "task" && tasks) return;
    if (item.kind === "task") {
      rows.push({
        key: `task-${index}`,
        label: "Pendiente",
        tone: "pending",
        title: item.label,
        href: tasksHref(id),
      });
      return;
    }
    const critical = item.kind === "critical";
    const parsed = POSITION.exec(item.label);
    if (!parsed) {
      rows.push({
        key: `position-${index}`,
        label: critical ? "Crítico" : "Requerido",
        tone: critical ? "alert" : "pending",
        title: item.label,
        href: personasHref(id),
      });
      return;
    }
    const [, role, team, many, state] = parsed;
    const vacant = state === "sin asignar";
    rows.push({
      key: `position-${index}`,
      label: vacant ? "Sin asignar" : "Por confirmar",
      tone: vacant && critical ? "alert" : "pending",
      title: many ? `${role} (${many})` : role,
      team,
      href: personasHref(id, vacant ? "vacant" : "pending"),
    });
  });
  const open = (tasks ?? [])
    .filter((t) => t.required && !t.done)
    .map((t) => ({ ...t, overdue: !!t.due_date && t.due_date < today }))
    .sort(
      (a, b) =>
        Number(b.overdue) - Number(a.overdue) ||
        (a.due_date ?? "9").localeCompare(b.due_date ?? "9") ||
        a.title.localeCompare(b.title, "es"),
    );
  for (const t of open)
    rows.push({
      key: `task-${t.id}`,
      label: t.overdue ? "Vencida" : "Pendiente",
      tone: t.overdue ? "alert" : "pending",
      title: t.title,
      team: teams.get(t.team_id),
      href: tasksHref(id, t.team_id),
    });
  for (const lead of leads)
    rows.push({
      key: `lead-${lead.teamId ?? lead.teamName}`,
      label: "Falta quién lidere",
      tone: "pending",
      title: lead.teamName,
      href: `${personasHref(id)}${lead.teamId ? `#equipo-${lead.teamId}` : ""}`,
    });
  return rows;
}

/**
 * Reads what `attentionRows` needs. A read that fails is not an error of the
 * screen: tasks fall back to the summary's own lines, a missing team name is
 * simply not drawn. A Responsable only gets the rows of their teams.
 */
export async function loadAttentionRows(
  access: ApprovedAccess,
  id: string,
  summary: MeetingSummaryData,
  options: { leads?: boolean } = {},
): Promise<AttentionRow[]> {
  const scoped = summary.scope === "team" ? summary.teamIds : undefined;
  const read = async <T>(
    query: () => PromiseLike<{ data: unknown; error: unknown }>,
    schema: z.ZodType<T>,
  ): Promise<T | null> => {
    try {
      const { data, error } = await query();
      return error ? null : schema.parse(data);
    } catch {
      return null;
    }
  };
  const [tasks, teams, leads] = await Promise.all([
    read(
      () =>
        access.client
          .from("area_tasks")
          .select("id,title,team_id,due_date,required,done")
          .eq("meeting_id", id)
          .eq("status", "active"),
      taskRows,
    ),
    read(
      () =>
        access.client
          .from("teams")
          .select("id,name")
          .eq("org_id", access.orgId),
      teamRows,
    ),
    options.leads
      ? read(
          () => access.client.rpc("participation_leads", { p_meeting: id }),
          leadRows,
        )
      : null,
  ]);
  return attentionRows({
    id,
    summary,
    tasks:
      tasks && scoped ? tasks.filter((t) => scoped.includes(t.team_id)) : tasks,
    teams: new Map((teams ?? []).map((t) => [t.id, t.name])),
    leads: (leads ?? [])
      .filter((lead) => !lead.chosen)
      .map(({ teamId, teamName }) => ({ teamId, teamName })),
    today: listFilters({}).today,
  });
}
