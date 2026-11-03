import { afterAll, beforeAll, expect, it } from "vitest";
import {
  as,
  createWorld,
  foreignMeeting,
  id,
  meeting,
  multimedia,
  org,
  U,
  type Db,
} from "../helpers/music-fixture";
let db: Db;
beforeAll(async () => {
  db = await createWorld();
});
afterAll(async () => db.close());
it("allows Música Solo ve without a task, not another organization", async () => {
  const r = (
    await as(
      db,
      U.musicViewer,
      `select public.get_repertoire('${meeting}') as r`,
    )
  ).rows[0].r;
  expect(r.scope).toBe("music");
  expect(r.canWrite).toBe(false);
  expect(
    (
      await db.query("select id from public.area_tasks where meeting_id=$1", [
        meeting,
      ])
    ).rows,
  ).toHaveLength(0);
  await expect(
    as(db, U.musicViewer, `select public.get_repertoire('${foreignMeeting}')`),
  ).rejects.toThrow(/Forbidden/);
});
it("allows Multimedia Solo ve to read all area material without a task, not to prepare it", async () => {
  await as(
    db,
    U.admin,
    `select public.save_member_access('${org}','${id(U.plain)}','${id(U.plain + 1000)}',null,'[{"team":"${multimedia}","level":"viewer"}]'::jsonb)`,
  );
  expect(
    (await as(db, U.plain, `select public.get_material('${meeting}') as r`))
      .rows[0].r.blocks,
  ).toBeDefined();
  expect(
    (await as(db, U.plain, `select public.get_repertoire('${meeting}') as r`))
      .rows[0].r.scope,
  ).toBe("multimedia");
  await expect(
    as(
      db,
      U.plain,
      `select public.mark_material_prepared('${meeting}','${id(321)}','${"0".repeat(32)}')`,
    ),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(db, U.plain, `select public.get_material('${foreignMeeting}')`),
  ).rejects.toThrow(/Forbidden/);
});
