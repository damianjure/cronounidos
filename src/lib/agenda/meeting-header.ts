import { z } from "zod";

/** What the public agenda says about a meeting beyond its time: the church,
 * the title and the series (old issue 9, 08/12/2026). */
export type MeetingHeader = {
  church: string | null;
  title: string | null;
  series: string | null;
};

const text = z
  .string()
  .nullable()
  .transform((v) => v?.trim() || null);
const row = z.object({ church: text, title: text, series: text });

/** The first row of `public_meeting_header`, or null when it is missing or
 * does not have the expected shape. */
export function parseMeetingHeader(data: unknown): MeetingHeader | null {
  const parsed = z.array(row).safeParse(data);
  return parsed.success ? (parsed.data[0] ?? null) : null;
}
