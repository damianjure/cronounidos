import { z } from "zod";
import { calendarAssignment } from "./ics";

// Shapes returned by public.calendar_feed(text). The token itself is never part
// of the payload: it is the credential that opens it.
const churchEvent = z.object({
  meeting_id: z.uuid(),
  title: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
});
export type ChurchEvent = z.infer<typeof churchEvent>;
export const calendarFeed = z.union([
  z.object({
    found: z.literal(false),
  }),
  z.object({
    found: z.literal(true),
    kind: z.literal("personal"),
    org: z.string(),
    events: z.array(calendarAssignment),
  }),
  z.object({
    found: z.literal(true),
    kind: z.literal("church"),
    org: z.string(),
    events: z.array(churchEvent),
  }),
]);
export type CalendarFeed = z.infer<typeof calendarFeed>;

// A subscription token is 64 hex chars (two dashless uuids, hashed on save).
export const feedToken = z.string().regex(/^[0-9a-f]{64}$/);

/** Full feed URL: the phone subscribes to this, no session involved. */
export function feedUrl(base: string, token: string) {
  return `${base}/api/calendario/feed/${feedToken.parse(token)}`;
}

// The link is never truncated to fit the screen: Tecnoiglesia's shortened URL
// was one of the failures the owner asked not to copy.
export function googleCalendarUrl(subscription: string) {
  const webcal = subscription.replace(/^https?:\/\//, "webcal://");
  return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
}
/** iPhone, iPad and Mac offer to subscribe when they open a webcal link. */
export function appleCalendarUrl(subscription: string) {
  return subscription.replace(/^https?:\/\//, "webcal://");
}
export function outlookCalendarUrl(subscription: string, name: string) {
  return `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(subscription)}&name=${encodeURIComponent(name)}`;
}
