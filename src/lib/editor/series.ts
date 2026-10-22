const day = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_SERIES = 12;
// Calendar dates every 7 days from `start` through `until` (inclusive),
// computed in UTC so daylight-saving changes never shift a day.
export function weeklyDates(start: string, until: string) {
  if (!day.test(start) || !day.test(until)) throw new Error("Fecha inválida.");
  const first = Date.parse(`${start}T12:00:00Z`);
  const last = Date.parse(`${until}T12:00:00Z`);
  if (Number.isNaN(first) || Number.isNaN(last))
    throw new Error("Fecha inválida.");
  const dates: string[] = [];
  for (let t = first; t <= last; t += 7 * 86400000)
    dates.push(new Date(t).toISOString().slice(0, 10));
  if (dates.length < 2)
    throw new Error("Elegí una fecha final para crear al menos dos reuniones.");
  if (dates.length > MAX_SERIES)
    throw new Error(`Podés crear hasta ${MAX_SERIES} reuniones por vez.`);
  return dates;
}
