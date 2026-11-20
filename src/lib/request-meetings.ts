// Statuses a meeting can have once it no longer accepts requests: the database
// refuses create_request on both («Meeting closed»), so the selector must not
// offer them. Kept apart from the page so the access review reads one place.
export const CLOSED_MEETING_STATUSES = ["finished", "cancelled"] as const;

export function isRequestableMeeting(status: string) {
  return !(CLOSED_MEETING_STATUSES as readonly string[]).includes(status);
}
