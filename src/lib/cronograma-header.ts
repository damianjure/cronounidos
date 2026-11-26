import { z } from "zod";
import type { requireAccess } from "@/lib/auth";
import {
  confirmationSnapshot,
  personStatus,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import type { AnswerStatus } from "@/lib/status-chip";

// Etapa 4.2 · encabezado de Crono (decisión del 25/11/2026): contadores
// tocables, píldoras «Mis reuniones · Todas · Ensayos» y las caras de la
// tarjeta. Solo presentación: nada de esto concede lectura; cada dato sale de
// una lectura que la persona ya tenía.

export type Scope = "mine" | "all" | "ensayos";
type Params = Record<string, string | string[] | undefined>;

/** Order of the pills as decided: first what is mine, then everything. */
export const SCOPES: { key: Scope; label: string }[] = [
  { key: "mine", label: "Mis reuniones" },
  { key: "all", label: "Todas" },
  { key: "ensayos", label: "Ensayos" },
];

/**
 * The chosen pill. «Todas» is today's list, so it is the default. «Mis
 * reuniones» reads `my_assignment_calendar`, which only lists what is still to
 * come: in the history it falls back to «Todas».
 */
export function scopeFrom(params: Params, view: "upcoming" | "history"): Scope {
  const value = params.scope;
  if (value === "ensayos") return "ensayos";
  if (value === "mine" && view === "upcoming") return "mine";
  return "all";
}

/** Adds the pill to a list link; «Todas» is the default and stays implicit. */
export function withScope(href: string, scope: Scope): string {
  return scope === "all" ? href : `${href}&scope=${scope}`;
}

export const proximasLabel = (count: number) =>
  `${count} ${count === 1 ? "próxima" : "próximas"}`;
export const tocanLabel = (count: number) =>
  `${count} ${count === 1 ? "te toca" : "te tocan"}`;

// Who still has to answer goes first, then a decline, then what is settled.
const RANK: Record<AnswerStatus, number> = {
  pending: 0,
  unsure: 1,
  unavailable: 2,
  confirmed: 3,
};

export type Face = { personId: string; name: string; status: AnswerStatus };

/**
 * One face per person with the answer that still waits (the same rule as the
 * meeting's own count), and how many of them confirmed. An empty read says
 * nothing, so it gives `null` rather than «0/0».
 */
export function faceSummary(
  rows: Pick<ConfirmationRow, "personId" | "personName" | "status">[],
): { people: Face[]; confirmed: number; total: number } | null {
  if (rows.length === 0) return null;
  const byPerson = new Map<string, typeof rows>();
  for (const row of rows) {
    const own = byPerson.get(row.personId) ?? [];
    own.push(row);
    byPerson.set(row.personId, own);
  }
  const people: Face[] = [...byPerson].map(([personId, own]) => ({
    personId,
    name: own[0].personName,
    status: personStatus(own as ConfirmationRow[]),
  }));
  people.sort((a, b) => RANK[a.status] - RANK[b.status]);
  return {
    people,
    confirmed: people.filter((p) => p.status === "confirmed").length,
    total: people.length,
  };
}

type Client = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>["client"];
type View = "upcoming" | "history";
// A filter by ids travels in the URL: a person has a handful of upcoming
// assignments and a team a few rehearsals, so a hundred is a bound, not a cut.
const MAX_IDS = 100;
const idRows = z.array(z.object({ id: z.uuid() }));
const mineRows = z.array(z.object({ meeting_id: z.uuid() }));

/**
 * The upcoming meetings the person is assigned to, from the same reader Inicio
 * uses (`my_assignment_calendar`: only their own rows, published plan). `null`
 * means the read failed: it is never taken as «none».
 */
export async function loadMineIds(client: Client): Promise<string[] | null> {
  const response = await client.rpc("my_assignment_calendar");
  if (response.error) return null;
  const rows = mineRows.safeParse(response.data);
  if (!rows.success) return null;
  return [...new Set(rows.data.map((row) => row.meeting_id))].slice(0, MAX_IDS);
}

/**
 * The team meetings (rehearsals) the person's own rules let them read, the way
 * the calendar tells them apart (`owner_team_id`), never a parallel program
 * (`parent_meeting_id`). `null` is a failed read.
 */
export async function loadEnsayoIds(
  client: Client,
  orgId: string,
  view: View,
  today: string,
): Promise<string[] | null> {
  const base = client
    .from("meetings")
    .select("id")
    .eq("org_id", orgId)
    .is("parent_meeting_id", null)
    .not("owner_team_id", "is", null);
  const response = await (
    view === "history"
      ? base.or(`date.lt.${today},status.in.(finished,cancelled)`)
      : base.gte("date", today).in("status", ["draft", "published"])
  )
    .order("date", { ascending: view === "upcoming" })
    .limit(MAX_IDS);
  if (response.error) return null;
  const rows = idRows.safeParse(response.data);
  return rows.success ? rows.data.map((row) => row.id) : null;
}

/**
 * How many upcoming meetings the person can read, or how many of `ids`. `null`
 * when the count could not be read: the counter then stays out rather than
 * saying a number nobody measured.
 */
export async function countUpcoming(
  client: Client,
  orgId: string,
  today: string,
  ids?: string[],
): Promise<number | null> {
  if (ids && ids.length === 0) return 0;
  let query = client
    .from("meeting_list")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .gte("date", today)
    .in("status", ["draft", "published"]);
  if (ids) query = query.in("id", ids);
  const response = await query;
  return response.error || typeof response.count !== "number"
    ? null
    : response.count;
}

/**
 * The faces of each meeting, from the confirmations reader the meeting itself
 * uses. A failed or refused read leaves that card without faces; it is
 * decoration and never takes the list down.
 */
export async function loadFaces(client: Client, meetingIds: string[]) {
  const faces = new Map<string, NonNullable<ReturnType<typeof faceSummary>>>();
  await Promise.all(
    meetingIds.map(async (id) => {
      try {
        const response = await client.rpc("get_meeting_confirmations", {
          p_meeting: id,
        });
        if (response.error) return;
        const snapshot = confirmationSnapshot.safeParse(response.data);
        if (!snapshot.success) return;
        const summary = faceSummary(snapshot.data.assignments);
        if (summary) faces.set(id, summary);
      } catch {
        /* the card stays without faces */
      }
    }),
  );
  return faces;
}
