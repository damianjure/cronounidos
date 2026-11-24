import { dateTileParts, type DateTileKind } from "@/lib/date-tile";

/**
 * Ficha de fecha ancla (lámina V2): mes abreviado y día; con
 * `kind="weekday"`, el día de la semana y el día («Dom 22»).
 */
export function DateTile({
  date,
  kind = "month",
}: {
  date: string;
  kind?: DateTileKind;
}) {
  const { label, day } = dateTileParts(date, kind);
  return (
    <span className="date-tile" aria-hidden="true">
      <span>{label}</span>
      <strong>{day}</strong>
    </span>
  );
}
