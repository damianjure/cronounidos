import type { SupabaseClient } from "@supabase/supabase-js";

type Result = { data?: unknown; error?: unknown; count?: number };

/**
 * A Supabase stand-in: every table query resolves to the table's result
 * whatever filters are chained, and every rpc to its own result. Names that
 * are not given answer with an empty list; a result with `error` fails.
 */
export function fakeClient(
  tables: Record<string, Result> = {},
  rpcs: Record<string, Result> = {},
) {
  const calls: string[] = [];
  const chain = (result: Result) => {
    const c: unknown = new Proxy(
      {},
      {
        get: (_, prop) =>
          prop === "then"
            ? (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
                Promise.resolve({ data: [], error: null, ...result }).then(
                  ok,
                  ko,
                )
            : () => c,
      },
    );
    return c;
  };
  const client = {
    from: (table: string) => {
      calls.push(`from:${table}`);
      return chain(tables[table] ?? {});
    },
    rpc: (name: string) => {
      calls.push(`rpc:${name}`);
      return Promise.resolve({ data: [], error: null, ...(rpcs[name] ?? {}) });
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

export const ME = "20000000-0000-4000-8000-000000000001";
export const ORG = "30000000-0000-4000-8000-000000000001";
export const MEETING = "10000000-0000-4000-8000-000000000001";
export const ASSIGNMENT = "40000000-0000-4000-8000-000000000001";

export function notice(
  n: number,
  kind: string,
  over: Record<string, unknown> = {},
) {
  return {
    id: `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    kind,
    assignment_id: null,
    meeting_id: MEETING,
    payload_json: { title: "Culto dominical", date: "2099-01-04" },
    created_at: "2026-12-19T15:00:00.000Z",
    read_at: null,
    ...over,
  };
}

export function note(n: number, over: Record<string, unknown> = {}) {
  return {
    id: `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    body: "Texto secreto de la nota",
    createdAt: "2026-12-19T16:00:00.000Z",
    author: "Lucía",
    mine: false,
    meetingId: null,
    meetingTitle: null,
    teams: ["Sonido"],
    withMentions: false,
    replyCount: 0,
    lastReplyAt: null,
    lastReplyAuthor: null,
    lastReplyMine: null,
    unread: true,
    archived: false,
    ...over,
  };
}

export function approved(client: SupabaseClient) {
  return {
    state: "approved" as const,
    user: { id: ME },
    orgId: ORG,
    client,
    profileComplete: true,
  } as never;
}
