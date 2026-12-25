import { dateTileParts, type DateTileKind } from "@/lib/date-tile";

/**
 * Ficha de fecha ancla (lámina V2): mes abreviado y día; con
 * `kind="weekday"`, el día de la semana y el día («Dom 22»); con `month`,
 * también el mes debajo («Dom 22 nov»), donde es la única fecha a la vista.
 */
export function DateTile({
  date,
  kind = "month",
  month = false,
}: {
  date: string;
  kind?: DateTileKind;
  month?: boolean;
}) {
  const { label, day } = dateTileParts(date, kind);
  return (
    <span className="date-tile" aria-hidden="true">
      <span>{label}</span>
      <strong>{day}</strong>
      {month && <span>{dateTileParts(date).label}</span>}
    </span>
  );
}
