import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setMailQuiet } from "../../helpers/mail-quiet";

// Una base PGlite con todas las migraciones ya aplicadas, sin reaplicarlas en
// cada archivo de prueba. Aplicar las ~436 migraciones cuesta ~12 s; cargar
// una copia volcada cuesta ~0,3 s. La primera vez que se pide un arranque
// (prelude + migraciones) se arma y se vuelca a un archivo; los demás
// archivos —en cualquier proceso— cargan ese volcado en una instancia propia,
// así que ninguna prueba ve datos de otra. La clave del volcado incluye el
// contenido de las migraciones: si cambian, se arma de nuevo. También incluye
// el build de PGlite: un volcado hecho con otra versión no carga («PGlite
// failed to initialize properly»), y una worktree sin `node_modules` propio
// resuelve el de la carpeta principal, que puede tener otra versión.

const MIGRATIONS = "supabase/migrations";
const CACHE_DIR = join(tmpdir(), "cronounidos-pglite-base");
const LOCK_STALE_MS = 5 * 60_000;
// Cada volcado pesa ~70 MB y cada cambio de migraciones arma otros: se borran
// los que nadie usó en este tiempo.
const DUMP_UNUSED_MS = 2 * 24 * 60 * 60_000;

const PGLITE_BUILD = readFileSync(
  createRequire(import.meta.url).resolve("@electric-sql/pglite"),
);

const memo = new Map<string, Promise<Buffer>>();

type Include = (file: string) => boolean;

// Las migraciones elegidas, en orden; la clave del volcado cubre esta lista.
const chosen = (include?: Include) =>
  readdirSync(MIGRATIONS)
    .sort()
    .filter((f) => !include || include(f));

function cacheKey(prelude: string, include?: Include) {
  const hash = createHash("sha1").update(PGLITE_BUILD).update(prelude);
  for (const f of chosen(include))
    hash.update(f).update(readFileSync(`${MIGRATIONS}/${f}`));
  return hash.digest("hex");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function build(prelude: string, file: string, include?: Include) {
  const db = new PGlite();
  await db.exec(prelude);
  for (const f of chosen(include))
    await db.exec(readFileSync(`${MIGRATIONS}/${f}`, "utf8"));
  const dump = Buffer.from(await (await db.dumpDataDir("none")).arrayBuffer());
  await db.close();
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, dump);
  renameSync(tmp, file);
  pruneUnused();
  return dump;
}

function pruneUnused() {
  for (const name of readdirSync(CACHE_DIR)) {
    if (!/\.tar(\.\d+\.tmp)?$/.test(name)) continue;
    const path = join(CACHE_DIR, name);
    try {
      if (Date.now() - statSync(path).mtimeMs > DUMP_UNUSED_MS) rmSync(path);
    } catch {
      /* otro proceso ya lo borró */
    }
  }
}

// Marca el volcado como usado; si otro proceso lo borró justo antes, se rearma.
function readDump(file: string) {
  try {
    const now = new Date();
    utimesSync(file, now, now);
    return readFileSync(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function dumpFor(prelude: string, include?: Include) {
  mkdirSync(CACHE_DIR, { recursive: true });
  const key = cacheKey(prelude, include);
  const file = join(CACHE_DIR, `${key}.tar`);
  const lock = `${file}.lock`;
  for (;;) {
    const ready = readDump(file);
    if (ready) return ready;
    try {
      mkdirSync(lock);
    } catch {
      // Otro proceso lo está armando: esperar (o romper un candado viejo).
      try {
        if (Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS)
          rmSync(lock, { recursive: true, force: true });
      } catch {
        /* el candado ya se liberó */
      }
      await sleep(250);
      continue;
    }
    try {
      return await build(prelude, file, include);
    } finally {
      rmSync(lock, { recursive: true, force: true });
    }
  }
}

/**
 * Instancia nueva y aislada, con `prelude` y las migraciones aplicadas (todas,
 * o las que acepte `include`, para probar el estado anterior a una migración).
 */
export async function migratedDb(
  prelude: string,
  include?: Include,
): Promise<PGlite> {
  const key = `${cacheKey(prelude, include)}`;
  let dump = memo.get(key);
  if (!dump) {
    dump = dumpFor(prelude, include);
    memo.set(key, dump);
  }
  const db = new PGlite({
    loadDataDir: new Blob([new Uint8Array(await dump)]),
  });
  await db.waitReady;
  // Mail quiet hours must not depend on the hour the suite runs at.
  await setMailQuiet(db);
  return db;
}
