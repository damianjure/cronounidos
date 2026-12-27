import "server-only";
import { cache } from "react";
import { isUuid } from "@/lib/is-uuid";
import { parsePublicCard, type PublicRow } from "@/lib/agenda/public-meeting";
import { parsePublicNow } from "@/lib/public-now";
import { publicClient } from "@/lib/supabase/public";

/** The shared link's meeting, read once for the page and its preview. */
export const loadPublicMeeting = cache(async (id: string) => {
  const client = isUuid(id) ? publicClient() : null;
  if (!client) return null;
  const [head, program, now] = await Promise.all([
    client.rpc("public_meeting_card", { p_meeting: id }),
    client.rpc("public_agenda", { p_meeting: id }),
    client.rpc("public_now", { p_meeting: id }),
  ]);
  if (head.error || program.error)
    throw new Error("No se pudo consultar la reunión.");
  const card = parsePublicCard(head.data);
  return (
    card && {
      card,
      rows: (program.data ?? []) as PublicRow[],
      // A failed read only hides «Ahora».
      nowKeys: parsePublicNow(now.data),
    }
  );
});
