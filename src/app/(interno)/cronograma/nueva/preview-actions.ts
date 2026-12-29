"use server";
import { z } from "zod";
import type { CreationPreview } from "@/lib/creation-preview";
import { requireAccess } from "@/lib/auth";
import { editorContext, loadSnapshot } from "@/lib/editor/server";
import { exampleDefinition } from "@/lib/editor/example-template";
import { loadPositionsBoard } from "@/lib/staffing/board";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const request = z.object({
  date,
  copySource: z.union([z.uuid(), z.literal("")]),
  templateId: z.union([z.uuid(), z.literal("")]),
  teamIds: z.array(z.uuid()).max(200),
  structure: z.boolean(),
  responsibles: z.boolean(),
  /** The ready-made example, not kept as a template yet. */
  example: z.boolean().default(false),
});

const definition = z.object({
  blocks: z.array(
    z.object({
      kind: z.string().optional(),
      durationSeconds: z.number().default(0),
    }),
  ),
  requiredPositions: z
    .array(z.object({ teamId: z.uuid(), quantity: z.number().int() }))
    .default([]),
});

function activities(blocks: { kind?: string; durationSeconds: number }[]) {
  return {
    activities: blocks.filter((b) => b.kind !== "header").length,
    minutes: Math.round(blocks.reduce((n, b) => n + b.durationSeconds, 0) / 60),
  };
}

/** Reads only. A failed read says so and never blocks creating. */
export async function creationPreview(
  input: z.input<typeof request>,
): Promise<{ ok: true; preview: CreationPreview } | { ok: false }> {
  const parsed = request.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { copySource, templateId, structure, responsibles, example } =
    parsed.data;
  const chosen = parsed.data.teamIds;
  const empty: CreationPreview = {
    activities: 0,
    minutes: 0,
    posts: 0,
    teamIds: chosen,
    people: 0,
    cannot: 0,
  };
  try {
    const a = await editorContext();
    if (copySource) {
      const access = await requireAccess();
      if (access.state !== "approved") return { ok: false };
      const [snapshot, board, joined] = await Promise.all([
        loadSnapshot(copySource),
        loadPositionsBoard(access, copySource, parsed.data.date),
        a.client
          .from("meeting_teams")
          .select("team_id")
          .eq("meeting_id", copySource),
      ]);
      if (!board || joined.error) return { ok: false };
      const posts = structure
        ? board.view.teams.flatMap((team) =>
            team.positions.map((p) => ({ team: team.id, p })),
          )
        : [];
      // Who the copy would bring, one by one, and whether that day works.
      const held = responsibles ? posts.filter((x) => x.p.assignment) : [];
      const cannot = held.filter(({ team, p }) =>
        ["away", "cannot", "unsure"].includes(
          board.availability(p.assignment!.personId, team),
        ),
      );
      const brought = held.filter((x) => !cannot.includes(x));
      return {
        ok: true,
        preview: {
          ...(structure ? activities(snapshot.blocks) : empty),
          posts: posts.length,
          teamIds: [
            ...new Set([
              ...(joined.data ?? []).map((t) => String(t.team_id)),
              ...posts.map((x) => x.team),
            ]),
          ],
          people: new Set(brought.map((x) => x.p.assignment!.personId)).size,
          cannot: new Set(cannot.map((x) => x.p.assignment!.personId)).size,
        },
      };
    }
    if (!templateId && !example) return { ok: true, preview: empty };
    const template = example
      ? { data: { definition_json: await exampleDefinition(a) }, error: null }
      : await a.client
          .from("meeting_templates")
          .select("definition_json")
          .eq("id", templateId)
          .eq("org_id", a.orgId)
          .maybeSingle();
    const read = definition.safeParse(template.data?.definition_json);
    if (template.error || !read.success) return { ok: false };
    const required = read.data.requiredPositions;
    return {
      ok: true,
      preview: {
        ...empty,
        ...activities(read.data.blocks),
        posts: required.reduce((n, p) => n + p.quantity, 0),
        teamIds: [...new Set([...chosen, ...required.map((p) => p.teamId)])],
      },
    };
  } catch {
    return { ok: false };
  }
}

export type DayMeeting = {
  id: string;
  title: string;
  startTime: string;
  status: string;
};

/** The church meetings already on that day. A failed read asks nothing. */
export async function meetingsOnDay(day: string): Promise<DayMeeting[]> {
  if (!date.safeParse(day).success) return [];
  try {
    const a = await editorContext();
    const { data, error } = await a.client
      .from("meetings")
      .select("id,title,start_local_time,status")
      .eq("org_id", a.orgId)
      .eq("date", day)
      .neq("status", "cancelled")
      .is("owner_team_id", null)
      .is("parent_meeting_id", null)
      .order("start_local_time");
    return error
      ? []
      : (data ?? []).map((m) => ({
          id: String(m.id),
          title: String(m.title),
          startTime: String(m.start_local_time).slice(0, 5),
          status: String(m.status),
        }));
  } catch {
    return [];
  }
}

/**
 * The days with a church meeting in the year after `from`, for the next free
 * date of a copy (decided 17/12/2026). Same reads as `meetingsOnDay`; a failed
 * read answers `null`, which offers nothing.
 */
export async function takenMeetingDates(
  from: string,
): Promise<string[] | null> {
  if (!date.safeParse(from).success) return null;
  const end = new Date(`${from}T12:00:00Z`);
  if (Number.isNaN(end.getTime())) return null;
  end.setUTCDate(end.getUTCDate() + 53 * 7);
  try {
    const a = await editorContext();
    const { data, error } = await a.client
      .from("meetings")
      .select("date")
      .eq("org_id", a.orgId)
      .gte("date", from)
      .lte("date", end.toISOString().slice(0, 10))
      .neq("status", "cancelled")
      .is("owner_team_id", null)
      .is("parent_meeting_id", null)
      .limit(1000);
    return error ? null : (data ?? []).map((m) => String(m.date));
  } catch {
    return null;
  }
}
