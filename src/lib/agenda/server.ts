import { durationText } from "@/lib/editor/presentation";
import { minutesLabel } from "@/lib/live/model";
import { isDbError } from "@/lib/db-errors";
import "server-only";
import { preacherRows, preacherText } from "@/lib/preacher";
import { songLinks } from "@/lib/media-links";
import { notFound } from "next/navigation";
import { agendaSongs, programSongRows } from "./songs";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  agendaParts,
  blockClock,
  consultationRevision,
  resourceHref,
  songTitle,
  type Agenda,
  type AgendaBlock,
  type AgendaPerson,
  type AgendaFacts,
  type AgendaViewer,
  agendaRelevance,
} from "./model";
import { safeUrl } from "@/lib/editor/model";
import { teamNoteLabel } from "@/lib/editor/team-note";
import { permissionRpc } from "@/lib/permission-rpc";
const person = z.object({
  id: z.string(),
  first_name: z.string(),
  last_name: z.string(),
});
const team = z.object({ id: z.string(), name: z.string() });
const title = z.object({ id: z.string(), title: z.string() });
const one = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? (v[0] ?? null) : v),
    schema.nullable(),
  );
// get_program_parts: only what may be shown of each sequential part (no notes).
const partRows = z.array(
  z.object({
    blockKey: z.string(),
    parts: z.array(
      z.object({
        key: z.string(),
        title: z.string(),
        durationSeconds: z.number(),
        person: z.string().nullable(),
        songIds: z.array(z.string()),
        // The ones Música shared for the part, by title.
        songTitles: z.array(z.string()).optional(),
      }),
    ),
  }),
);
// get_program_people: who is in charge. On a draft, only for who edits it.
const peopleRows = z.array(
  z.object({
    blockKey: z.string(),
    people: z.array(
      z.object({
        personId: z.string(),
        name: z.string(),
        role: z.string().nullable(),
        teamId: z.string().nullable(),
        teamName: z.string().nullable(),
      }),
    ),
  }),
);
const blockRows = z.array(
  z.object({
    id: z.string(),
    client_key: z.string(),
    name: z.string(),
    duration_seconds: z.number(),
    kind: z.string().optional(),
    block_guests: z
      .array(
        z.object({
          name: z.string(),
          role: z.string(),
          sort_order: z.number(),
        }),
      )
      .default([]),
    teams: one(team),
    field_schema_snapshot: z.array(
      z.object({ key: z.string(), label: z.string(), type: z.string() }),
    ),
    block_details: one(
      z.object({
        notes: z.string().nullable(),
        custom_fields_json: z.record(z.string(), z.unknown()),
      }),
    ),
    block_songs: z.array(
      z.object({
        sort_order: z.number(),
        musical_key: z.string().nullable().optional(),
        songs: one(
          title.extend({
            artist: z.string().nullable(),
            spotify_url: z.string().nullable(),
            youtube_url: z.string().nullable(),
          }),
        ),
      }),
    ),
    block_announcements: z.array(
      z.object({
        sort_order: z.number(),
        announcements: one(
          title.extend({ description: z.string().nullable() }),
        ),
      }),
    ),
    block_messages: z.array(
      z.object({ sort_order: z.number(), messages: one(title) }),
    ),
    resource_links: z.array(
      z.object({
        resources: one(
          title.extend({
            url: z.string().nullable(),
            storage_path: z.string().nullable(),
          }),
        ),
      }),
    ),
    block_assignment_links: z.array(
      z.object({
        assignments: one(
          z.object({
            people: one(person),
            teams: one(team),
            roles: one(z.object({ name: z.string() })),
          }),
        ),
      }),
    ),
    block_subactivities: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        offset_seconds: z.number(),
        duration_seconds: z.number(),
        notes: z.string().nullable(),
        people: one(person),
      }),
    ),
  }),
);
const agendaFactRows = z.array(
  z.object({
    blockKey: z.string(),
    mine: z.boolean(),
    teamIds: z.array(z.string()),
    // Optional: a database that predates the migration does not send it.
    wholeMeeting: z.boolean().optional(),
  }),
);
/** The person cannot see this meeting, or it does not exist. */
export class MeetingHiddenError extends Error {}

export async function loadAgenda(id: string): Promise<Agenda> {
  const a = await requireAccess();
  if (a.state !== "approved") notFound();
  const [meeting, edit, own, share] = await Promise.all([
    a.client
      .from("meetings")
      .select("id,title,status,published_revision_id,draft_revision_id")
      .eq("org_id", a.orgId)
      .eq("id", id)
      .maybeSingle(),
    permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
    a.client
      .from("profiles")
      .select("person_id")
      .eq("user_id", a.user.id)
      .maybeSingle(),
    permissionRpc(a.client, "can_share_program", { p_org: a.orgId }),
  ]);
  if (meeting.error || edit.error || own.error || share.error)
    throw new Error("No se pudo consultar la reunión.");
  if (!meeting.data) throw new MeetingHiddenError();
  const m = meeting.data;
  const revisionId = consultationRevision(m);
  if (!revisionId) notFound();
  // Both calls use the user's SSR client. RLS filters every nested relation, not
  // merely the page. Do not replace this projection with an editor/admin RPC.
  // Only exceptions: get_program_people and get_program_songs, which check the
  // caller themselves and project names and titles only.
  const [revision, blocks, partRead, peopleRead, songRead] = await Promise.all([
    a.client
      .from("meeting_revisions")
      .select("id,title,scheduled_start,timezone,local_date")
      .eq("org_id", a.orgId)
      .eq("meeting_id", id)
      .eq("id", revisionId)
      .maybeSingle(),
    a.client
      .from("meeting_blocks")
      .select(
        `id,client_key,name,duration_seconds,kind,field_schema_snapshot,block_guests(name,role,sort_order),
      teams(id,name),block_details(notes,custom_fields_json),
      block_songs(sort_order,musical_key,songs(id,title,artist,spotify_url,youtube_url)),
      block_announcements(sort_order,announcements(id,title,description)),
      block_messages(sort_order,messages(id,title)),
      resource_links(resources(id,title,url,storage_path)),
      block_assignment_links(assignments(people(id,first_name,last_name),teams(id,name),roles(name))),
      block_subactivities(id,title,offset_seconds,duration_seconds,notes,people(id,first_name,last_name))
    `,
      )
      .eq("org_id", a.orgId)
      .eq("revision_id", revisionId)
      .order("sort_order")
      .limit(200),
    // `block_parts` is closed to clients; this RPC projects the safe fields.
    a.client.rpc("get_program_parts", { p_revision: revisionId }),
    // RLS shows assignment links only to who assigns. Once published, everyone
    // who opens the meeting reads who is in charge; a draft, only who edits it.
    a.client.rpc("get_program_people", { p_revision: revisionId }),
    // `block_songs` is closed to whoever only serves; this gives the titles.
    a.client.rpc("get_program_songs", { p_revision: revisionId }),
  ]);
  if (revision.error || blocks.error)
    throw new Error("No se pudo cargar el cronograma autorizado.");
  if (!revision.data) notFound();
  const r = revision.data;
  // «Mío / Mi equipo» only exists for an account linked to a person. The user's
  // own client reads only their own memberships (RLS), nothing about others.
  const personId = (own.data?.person_id as string | null | undefined) ?? null;
  // MC-8: preachers, memberships and relevance do not depend on each other
  // (only on `personId`), so they go in one round.
  const [preacherRead, memberships, relevance] = await Promise.all([
    // The preacher comes only from message_preachers, which already hides the
    // name from whoever may not see it. If it cannot be read, no name is shown.
    a.client.rpc("message_preachers", { p_org: a.orgId }),
    personId
      ? a.client
          .from("team_memberships")
          .select("team_id")
          .eq("org_id", a.orgId)
          .eq("person_id", personId)
      : null,
    // Facts about the caller only; a plain member cannot read the assignment
    // links this would otherwise need.
    personId ? a.client.rpc("get_agenda_relevance", { p_meeting: id }) : null,
  ]);
  const preachers = preacherRows.safeParse(preacherRead.data);
  const preacherByMessage = new Map(
    (preachers.success ? preachers.data : []).map((p) => [p.messageId, p]),
  );
  let viewer: AgendaViewer | null = null;
  if (personId && memberships) {
    if (memberships.error)
      throw new Error("No se pudieron consultar tus equipos.");
    viewer = {
      personId,
      teamIds: memberships.data.map((row) => row.team_id as string),
    };
  }
  let wholeMeeting = false;
  const facts = new Map<string, AgendaFacts>();
  // The relevance function refuses drafts to whoever does not plan, while a
  // team does see the draft of its own meeting: there is no «mine» to show.
  if (!m.published_revision_id && isDbError(relevance?.error, "forbidden"))
    viewer = null;
  if (viewer && relevance) {
    if (relevance.error)
      throw new Error("No se pudo calcular qué actividades son tuyas.");
    for (const row of agendaFactRows.parse(relevance.data)) {
      facts.set(row.blockKey, { mine: row.mine, teamIds: row.teamIds });
      if (row.wholeMeeting) wholeMeeting = true;
    }
  }
  const clock = blockClock(r.scheduled_start, r.timezone);
  // A program that cannot read the parts still shows its activities.
  const readParts = partRows.safeParse(partRead.data);
  const partsByBlock = new Map(
    (readParts.success ? readParts.data : []).map((p) => [p.blockKey, p.parts]),
  );
  const readPeople = peopleRows.safeParse(peopleRead.data);
  const peopleByBlock = new Map(
    (readPeople.success ? readPeople.data : []).map((p) => [
      p.blockKey,
      p.people,
    ]),
  );
  const readSongs = programSongRows.safeParse(songRead.data);
  const songsByBlock = new Map(
    (readSongs.success ? readSongs.data : []).map((s) => [s.blockKey, s]),
  );
  // The function is the whole answer for a published version: nobody listed
  // means nobody to show, not «look at the links».
  const peopleKnown = Boolean(m.published_revision_id) && readPeople.success;
  const projected: AgendaBlock[] = blockRows
    .parse(blocks.data ?? [])
    .map((b) => {
      const { start, end } = clock(b.duration_seconds);
      const linked = b.block_assignment_links.flatMap((l) => {
        const a = l.assignments;
        return a?.people
          ? [
              {
                person: {
                  id: a.people.id,
                  name: `${a.people.first_name} ${a.people.last_name}`,
                  role: a.roles?.name ?? "Responsable",
                } satisfies AgendaPerson,
                team: a.teams,
              },
            ]
          : [];
      });
      const assigned =
        peopleByBlock.get(b.client_key)?.map((x) => ({
          person: {
            id: x.personId,
            name: x.name,
            role: x.role ?? "Responsable",
          } satisfies AgendaPerson,
          team:
            x.teamId && x.teamName ? { id: x.teamId, name: x.teamName } : null,
        })) ?? (peopleKnown ? [] : linked);
      const teams = new Map(
        assigned.flatMap((a) => (a.team ? [[a.team.id, a.team] as const] : [])),
      );
      if (b.teams) teams.set(b.teams.id, b.teams);
      const relevance = viewer
        ? agendaRelevance(facts.get(b.client_key), viewer)
        : undefined;
      const { songs, note: songsNote } = agendaSongs(
        songsByBlock.get(b.client_key),
        [...b.block_songs]
          .sort((a, b) => a.sort_order - b.sort_order)
          .flatMap(({ songs: s, musical_key: key }) =>
            s
              ? [
                  {
                    id: s.id,
                    title: songTitle(s.title, key),
                    text: s.artist ?? undefined,
                    links: songLinks({
                      spotifyUrl: s.spotify_url,
                      youtubeUrl: s.youtube_url,
                    }),
                  },
                ]
              : [],
          ),
      );
      return {
        relevance,
        id: b.client_key,
        name: b.name,
        start,
        end,
        durationSeconds: b.duration_seconds,
        free: b.kind === "free",
        header: b.kind === "header",
        guests: [...b.block_guests]
          .sort((x, y) => x.sort_order - y.sort_order)
          .map(({ name, role }) => ({ name, role })),
        parts: agendaParts(
          start,
          partsByBlock.get(b.client_key) ?? [],
          (id) => b.block_songs.find((s) => s.songs?.id === id)?.songs?.title,
        ),
        people: assigned.map((a) => a.person),
        teams: [...teams.values()].map((t) => ({
          ...t,
          people: assigned
            .filter((a) => a.team?.id === t.id)
            .map((a) => a.person),
        })),
        songsNote,
        sections: [
          {
            title: "Notas",
            items: b.block_details?.notes?.trim()
              ? [
                  {
                    id: "notes",
                    title: teamNoteLabel(!!b.teams),
                    text: b.block_details.notes,
                  },
                ]
              : [],
          },
          {
            title: "Canciones",
            items: songs,
          },
          {
            title: "Anuncios",
            items: [...b.block_announcements]
              .sort((a, b) => a.sort_order - b.sort_order)
              .flatMap(({ announcements: s }) =>
                s
                  ? [
                      {
                        id: s.id,
                        title: s.title,
                        text: s.description ?? undefined,
                      },
                    ]
                  : [],
              ),
          },
          {
            title: "Mensaje",
            items: [...b.block_messages]
              .sort((a, b) => a.sort_order - b.sort_order)
              .flatMap(({ messages: s }) =>
                s
                  ? [
                      {
                        id: s.id,
                        title: s.title,
                        text: preacherText(preacherByMessage.get(s.id)),
                      },
                    ]
                  : [],
              ),
          },
          {
            title: "Recursos",
            items: b.resource_links.flatMap(({ resources: s }) =>
              s
                ? [
                    {
                      id: s.id,
                      title: s.title,
                      href: resourceHref(s.id, s.url, !!s.storage_path),
                    },
                  ]
                : [],
            ),
          },
          {
            title: "Actividades en simultáneo",
            items: b.block_subactivities.map((s) => ({
              id: s.id,
              title: s.title,
              text: `Desde +${durationText(s.offset_seconds)} · ${minutesLabel(s.duration_seconds)}${s.people ? `\n${s.people.first_name} ${s.people.last_name}` : ""}${s.notes ? `\n${s.notes}` : ""}`,
            })),
          },
          {
            title: "Más información",
            items: b.field_schema_snapshot.flatMap((f) => {
              const value = b.block_details?.custom_fields_json[f.key];
              return value !== undefined &&
                value !== null &&
                value !== "" &&
                ["string", "number", "boolean"].includes(typeof value)
                ? [
                    {
                      id: f.key,
                      title: f.label,
                      text:
                        typeof value === "boolean"
                          ? value
                            ? "Sí"
                            : "No"
                          : String(value),
                      href:
                        f.type === "url" && safeUrl.safeParse(value).success
                          ? String(value)
                          : undefined,
                    },
                  ]
                : [];
            }),
          },
        ].filter((s) => s.items.length),
      };
    });
  return {
    meetingId: id,
    title: r.title ?? m.title,
    date: r.local_date ?? "",
    status: m.status,
    draft: !m.published_revision_id,
    hasDraft: Boolean(
      edit.data && m.published_revision_id && m.draft_revision_id,
    ),
    canEdit: Boolean(
      edit.data && !["finished", "cancelled"].includes(m.status),
    ),
    canShare: Boolean(share.data),
    blocks: projected,
    viewer,
    wholeMeeting,
  };
}
