// Statuses a meeting can have once it no longer accepts requests: the database
// refuses create_request on both («Meeting closed»), so the selector must not
// offer them. Kept apart from the page so the access review reads one place.
export const CLOSED_MEETING_STATUSES = ["finished", "cancelled"] as const;

export function isRequestableMeeting(status: string) {
  return !(CLOSED_MEETING_STATUSES as readonly string[]).includes(status);
}

/**
 * How many upcoming meetings the «Nueva nota» and «Nuevo pedido» sheets offer
 * to link: about a year of weekly dates, in date order (a lower cap hid the
 * meetings of two months ahead).
 */
export const MEETING_CHOICES_LIMIT = 60;
