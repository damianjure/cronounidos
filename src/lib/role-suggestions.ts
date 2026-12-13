import { normalizeDirectorySearch } from "@/lib/directory-presentation";

const SUGGESTED: Record<string, string[]> = {
  music: ["Voz", "Guitarra", "Teclado", "Batería", "Bajo"],
  sound: ["Consola"],
  multimedia: ["Proyección"],
  stream: ["Cámara"],
};

const key = (teamId: string, name: string) =>
  `${teamId}:${normalizeDirectorySearch(name)}`;

/** The suggested roles a team does not have yet. */
export function suggestedRoles(
  team: { id: string; areaKey: string | null },
  existing: { team_id: string | null; name: string }[],
) {
  const have = new Set(existing.map((r) => key(r.team_id ?? "", r.name)));
  return (SUGGESTED[team.areaKey ?? ""] ?? []).filter(
    (name) => !have.has(key(team.id, name)),
  );
}

/** Drops blanks, repeats and names the team already has. */
export function newRoles(
  wanted: { teamId: string; name: string }[],
  existing: { team_id: string | null; name: string }[],
) {
  const seen = new Set(existing.map((r) => key(r.team_id ?? "", r.name)));
  return wanted.flatMap(({ teamId, name }) => {
    const clean = name.trim().replace(/\s+/g, " ");
    const id = key(teamId, clean);
    if (!clean || clean.length > 100 || seen.has(id)) return [];
    seen.add(id);
    return [{ teamId, name: clean }];
  });
}
