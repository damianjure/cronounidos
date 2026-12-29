import { argentinaDate } from "@/lib/schedule-list";

const month = new Intl.DateTimeFormat("es-AR", {
  month: "short",
  timeZone: "UTC",
});
const noon = (date: string) => new Date(`${date}T12:00:00Z`);

/**
 * The number that leads a row with a date: how many days are left («8 días»,
 * «Hoy»), and the day itself once it is past («27 dic»). It never replaces the
 * date: the row says it too.
 */
export function dateTileParts(date: string, today = argentinaDate()) {
  const days = Math.round(
    (noon(date).getTime() - noon(today).getTime()) / 86_400_000,
  );
  if (days === 0) return { number: "Hoy", label: "" };
  if (days > 0)
    return { number: String(days), label: days > 1 ? "días" : "día" };
  return {
    number: String(noon(date).getUTCDate()),
    label: month.format(noon(date)).replace(".", ""),
  };
}
