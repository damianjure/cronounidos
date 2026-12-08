// One of six team tones (tokens --team-N), always the same for the same team
// id. Teams are created by each church and carry no color, so the tone is
// derived from the id: no migration, and the tone always sits next to the
// team name (DESIGN.md · Tonos de equipo).
export function teamTone(teamId: string): number {
  let hash = 0;
  for (const ch of teamId) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return hash % 6;
}
