// «Lo que falta» for whoever builds a meeting (bocetos F and G, 13/12/2026):
// open posts and required tasks, each linked to where it gets fixed. The posts
// are exactly the ones `meetingPending` counts.
import type { z } from "zod";
import { tasksHref, type AttentionTask } from "@/lib/meeting-summary-attention";
import { meetingPending } from "@/lib/staffing/pending";
import { steppedAwayText, type staffing } from "@/lib/staffing/model";

type Staffing = z.infer<typeof staffing>;

export type MissingItem = {
  key: string;
  title: string;
  detail: string;
  critical: boolean;
  href: string;
  /** Set on task lines, so a list never repeats them. */
  task?: { id: string; title: string };
};

/** «Falta para el domingo». */
export function missingHeading(date: string) {
  const day = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
  return `Falta para el ${day}`;
}

export function missingItems({
  meetingId,
  view,
  tasks,
  teams,
  volver,
  today,
}: {
  meetingId: string;
  view: Staffing | null;
  tasks: AttentionTask[];
  teams?: Map<string, string>;
  volver: "inicio" | "reunion";
  today: string;
}): MissingItem[] {
  const names = new Map([
    ...(view?.teams.map((t) => [t.id, t.name] as const) ?? []),
    ...(teams ?? []),
  ]);
  const posts = new Map(
    view?.teams.flatMap((team) =>
      team.positions.map((p) => {
        const repeated = team.positions.some(
          (other) => other.id !== p.id && other.role === p.role,
        );
        return [
          p.id,
          {
            team: team.name,
            role: repeated && p.index > 1 ? `${p.role} ${p.index}` : p.role,
            critical: p.priority === "critical",
            assignment: p.assignment,
          },
        ] as const;
      }),
    ),
  );
  const open = view ? meetingPending(view, meetingId, volver)?.open : undefined;
  const items: MissingItem[] = (open ?? []).map((item) => {
    const post = posts.get(item.id)!;
    const who = post.assignment;
    const vacant = !who || who.status === "unavailable";
    return {
      key: item.id,
      title: `${post.role} ${
        !vacant ? "sin confirmar" : post.critical ? "sin cubrir" : "sin asignar"
      }`,
      detail: !who
        ? post.team
        : who.status === "unavailable"
          ? `${post.team} · ${steppedAwayText(who.personName, who.leftTeam)}`
          : `${post.team} · ${who.personName}`,
      critical: post.critical,
      href: item.href,
    };
  });
  for (const t of tasks) {
    if (!t.required || t.done) continue;
    const team = names.get(t.team_id);
    items.push({
      key: `task-${t.id}`,
      title: t.title,
      detail: [
        team ? `Tarea de ${team}` : "Tarea",
        t.due_date && t.due_date < today ? "vencida" : "",
      ]
        .filter(Boolean)
        .join(" · "),
      critical: false,
      href: `${tasksHref(meetingId, t.team_id)}&volver=${volver}#tarea-${t.id}`,
      task: { id: t.id, title: t.title },
    });
  }
  return items;
}
