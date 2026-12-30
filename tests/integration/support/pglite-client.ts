import type { PGlite } from "@electric-sql/pglite";

// A small Supabase-shaped client over PGlite, so server actions and readers can
// run against every migration with the row-level policies of one user. It
// covers only the builder calls those actions use: select (with exact counts),
// insert, delete, eq/neq/is/not-is/gte/lte/gt/in/or filters, order, limit,
// maybeSingle and rpc.
// Every statement runs as `authenticated` with that user's id, one at a time
// (a lock keeps a `Promise.all` from mixing two users' roles).

type Failure = { message: string; code?: string };
type Answer = {
  data: unknown;
  error: Failure | null;
  count?: number | null;
};

let queue: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

// PostgREST answers dates and timestamps as text; PGlite would parse them.
const AS_TEXT = (v: string) => v;
const PARSERS = { 1082: AS_TEXT, 1114: AS_TEXT, 1184: AS_TEXT };

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;
const value = (v: unknown) =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? JSON.stringify(v)
    : v;

export function pgliteClient(db: PGlite, userId: string) {
  async function run(sql: string, params: unknown[]) {
    return serial(async () => {
      await db.exec(
        `set role authenticated;select set_config('request.jwt.claim.sub','${userId}',false)`,
      );
      try {
        return await db.query<Record<string, unknown>>(sql, params, {
          parsers: PARSERS,
        });
      } finally {
        await db.exec(
          "reset role;select set_config('request.jwt.claim.sub','',false)",
        );
      }
    });
  }
  const failed = (e: unknown): Answer => ({
    data: null,
    error: {
      message: e instanceof Error ? e.message : String(e),
      code: (e as { code?: string })?.code,
    },
  });

  class Query implements PromiseLike<Answer> {
    private where: string[] = [];
    private params: unknown[] = [];
    private columns = "*";
    private count = false;
    private head = false;
    private rows: Record<string, unknown>[] | null = null;
    private sort: string[] = [];
    private max: number | null = null;
    private one = false;
    private removing = false;

    constructor(private table: string) {}

    private param(v: unknown) {
      this.params.push(value(v));
      return `$${this.params.length}`;
    }
    select(columns = "*", options?: { count?: "exact"; head?: boolean }) {
      this.columns = columns;
      this.count = options?.count === "exact";
      this.head = !!options?.head;
      return this;
    }
    insert(rows: Record<string, unknown> | Record<string, unknown>[]) {
      this.rows = Array.isArray(rows) ? rows : [rows];
      return this;
    }
    delete() {
      this.removing = true;
      return this;
    }
    eq(column: string, v: unknown) {
      this.where.push(`${quote(column)} = ${this.param(v)}`);
      return this;
    }
    gte(column: string, v: unknown) {
      this.where.push(`${quote(column)} >= ${this.param(v)}`);
      return this;
    }
    neq(column: string, v: unknown) {
      this.where.push(`${quote(column)} <> ${this.param(v)}`);
      return this;
    }
    lte(column: string, v: unknown) {
      this.where.push(`${quote(column)} <= ${this.param(v)}`);
      return this;
    }
    gt(column: string, v: unknown) {
      this.where.push(`${quote(column)} > ${this.param(v)}`);
      return this;
    }
    is(column: string, v: null) {
      if (v !== null) throw new Error("is() only supports null here");
      this.where.push(`${quote(column)} is null`);
      return this;
    }
    not(column: string, operator: "is", v: null) {
      if (operator !== "is" || v !== null)
        throw new Error("not() only supports «is null» here");
      this.where.push(`${quote(column)} is not null`);
      return this;
    }
    in(column: string, values: unknown[]) {
      this.where.push(
        `${quote(column)}::text = any(${this.param(values.map(String))}::text[])`,
      );
      return this;
    }
    /** Only «column.is.null» and «column.eq.value», as the readers use it. */
    or(filters: string) {
      const parts = filters.split(",").map((filter) => {
        const [column = "", operator, ...rest] = filter.split(".");
        if (operator === "is" && rest[0] === "null")
          return `${quote(column)} is null`;
        if (operator === "eq")
          return `${quote(column)} = ${this.param(rest.join("."))}`;
        throw new Error("or() only supports is.null and eq here");
      });
      this.where.push(`(${parts.join(" or ")})`);
      return this;
    }
    order(column: string, options?: { ascending?: boolean }) {
      this.sort.push(
        `${quote(column)} ${options?.ascending === false ? "desc" : "asc"}`,
      );
      return this;
    }
    limit(n: number) {
      this.max = n;
      return this;
    }
    maybeSingle() {
      this.one = true;
      return this;
    }

    private async execute(): Promise<Answer> {
      const table = `public.${quote(this.table)}`;
      if (this.rows) {
        if (!this.rows.length) return { data: null, error: null };
        const keys = Object.keys(this.rows[0]!);
        const values = this.rows
          .map((row) => `(${keys.map((k) => this.param(row[k])).join(",")})`)
          .join(",");
        await run(
          `insert into ${table} (${keys.map(quote).join(",")}) values ${values}`,
          this.params,
        );
        return { data: null, error: null };
      }
      const where = this.where.length
        ? ` where ${this.where.join(" and ")}`
        : "";
      if (this.removing) {
        await run(`delete from ${table}${where}`, this.params);
        return { data: null, error: null };
      }
      let count: number | null = null;
      if (this.count) {
        const r = await run(
          `select count(*)::int as n from ${table}${where}`,
          this.params,
        );
        count = r.rows[0]!.n as number;
      }
      if (this.head) return { data: null, error: null, count };
      const order = this.sort.length ? ` order by ${this.sort.join(",")}` : "";
      const limit = this.max === null ? "" : ` limit ${this.max}`;
      const r = await run(
        `select ${this.columns} from ${table}${where}${order}${limit}`,
        this.params,
      );
      if (this.one) {
        if (r.rows.length > 1)
          return failed(new Error("maybeSingle: more than one row"));
        return { data: r.rows[0] ?? null, error: null, count };
      }
      return { data: r.rows, error: null, count };
    }

    then<A = Answer, B = never>(
      ok?: ((answer: Answer) => A | PromiseLike<A>) | null,
      fail?: ((reason: unknown) => B | PromiseLike<B>) | null,
    ): PromiseLike<A | B> {
      return this.execute().catch(failed).then(ok, fail);
    }
  }

  return {
    from: (table: string) => new Query(table),
    rpc: async (name: string, args: Record<string, unknown> = {}) => {
      const keys = Object.keys(args);
      const call = keys.map((k, i) => `${quote(k)} => $${i + 1}`).join(",");
      try {
        const params = keys.map((k) => value(args[k]));
        // «returns table» answers a list of rows, as PostgREST does.
        const table = await serial(() =>
          db.query(
            "select 1 from pg_proc where pronamespace='public'::regnamespace and proname=$1 and proretset and prorettype='record'::regtype",
            [name],
          ),
        );
        if (table.rows.length) {
          const r = await run(
            `select * from public.${quote(name)}(${call})`,
            params,
          );
          return { data: r.rows, error: null } as Answer;
        }
        const r = await run(
          `select public.${quote(name)}(${call}) as result`,
          params,
        );
        return { data: r.rows[0]?.result ?? null, error: null } as Answer;
      } catch (e) {
        return failed(e);
      }
    },
  };
}
