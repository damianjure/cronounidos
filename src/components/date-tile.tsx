/** Ficha de fecha ancla (lámina V2): mes abreviado y día. */
export function DateTile({ date }: { date: string }) {
  const d = new Date(`${date}T12:00:00Z`);
  const month = d
    .toLocaleDateString("es-AR", { month: "short", timeZone: "UTC" })
    .replace(".", "");
  return (
    <span className="date-tile" aria-hidden="true">
      <span>{month}</span>
      <strong>{d.getUTCDate()}</strong>
    </span>
  );
}
