import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

/** Rows of `list_my_asks`: meetings that ask the person only for the date. */
export const meetingAsks = z.array(
  z.object({
    meeting_id: z.uuid(),
    date: z.iso.date(),
    new_items: z.string().nullable(),
    // «confirmed»: a «puedo» still changeable because nothing is published.
    answer: z.enum(["pending", "unsure", "confirmed"]),
  }),
);
export type MeetingAsk = z.infer<typeof meetingAsks>[number];

/** Null when the list cannot be read. */
export async function loadMeetingAsks(client: SupabaseClient) {
  const read = await client.rpc("list_my_asks");
  // No rows is the only other thing the list can answer.
  const parsed = meetingAsks.safeParse(
    Array.isArray(read.data) ? read.data : [],
  );
  return read.error || !parsed.success ? null : parsed.data;
}
