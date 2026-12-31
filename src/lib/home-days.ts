// Plain calendar days («2026-12-31»), with no time zone of their own.
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

export function addDays(iso: string, days: number) {
  const date = at(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today and the six days after it. */
export function weekDays(today: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i));
}

/** The days of a month, Monday first: null for the cells before the 1st. */
export function monthCells(iso: string): (string | null)[] {
  const first = `${iso.slice(0, 7)}-01`;
  const blanks = (at(first).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array(blanks).fill(null);
  for (let day = first; day.slice(0, 7) === first.slice(0, 7);)
    [cells[cells.length], day] = [day, addDays(day, 1)];
  return cells;
}
