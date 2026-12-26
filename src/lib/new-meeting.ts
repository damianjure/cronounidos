import type { CopyOptions } from "@/lib/editor/model";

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

/** Rows shown per group in «Copiar una reunión»; the rest wait behind «Ver N más». */
export const COPY_SOURCES_VISIBLE = 3;

/**
 * Splits the `latestPerMeeting` order into «Pasadas» (up to today) and
 * «Próximas», keeping each group's order, with the rows shown at first and how
 * many wait behind «Ver N más».
 */
export function groupCopySources(rows: PreviousMeeting[], today: string) {
  const past = rows.filter((row) => row.date <= today);
  const ahead = rows.filter((row) => row.date > today);
  return {
    past,
    ahead,
    visiblePast: past.slice(0, COPY_SOURCES_VISIBLE),
    visibleAhead: ahead.slice(0, COPY_SOURCES_VISIBLE),
    morePast: Math.max(0, past.length - COPY_SOURCES_VISIBLE),
    moreAhead: Math.max(0, ahead.length - COPY_SOURCES_VISIBLE),
  };
}

/** How many weeks ahead the next free date is searched before giving up. */
const FREE_DATE_WEEKS = 52;

/**
 * The first day after `busy`, the same weekday, that is not in `taken`
 * (decided 17/12/2026: a copy whose proposed day already has a meeting offers
 * the next free one). `null` when a year of weeks is busy or the date is
 * malformed.
 */
export function nextFreeDate(busy: string, taken: Iterable<string>) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(busy) || Number.isNaN(at(busy).getTime()))
    return null;
  const used = new Set(taken);
  for (let week = 1; week <= FREE_DATE_WEEKS; week += 1) {
    const date = plusDays(busy, week * 7);
    if (!used.has(date)) return date;
  }
  return null;
}

/** «dom», «lun»… of a stored date or weekday number. */
export const WEEKDAY_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** What «En blanco» brings already filled in; every part can be changed. */
export type BlankProposal = {
  /** The meeting it comes from, named on screen. */
  from: string;
  when: string;
  date: string;
  startLocalTime: string;
  teamIds: string[];
};

/**
 * «En blanco» proposes the last meeting's weekday and time on the next day
 * without a meeting (decided 24/12/2026). The title is never proposed.
 */
export function proposedBlank(
  last: PreviousMeeting | undefined,
  taken: string[],
  today: string,
): Omit<BlankProposal, "teamIds"> | null {
  if (!last) return null;
  const next = proposedCopyDate(last.date, today);
  return {
    from: last.title,
    when: `${WEEKDAY_SHORT[at(last.date).getUTCDay()]} ${last.startLocalTime}`,
    date: taken.includes(next) ? (nextFreeDate(next, taken) ?? "") : next,
    startLocalTime: last.startLocalTime,
  };
}

const COPY_PART_NAMES: Record<keyof CopyOptions, string> = {
  structure: "estructura",
  responsibles: "responsables",
  songs: "canciones",
  announcements: "anuncios",
  notes: "notas y mensaje",
  resources: "recursos",
};

/** «Todo menos notas y mensaje»: what a copy brings, in one line. */
export function copyOptionsSummary(options: CopyOptions) {
  const keys = Object.keys(COPY_PART_NAMES) as (keyof CopyOptions)[];
  const left = keys
    .filter((key) => !options[key])
    .map((k) => COPY_PART_NAMES[k]);
  const kept = keys
    .filter((key) => options[key])
    .map((k) => COPY_PART_NAMES[k]);
  if (left.length === 0) return "Todo";
  if (kept.length === 0) return "Nada";
  const text =
    left.length <= 2 ? `todo menos ${left.join(" y ")}` : kept.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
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
