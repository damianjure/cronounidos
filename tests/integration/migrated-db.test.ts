import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

// Reads the dump cache in its own temporary folder, without migrations.
const DAY = 24 * 60 * 60_000;
const none = () => false;
let root: string;
let cache: string;
let migratedDb: typeof import("./support/migrated-db").migratedDb;

const age = (path: string, days: number) => {
  const when = new Date(Date.now() - days * DAY);
  utimesSync(path, when, when);
};
const dumps = () => readdirSync(cache).filter((f) => f.endsWith(".tar"));
const fresh = async () => {
  vi.resetModules();
  ({ migratedDb } = await import("./support/migrated-db"));
};

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), "crono-dump-cache-"));
  cache = join(root, "cronounidos-pglite-base");
  vi.stubEnv("CRONO_PGLITE_CACHE", cache);
  mkdirSync(cache);
  await fresh();
});
afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true });
});

it("gives each caller its own copy of the same dump", async () => {
  const prelude = "create table public.t(n int);insert into public.t values(1)";
  const first = await migratedDb(prelude, none);
  await first.exec("insert into public.t values(2)");
  const second = await migratedDb(prelude, none);
  expect((await second.query("select n from public.t")).rows).toEqual([
    { n: 1 },
  ]);
  expect(dumps()).toHaveLength(1);
  await first.close();
  await second.close();
});

it("marks a dump as used and deletes the ones nobody used", async () => {
  const [used] = dumps();
  writeFileSync(join(cache, "old.tar"), "x");
  writeFileSync(join(cache, "recent.tar"), "x");
  writeFileSync(join(cache, "notes.txt"), "x");
  age(join(cache, used), 3);
  age(join(cache, "old.tar"), 3);
  age(join(cache, "recent.tar"), 1);
  age(join(cache, "notes.txt"), 3);
  await fresh();
  const reused = await migratedDb(
    "create table public.t(n int);insert into public.t values(1)",
    none,
  );
  expect(Date.now() - statSync(join(cache, used)).mtimeMs).toBeLessThan(DAY);
  const built = await migratedDb("create table public.u(n int)", none);
  expect(dumps()).toHaveLength(3);
  expect(readdirSync(cache)).toEqual(
    expect.arrayContaining([used, "recent.tar", "notes.txt"]),
  );
  expect(readdirSync(cache)).not.toContain("old.tar");
  await reused.close();
  await built.close();
});

it("keeps the cache under its size cap, dropping the least recently used", async () => {
  rmSync(cache, { recursive: true, force: true });
  mkdirSync(cache);
  // Sparse files: they report 3 GB each without using the disk.
  const big = (name: string, hours: number) => {
    const path = join(cache, name);
    writeFileSync(path, "");
    truncateSync(path, 3 * 1024 ** 3);
    age(path, hours / 24);
  };
  big("oldest.tar", 30);
  big("older.tar", 20);
  big("newer.tar", 10);
  await fresh();
  const built = await migratedDb("create table public.v(n int)", none);
  expect(readdirSync(cache)).toContain("newer.tar");
  expect(readdirSync(cache)).not.toContain("older.tar");
  expect(readdirSync(cache)).not.toContain("oldest.tar");
  expect(dumps()).toHaveLength(2);
  await built.close();
});

it("never drops a dump used in the last hour, even over the cap", async () => {
  for (const name of ["a.tar", "b.tar", "c.tar"]) {
    writeFileSync(join(cache, name), "");
    truncateSync(join(cache, name), 3 * 1024 ** 3);
  }
  await fresh();
  const built = await migratedDb("create table public.w(n int)", none);
  expect(readdirSync(cache)).toEqual(
    expect.arrayContaining(["a.tar", "b.tar", "c.tar"]),
  );
  await built.close();
});

it("uses one shared folder whatever TMPDIR says", async () => {
  vi.stubEnv("CRONO_PGLITE_CACHE", undefined);
  const folders = [];
  for (const tmp of ["/tmp/one", "/tmp/two"]) {
    vi.stubEnv("TMPDIR", tmp);
    vi.resetModules();
    folders.push((await import("./support/migrated-db")).CACHE_DIR);
  }
  expect(folders[0]).toBe("/tmp/cronounidos-pglite-base");
  expect(folders[1]).toBe(folders[0]);
});
