#!/usr/bin/env node
// Flags status docs that still call a branch unpublished after its PR merged.
// Entries are written when a branch is created («sin publicar», «en PR») and
// were never updated on merge, so new sessions redid or trusted stale work.
// Reads merged PR branches from origin/main's merge commits; history files
// (*-HISTORIAL.md) are a record and are not checked.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";

const PENDING =
  /sin publicar|sin push|sin subir|sin fusionar|sin PR|en PR\b|por PR\b|PR abierto/i;
const RESOLVED = /fusionad|publicad|en `?main`?|mergead|cerrad|hecho/i;
const BRANCH = /`([a-z0-9._-]+\/[A-Za-z0-9._/-]+)`/g;

function mergedBranches() {
  try {
    const subjects = execFileSync(
      "git",
      ["log", "origin/main", "--merges", "--format=%s"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    const merged = new Set();
    for (const line of subjects.split("\n")) {
      const match = line.match(/^Merge pull request #\d+ from [^/\s]+\/(\S+)/);
      if (match) merged.add(match[1]);
    }
    return merged;
  } catch {
    return null;
  }
}

export function staleLines(text, merged) {
  const found = [];
  text.split("\n").forEach((line, index) => {
    if (!PENDING.test(line) || RESOLVED.test(line)) return;
    for (const [, branch] of line.matchAll(BRANCH)) {
      if (merged.has(branch)) found.push({ line: index + 1, branch });
    }
  });
  return found;
}

const isMain = process.argv[1]?.endsWith("docs-al-dia.mjs");
if (isMain) {
  const merged = mergedBranches();
  if (!merged) {
    console.warn(
      "docs-al-dia: sin origin/main; no se pudo revisar (hacé git fetch).",
    );
    process.exit(0);
  }
  const files = [
    "docs/STATUS.md",
    "docs/PENDIENTES.md",
    ...readdirSync("docs")
      .filter((name) => /^(PLAN|HANDOFF)-.*\.md$/.test(name))
      .map((name) => `docs/${name}`),
  ];
  const problems = files.flatMap((file) =>
    staleLines(readFileSync(file, "utf8"), merged).map(
      (hit) =>
        `${file}:${hit.line} — la rama \`${hit.branch}\` ya está fusionada en main`,
    ),
  );
  if (problems.length) {
    console.error(
      "Documentos desactualizados: dicen «sin publicar» o «en PR» sobre trabajo ya fusionado.\n" +
        "Actualizá la entrada (o movela al historial) y volvé a correr.\n\n" +
        problems.join("\n"),
    );
    process.exit(1);
  }
  console.log(`docs-al-dia: ${files.length} documentos al día.`);
}
