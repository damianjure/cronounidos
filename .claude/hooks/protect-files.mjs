#!/usr/bin/env node
// PreToolUse: bloquea editar .env*, package-lock.json y migraciones ya versionadas.
// Las migraciones nuevas (sin seguimiento en git) sí se pueden crear/editar.
import { execFileSync } from "node:child_process";
import { relative, isAbsolute, resolve } from "node:path";

let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const input = JSON.parse(raw || "{}");
const file = input.tool_input?.file_path;
if (!file) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const rel = relative(root, isAbsolute(file) ? file : resolve(root, file));
const block = (msg) => {
  console.error(msg);
  process.exit(2);
};

const base = rel.split("/").pop() ?? "";
if (/^\.env(\..+)?$/.test(base) && base !== ".env.example") {
  block(`Bloqueado: ${rel} es un archivo de entorno con posibles secretos.`);
}
if (base === "package-lock.json") {
  block("Bloqueado: package-lock.json se modifica solo con npm install.");
}
if (/^supabase\/migrations\/.+\.sql$/.test(rel)) {
  try {
    execFileSync("git", ["ls-files", "--error-unmatch", rel], {
      cwd: root,
      stdio: "ignore",
    });
    block(
      `Bloqueado: ${rel} ya está versionada. Las migraciones son aditivas: creá una nueva en vez de editarla.`,
    );
  } catch {
    // sin seguimiento en git: migración nueva, se permite
  }
}
