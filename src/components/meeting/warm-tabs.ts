import { loadMeetingContents, loadMeetingNav } from "@/lib/meeting-nav";
import type { Moment } from "@/lib/meeting-nav";
import { loadTeToca } from "@/components/meeting/te-toca";

/** Starts a memoized read now; whoever awaits it later gets its outcome. */
export function warm(read: Promise<unknown>) {
  read.catch(() => {});
}

/**
 * What the tabs (`MeetingNav`) will ask for: memoized per request, so starting
 * it here means the tabs find the answer on its way instead of starting last.
 */
export function warmTabs(id: string, moment: Moment = "preparar") {
  warm(loadMeetingNav(id));
  if (moment === "preparar") warm(loadTeToca(id));
  warm(loadMeetingContents(id));
}
