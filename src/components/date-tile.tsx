import { calendarDateTileParts, dateTileParts } from "@/lib/date-tile";

/**
 * The big number a row with a date starts with: days left, or the day once it
 * is past. Decoration for a glance: the row must say the date in words too.
 */
export function DateTile({
  date,
  countdown = true,
}: {
  date: string;
  countdown?: boolean;
}) {
  const { number, label } = countdown
    ? dateTileParts(date)
    : calendarDateTileParts(date);
  return (
    <span className="date-tile" aria-hidden="true">
      <strong>{number}</strong>
      {label && <span>{label}</span>}
    </span>
  );
}
