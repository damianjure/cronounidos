import { dateLabel, titleWithoutDate } from "@/lib/date-label";
import { liveTiming, minutesLabel, type LiveSnapshot } from "@/lib/live/model";

/** An activity that ran longer than planned (a full minute or more). */
export type Overrun = {
  id: string;
  name: string;
  planSeconds: number;
  realSeconds: number;
  overSeconds: number;
};

export type MeetingRecap = {
  realSeconds: number;
  planSeconds: number;
  activities: { done: number; total: number };
  /** Distinct named people across the activities; 0 when the reader cannot see names. */
  people: number;
  overruns: Overrun[];
};

/**
 * What the closing screen says about a finished meeting, from the same live
 * snapshot En vivo reads: nothing new is stored or grouped in the database.
 * `null` until the meeting was started and closed.
 */
export function meetingRecap(snapshot: LiveSnapshot): MeetingRecap | null {
  if (
    snapshot.status !== "finished" ||
    !snapshot.startedAt ||
    !snapshot.closedAt
  )
    return null;
  const closed = Date.parse(snapshot.closedAt);
  const timing = liveTiming(snapshot, closed);
  const activities = timing.blocks.filter((b) => b.kind !== "free");
  const names = new Set<string>();
  for (const b of snapshot.blocks) {
    for (const p of b.people) if (p.name) names.add(p.name);
    for (const p of b.participants)
      if (p.kind === "person" && p.name) names.add(p.name);
  }
  return {
    realSeconds: Math.max(0, (closed - Date.parse(snapshot.startedAt)) / 1000),
    planSeconds: snapshot.blocks.reduce((sum, b) => sum + b.durationSeconds, 0),
    activities: {
      done: activities.filter((b) => b.status === "finished").length,
      total: activities.length,
    },
    people: names.size,
    overruns: activities
      .filter(
        (b) => b.actualStart && b.elapsedSeconds - b.durationSeconds >= 60,
      )
      .map((b) => ({
        id: b.id,
        name: b.name,
        planSeconds: b.durationSeconds,
        realSeconds: b.elapsedSeconds,
        overSeconds: b.elapsedSeconds - b.durationSeconds,
      }))
      .sort((a, b) => b.overSeconds - a.overSeconds),
  };
}

/** The big number: «1 h 15», or «45 min» under an hour. */
export function bigDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return `${hours} h ${String(rest).padStart(2, "0")}`;
}

/** «+6 min» for an overrun. */
export const overLabel = (seconds: number) =>
  `+${Math.max(1, Math.round(seconds / 60))} min`;

export const planLabel = (seconds: number) => minutesLabel(seconds);

const weekday = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  timeZone: "UTC",
});
/** «Domingo 22 · Reunión dominical» (the date is not repeated from the title). */
export function recapHeading(date: string, title: string) {
  if (dateLabel(date) === date) return title;
  const day = weekday.format(new Date(`${date}T12:00:00Z`));
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${titleWithoutDate(title, date)}`;
}
