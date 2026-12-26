import type { SupabaseClient } from "@supabase/supabase-js";
import { logEvent } from "@/lib/log";
import { requestList } from "@/lib/music/repertoire";

/** The text of the notice sent with each post Coordination asks for. */
export function positionRequestBody(roleName: string, teamName: string) {
  return `Hay 1 puesto nuevo de ${roleName} en ${teamName}. Falta elegir quién.`;
}

/** Notices sent before 26/12/2026 keep this text and must still be closed. */
function previousRequestBody(roleName: string, teamName: string) {
  return `Pedí 1 puesto de ${roleName} en ${teamName}. Falta elegir quién.`;
}

/**
 * Filling a vacant post answers the notice that asked for it: one notice per
 * post, the oldest first. Best effort: the assignment is already saved.
 */
export async function answerPositionRequest(
  client: SupabaseClient,
  meetingId: string,
  roleName: string,
  teamName: string,
) {
  const failed = () =>
    logEvent("warn", "position_request_not_answered", { meetingId });
  try {
    const list = await client.rpc("list_requests");
    const read = requestList.safeParse(list.data);
    if (list.error || !read.success) return failed();
    const bodies = [
      positionRequestBody(roleName, teamName),
      previousRequestBody(roleName, teamName),
    ];
    // The list comes newest first.
    const asked = read.data.findLast(
      (r) =>
        r.state === "pending" &&
        r.canAnswer &&
        r.meetingId === meetingId &&
        bodies.includes(r.body),
    );
    if (!asked) return;
    const { error } = await client.rpc("answer_request", {
      p_request: asked.id,
      p_text: "Puesto cubierto.",
    });
    if (error) failed();
  } catch {
    failed();
  }
}
