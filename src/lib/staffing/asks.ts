import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const rows = z.array(
  z.object({
    assignment_id: z.uuid(),
    person_id: z.uuid(),
    state: z.enum(["askable", "asked", "no_account", "said_can"]),
  }),
);
export type AskRow = z.infer<typeof rows>[number];

const ASK_LABEL: Record<AskRow["state"], string> = {
  askable: "Sin preguntar",
  asked: "Esperando respuesta",
  no_account: "Sin cuenta",
  said_can: "Dijo que puede",
};

/** Pending assignments the viewer may ask about; null when unreadable. */
export async function loadAskStates(
  client: SupabaseClient,
  meetingId: string,
): Promise<AskRow[] | null> {
  const read = await client.rpc("meeting_ask_states", { p_meeting: meetingId });
  const parsed = rows.safeParse(read.data);
  return read.error || !parsed.success ? null : parsed.data;
}

/** Distinct people still to ask. */
export const askCount = (states: AskRow[]) =>
  new Set(states.filter((s) => s.state === "askable").map((s) => s.person_id))
    .size;

export const askLabels = (states: AskRow[]) =>
  new Map(states.map((s) => [s.assignment_id, ASK_LABEL[s.state]]));

/** Whether somebody was already asked, by the labels above. */
export const wasAsked = (label: string | undefined) =>
  label === ASK_LABEL.asked || label === ASK_LABEL.said_can;
