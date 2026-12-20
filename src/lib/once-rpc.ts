import type { SupabaseClient } from "@supabase/supabase-js";

type RpcRead = PromiseLike<{ data: unknown; error: unknown }>;
export type OnceRpc = (fn: string, args: Record<string, unknown>) => RpcRead;

/**
 * `client.rpc` that answers a repeated name with the same arguments once.
 * Built per render, so nothing outlives the request or crosses users.
 */
export function onceRpc(client: SupabaseClient): OnceRpc {
  const seen = new Map<string, RpcRead>();
  return (fn, args) => {
    const key = `${fn}:${JSON.stringify(args)}`;
    let read = seen.get(key);
    if (!read) {
      read = Promise.resolve(client.rpc(fn, args));
      seen.set(key, read);
    }
    return read;
  };
}
