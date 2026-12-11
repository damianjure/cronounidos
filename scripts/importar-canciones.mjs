// node scripts/importar-canciones.mjs <carpeta-del-repertorio>
// Dry run: reads the repertoire folder and reports what would be imported.
// Writes nothing. (The apply step is a separate, explicit step.)
import { writeFileSync } from "node:fs";
import { loadSongs, analyze, toSql } from "./lib/importar-canciones.mjs";

const dir = process.argv[2];
const sqlFlag = process.argv.indexOf("--sql");
if (!dir) {
  console.error(
    "Uso: node scripts/importar-canciones.mjs <carpeta> [--sql <org_id> <salida.sql>]",
  );
  process.exit(1);
}
const songs = loadSongs(dir);

if (sqlFlag > -1) {
  // Generates an idempotent INSERT script (skips songs already in the org with the same
  // normalized title + author). Writes the file only; running it is a separate step.
  const [org, out] = [process.argv[sqlFlag + 1], process.argv[sqlFlag + 2]];
  if (!/^[0-9a-f-]{36}$/.test(org ?? "") || !out) {
    console.error("--sql necesita <org_id> y <salida.sql>");
    process.exit(1);
  }
  writeFileSync(out, toSql(songs, org));
  console.log(
    `SQL escrito en ${out} (${songs.length} canciones, etiqueta música)`,
  );
  process.exit(0);
}
const { problems, duplicates, sharedTitle } = analyze(songs);
const withArtist = songs.filter((s) => s.artist).length;

console.log(`Canciones leídas: ${songs.length}`);
console.log(
  `Con autor: ${withArtist} · sin autor (queda vacío): ${songs.length - withArtist}`,
);
console.log(`Diapositivas totales: ${songs.reduce((n, s) => n + s.slides, 0)}`);
console.log(`Problemas: ${problems.length}`);
for (const p of problems) console.log(`  - ${p.file}: ${p.why}`);
console.log(
  `Duplicadas exactas (mismo título y autor; la base las fusionaría): ${duplicates.length}`,
);
for (const g of duplicates) {
  const same = new Set(g.map((s) => s.lyrics)).size === 1;
  console.log(
    `  - «${g[0].title}» ×${g.length} · ${same ? "letra idéntica" : "letras DISTINTAS"} · ${g.map((s) => s.file).join(" | ")}`,
  );
}
console.log(
  `Mismo título con distinto autor: ${sharedTitle.length - duplicates.length}`,
);
