// Lámina 7A: «Qué cambia» entre la versión publicada y el borrador, por bloque.
export type DiffBlock = {
  clientKey: string;
  name: string;
  durationSeconds: number;
};
export type BlockChange = {
  key: string;
  name: string;
  before: string;
  after: string;
};
const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;

/** Bloques nuevos, quitados y con otro nombre o duración, en orden del borrador. */
export function diffBlocks(
  published: DiffBlock[],
  current: DiffBlock[],
): BlockChange[] {
  const before = new Map(published.map((b) => [b.clientKey, b]));
  const now = new Set(current.map((b) => b.clientKey));
  const changes: BlockChange[] = [];
  for (const b of current) {
    const old = before.get(b.clientKey);
    if (!old)
      changes.push({
        key: b.clientKey,
        name: b.name,
        before: "No existía",
        after: `Nuevo · ${minutes(b.durationSeconds)}`,
      });
    else if (old.name !== b.name || old.durationSeconds !== b.durationSeconds)
      changes.push({
        key: b.clientKey,
        name: b.name,
        before:
          old.name !== b.name
            ? `${old.name} · ${minutes(old.durationSeconds)}`
            : minutes(old.durationSeconds),
        after: minutes(b.durationSeconds),
      });
  }
  for (const b of published)
    if (!now.has(b.clientKey))
      changes.push({
        key: b.clientKey,
        name: b.name,
        before: minutes(b.durationSeconds),
        after: "Quitado",
      });
  return changes;
}
