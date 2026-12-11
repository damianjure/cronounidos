// One of six team tones (tokens --team-N). Teams are created by each church and
// carry no color (DESIGN.md · Tonos de equipo).
//
// 08/12/2026 (owner): tones follow the order of the church's teams (by name),
// so two teams never share a tone while there are six or fewer. `teamTone` is
// the fallback when that list is not at hand: same id, same tone.
export const TEAM_TONES = 6;

export function teamTone(teamId: string): number {
  let hash = 0;
  for (const ch of teamId) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return hash % TEAM_TONES;
}

/** Tone of every team of the church: by name, then id, in turn. */
export function teamTones(
  teams: { id: string; name: string }[],
): Map<string, number> {
  const sorted = [...teams].sort(
    (a, b) =>
      a.name.localeCompare(b.name, "es", { sensitivity: "base" }) ||
      a.id.localeCompare(b.id),
  );
  return new Map(sorted.map((t, i) => [t.id, i % TEAM_TONES]));
}
