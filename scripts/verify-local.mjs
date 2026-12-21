#!/usr/bin/env node
// Verificación local completa. Sustituye a la CI mientras GitHub Actions esté
// apagado (ver docs/DECISIONS.md): corre los pasos que corría el flujo, se
// detiene en el primero que falla, imprime un resumen en Markdown con el commit
// para pegarlo en el PR y sale con código 1 si algo falló.
//
//   npm run verify                 lint, tipos, formato, código sin uso, tests con cobertura, build y auditoría
//   npm run verify -- --e2e        suma los E2E sin sesión (requiere Chromium)
//   npm run verify -- --e2e-auth   suma los E2E autenticados (requiere Docker y Supabase local)
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const OPTIONS = ["--e2e", "--e2e-auth"];
const flags = new Set(process.argv.slice(2));
const unknown = [...flags].filter((flag) => !OPTIONS.includes(flag));
if (unknown.length) {
  console.error(`Opción desconocida: ${unknown.join(", ")}`);
  console.error(`Opciones válidas: ${OPTIONS.join(", ")}`);
  process.exit(2);
}

// El build se prueba sin backend, igual que lo hacía la CI.
const noBackend = {
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
};
const steps = [
  { name: "Lint", args: ["run", "lint"] },
  { name: "Tipos", args: ["run", "typecheck"] },
  { name: "Formato (Prettier)", args: ["run", "format:check"] },
  { name: "Código sin uso (knip)", args: ["run", "knip"] },
  { name: "Documentos al día", args: ["run", "docs:check"] },
  { name: "Tests y cobertura", args: ["run", "test:coverage"] },
  { name: "Build", args: ["run", "build"], env: noBackend },
  { name: "Auditoría de dependencias", args: ["audit", "--omit=dev"] },
];
const optional = [
  {
    flag: "--e2e",
    name: "E2E sin sesión",
    args: ["run", "test:e2e"],
  },
  {
    flag: "--e2e-auth",
    name: "E2E autenticados",
    args: ["run", "test:e2e:auth:local"],
  },
];
for (const extra of optional) if (flags.has(extra.flag)) steps.push(extra);

const git = (...args) =>
  spawnSync("git", args, { encoding: "utf8" }).stdout.trim();
const seconds = (ms) => `${(ms / 1000).toFixed(0)} s`;

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 24) {
  console.warn(
    `Aviso: se esperaba Node 24 (.nvmrc) y hay ${process.version}; el resultado puede diferir.`,
  );
}

// When the tree is clean, a passing run also leaves the receipt that
// `npm run verify:push` leaves (same checks and more), so the same commit is
// never tested twice before pushing. Any earlier receipt for this commit is
// removed first, so a failing run cannot leave a stale one behind.
// It also leaves a merge receipt in the shared git directory, visible from every
// worktree; the owner's `gh pr merge` hook requires it. `verify:push` never
// leaves that one, because it does not run the build.
const verifiedSha = git("rev-parse", "--verify", "HEAD");
const isClean = () =>
  git("status", "--porcelain", "--untracked-files=all") === "" &&
  !/^[a-zS] /m.test(git("ls-files", "-v"));
const receipts = isClean()
  ? [
      resolve(
        git("rev-parse", "--git-path", `push-verification/${verifiedSha}`),
      ),
      resolve(
        git("rev-parse", "--git-common-dir"),
        "merge-verification",
        verifiedSha,
      ),
    ]
  : [];
for (const receipt of receipts)
  rmSync(receipt, { recursive: true, force: true });

const results = [];
let failed = false;
for (const step of steps) {
  if (failed) {
    results.push({ name: step.name, status: "no ejecutado" });
    continue;
  }
  console.log(`\n▶ ${step.name}: npm ${step.args.join(" ")}\n`);
  const started = Date.now();
  const run = spawnSync("npm", step.args, {
    stdio: "inherit",
    env: { ...process.env, ...step.env },
    shell: process.platform === "win32",
  });
  const ok = run.status === 0;
  failed = !ok;
  results.push({
    name: step.name,
    status: ok ? "OK" : "FALLÓ",
    time: seconds(Date.now() - started),
  });
}
for (const extra of optional) {
  if (!flags.has(extra.flag)) {
    results.push({
      name: extra.name,
      status: `no ejecutado (usar ${extra.flag})`,
    });
  }
}

const dirty = git("status", "--porcelain") !== "";
const lines = [
  "## Verificación local",
  "",
  `- Commit: \`${git("rev-parse", "--short", "HEAD")}\`${
    dirty
      ? " — **el árbol tiene cambios sin commitear: este resultado no corresponde al commit**"
      : ""
  }`,
  `- Fecha: ${new Date().toISOString()}`,
  `- Node: ${process.version}`,
  "",
  "| Paso | Resultado | Duración |",
  "| --- | --- | --- |",
  ...results.map(
    (result) => `| ${result.name} | ${result.status} | ${result.time ?? "—"} |`,
  ),
];
console.log(`\n${"─".repeat(60)}\nPegar este bloque en el PR:\n`);
console.log(lines.join("\n"));
if (
  receipts.length &&
  !failed &&
  isClean() &&
  git("rev-parse", "--verify", "HEAD") === verifiedSha
) {
  for (const receipt of receipts) mkdirSync(receipt, { recursive: true });
  console.log(`\nverify:push: verified ${verifiedSha}`);
}
process.exit(failed || dirty ? 1 : 0);
