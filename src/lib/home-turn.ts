import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  expectedRows,
  isWaiting,
  MEETING_POST,
  postNames,
  topActionRows,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { loadOwnRows } from "@/lib/own-answer";

/** What Inicio's card shows and answers about one's own turn in a meeting. */
export type OwnTurn = {
  /** The rows the card's buttons cover, the same ones «Responder» covers. */
  inline: {
    personId: string;
    expected: ReturnType<typeof expectedRows>;
    posts: string[];
  } | null;
  posts: {
    key: string;
    label: string;
    /** The role, else the team: what the row is called. */
    name: string;
    /** The rest: the team and the activity. */
    detail: string;
    team: string | null;
    status: ConfirmationRow["status"];
  }[];
  notes: { key: string; text: string; by: string | null }[];
  /** Everything confirmed here, post and activities: what can be let go. */
  giveUp: {
    personId: string;
    rows: (ReturnType<typeof expectedRows>[number] & { label: string })[];
  } | null;
  /** Waiting rows that only «Responder» can answer (one by one). */
  others: number;
};

const rowParts = (row: ConfirmationRow) =>
  [
    row.roleName,
    row.teamName,
    row.activity === MEETING_POST ? null : row.activity,
  ].filter(Boolean);
const rowLabel = (row: ConfirmationRow) => rowParts(row).join(" · ");

export function ownTurn(
  personId: string,
  rows: ConfirmationRow[],
  answer: "waiting" | "confirmed",
): OwnTurn {
  const keep = (row: ConfirmationRow) =>
    answer === "waiting" ? isWaiting(row.status) : row.status === "confirmed";
  const covered = topActionRows(rows).filter(keep);
  const confirmed = rows.filter((row) => row.status === "confirmed");
  return {
    inline: covered.length
      ? { personId, expected: expectedRows(covered), posts: postNames(covered) }
      : null,
    giveUp: confirmed.length
      ? {
          personId,
          rows: expectedRows(confirmed).map((row, i) => ({
            ...row,
            label: rowLabel(confirmed[i]) || "Tu lugar",
          })),
        }
      : null,
    posts: rows.map((row) => ({
      key: row.id,
      label: rowLabel(row),
      name: rowParts(row)[0] ?? "Tu lugar",
      detail: rowParts(row).slice(1).join(" · "),
      team: row.teamName ?? null,
      status: row.status,
    })),
    notes: rows.flatMap((row) =>
      row.note ? [{ key: row.id, text: row.note, by: row.noteBy ?? null }] : [],
    ),
    others:
      answer === "waiting"
        ? rows.filter((row) => keep(row) && !covered.includes(row)).length
        : 0,
  };
}

const notices = z.array(
  z.object({
    payload_json: z.object({
      date: z.string(),
      previousDate: z.string().optional(),
      previousTime: z.string().optional(),
    }),
  }),
);

/**
 * The date the person was last told before the current one. The notice is made
 * from the difference between published plans, so a draft never shows up here.
 * Newest first; anything that does not end on the current date is stale.
 */
export function dateChange(rows: unknown, date: string) {
  const parsed = notices.safeParse(rows);
  if (!parsed.success) return null;
  const moved = parsed.data.find(
    ({ payload_json: p }) =>
      p.date === date && !!p.previousDate && p.previousDate !== date,
  )?.payload_json;
  return moved
    ? { date: moved.previousDate!, time: moved.previousTime ?? null }
    : null;
}

/** A failed read only leaves the previous date out. */
export async function loadDateChange(
  client: SupabaseClient,
  userId: string,
  meetingId: string,
  date: string,
) {
  try {
    const read = await client
      .from("assignment_notifications")
      .select("payload_json")
      .eq("meeting_id", meetingId)
      .eq("user_id", userId)
      .eq("kind", "schedule_changed")
      .order("created_at", { ascending: false })
      .limit(5);
    return read.error ? null : dateChange(read.data, date);
  } catch {
    return null;
  }
}

/**
 * The same notices for every upcoming meeting of the person, in one read and
 * without knowing which ones first, so it runs next to them. Grouped by
 * meeting: `dateChange` reads each group. A failed read leaves it empty.
 */
export async function loadDateChanges(
  client: SupabaseClient,
  userId: string,
  today: string,
) {
  const byMeeting = new Map<string, unknown[]>();
  try {
    const read = await client
      .from("assignment_notifications")
      .select("meeting_id,payload_json")
      .eq("user_id", userId)
      .eq("kind", "schedule_changed")
      .gte("payload_json->>date", today)
      .order("created_at", { ascending: false })
      .limit(200);
    for (const row of read.error ? [] : (read.data ?? []))
      byMeeting.set(row.meeting_id, [
        ...(byMeeting.get(row.meeting_id) ?? []),
        row,
      ]);
  } catch {
    // Only the reason is lost: the cards are drawn without it.
  }
  return byMeeting;
}

/** Null when the rows cannot be read: the card then links to «Responder». */
export async function loadHomeTurn(
  meetingId: string,
  answer: "waiting" | "confirmed",
) {
  const own = await loadOwnRows(meetingId);
  return own ? ownTurn(own.personId, own.all, answer) : null;
}
