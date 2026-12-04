import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { U, as, createWorld, meeting, music } from "../helpers/music-fixture";

// `list_requests` over the full set of migrations: it says which requests the
// reader sent and keeps hiding those of team meetings they may not open.
let db: PGlite;
const list = async (u: number) =>
  (await as(db, u, "select public.list_requests() as r")).rows[0].r as {
    body: string;
    mine: boolean;
  }[];

beforeAll(async () => {
  db = await createWorld();
  await as(
    db,
    U.admin,
    `select public.create_request('${meeting}','${music}',null,'Pedido propio de Admin')`,
  );
});
afterAll(async () => await db.close());

it("marks a request as mine only for whoever sent it", async () => {
  const row = async (u: number) =>
    (await list(u)).find((r) => r.body === "Pedido propio de Admin");
  expect((await row(U.admin))?.mine).toBe(true);
  expect((await row(U.musicResp))?.mine).toBe(false);
});

it("keeps the team-meeting filter of the previous definition", async () => {
  const r = await db.query<{ src: string }>(
    "select prosrc as src from pg_proc where oid='public.list_requests()'::regprocedure",
  );
  expect(r.rows[0].src).toContain(
    "(m.owner_team_id is null or private.rehearsal_ok(m.id))",
  );
});

it("shows nothing to a plain member or another organisation, and refuses anon", async () => {
  expect(await list(U.plain)).toEqual([]);
  expect(await list(U.foreignResp)).toEqual([]);
  await expect(
    as(db, null, "select public.list_requests() as r"),
  ).rejects.toThrow();
});
