import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Owner decision (10/12/2026): the Música Integrante publishes the repertoire too.
// shared-repertoire.test.ts runs on an old migration window, so the current rule
// is pinned here over the full schema.
let w: World;
const s1 = id(900),
  meeting = id(901),
  revision = id(902),
  blockKey = id(903);
const as = (by: number | null, sql: string) => w.as(by, sql);
const get = async (by: number | null) =>
  (await as(by, `select public.get_repertoire('${meeting}') r`)).rows[0] as {
    r: { canShare: boolean; canWrite: boolean };
  };
const share = (by: number | null) =>
  as(by, `select public.share_repertoire('${meeting}') v`);

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.save(U.pastor, "consulta", []);
  await w.db.exec(`
insert into public.songs(id,org_id,title,artist,lyrics) values('${s1}','${org}','Canción Uno','X','Letra uno');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión ficticia',current_date+9,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${revision}','${org}','${meeting}',1,'${id(1)}',now()+interval '9 days','Reunión ficticia',current_date+9,'10:00');
update public.meetings set draft_revision_id='${revision}' where id='${meeting}';
insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${revision}',0,'Alabanza',1200,'${blockKey}');`);
  await as(
    U.musicResp,
    `select public.save_repertoire('${meeting}','[{"songId":"${s1}","blockKey":"${blockKey}","key":"G"}]'::jsonb,null,0)`,
  );
});
afterAll(async () => await w.db.close());

describe("quién publica el repertorio", () => {
  it("la pantalla ofrece «Compartir» a Música (Responsable e Integrante), no a Multimedia", async () => {
    expect((await get(U.musicResp)).r.canShare).toBe(true);
    expect((await get(U.musicCollab)).r.canShare).toBe(true);
    expect((await get(U.soundResp)).r.canShare).toBeFalsy();
  });

  it("no publican Multimedia, el pastor, otra cuenta ni sin sesión", async () => {
    for (const by of [U.soundResp, U.soundCollab, U.pastor, U.plain, null])
      await expect(share(by)).rejects.toThrow(/Forbidden|permission denied/);
  });

  it("publica el Integrante de Música, y luego el Responsable y Administración", async () => {
    expect((await share(U.musicCollab)).rows[0]).toMatchObject({ v: 1 });
    expect((await share(U.musicResp)).rows[0]).toMatchObject({ v: 2 });
    expect((await share(U.admin)).rows[0]).toMatchObject({ v: 3 });
  });

  it("el repertorio previo sigue abierto al Integrante (regresión: ya lo estaba)", async () => {
    await expect(
      as(
        U.musicCollab,
        `select public.save_advance_repertoire('${org}','date',current_date+70,null,'[{"songId":"${s1}","key":"G"}]'::jsonb,null)`,
      ),
    ).resolves.toBeTruthy();
  });
});
