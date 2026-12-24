/** `max_rows` in supabase/config.toml: the API cuts longer answers silently. */
export const PAGE_SIZE = 1000;

type Result = { data: unknown; error: unknown };
type Pageable = {
  order(column: string): Pageable;
  range(from: number, to: number): PromiseLike<Result>;
};

/**
 * Reads a whole list. The first request is the query as it is, so a list that
 * fits costs one round trip. A full answer may be cut: it is read again in
 * pages, ordered by the query's own order plus `tieBreakers`, which together
 * must tell every row apart. A failed page fails the whole read.
 *
 * `query` must build a new request on every call.
 *
 * Two limits, only for lists that reach the cap: an order written inside a
 * database function is replaced by `tieBreakers`, and a row added or removed
 * between two pages can be skipped or repeated until the next load.
 */
export async function readAll<R extends Result>(
  query: () => PromiseLike<R>,
  tieBreakers: string[],
): Promise<R> {
  const first = await query();
  if (!Array.isArray(first.data) || first.data.length < PAGE_SIZE) return first;
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    let ordered = query() as unknown as Pageable;
    for (const column of tieBreakers) ordered = ordered.order(column);
    const page = (await ordered.range(from, from + PAGE_SIZE - 1)) as R;
    if (page.error || !Array.isArray(page.data)) return { ...page, data: null };
    rows.push(...page.data);
    if (page.data.length < PAGE_SIZE) return { ...first, data: rows };
  }
}
