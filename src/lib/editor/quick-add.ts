import { searchText } from "./presentation";

/** Type chips shown under the quick field before «Más». */
export const QUICK_CHIPS = 4;

/**
 * What the quick field offers for what was typed: the activity types that
 * still match (all of them when nothing is typed) and the type whose name is
 * exactly what was typed, if any. Accents and case do not matter.
 */
export function quickAddMatches<T extends { name: string }>(
  types: T[],
  text: string,
): { chips: T[]; exact: T | null } {
  const query = searchText(text);
  const pool = query
    ? types.filter((type) => searchText(type.name).includes(query))
    : types;
  const exact = query
    ? (types.find((type) => searchText(type.name) === query) ?? null)
    : null;
  return { chips: pool.slice(0, QUICK_CHIPS), exact };
}
