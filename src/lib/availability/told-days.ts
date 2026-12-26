import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMeetingAsks } from "@/lib/availability/asks";
import type { DayAnswer } from "@/lib/availability/day-answers";
import { availabilityRequests } from "@/lib/availability/requests";

/**
 * What the signed-in person already answered to a question in Inicio or
 * Bandeja, by day. It lives apart from «Días que puedo», so without it the list
 * said «sin avisar». Two teams may ask for the same day: one «puedo» is enough.
 * An absence is skipped: the list already has it. A failed read only loses the
 * hint.
 */
export async function loadToldDays(client: SupabaseClient) {
  const [asked, asks] = await Promise.all([
    client.rpc("list_my_availability_requests"),
    loadMeetingAsks(client),
  ]);
  const rows = availabilityRequests.safeParse(asked.data);
  const answered = asked.error || !rows.success ? [] : rows.data;
  const told: Record<string, DayAnswer> = {};
  for (const r of answered)
    if (r.answer === "cannot" && !r.auto_absence) told[r.date] = "no";
  for (const r of answered) if (r.answer === "can") told[r.date] = "yes";
  for (const a of asks ?? [])
    if (a.answer === "confirmed") told[a.date] = "yes";
  return told;
}
