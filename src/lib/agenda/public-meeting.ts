import { z } from "zod";
import { meetingWhen } from "@/lib/agenda/public-summary";
import { timeLabel } from "@/lib/date-label";

/** One public activity, as `public_agenda` returns it. */
export type PublicRow = {
  meeting_id: string;
  activity: string;
  starts_at: string;
  duration_seconds: number;
  timezone: string;
  /** Negative: a line of the agenda with no activity behind it. */
  sort_order: number;
  // Free time, already labelled «Libre» by the server.
  is_free?: boolean;
};

const text = z
  .string()
  .nullable()
  .transform((v) => v?.trim() || null);
const card = z.object({
  status: z.enum(["published", "finished", "cancelled"]),
  church: text,
  title: text,
  series: text,
  address: text,
  starts_at: z.string(),
  timezone: z.string(),
  // Only while it is published.
  updated_at: z.string().nullable(),
});
/** What the shared link says about the meeting itself. */
export type PublicCard = z.infer<typeof card>;

/** The row of `public_meeting_card`, or null when there is no such meeting. */
export function parsePublicCard(data: unknown): PublicCard | null {
  return z.array(card).parse(data)[0] ?? null;
}

/** When the last public activity ends; null without public activities. */
export function publicEnd(rows: PublicRow[]) {
  return rows.length
    ? Math.max(
        ...rows.map((r) => Date.parse(r.starts_at) + r.duration_seconds * 1000),
      )
    : null;
}

export const cardTitle = (c: PublicCard) => c.title ?? "Reunión";

/** The time line of the card and of the preview: «10:00 a 11:30». */
export function publicTimes(c: PublicCard, rows: PublicRow[]) {
  const end = publicEnd(rows);
  const start = timeLabel(c.starts_at, c.timezone);
  return end === null ? start : `${start} a ${timeLabel(end, c.timezone)}`;
}

/** One line for the preview a chat shows under the title. */
export function publicDescription(c: PublicCard, rows: PublicRow[]) {
  const end = publicEnd(rows);
  const when =
    meetingWhen(c.starts_at, c.timezone) +
    (end === null ? "" : ` a ${timeLabel(end, c.timezone)}`);
  const state =
    c.status === "cancelled"
      ? "Se canceló"
      : c.status === "finished"
        ? "Ya terminó"
        : null;
  return [state, when, c.church].filter(Boolean).join(" · ");
}
