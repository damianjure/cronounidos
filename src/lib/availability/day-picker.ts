// Pure rules of the day picker (the component only holds the state).
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Pluralised count used on the submit button: «3 días». */
export function daysCount(n: number) {
  return `${n} ${n === 1 ? "día" : "días"}`;
}

/** Days grouped by month (`YYYY-MM`), each group sorted; months in order. */
export function groupByMonth(days: string[]): string[][] {
  const groups = new Map<string, string[]>();
  for (const d of [...new Set(days)].sort())
    groups.set(d.slice(0, 7), [...(groups.get(d.slice(0, 7)) ?? []), d]);
  return [...groups.values()];
}

export function toggleDay(selected: ReadonlySet<string>, day: string) {
  const next = new Set(selected);
  if (next.has(day)) next.delete(day);
  else next.add(day);
  return next;
}

/** Selects the whole month, or clears it when it was already all selected. */
export function toggleMonth(selected: ReadonlySet<string>, month: string[]) {
  const next = new Set(selected);
  const every = month.every((d) => next.has(d));
  for (const d of month) {
    if (every) next.delete(d);
    else next.add(d);
  }
  return next;
}

/**
 * Adds a free day: a valid ISO day, not before today. Returns `null` when it
 * is refused; otherwise the new extra days (the offered ones add nothing) and
 * the selection with that day on.
 */
export function addExtraDay(
  state: { offered: string[]; extras: string[]; selected: ReadonlySet<string> },
  day: string,
  today: string,
) {
  if (!ISO_DAY.test(day) || day < today) return null;
  const extras = state.offered.includes(day)
    ? state.extras
    : [...new Set([...state.extras, day])].sort();
  return { extras, selected: new Set(state.selected).add(day) };
}

/** Wording of the submit button once the script runs. */
export function submitLabel(
  count: number,
  fallback: string,
  verb = "Preguntar",
) {
  return count > 0 ? `${verb} ${daysCount(count)}` : fallback;
}
