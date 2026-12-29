import "server-only";
import { z } from "zod";
import { blockClock, songTitle } from "@/lib/agenda/model";
import type { serverClient } from "@/lib/supabase/server";
import { isDbError } from "@/lib/db-errors";
import { logEvent, errorFields } from "@/lib/log";
import { projectAgenda, type OfflineMeeting } from "./model";
import { setlistByBlock } from "./setlist";

// The program part of the offline copy. Unlike loadAgenda, it reads only what
// the copy keeps: three queries for all the meetings, plus the Setlist of each
// one. Everything goes through the caller's own RLS-bound client.
const one = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? (v[0] ?? null) : v),
    schema.nullable(),
  );
const blockRows = z.array(
  z.object({
    client_key: z.string(),
    name: z.string(),
    duration_seconds: z.number(),
    kind: z.string().optional(),
    block_songs: z.array(
      z.object({
        sort_order: z.number(),
        musical_key: z.string().nullable().optional(),
        songs: one(
          z.object({ title: z.string(), artist: z.string().nullable() }),
        ),
      }),
    ),
  }),
);

/** Published programs in the order of `ids`; null when they cannot be read. */
export async function loadOfflineMeetings(
  client: Awaited<ReturnType<typeof serverClient>>,
  orgId: string,
  ids: string[],
): Promise<OfflineMeeting[] | null> {
  if (!ids.length) return [];
  const meetings = await client
    .from("meetings")
    .select("id,title,published_revision_id")
    .eq("org_id", orgId)
    .in("id", ids);
  if (meetings.error) return null;
  // Only published programs are copied, never a draft.
  const published = ids.flatMap((id) => {
    const meeting = meetings.data?.find((row) => row.id === id);
    return meeting?.published_revision_id ? [meeting] : [];
  });
  if (!published.length) return [];
  const revisionIds = published.map((m) => m.published_revision_id as string);
  const [revisions, blocks, setlists] = await Promise.all([
    client
      .from("meeting_revisions")
      .select("id,title,scheduled_start,timezone,local_date")
      .eq("org_id", orgId)
      .in("id", revisionIds),
    client
      .from("meeting_blocks")
      .select(
        "revision_id,client_key,name,duration_seconds,kind,block_songs(sort_order,musical_key,songs(title,artist))",
      )
      .eq("org_id", orgId)
      .in("revision_id", revisionIds)
      .order("sort_order")
      .limit(200 * revisionIds.length),
    Promise.all(
      published.map((m) =>
        client.rpc("get_repertoire", { p_meeting: m.id }).then((read) => {
          // Not in that meeting's audience: there is no Setlist to show.
          if (isDbError(read.error, "forbidden"))
            return { songs: new Map(), programSongs: true };
          return read.error ? null : setlistByBlock(read.data);
        }),
      ),
    ),
  ]);
  if (revisions.error || blocks.error) return null;
  // Without the Setlist the copy would show other songs: keep the previous one.
  if (setlists.includes(null)) return null;
  return published.flatMap((meeting, index) => {
    // One unreadable program leaves out only its meeting.
    try {
      const revision = revisions.data?.find(
        (row) => row.id === meeting.published_revision_id,
      );
      if (!revision) throw new Error("Revision not readable");
      const clock = blockClock(revision.scheduled_start, revision.timezone);
      const rows = blockRows.parse(
        (blocks.data ?? []).filter((row) => row.revision_id === revision.id),
      );
      return [
        projectAgenda({
          meetingId: meeting.id,
          title: revision.title ?? meeting.title,
          date: revision.local_date ?? "",
          blocks: rows.map((block) => ({
            name: block.name,
            ...clock(block.duration_seconds),
            durationSeconds: block.duration_seconds,
            free: block.kind === "free",
            header: block.kind === "header",
            sections: [
              {
                title: "Canciones",
                // The Setlist wins; an activity without any keeps the songs
                // loaded in the activity itself while they count. Never both.
                items:
                  setlists[index]?.songs.get(block.client_key) ??
                  (setlists[index]?.programSongs === false
                    ? []
                    : [...block.block_songs]
                  )
                    .sort((a, b) => a.sort_order - b.sort_order)
                    .flatMap(({ songs: s, musical_key: key }) =>
                      s
                        ? [
                            {
                              title: songTitle(s.title, key),
                              text: s.artist ?? undefined,
                            },
                          ]
                        : [],
                    ),
              },
            ],
          })),
        }),
      ];
    } catch (error) {
      logEvent("warn", "offline_snapshot_meeting_skipped", errorFields(error));
      return [];
    }
  });
}
