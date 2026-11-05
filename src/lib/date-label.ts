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

// Preserve distinguishing names; only remove a separate trailing segment that
// repeats the same date. Invalid dates stay visible rather than being guessed.
export function meetingOptionLabel(iso: string, title: string) {
  const long = dateLabel(iso);
  if (long === iso) return `${iso} · ${title}`;
  const day = long.replace(/ de \d{4}$/, "");
  const segments = title.split(" · ");
  const last = segments.at(-1)?.toLocaleLowerCase("es-AR") ?? "";
  const dateText = day.toLocaleLowerCase("es-AR");
  if (
    segments.length > 1 &&
    (last === dateText ||
      last.endsWith(` ${dateText}`) ||
      last.endsWith(` ${long.toLocaleLowerCase("es-AR")}`))
  )
    segments.pop();
  const weekday = new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T12:00:00Z`));
  return `${weekday} ${shortDateLabel(iso)} · ${segments.join(" · ")}`;
}
