import type { LiveSnapshot } from "@/lib/live/model";
import { integranteView, type MyLiveBlocks } from "@/lib/live/now-next";

/** What the follow page read on the server, so the browser can redraw the live
 *  from a newer snapshot and notice when that is not enough. */
export type FollowSource = {
  serverNow: string;
  key: string;
  mine: MyLiveBlocks;
  teamNames: Record<string, string> | null;
};

/** Everything around the live that only the server reads: the heading and the
 *  links follow the status and the permission to operate; «Te toca», its notes
 *  and its songs follow the program, who is assigned and whose turn is next.
 *  A plain advance changes none of it. */
export function followKey(snapshot: LiveSnapshot, mine: MyLiveBlocks) {
  return JSON.stringify([
    snapshot.status,
    snapshot.canOperate,
    snapshot.revisionId,
    integranteView(snapshot, mine).turn?.id ?? null,
    snapshot.blocks.map((block) => [
      block.id,
      // The order of the people is not guaranteed: it is not a change.
      block.people
        .map((person) =>
          JSON.stringify([person.name, person.team, person.role]),
        )
        .sort(),
    ]),
  ]);
}

export function followSource(
  snapshot: LiveSnapshot,
  mine: MyLiveBlocks,
  teamNames: Record<string, string> | null,
): FollowSource {
  return {
    serverNow: snapshot.serverNow,
    key: followKey(snapshot, mine),
    mine,
    teamNames,
  };
}
