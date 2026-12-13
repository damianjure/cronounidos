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

/** The latest of each meeting: by usual meeting, else by title. */
export function latestPerMeeting(rows: PreviousMeeting[]) {
  const latest = new Map<string, PreviousMeeting>();
  for (const row of rows) {
    const key = row.baseId ?? `t:${row.title.trim().toLocaleLowerCase("es")}`;
    const seen = latest.get(key);
    if (
      !seen ||
      `${row.date}T${row.startLocalTime}` >
        `${seen.date}T${seen.startLocalTime}`
    )
      latest.set(key, row);
  }
  return [...latest.values()].sort((a, b) =>
    `${b.date}T${b.startLocalTime}`.localeCompare(
      `${a.date}T${a.startLocalTime}`,
    ),
  );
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
