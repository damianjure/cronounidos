import "server-only";
import { z } from "zod";
import type { requireAccess } from "@/lib/auth";
import { isDbError } from "@/lib/db-errors";
import {
  agendaParts,
  blockClock,
  type AgendaBlock,
  type AgendaPerson,
} from "./model";

type Access = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

// led_drafts: the general drafts from today on, only for a team Responsable.
const draftRows = z.array(
  z.object({
    id: z.uuid(),
    title: z.string(),
    date: z.string(),
    startLocalTime: z.string().nullable(),
  }),
);
export type LedDraftRow = z.infer<typeof draftRows>[number];

/** An addition to the list of meetings: a failed read leaves the list as it was. */
export async function loadLedDrafts(
  client: Access["client"],
  orgId: string,
): Promise<LedDraftRow[]> {
  try {
    const { data, error } = await client.rpc("led_drafts", { p_org: orgId });
    const rows = draftRows.safeParse(data);
    return !error && rows.success ? rows.data : [];
  } catch {
    return [];
  }
}

// led_draft: the database already left out notes, songs and hidden preachers.
const draftView = z.object({
  title: z.string(),
  date: z.string(),
  startLocalTime: z.string().nullable(),
  scheduledStart: z.string(),
  timezone: z.string(),
  personalized: z.boolean(),
  blocks: z.array(
    z.object({
      blockKey: z.string(),
      name: z.string(),
      kind: z.string(),
      durationSeconds: z.number(),
      teamId: z.string().nullable(),
      teamName: z.string().nullable(),
      mine: z.boolean(),
      myTeam: z.boolean(),
      people: z.array(
        z.object({
          personId: z.string(),
          name: z.string(),
          role: z.string().nullable(),
          teamId: z.string().nullable(),
          teamName: z.string().nullable(),
        }),
      ),
      guests: z.array(z.object({ name: z.string(), role: z.string() })),
      parts: z.array(
        z.object({
          key: z.string(),
          title: z.string(),
          durationSeconds: z.number(),
          person: z.string().nullable(),
        }),
      ),
    }),
  ),
});
type DraftView = z.infer<typeof draftView>;

export function ledDraftBlocks(draft: DraftView): AgendaBlock[] {
  const clock = blockClock(draft.scheduledStart, draft.timezone);
  return draft.blocks.map((b) => {
    const { start, end } = clock(b.durationSeconds);
    const teams = new Map<string, AgendaBlock["teams"][number]>();
    if (b.teamId && b.teamName)
      teams.set(b.teamId, { id: b.teamId, name: b.teamName, people: [] });
    const people = b.people.map((p): AgendaPerson => {
      const person = {
        id: p.personId,
        name: p.name,
        role: p.role ?? "Responsable",
      };
      if (p.teamId && p.teamName) {
        const team = teams.get(p.teamId) ?? {
          id: p.teamId,
          name: p.teamName,
          people: [],
        };
        team.people.push(person);
        teams.set(p.teamId, team);
      }
      return person;
    });
    return {
      id: b.blockKey,
      name: b.name,
      start,
      end,
      durationSeconds: b.durationSeconds,
      free: b.kind === "free",
      header: b.kind === "header",
      guests: b.guests,
      people,
      teams: [...teams.values()],
      parts: agendaParts(
        start,
        b.parts.map((part) => ({ ...part, songIds: [] })),
        () => undefined,
      ),
      sections: [],
      relevance: b.mine ? "mine" : b.myTeam ? "team" : null,
    };
  });
}

/** The draft of a meeting this person may only read; null when it is not theirs. */
export async function loadLedDraft(client: Access["client"], id: string) {
  const { data, error } = await client.rpc("led_draft", { p_meeting: id });
  // PGRST202: the database does not have the function yet.
  if (isDbError(error, "forbidden") || error?.code === "PGRST202") return null;
  if (error) throw new Error("No se pudo consultar el borrador.");
  const draft = draftView.parse(data);
  return { ...draft, blocks: ledDraftBlocks(draft) };
}
