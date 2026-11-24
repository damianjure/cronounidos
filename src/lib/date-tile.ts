const monthFormatter = new Intl.DateTimeFormat("es-AR", {
  month: "short",
  timeZone: "UTC",
});
const weekdayFormatter = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});

export type DateTileKind = "month" | "weekday";

const cleaned = (text: string) => text.replace(".", "");

/**
 * What a date tile prints: «nov 19» (month, the original tile) or «dom 22»
 * (weekday, the phone UI of 24/11/2026). The CSS capitalises the small line.
 */
export function dateTileParts(date: string, kind: DateTileKind = "month") {
  const d = new Date(`${date}T12:00:00Z`);
  const formatter = kind === "weekday" ? weekdayFormatter : monthFormatter;
  return { label: cleaned(formatter.format(d)), day: d.getUTCDate() };
}
