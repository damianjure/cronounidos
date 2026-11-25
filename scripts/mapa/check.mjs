// Pre-proposal check: where a topic already appears in decisions, docs, code and tests.
// Usage: node scripts/mapa/check.mjs <term> [term...]
// Role names are expanded to every historical name (Producción → Programa → Coordinación).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const synonyms = [
  [
    "coordinador",
    "coordinación",
    "programa",
    "producción",
    "production",
    "program",
    "producer",
  ],
  ["avisos", "respuestas", "notificaciones"],
  ["integrante", "colabora", "member", "collaborator"],
];
const expand = (t) => {
  const low = t.toLowerCase();
  const group = synonyms.find((g) => g.includes(low));
  return group ?? [low];
};
const terms = process.argv.slice(2).flatMap(expand);
if (!terms.length) {
  console.error("Usage: node scripts/mapa/check.mjs <term> [term...]");
  process.exit(1);
}
const re = new RegExp(
  terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
  "i",
);
const walk = (d, out = []) => {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (
        !["node_modules", ".next", "capturas"].includes(e.name) &&
        !e.name.startsWith(".")
      )
        walk(p, out);
    } else if (/\.(md|tsx?|sql|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
};
const hits = (files, max) => {
  const out = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, "utf8").split("\n");
    lines.forEach((l, i) => {
      if (re.test(l))
        out.push(
          `${path.relative(root, f)}:${i + 1}: ${l.trim().slice(0, 160)}`,
        );
    });
  }
  return { shown: out.slice(-max), total: out.length };
};
const section = (title, files, max) => {
  const { shown, total } = hits(files, max);
  console.log(
    `\n## ${title} (${total} hits${total > max ? `, last ${max}` : ""})`,
  );
  shown.forEach((l) => console.log(l));
};
console.log(`Terms: ${terms.join(", ")}`);
const docs = [
  "DECISIONS.md",
  "ROLES-V2.md",
  "STATUS.md",
  "PENDIENTES.md",
  "PRD.md",
].map((f) => path.join(root, "docs", f));
section("Decisions and status docs", docs.filter(fs.existsSync), 25);
section(
  "Other docs",
  walk(path.join(root, "docs")).filter(
    (f) => !docs.includes(f) && !f.includes("informes"),
  ),
  10,
);
section("Code (src)", walk(path.join(root, "src")), 20);
section("Tests", walk(path.join(root, "tests")), 10);
section("Migrations", walk(path.join(root, "supabase/migrations")), 8);
