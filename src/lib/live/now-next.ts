import { liveNotes, notesByTeam } from "@/lib/live/live-notes";
import { liveFocus, liveTiming, type LiveSnapshot } from "@/lib/live/model";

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

// En vivo for someone who only follows the meeting (Integrante, screen 9):
// what is on now, when it is their turn and the whole program as a list.
export type MyLiveBlocks = {
  blockIds: string[];
  fullName: string | null;
  /** The note the manager left on this person's own assignment, by activity. */
  personalNotes?: Record<string, string>;
  /** Notes on meeting posts (no activity): they go with every turn of the person. */
  postNotes?: string[];
};
export function integranteView(
  snapshot: LiveSnapshot,
  mine: MyLiveBlocks,
  clock = Date.parse(snapshot.serverNow),
  /** Team names by id, only for who plans: they receive every team's notes. */
  teamNames: Record<string, string> | null = null,
) {
  // A snapshot without a readable server time falls back to this machine's.
  const now = Number.isFinite(clock) ? clock : Date.now();
  const timing = liveTiming(snapshot, now);
  const focus = liveFocus(snapshot, timing, now);
  const minutes = (seconds: number) => Math.max(0, Math.ceil(seconds / 60));
  const mineIds = new Set(mine.blockIds);
  const source = new Map(snapshot.blocks.map((b) => [b.id, b]));
  const turn =
    snapshot.status === "finished"
      ? undefined
      : timing.blocks.find(
          (b) =>
            b.kind !== "free" && b.status === "pending" && mineIds.has(b.id),
        );
  const myRole = (id: string) =>
    source
      .get(id)
      ?.people.find((p) => mine.fullName && p.name === mine.fullName)?.role ??
    null;
  /** The teams of an activity: they give it its color. */
  const teamsOf = (id: string) =>
    source.get(id)?.people.map((p) => p.team) ?? [];
  const notesOf = (id: string) => {
    const block = source.get(id);
    const personal = [
      mine.personalNotes?.[id]?.trim(),
      ...(mineIds.has(id) ? (mine.postNotes ?? []) : []),
    ].filter((text): text is string => !!text);
    const grouped = block && teamNames ? notesByTeam(block, teamNames) : null;
    // With one team there is nothing to tell apart: its notes stay in sight.
    const byTeam = grouped && grouped.teams.length > 1 ? grouped : null;
    const notes = [
      ...(byTeam ? byTeam.shared : block ? liveNotes(block) : []),
      ...[...new Set(personal)].map((text, i) => ({
        key: `personal-${i}`,
        label: "Tu nota",
        text,
      })),
    ];
    return { notes, teamNotes: byTeam?.teams ?? [] };
  };
  const first = timing.blocks.find((b) => b.kind !== "free");
  // Before the start nothing has begun: the first block is what comes first.
  const upcoming =
    snapshot.status === "finished"
      ? undefined
      : snapshot.status === "ready"
        ? first
        : timing.blocks.find(
            (b) =>
              b.kind !== "free" &&
              b.status === "pending" &&
              b.id !== snapshot.activeBlockId,
          );
  return {
    status: snapshot.status,
    closedAt: snapshot.closedAt,
    canOperate: snapshot.canOperate,
    // Planned start of the meeting (what «Empieza a las» says before the live).
    startsAt: first ? Date.parse(first.plannedStart) : null,
    // Before the start the plan is the promise; once running, the recalculation.
    next: upcoming
      ? {
          name: upcoming.name,
          teams: teamsOf(upcoming.id),
          at:
            snapshot.status === "ready"
              ? Date.parse(upcoming.plannedStart)
              : upcoming.estimatedStart,
        }
      : null,
    now:
      focus.active && !focus.free
        ? {
            name: focus.active.name,
            teams: teamsOf(focus.active.id),
            startedAt: focus.active.estimatedStart,
            remainingMinutes: minutes(focus.remainingSeconds),
            overtime: focus.overtimeSeconds > 0,
            mine: mineIds.has(focus.active.id),
            role: mineIds.has(focus.active.id) ? myRole(focus.active.id) : null,
            ...notesOf(focus.active.id),
          }
        : null,
    turn: turn
      ? {
          id: turn.id,
          name: turn.name,
          teams: teamsOf(turn.id),
          role: myRole(turn.id),
          ...notesOf(turn.id),
          startsAt: turn.estimatedStart,
          inMinutes: minutes((turn.estimatedStart - now) / 1000),
        }
      : null,
    program: timing.blocks
      .filter((b) => b.kind !== "free")
      .map((b) => ({
        id: b.id,
        name: b.name,
        teams: teamsOf(b.id),
        status: b.status,
        // The current block shows when it really began, not when it was planned.
        at:
          b.status === "pending" || b.id === snapshot.activeBlockId
            ? b.estimatedStart
            : Date.parse(b.plannedStart),
        mine: mineIds.has(b.id),
        current: b.id === snapshot.activeBlockId,
      })),
  };
}
/** «4 canciones · primera: Camino abierto» (or nothing without songs). */
export function songsSummary(titles: string[]) {
  if (titles.length === 0) return null;
  return `${titles.length} ${titles.length === 1 ? "canción" : "canciones"} · primera: ${titles[0]}`;
}
