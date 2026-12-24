import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMeetingAsks } from "@/lib/availability/asks";
import { availabilityRequests } from "@/lib/availability/requests";

/**
 * The days the signed-in person already answered «Puedo» to a question in
 * Inicio or Bandeja. They live apart from «Días que puedo», so without them the
 * list said «sin avisar». A failed read only loses that hint.
 */
export async function loadToldDays(client: SupabaseClient) {
  const [asked, asks] = await Promise.all([
    client.rpc("list_my_availability_requests"),
    loadMeetingAsks(client),
  ]);
  const rows = availabilityRequests.safeParse(asked.data);
  return [
    ...(asked.error || !rows.success
      ? []
      : rows.data.filter((r) => r.answer === "can").map((r) => r.date)),
    ...(asks ?? []).filter((a) => a.answer === "confirmed").map((a) => a.date),
  ];
}
