import "server-only";
import { z } from "zod";
import type { accessContext } from "@/lib/auth";
import { loadAgenda, MeetingHiddenError } from "@/lib/agenda/server";
import { loadLedDraft } from "@/lib/agenda/led-draft";
import { consultationRevision, programSpan } from "@/lib/agenda/model";
import { faceSummary } from "@/lib/cronograma-header";
import {
  coverageRange,
  matrixRows,
  type MatrixRow,
} from "@/lib/staffing/coverage";
import {
  deskBlocks,
  type DeskMeeting,
  type DeskPosts,
  type StripBlock,
} from "@/lib/meeting-desk";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;

/** The same count as the list and Personas; optional posts show but not count. */
export function deskPosts(rows: MatrixRow[]): DeskPosts {
  const summary = faceSummary([], rows);
  const names = [...new Set(rows.map((row) => row.teamName))].sort((a, b) =>
    a.localeCompare(b, "es", { sensitivity: "base" }),
  );
  return {
    confirmed: summary?.confirmed ?? 0,
    total: summary?.total ?? 0,
    teams: names.map((name) => {
      const counted = summary?.teams.find((team) => team.name === name);
      return {
        name,
        confirmed: counted?.confirmed ?? 0,
        total: counted?.total ?? 0,
        posts: rows
          .filter((row) => row.teamName === name)
          .map((row) => ({
            role: row.roleName,
            status: row.status,
            optional: row.priority === "optional",
          })),
      };
    }),
  };
}

async function readPosts(
  client: Access["client"],
  orgId: string,
  id: string,
  date: string,
): Promise<DeskMeeting["posts"]> {
  const read = await client.rpc("coverage_matrix", {
    p_org: orgId,
    ...coverageRange(date),
  });
  const rows = matrixRows.safeParse(read.data);
  // Never «sin puestos» for a read that failed.
  if (read.error || !rows.success) return "failed";
  return deskPosts(rows.data.filter((row) => row.meetingId === id));
}

/**
 * The chosen meeting, from the readers its own screen uses: what a role cannot
 * read there it does not get here. `null`: not visible to this person.
 */
export async function loadDeskMeeting(
  access: Access,
  id: string,
): Promise<DeskMeeting | null> {
  const agenda = await loadAgenda(id).catch((error: unknown) => {
    if (error instanceof MeetingHiddenError) return null;
    throw error;
  });
  if (!agenda) {
    // A team Responsable reads the draft of a meeting their team serves in.
    const draft = await loadLedDraft(access.client, id);
    return (
      draft && {
        title: draft.title,
        date: draft.date,
        end: programSpan(draft.blocks)?.end ?? null,
        draft: true,
        changes: false,
        canEdit: false,
        whole: false,
        blocks: deskBlocks(draft.blocks),
        posts: null,
      }
    );
  }
  const open = agenda.status === "draft" || agenda.status === "published";
  return {
    title: agenda.title,
    date: agenda.date,
    end: programSpan(agenda.blocks)?.end ?? null,
    draft: agenda.draft,
    changes: !agenda.draft && agenda.hasDraft,
    canEdit: agenda.canEdit,
    whole: Boolean(agenda.wholeMeeting),
    blocks: deskBlocks(agenda.blocks),
    // The list shows the coverage only to whoever plans; so does the panel.
    posts:
      open && agenda.canEdit
        ? await readPosts(access.client, access.orgId, id, agenda.date)
        : null,
  };
}

const one = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? (v[0] ?? null) : v),
    schema.nullable(),
  );
const stripRows = z.array(
  z.object({
    revision_id: z.string(),
    client_key: z.string(),
    name: z.string(),
    duration_seconds: z.number(),
    kind: z.string().nullable().optional(),
    teams: one(z.object({ name: z.string() })),
  }),
);
const stripPeople = z.array(
  z.object({
    blockKey: z.string(),
    people: z.array(z.object({ teamName: z.string().nullable() })),
  }),
);

/**
 * The strips of the listed meetings. Decoration: a meeting whose programme
 * cannot be read is left out, and the list says everything without it.
 */
export async function loadStrips(
  { client, orgId }: Access,
  ids: string[],
): Promise<Record<string, StripBlock[]>> {
  if (!ids.length) return {};
  const meetings = await client
    .from("meetings")
    .select("id,published_revision_id,draft_revision_id")
    .eq("org_id", orgId)
    .in("id", ids);
  if (meetings.error) return {};
  const revisions = new Map<string, string>();
  for (const meeting of meetings.data ?? []) {
    const revision = consultationRevision(meeting);
    if (revision) revisions.set(revision, meeting.id);
  }
  const keys = [...revisions.keys()];
  if (!keys.length) return {};
  const [blocks, people] = await Promise.all([
    client
      .from("meeting_blocks")
      .select("revision_id,client_key,name,duration_seconds,kind,teams(name)")
      .eq("org_id", orgId)
      .in("revision_id", keys)
      .neq("kind", "header")
      .order("sort_order"),
    // An activity takes the color of whoever serves in it, as in the programme.
    Promise.all(
      keys.map((revision) =>
        client.rpc("get_program_people", { p_revision: revision }),
      ),
    ),
  ]);
  const rows = stripRows.safeParse(blocks.data);
  if (blocks.error || !rows.success) return {};
  const strips: Record<string, StripBlock[]> = {};
  keys.forEach((revision, index) => {
    const read = stripPeople.safeParse(people[index].data);
    const teamsOf = new Map(
      (read.success ? read.data : []).map((b) => [b.blockKey, b.people]),
    );
    const own = rows.data.filter(
      (row) => row.revision_id === revision && row.duration_seconds > 0,
    );
    if (!own.length) return;
    strips[revisions.get(revision)!] = own.map((row) => ({
      name: row.name,
      seconds: row.duration_seconds,
      free: row.kind === "free",
      // In the order `loadAgenda` lists them, so both draw the same color.
      teams: [
        ...new Set(
          (teamsOf.get(row.client_key) ?? [])
            .map((person) => person.teamName)
            .concat(row.teams?.name ?? null)
            .filter((name) => name !== null),
        ),
      ],
    }));
  });
  return strips;
}
