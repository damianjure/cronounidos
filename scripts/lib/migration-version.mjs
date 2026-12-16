// Versiones de migración: AAAAMMDDHHMMSS en UTC. Supabase las aplica en orden
// de nombre, así que una migración nueva tiene que ordenarse después de todas
// las que ya existen, aunque alguna tenga fecha futura.
export const MIGRATION_NAME = /^(\d{14})_[a-z0-9_]+\.sql$/;

/** "20270218120000" → Date en UTC, o null si no es una fecha real. */
export function parseVersion(version) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(version);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  return formatVersion(date) === version ? date : null;
}

export function formatVersion(date) {
  return date.toISOString().replace(/\D/g, "").slice(0, 14);
}

/** La versión de las migraciones existentes que va última, o null si no hay. */
export function latestVersion(files) {
  const versions = files
    .map((file) => MIGRATION_NAME.exec(file)?.[1])
    .filter(Boolean)
    .sort();
  return versions.at(-1) ?? null;
}

/**
 * La versión para una migración nueva: la hora actual, o un minuto después de
 * la última existente si esa ya está en el futuro.
 */
export function nextMigrationVersion(files, now = new Date()) {
  const current = formatVersion(now);
  const latest = latestVersion(files);
  if (!latest || current > latest) return current;
  // Algunas versiones viejas no son horas reales (p. ej. hora 24 o minuto 90):
  // Date.UTC las normaliza hacia adelante, así que el resultado sigue quedando
  // después de la última.
  const [y, mo, d, h, mi, s] = latest
    .match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/)
    .slice(1)
    .map(Number);
  return formatVersion(new Date(Date.UTC(y, mo - 1, d, h, mi, s) + 60_000));
}
