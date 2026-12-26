const formatter = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export function dateLabel(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const date = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso
    ? iso
    : formatter.format(date);
}
const shortFormatter = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export function shortDateLabel(iso: string) {
  return dateLabel(iso) === iso
    ? iso
    : shortFormatter.format(new Date(`${iso}T12:00:00Z`));
}
/** «Dom 03/01» → «Dom 3/1». */
export const unpaddedDay = (label: string) => label.replace(/\b0(?=\d)/g, "");
// Times are always 24h: es-AR defaults to "10:05 a. m.", which clashes with
// the editor and the published plan.
const timeFormatters = new Map<string, Intl.DateTimeFormat>();
function timeFormatter(timeZone: string, seconds: boolean, withDate: boolean) {
  const key = `${timeZone}|${seconds}|${withDate}`;
  let formatter = timeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("es-AR", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: seconds ? "2-digit" : undefined,
      hourCycle: "h23",
      ...(withDate
        ? { day: "2-digit", month: "2-digit", year: "numeric" }
        : {}),
    });
    timeFormatters.set(key, formatter);
  }
  return formatter;
}
function instant(value: string | number | Date) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
export function timeLabel(
  value: string | number | Date,
  timeZone: string,
  { seconds = false }: { seconds?: boolean } = {},
) {
  const date = instant(value);
  return date ? timeFormatter(timeZone, seconds, false).format(date) : "—";
}
export function dateTimeLabel(value: string | number | Date, timeZone: string) {
  const date = instant(value);
  return date
    ? timeFormatter(timeZone, false, true).format(date).replace(", ", " ")
    : "—";
}

// Only remove a separate trailing segment that repeats the same date,
// never a distinctive meeting name. Invalid dates leave the title untouched.
export function titleWithoutDate(title: string, iso: string) {
  const long = dateLabel(iso);
  if (long === iso) return title;
  const day = long.replace(/ de \d{4}$/, "").toLocaleLowerCase("es-AR");
  const segments = title.split(" · ");
  const last = segments.at(-1)?.toLocaleLowerCase("es-AR") ?? "";
  if (
    segments.length > 1 &&
    (last === day ||
      last.endsWith(` ${day}`) ||
      last.endsWith(` ${long.toLocaleLowerCase("es-AR")}`))
  )
    segments.pop();
  return segments.join(" · ");
}
const weekdayFormatter = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
/** «vie 11 dic»: the short form for a list row; an invalid date stays as is. */
export function weekdayDateLabel(iso: string) {
  return dateLabel(iso) === iso
    ? iso
    : `${weekdayFormatter.format(new Date(`${iso}T12:00:00Z`))} ${shortDateLabel(iso)}`;
}
// Preserve distinguishing names; invalid dates stay visible rather than guessed.
export function meetingOptionLabel(iso: string, title: string) {
  if (dateLabel(iso) === iso) return `${iso} · ${title}`;
  const weekday = weekdayFormatter.format(new Date(`${iso}T12:00:00Z`));
  return `${weekday} ${shortDateLabel(iso)} · ${titleWithoutDate(title, iso)}`;
}
const fullFormatters = new Map<string, Intl.DateTimeFormat>();
/** «sábado, 15 de noviembre de 2026» en la zona horaria de la reunión. */
export function fullDateLabel(value: string | number | Date, timeZone: string) {
  let f = fullFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("es-AR", { timeZone, dateStyle: "full" });
    fullFormatters.set(timeZone, f);
  }
  return f.format(new Date(value));
}
