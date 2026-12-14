// «Nueva reunión» (tanda 4, approved 12/12/2026): the date proposed for each
// way of starting and the list behind «Copiar la anterior».
const at = (date: string) => new Date(`${date}T12:00:00Z`);
const plusDays = (date: string, days: number) => {
  const day = at(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};

/** The next of the usual meeting's weekdays, today included. */
export function proposedBaseDate(weekdays: number[], today: string) {
  for (let ahead = 0; ahead < 7; ahead += 1) {
    const date = plusDays(today, ahead);
    if (weekdays.includes(at(date).getUTCDay())) return date;
  }
  return "";
}

/** One week after the original; if that passed, its next same weekday. */
export function proposedCopyDate(source: string, today: string) {
  const next = plusDays(source, 7);
  return next >= today
    ? next
    : proposedBaseDate([at(source).getUTCDay()], today);
}

export type PreviousMeeting = {
  id: string;
  title: string;
  date: string;
  startLocalTime: string;
  baseId: string | null;
};

/**
 * The latest of each meeting up to today, by usual meeting, else by title. One
 * that only has dates ahead offers its nearest, after all the others.
 */
export function latestPerMeeting(rows: PreviousMeeting[], today: string) {
  const when = (m: PreviousMeeting) => `${m.date}T${m.startLocalTime}`;
  const closer = (a: PreviousMeeting, b: PreviousMeeting) => {
    const ahead = a.date > today;
    if (ahead !== b.date > today) return ahead ? 1 : -1;
    return ahead
      ? when(a).localeCompare(when(b))
      : when(b).localeCompare(when(a));
  };
  const latest = new Map<string, PreviousMeeting>();
  for (const row of rows) {
    const key = row.baseId ?? `t:${row.title.trim().toLocaleLowerCase("es")}`;
    const seen = latest.get(key);
    if (!seen || closer(row, seen) < 0) latest.set(key, row);
  }
  return [...latest.values()].sort(closer);
}

/**
 * Checks every field of «¿Cuándo?» before hiding the step: an invalid one left
 * hidden would block the submit without a message.
 */
export function canLeaveWhenStep(form: HTMLFormElement) {
  for (const name of ["date", "startLocalTime", "repeatUntil"]) {
    const field = form.elements.namedItem(name) as HTMLInputElement | null;
    if (!field || field.checkValidity()) continue;
    const fold = field.closest("details");
    if (fold) fold.open = true;
    field.reportValidity();
    return false;
  }
  return true;
}

/** «Nueva reunión» again, keeping only a well formed date and a known origin. */
export function newMeetingHref(date?: string, volver?: string) {
  const query = new URLSearchParams();
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) query.set("date", date);
  if (volver === "inicio") query.set("volver", volver);
  const text = query.toString();
  return text ? `/cronograma/nueva?${text}` : "/cronograma/nueva";
}

/** «Nueva reunión»: what a failed create may claim (boceto J, 13/12/2026). */
export const NOTHING_SAVED = "No se guardó nada. Lo que elegiste sigue acá.";
export const UNCONFIRMED_CREATION =
  "No sabemos si la reunión se creó. Reintentar no la duplica.";

/** The id of one create attempt and what was already confirmed for it. */
export type CreateAttempt = {
  signature: string;
  id: string;
  confirmed: Record<string, string>;
};
/** Answers to a warning, not part of what was chosen. */
const CONFIRMATIONS = ["ack", "forceDuplicate", "sameDayOk"];

/**
 * Writes on the form the id of this attempt: it stays while the choices are the
 * same, so a retry (or a second tap) never creates a second meeting.
 */
export function stampAttempt(
  previous: CreateAttempt | null,
  form: FormData,
  newId: () => string = () => crypto.randomUUID(),
): CreateAttempt {
  const signature = JSON.stringify(
    [...form.entries()]
      .filter(
        ([key]) =>
          key !== "requestId" &&
          !CONFIRMATIONS.includes(key) &&
          !key.startsWith("$"),
      )
      .map(([key, value]) => `${key}=${String(value)}`)
      .sort(),
  );
  const attempt =
    previous?.signature === signature
      ? previous
      : { signature, id: newId(), confirmed: {} };
  const confirmed: Record<string, string> = { ...attempt.confirmed };
  for (const key of CONFIRMATIONS) {
    const value = form.get(key);
    if (value) confirmed[key] = String(value);
    if (confirmed[key]) form.set(key, confirmed[key]);
  }
  form.set("requestId", attempt.id);
  return { ...attempt, confirmed };
}
