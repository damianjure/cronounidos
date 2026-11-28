import { liveSnapshot } from "@/lib/live/model";
import { meetingRecap } from "@/lib/live/recap";
import type { ApprovedAccess } from "@/lib/staffing/board";
import { noteList } from "@/lib/team-notes";

// The recap reads what En vivo and Notas already read: the live state of the
// meeting and the open notes linked to it. If either cannot be read the screen
// keeps the rest and just does not draw this part. It describes the whole
// meeting, so the caller never draws it for a team-scoped reader.
export async function readRecap(access: ApprovedAccess, id: string) {
  try {
    const [live, notes] = await Promise.all([
      access.client.rpc("get_live_snapshot", { p_meeting: id }),
      access.client.rpc("list_team_notes", { p_org: access.orgId }),
    ]);
    const snapshot = liveSnapshot.safeParse(live.data);
    const recap =
      !live.error && snapshot.success ? meetingRecap(snapshot.data) : null;
    if (!recap) return null;
    const parsed = notes.error ? null : noteList.safeParse(notes.data);
    return {
      recap,
      notes: (parsed?.success ? parsed.data : [])
        .filter((n) => n.meetingId === id && !n.archived)
        .map((n) => ({ id: n.id, body: n.body, teams: n.teams })),
    };
  } catch {
    return null;
  }
}
