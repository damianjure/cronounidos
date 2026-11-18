import type { LiveSnapshot } from "@/lib/live/model";

// «Ahora» and «Sigue» for the En vivo moment: names only, read from the same
// snapshot the console uses.
export function liveNowNext(snapshot: LiveSnapshot) {
  const named = snapshot.blocks.filter((b) => b.kind !== "free");
  const active = named.find((b) => b.id === snapshot.activeBlockId);
  const next = named.find((b) => b.status === "pending" && b !== active);
  return {
    status: snapshot.status,
    now: active?.name ?? null,
    next: next?.name ?? null,
  };
}
