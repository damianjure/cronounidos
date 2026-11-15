const SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;
// A real calendar day written YYYY-MM-DD; «2026-02-31» is not one (COMP-9).
export function isIsoDay(value: string | undefined): value is string {
  const match = value ? SHAPE.exec(value) : null;
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
// from/to with invalid days dropped and a reversed range put in order.
export function orderedRange(
  from: string | undefined,
  to: string | undefined,
): { from: string | null; to: string | null } {
  const a = isIsoDay(from) ? from : null;
  const b = isIsoDay(to) ? to : null;
  return a && b && a > b ? { from: b, to: a } : { from: a, to: b };
}
