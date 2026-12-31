import "server-only";
import { z } from "zod";
import type { accessContext } from "@/lib/auth";
import { confirmationSnapshot, leftWithTeam } from "@/lib/confirmations/model";
import { isDbError } from "@/lib/db-errors";
import { editorSetlist } from "@/lib/music/editor-setlist";
import { blockStaffing } from "@/lib/staffing/model";
import { answersByActivity, type ActivityExtras } from "./activity-desk";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;

const linkRows = z.array(
  z.object({
    client_key: z.string(),
    block_assignment_links: z.array(z.object({ assignment_id: z.string() })),
  }),
);

type Read = { data: unknown; error: { message: string } | null };

/** A refusal is «not theirs» (empty); anything else broken is «failed». */
function readRows<T>(read: Read, parse: (data: unknown) => T[]) {
  if (read.error) return isDbError(read.error, "forbidden") ? [] : null;
  try {
    return parse(read.data);
  } catch {
    return null;
  }
}

/**
 * What the chosen activity says beyond the programme, from the reads «Personas»
 * and the Setlist already do with this person's client: it opens no access.
 * Null: the meeting is not visible to them.
 */
export async function loadActivityExtras(
  { client, orgId, user }: Access,
  id: string,
): Promise<ActivityExtras | null> {
  const meeting = await client
    .from("meetings")
    .select("published_revision_id,draft_revision_id")
    .eq("org_id", orgId)
    .eq("id", id)
    .maybeSingle();
  if (meeting.error) throw new Error("No se pudo consultar la reunión.");
  if (!meeting.data) return null;
  const revisions = [
    meeting.data.published_revision_id,
    meeting.data.draft_revision_id,
  ].filter(Boolean) as string[];
  const [staffing, confirmations, profile, blocks, repertoire] =
    await Promise.all([
      client.rpc("get_block_staffing", { p_meeting: id }),
      client.rpc("get_meeting_confirmations", { p_meeting: id }),
      client
        .from("profiles")
        .select("person_id")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("meeting_blocks")
        .select("client_key,block_assignment_links(assignment_id)")
        .eq("org_id", orgId)
        .in("revision_id", revisions),
      client.rpc("get_repertoire", { p_meeting: id }),
    ]);
  const staffed = readRows(staffing, (data) => blockStaffing.parse(data));
  let answered = readRows(confirmations, (data) =>
    confirmationSnapshot.parse(data).assignments.map((row) => ({
      id: row.id,
      personId: row.personId,
      status: row.status,
      leftTeam: leftWithTeam(row),
    })),
  );
  // As in «Personas»: the answers are a section only for who manages somebody
  // else's; one's own alone would mark a single person of the list.
  const own = profile.data?.person_id;
  if (!answered?.some((row) => row.personId !== own)) answered = answered && [];
  const links = readRows(blocks, (data) => linkRows.parse(data))?.flatMap(
    (block) =>
      block.block_assignment_links.map((link) => ({
        blockKey: block.client_key,
        assignmentId: link.assignment_id,
      })),
  );
  const answers =
    staffed && answered && links
      ? answersByActivity(links, [...answered, ...staffed])
      : ("failed" as const);
  // A refusal leaves the keys out without a word; a broken read is said.
  const songs =
    repertoire.error && !isDbError(repertoire.error, "forbidden")
      ? null
      : (editorSetlist(id, repertoire.data, null)?.songs ?? []);
  return {
    answers:
      answers === "failed" || Object.keys(answers).length ? answers : null,
    keys: songs
      ? Object.fromEntries(
          songs.flatMap((song) => (song.key ? [[song.title, song.key]] : [])),
        )
      : "failed",
  };
}
