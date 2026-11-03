import type { LiveSnapshot } from "@/lib/live/model";

// Pilot metrics computed on each screen from server instants, so devices with
// a wrong local clock still report comparable numbers.
const MAX_UPDATE_MS = 60_000;
const MIN_UPDATE_MS = -500;

// Time from the server instant a block started to the moment this screen
// shows it. Null when the read did not change the active block, or when the
// gap is not a propagation delay (a screen opened minutes later).
export function updateLatencyMs(
  previous: LiveSnapshot,
  next: LiveSnapshot,
  shownAtServerMs: number,
) {
  if (
    !next.activeBlockId ||
    next.version <= previous.version ||
    next.activeBlockId === previous.activeBlockId
  )
    return null;
  const started = next.blocks.find(
    (block) => block.id === next.activeBlockId,
  )?.actualStart;
  if (!started) return null;
  const value = Math.round(shownAtServerMs - Date.parse(started));
  if (value < MIN_UPDATE_MS || value > MAX_UPDATE_MS) return null;
  return Math.max(0, value);
}

// How far the on-screen timer, extrapolated with the local clock since the
// previous read, was from the server time of the new read.
export function driftMs(
  previous: { server: number; local: number } | null,
  local: number,
  server: number,
) {
  if (!previous) return null;
  return Math.round(
    Math.abs(previous.server + (local - previous.local) - server),
  );
}
