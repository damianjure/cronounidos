import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { RecipientGap } from "@/components/recipient-fields";

// Whether a request or a rehearsal invitation would reach somebody of a team.
// The database refuses what nobody would receive (`teamCannotAnswer`); this is
// what the forms need to say it before sending.

const reachRow = z.object({
  team_id: z.uuid(),
  has_account: z.boolean(),
  answers_requests: z.boolean(),
  answers_invitations: z.boolean(),
});

/** Why nobody would receive it: no account at all, or none that can answer. */
type Blocked = "account" | "answer";
export type SendableTeam = { id: string; name: string; blocked?: Blocked };

/**
 * Marks the teams nobody would answer from. A failed read marks none: the
 * sending is still refused by the database, and nobody is told a team is empty
 * without having checked it.
 */
export async function markReach(
  client: SupabaseClient,
  orgId: string,
  teams: PromiseLike<{ id: string; name: string }[]>,
  what: "requests" | "invitations",
): Promise<SendableTeam[]> {
  const [list, read] = await Promise.all([
    teams,
    client.rpc("team_reach", { p_org: orgId }),
  ]);
  const rows = z.array(reachRow).safeParse(read.error ? [] : read.data);
  const blocked = new Map<string, Blocked>();
  for (const row of rows.success ? rows.data : [])
    if (!row[`answers_${what}`])
      blocked.set(row.team_id, row.has_account ? "answer" : "account");
  return list.map(({ id, name }) => {
    const why = blocked.get(id);
    return why ? { id, name, blocked: why } : { id, name };
  });
}

export function sendableLabel(team: SendableTeam) {
  if (!team.blocked) return team.name;
  return `${team.name} · ${team.blocked === "account" ? "nadie con cuenta" : "nadie puede responder"}`;
}

export function blockedText(
  team: SendableTeam,
  what: "el pedido" | "la invitación",
) {
  if (!team.blocked) return null;
  const why =
    team.blocked === "account" ? "nadie tiene cuenta" : "nadie puede responder";
  return `En ${team.name} ${why} todavía: ${what} no le llegaría a nadie. Avisales por fuera de la app o elegí otro equipo.`;
}

/**
 * What request_reach returns: in a private meeting of a team, who could not open
 * it (a team, or a Pastor) and so would never get a request about it.
 */
const meetingGaps = z.array(
  z.object({
    meetingId: z.uuid(),
    teamId: z.uuid().nullable(),
    userId: z.uuid().nullable(),
  }),
);
export type MeetingGap = z.infer<typeof meetingGaps>[number];

/** A failed read marks none, like `markReach`: the database refuses it anyway. */
export async function meetingReach(
  client: SupabaseClient,
  orgId: string,
  privateMeetings: string[],
): Promise<MeetingGap[]> {
  if (!privateMeetings.length) return [];
  const read = await client.rpc("request_reach", {
    p_org: orgId,
    p_meetings: privateMeetings,
  });
  const gaps = meetingGaps.safeParse(read.error ? null : read.data);
  return gaps.success ? gaps.data : [];
}

/** Those marks by option of the form: `team:<id>` or `user:<id>`. */
export function recipientGaps(
  gaps: MeetingGap[],
  teams: { id: string; name: string }[],
  pastors: { user_id: string; name: string }[],
): Record<string, RecipientGap> {
  const mark = (value: string, mine: MeetingGap[], text: string) =>
    mine.length
      ? [
          [
            value,
            {
              values: mine.map((g) => g.meetingId),
              label: "no puede verla",
              text,
            },
          ],
        ]
      : [];
  return Object.fromEntries([
    ...teams.flatMap(({ id, name }) =>
      mark(
        `team:${id}`,
        gaps.filter((g) => g.teamId === id),
        `Nadie de ${name} puede ver esta reunión: el pedido no le llegaría a nadie. Primero el equipo tiene que aceptar la invitación, o elegí otra reunión.`,
      ),
    ),
    ...pastors.flatMap(({ user_id, name }) =>
      mark(
        `user:${user_id}`,
        gaps.filter((g) => g.userId === user_id),
        `${name} no puede ver esta reunión: el pedido no le llegaría. Elegí otra reunión.`,
      ),
    ),
  ]);
}
