import { afterAll, beforeAll, expect, it } from "vitest";
import { e18World, U, id, org } from "../helpers/e18-world";

type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
beforeAll(async () => {
  t = await e18World();
});
afterAll(async () => t.w.db.close());

// ADM-1: the ficha form sends back the roles the account holds in archived
// teams (it only lists active ones). The database must accept and keep them,
// otherwise saving the ficha would silently drop a Responsable.
it("keeps a Responsable role in an archived team when the ficha is saved with it", async () => {
  const { music } = t.teams;
  await t.w.db.query("update public.teams set active = false where id = $1", [
    music,
  ]);
  await t.w.as(
    U.admin,
    `select public.save_member_access('${org}','${id(U.musicResp)}',null,null,'${JSON.stringify([{ team: music, level: "responsible" }])}'::jsonb)`,
  );
  const rows = await t.w.db.query<{ level: string }>(
    "select level from public.area_roles where org_id = $1 and user_id = $2 and team_id = $3",
    [org, id(U.musicResp), music],
  );
  expect(rows.rows.map((r) => r.level)).toEqual(["responsible"]);
});

it("saving the ficha WITHOUT the archived team's role removes it (what the form used to do)", async () => {
  const { music } = t.teams;
  await t.w.as(
    U.admin,
    `select public.save_member_access('${org}','${id(U.musicResp)}',null,null,'[]'::jsonb)`,
  );
  const rows = await t.w.db.query(
    "select 1 from public.area_roles where org_id = $1 and user_id = $2 and team_id = $3",
    [org, id(U.musicResp), music],
  );
  expect(rows.rows).toHaveLength(0);
});
