import { z } from "zod";

/**
 * What team_note_reach returns: the meeting and team pairs where nobody would
 * read a linked note because of an assignment. `posts`: somebody has one, but
 * no account. `lead`: the team's Responsable reads it anyway.
 */
export const noteReach = z.array(
  z.object({
    meetingId: z.uuid(),
    teamId: z.uuid(),
    posts: z.boolean(),
    lead: z.boolean(),
  }),
);
export type NoteGap = z.infer<typeof noteReach>[number];
export type ReachLine = { teamId: string; nobody: boolean; text: string };

export const REACH_FAILED = "No pudimos comprobar quién la va a leer.";

/**
 * What to say before sending a note linked to a meeting: one line per chosen
 * team that nobody, or only its Responsable, will read. A note with mentions
 * goes to whoever it mentions, with or without a post, so nothing is said.
 */
export function reachLines(
  gaps: NoteGap[],
  teams: { id: string; name: string }[],
  choice: { meetingId: string; teams: string[]; mentions: number },
): ReachLine[] {
  if (!choice.meetingId || choice.mentions > 0) return [];
  return teams.flatMap(({ id, name }) => {
    const gap = choice.teams.includes(id)
      ? gaps.find((g) => g.teamId === id && g.meetingId === choice.meetingId)
      : undefined;
    if (!gap) return [];
    const who = gap.posts
      ? `En ${name} nadie con puesto ese día tiene cuenta`
      : `Nadie de ${name} tiene puesto ese día`;
    return [
      {
        teamId: id,
        nobody: !gap.lead,
        text: gap.lead
          ? `${who}. La lee su Responsable.`
          : `${who} y no hay Responsable con cuenta: no la va a leer nadie.`,
      },
    ];
  });
}
