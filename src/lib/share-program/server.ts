import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { agendaSongs, programSongRows } from "@/lib/agenda/songs";
import { publicLineSchema } from "@/lib/editor/public-agenda";
import type { PublishedProgram, ShareProgramState } from "./model";
import { permissionRpc } from "@/lib/permission-rpc";
const one = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? (v[0] ?? null) : v),
    schema.nullable(),
  );
const name = z.object({ first_name: z.string(), last_name: z.string() });
const fullName = (p: z.infer<typeof name>) => `${p.first_name} ${p.last_name}`;
const revisionRow = z.object({
  id: z.string(),
  revision: z.number(),
  title: z.string().nullable(),
  scheduled_start: z.string(),
  timezone: z.string(),
  local_date: z.string().nullable(),
  published_at: z.string(),
  meeting_type_id: z.string().nullable(),
  public_lines: z.array(publicLineSchema).default([]),
});
const blockRows = z.array(
  z.object({
    client_key: z.string(),
    name: z.string(),
    duration_seconds: z.number(),
    kind: z.string().optional(),
    visibility: z.enum(["public", "internal"]),
    public_name: z.string().nullish(),
    block_guests: z
      .array(
        z.object({
          name: z.string(),
          role: z.string(),
          sort_order: z.number(),
        }),
      )
      .default([]),
    // COMP-8: the people of the version as it was published, not the live ones.
    published_block_people: z
      .array(
        z.object({
          sort_order: z.number(),
          person_name: z.string(),
          role_name: z.string().nullable(),
        }),
      )
      .default([]),
    block_subactivities: z.array(
      z.object({
        title: z.string(),
        offset_seconds: z.number(),
        duration_seconds: z.number(),
        people: one(name),
      }),
    ),
    block_songs: z.array(
      z.object({
        sort_order: z.number(),
        songs: one(z.object({ title: z.string() })),
      }),
    ),
  }),
);

// A45: Admin and Producción generate either PDF, and so does the Responsable of
// an area (owner decision, 04/11/2026). Checked in the database
// (`can_share_program`: the editor permission, or leading some team).
async function canShareProgram(
  client: {
    rpc: (
      fn: string,
      args: object,
    ) => PromiseLike<{ data: unknown; error: unknown }>;
  },
  orgId: string,
) {
  const { data, error } = await permissionRpc(client, "can_share_program", {
    p_org: orgId,
  });
  if (error) throw new Error("No se pudo comprobar el permiso para compartir.");
  return data === true;
}

// Reads the published revision only (A47), with the user's own client so RLS
// still filters every relation. The select names no notes, block details,
// indications, contacts or feedback: they never reach the page.
export async function loadShareProgram(id: string): Promise<ShareProgramState> {
  const a = await requireAccess();
  if (a.state !== "approved") notFound();
  if (!(await canShareProgram(a.client, a.orgId))) notFound();
  const meeting = await a.client
    .from("meetings")
    .select("id,title,status,published_revision_id,draft_revision_id")
    .eq("org_id", a.orgId)
    .eq("id", id)
    .maybeSingle();
  if (meeting.error) throw new Error("No se pudo consultar la reunión.");
  if (!meeting.data) notFound();
  const m = meeting.data;
  if (m.status === "cancelled") return { kind: "cancelled", title: m.title };
  if (!m.published_revision_id) return { kind: "unpublished", title: m.title };
  const [revision, blocks, org, songRead] = await Promise.all([
    a.client
      .from("meeting_revisions")
      .select(
        "id,revision,title,scheduled_start,timezone,local_date,published_at,meeting_type_id,public_lines",
      )
      .eq("org_id", a.orgId)
      .eq("meeting_id", id)
      .eq("id", m.published_revision_id)
      .not("published_at", "is", null)
      .maybeSingle(),
    a.client
      .from("meeting_blocks")
      .select(
        `client_key,name,duration_seconds,kind,visibility,public_name,block_guests(name,role,sort_order),
      published_block_people(sort_order,person_name,role_name),
      block_subactivities(title,offset_seconds,duration_seconds,people(first_name,last_name)),
      block_songs(sort_order,songs(title))`,
      )
      .eq("org_id", a.orgId)
      .eq("revision_id", m.published_revision_id)
      .order("sort_order")
      .limit(200),
    a.client
      .from("organizations")
      .select("name")
      .eq("id", a.orgId)
      .maybeSingle(),
    // The same songs as the consultation view: what Música shared wins over
    // the ones loaded in the activity.
    a.client.rpc("get_program_songs", { p_revision: m.published_revision_id }),
  ]);
  const shared = programSongRows.safeParse(songRead.data);
  if (revision.error || blocks.error || songRead.error || !shared.success)
    throw new Error("No se pudo cargar el programa publicado.");
  if (!revision.data) return { kind: "unpublished", title: m.title };
  const r = revisionRow.parse(revision.data);
  // The type is a label; without access to the catalog it is simply omitted.
  const type = r.meeting_type_id
    ? await a.client
        .from("meeting_types")
        .select("name")
        .eq("org_id", a.orgId)
        .eq("id", r.meeting_type_id)
        .maybeSingle()
    : null;
  const program: PublishedProgram = {
    meetingId: id,
    title: r.title ?? m.title,
    churchName: (org.data?.name as string | undefined) ?? null,
    meetingType: (type?.data?.name as string | undefined) ?? null,
    date: r.local_date ?? "",
    timezone: r.timezone,
    scheduledStart: r.scheduled_start,
    revision: r.revision,
    publishedAt: r.published_at,
    publicLines: r.public_lines,
    blocks: blockRows
      .parse(blocks.data ?? [])
      .filter((b) => b.kind !== "header")
      .map((b) => ({
        id: b.client_key,
        name: b.name,
        durationSeconds: b.duration_seconds,
        visibility: b.visibility,
        publicName: b.public_name,
        free: b.kind === "free",
        people: [...b.published_block_people]
          .sort((x, y) => x.sort_order - y.sort_order)
          .map((x) => ({
            name: x.person_name,
            role: x.role_name ?? "Responsable",
          })),
        guests: [...b.block_guests]
          .sort((x, y) => x.sort_order - y.sort_order)
          .map(({ name, role }) => ({ name, role })),
        subactivities: [...b.block_subactivities]
          .sort((x, y) => x.offset_seconds - y.offset_seconds)
          .map((s) => ({
            title: s.title,
            offsetSeconds: s.offset_seconds,
            durationSeconds: s.duration_seconds,
            person: s.people ? fullName(s.people) : null,
          })),
        songs: agendaSongs(
          shared.data.find((row) => row.blockKey === b.client_key),
          [...b.block_songs]
            .sort((x, y) => x.sort_order - y.sort_order)
            .flatMap(({ songs }, i) =>
              songs ? [{ id: `song-${i}`, title: songs.title }] : [],
            ),
        ).songs.map((song) => song.title),
      })),
  };
  return {
    kind: "ready",
    program,
    hasDraft: Boolean(m.draft_revision_id),
  };
}
