// A stand-in for the database API that cuts every answer at `max_rows`, like
// the real one does, without telling anybody.
export const CAP = 1000;

export type Request = {
  source: string;
  orders: string[];
  range: [number, number] | null;
};

export function cappedClient(
  rows: Record<string, unknown[]>,
  options: {
    rpc?: (name: string) => unknown;
    failSecondPage?: string;
  } = {},
) {
  const requests: Request[] = [];
  const query = (source: string, fallback?: unknown) => {
    const orders: string[] = [];
    let range: [number, number] | null = null;
    let single = false;
    const run = () => {
      requests.push({ source, orders: [...orders], range });
      const all = rows[source];
      if (!all) return { data: fallback ?? (single ? null : []), error: null };
      const from = range?.[0] ?? 0;
      if (from > 0 && options.failSecondPage === source)
        return { data: null, error: { message: "boom" } };
      const to = Math.min(range?.[1] ?? Infinity, from + CAP - 1);
      return { data: all.slice(from, to + 1), error: null };
    };
    const chain: unknown = new Proxy(() => chain, {
      get: (_target, key) => {
        if (key === "then")
          return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
            Promise.resolve(run()).then(ok, ko);
        if (key === "order")
          return (column: string) => (orders.push(column), chain);
        if (key === "range")
          return (from: number, to: number) => ((range = [from, to]), chain);
        if (key === "maybeSingle" || key === "single")
          return () => ((single = true), chain);
        return () => chain;
      },
    });
    return chain;
  };
  return {
    requests,
    of: (source: string) => requests.filter((r) => r.source === source),
    client: {
      from: (table: string) => query(table),
      rpc: (name: string) =>
        query(name, options.rpc ? options.rpc(name) : false),
    },
  };
}
