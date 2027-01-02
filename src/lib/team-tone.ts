// One of eight team tones (tokens --team-N). Teams are created by each church and
// carry no color (DESIGN.md · Tonos de equipo).
//
// 08/12/2026 (owner): tones follow the order of the church's teams (by name),
// so two teams never share a tone while there are eight or fewer. `teamTone` is
// the fallback when that list is not at hand: same id, same tone.
const TEAM_TONES = 8;

// Two base teams changed the name they show (owner, 02/01/2027). Their icon, short
// name and tone are read from the previous one, so no team changed its color.
const KNOWN_AS: Record<string, string> = {
  "a&a": "Música",
  stream: "Transmisión",
};
/** The name a team's icon, short name and tone go by. */
export const knownAs = (name: string) =>
  KNOWN_AS[name.trim().toLocaleLowerCase("es")] ?? name;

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
      knownAs(a.name).localeCompare(knownAs(b.name), "es", {
        sensitivity: "base",
      }) || a.id.localeCompare(b.id),
  );
  return new Map(sorted.map((t, i) => [t.id, i % TEAM_TONES]));
}
