import type { OnceRpc } from "@/lib/once-rpc";
import { isProducer, type NavContext } from "@/lib/nav";
import { staffing } from "@/lib/staffing/model";

/** Teams whose declined posts this person covers in Responder; `null` is all. */
export function coverScope(ctx: NavContext | null): Set<string> | null {
  if (ctx && isProducer(ctx)) return null;
  return new Set(
    (ctx?.areas ?? [])
      .filter((a) => a.level === "responsible")
      .map((a) => a.teamId),
  );
}

/**
 * A team with a Responsable assigns only its own people, so a gap or a swap of
 * that team is not the caller's to decide. One staffing read per meeting; a
 * read that fails keeps the item (the database still refuses what it must).
 */
export async function assignableOnly<T>(
  rpc: OnceRpc,
  items: T[],
  at: (item: T) => { meetingId: string; teamId: string | null },
): Promise<T[]> {
  const meetings = [...new Set(items.map((i) => at(i).meetingId))];
  const refused = new Set<string>();
  await Promise.all(
    meetings.map(async (meetingId) => {
      try {
        const read = await rpc("get_meeting_staffing", {
          p_meeting: meetingId,
        });
        const view = staffing.safeParse(read.error ? null : read.data);
        if (!view.success) return;
        for (const team of view.data.teams)
          if (team.canAssign === false) refused.add(`${meetingId}:${team.id}`);
      } catch {
        /* Keep the items of this meeting. */
      }
    }),
  );
  return items.filter((i) => {
    const { meetingId, teamId } = at(i);
    return !teamId || !refused.has(`${meetingId}:${teamId}`);
  });
}
