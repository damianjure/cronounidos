import { isDbError } from "@/lib/db-errors";
import { programTimes } from "@/lib/rehearsal";
import { groupRows, participantRows } from "@/lib/program/participants";
import type { ApprovedAccess } from "./board";
import { readAll } from "@/lib/read-all";

function forbidden(error: { code?: string; message: string }) {
  return isDbError(error, "forbidden");
}

/**
 * Participants of a meeting (people and groups per activity). Null when the
 * database says the person may not use this screen; any other failure throws,
 * so a failed read is never shown as «no access». `readMeeting` gives the draft
 * revision id (else the published one) and whatever else the caller needs of
 * the meeting; it runs only after both guards passed.
 */
export async function loadParticipantsBoard<
  M extends { revisionId: string | null | undefined; time?: string },
>(access: ApprovedAccess, id: string, readMeeting: () => Promise<M>) {
  // Keep the screen behind the existing production guard. Personal confirmation
  // RPCs keep their narrower read rules; this does not change database grants.
  const groupsResult = await access.client.rpc("list_meeting_groups", {
    p_org: access.orgId,
  });
  if (groupsResult.error) {
    if (forbidden(groupsResult.error)) return null;
    throw new Error("No se pudieron verificar los permisos de participantes.");
  }
  const listed = await access.client.rpc("list_meeting_participants", {
    p_meeting: id,
  });
  if (listed.error) {
    if (forbidden(listed.error)) return null;
    throw new Error("No se pudieron consultar los participantes.");
  }
  const rows = participantRows.parse(listed.data);
  const meeting = await readMeeting();
  const { revisionId } = meeting;
  const listedBlocks: {
    client_key: string;
    name: string;
    sort_order: number;
    kind?: string | null;
    duration_seconds?: number | null;
  }[] = revisionId
    ? ((
        await access.client
          .from("meeting_blocks")
          .select("client_key,name,sort_order,kind,duration_seconds")
          .eq("revision_id", revisionId)
          .order("sort_order")
      ).data ?? [])
    : [];
  // Start of each block from the meeting's start and the durations, headers
  // included in the count (they take no time but keep the program's order).
  const times = meeting.time
    ? programTimes(
        meeting.time,
        listedBlocks.map((b) => b.duration_seconds ?? 0),
      ).starts
    : [];
  const blocks = listedBlocks
    .map((b, i) => ({ ...b, start: times[i] }))
    .filter((b) => b.kind !== "header");
  const groups = groupRows.parse(groupsResult.data);
  const peopleResult = await readAll(
    () =>
      access.client
        .from("people")
        .select("id,first_name,last_name")
        .eq("org_id", access.orgId)
        .eq("active", true)
        .order("first_name"),
    ["id"],
  );
  if (peopleResult.error)
    throw new Error("No se pudieron consultar las personas.");
  const people = peopleResult.data ?? [];
  return { rows, blocks, groups, people, meeting };
}
export type ParticipantsBoard = NonNullable<
  Awaited<ReturnType<typeof loadParticipantsBoard>>
>;
