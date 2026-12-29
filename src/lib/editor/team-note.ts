// Nota de la actividad (29/12/2026): un solo nombre en el editor, en el
// contenido del equipo y en la vista. Quién la lee lo decide la base:
// `get_team_block_notes` (todo el equipo de la actividad, ya publicada) y la
// regla de lectura de `block_details` (Responsable del equipo, Coordinación y
// Admin). Sin equipo, solo Coordinación y Admin.

export function teamNoteLabel(hasTeam: boolean) {
  return hasTeam ? "Nota para el equipo" : "Nota para Coordinación";
}

/** Lo que se dice al escribirla. */
export function teamNoteReaders(hasTeam: boolean, teamName?: string) {
  if (!hasTeam) return "Pueden leerla Coordinación y Admin.";
  return `Pueden leerla todo el equipo ${teamName ?? "de la actividad"}, Coordinación y Admin.`;
}
