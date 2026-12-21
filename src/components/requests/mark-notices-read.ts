import type { SupabaseClient } from "@supabase/supabase-js";
import { logEvent } from "@/lib/log";

// Opening a note or a request is what the notice asked for, so the bell
// drops. Same table and column as Avisos; a failure never blocks the page.
async function markRead(
  operation: string,
  write: (now: string) => PromiseLike<{ error: unknown }>,
) {
  try {
    const result = await write(new Date().toISOString());
    if (!result.error) return;
  } catch {
    /* Reading the page must not fail because the notice could not be marked. */
  }
  logEvent("warn", "notice_read_failed", { operation });
}

export function markNoteNoticesRead(client: SupabaseClient, noteId: string) {
  return markRead("note", (now) =>
    client
      .from("assignment_notifications")
      .update({ read_at: now })
      .is("read_at", null)
      .in("kind", ["note_received", "note_reply"])
      .eq("payload_json->>noteId", noteId),
  );
}

// Request notices carry the meeting, not the request: every unread notice of
// that kind for those meetings is the one being opened.
export function markRequestNoticesRead(
  client: SupabaseClient,
  meetingIds: string[],
  kinds: ("request_received" | "request_answered")[] = [
    "request_received",
    "request_answered",
  ],
) {
  if (!meetingIds.length || !kinds.length) return Promise.resolve();
  return markRead("request", (now) =>
    client
      .from("assignment_notifications")
      .update({ read_at: now })
      .is("read_at", null)
      .in("kind", kinds)
      .in("meeting_id", [...new Set(meetingIds)]),
  );
}

// Opening one notice in «Leer»: only that one, and only the caller's own.
export function markNoticeRead(
  client: SupabaseClient,
  noticeId: string,
  userId: string,
) {
  return markRead("one", (now) =>
    client
      .from("assignment_notifications")
      .update({ read_at: now })
      .is("read_at", null)
      .eq("id", noticeId)
      .eq("user_id", userId),
  );
}
