import "server-only";
import { z } from "zod";
import type { accessContext } from "@/lib/auth";
import { loadAgenda, MeetingHiddenError } from "@/lib/agenda/server";
import { loadLedDraft } from "@/lib/agenda/led-draft";
import { consultationRevision, programSpan } from "@/lib/agenda/model";
import { faceSummary } from "@/lib/cronograma-header";
import { listFilters } from "@/lib/schedule-list";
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

const confirmations = z.object({
  assignments: z.array(
    z.object({
      personName: z.string(),
      teamName: z.string().nullable(),
      roleName: z.string().nullable(),
      activity: z.string().nullable(),
      status: z.string(),
    }),
  ),
});
type PostPerson = z.infer<typeof confirmations>["assignments"][number];

/** The same count as the list and Personas; optional posts show but not count. */
export function deskPosts(
  rows: MatrixRow[],
  people: PostPerson[] = [],
): DeskPosts {
  const key = (team: string | null, role: string | null, status: unknown) =>
    JSON.stringify([team, role, status]);
  // The coverage has no names. Posts of one role and state are alike, so any
  // order is right, but only when there are as many people as posts.
  const holders = new Map<string, string[]>();
  for (const p of people) {
    if (p.activity !== "Puesto de la reunión") continue;
    const at = key(p.teamName, p.roleName, p.status);
    holders.set(at, [...(holders.get(at) ?? []), p.personName]);
  }
  const personOf = (row: MatrixRow) => {
    const same = rows.filter(
      (r) =>
        r.teamName === row.teamName &&
        r.roleName === row.roleName &&
        r.status === row.status,
    );
    const names = holders.get(key(row.teamName, row.roleName, row.status));
    if (names?.length !== same.length) return null;
    const name = names[same.indexOf(row)];
    // What the database says when the reader may not see who it is.
    return name === "Persona asignada" ? null : name;
  };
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
            person: personOf(row),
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
  const [read, answers] = await Promise.all([
    client.rpc("coverage_matrix", { p_org: orgId, ...coverageRange(date) }),
    // Refused with nobody assigned: the posts then show without names.
    client.rpc("get_meeting_confirmations", { p_meeting: id }),
  ]);
  const rows = matrixRows.safeParse(read.data);
  // Never «sin puestos» for a read that failed.
  if (read.error || !rows.success) return "failed";
  const people = confirmations.safeParse(answers.data);
  return deskPosts(
    rows.data.filter((row) => row.meetingId === id),
    people.success ? people.data.assignments : [],
  );
}

const one = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? (v[0] ?? null) : v),
    schema.nullable(),
  );
const taskRows = z.array(
  z.object({ title: z.string(), teams: one(z.object({ name: z.string() })) }),
);

/** The same tasks the meeting's Resumen calls «Vencida». */
async function readOverdue(
  client: Access["client"],
  id: string,
): Promise<DeskMeeting["overdue"]> {
  const { data, error } = await client
    .from("area_tasks")
    .select("title,teams(name)")
    .eq("meeting_id", id)
    .eq("status", "active")
    .eq("required", true)
    .eq("done", false)
    .lt("due_date", listFilters({}).today)
    .order("due_date");
  const rows = taskRows.safeParse(data);
  if (error || !rows.success) return null;
  return rows.data.map((t) => ({
    title: t.title,
    team: t.teams?.name ?? null,
  }));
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
        overdue: [],
      }
    );
  }
  // The list shows the coverage only to whoever plans; so does the panel.
  const plans =
    agenda.canEdit &&
    (agenda.status === "draft" || agenda.status === "published");
  const [posts, overdue] = await Promise.all([
    plans ? readPosts(access.client, access.orgId, id, agenda.date) : null,
    plans ? readOverdue(access.client, id) : [],
  ]);
  return {
    title: agenda.title,
    date: agenda.date,
    end: programSpan(agenda.blocks)?.end ?? null,
    draft: agenda.draft,
    changes: !agenda.draft && agenda.hasDraft,
    canEdit: agenda.canEdit,
    whole: Boolean(agenda.wholeMeeting),
    blocks: deskBlocks(agenda.blocks),
    posts,
    overdue,
  };
}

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
