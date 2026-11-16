const monthFormatter = new Intl.DateTimeFormat("es-AR", {
  month: "short",
  timeZone: "UTC",
});
/** Ficha de fecha ancla (lámina V2): mes abreviado y día. */
export function DateTile({ date }: { date: string }) {
  const d = new Date(`${date}T12:00:00Z`);
  const month = monthFormatter.format(d).replace(".", "");
  return (
    <span className="date-tile" aria-hidden="true">
      <span>{month}</span>
      <strong>{d.getUTCDate()}</strong>
    </span>
  );
}
