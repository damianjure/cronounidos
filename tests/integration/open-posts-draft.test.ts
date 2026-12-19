import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org, id } from "../helpers/e18-world";

// S2/S4 of «Asignar por rol»: the team's own people see the open posts of a
// meeting that was never published. Fictitious data only.
describe("list_my_open_posts: open posts of a draft, for the team's own people", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const draft = id(710),
    revision = id(711),
    role = id(2300),
    soundRole = id(2301);
  type Row = {
    positionId: string;
    role: string;
    teamName: string;
    date: string;
    requestedBy: string | null;
  };
  const list = async (who: number) =>
    (
      await x.w.as<{ r: Row[] }>(
        who,
        `select public.list_my_open_posts('${org}') as r`,
      )
    ).rows[0].r;

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.roles(id,org_id,team_id,name) values
        ('${role}','${org}','${x.teams.music}','Guitarra'),('${soundRole}','${org}','${x.teams.sound}','Consola');
      insert into public.people(id,org_id,first_name,last_name) values('${id(2330)}','${org}','Carla','Coordina');
      update public.profiles set person_id='${id(2330)}',org_id='${org}' where user_id='${id(U.programResp)}';
      insert into public.meetings(id,org_id,title,date,start_local_time)
        values('${draft}','${org}','Domingo 2',current_date+21,'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${revision}','${org}','${draft}',1,'${id(U.admin)}',now()+interval '21 days','Domingo 2',current_date+21,'10:00');
      update public.meetings set draft_revision_id='${revision}' where id='${draft}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
        ('${id(2310)}','${org}','${draft}','${x.teams.music}','${role}','required',1),
        ('${id(2311)}','${org}','${draft}','${x.teams.music}','${role}','optional',2),
        ('${id(2312)}','${org}','${draft}','${x.teams.sound}','${soundRole}','required',1)`);
    await x.w.as(
      U.programResp,
      `select public.create_request('${draft}','${x.teams.music}',null,'Pedí 1 puesto de Guitarra en Música.')`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("shows the Responsable of the team its required vacant posts, with who asked", async () => {
    const rows = await list(U.musicResp);
    expect(rows.map((r) => [r.positionId, r.role, r.teamName])).toEqual([
      [id(2310), "Guitarra", expect.any(String)],
    ]);
    expect(rows[0].requestedBy).toBe("Carla Coordina");
    expect(rows[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("does not show another team's posts", async () => {
    const rows = await list(U.soundResp);
    expect(rows.map((r) => r.positionId)).toEqual([id(2312)]);
  });

  it("shows nothing to Coordinación outside the team, nor to a person with no role", async () => {
    expect(await list(U.programResp)).toEqual([]);
    expect(await list(U.plain)).toEqual([]);
  });

  it("leaves a published meeting to the coverage matrix", async () => {
    await x.w.db.exec(
      `update public.meeting_revisions set published_at=now() where id='${revision}';
       update public.meetings set published_revision_id=draft_revision_id where id='${draft}'`,
    );
    expect(await list(U.musicResp)).toEqual([]);
    await x.w.db.exec(
      `update public.meetings set published_revision_id=null where id='${draft}'`,
    );
    expect(await list(U.musicResp)).toHaveLength(1);
  });

  it("drops a post once someone holds it", async () => {
    await x.w.db.exec(
      `insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id)
         select '${id(2320)}','${org}','${draft}','${id(2310)}',pe.id,'${x.teams.music}','${role}'
           from public.people pe where pe.org_id='${org}' limit 1`,
    );
    expect(await list(U.musicResp)).toEqual([]);
  });

  it("get_meeting_staffing says the day, so the sheet needs no reason", async () => {
    const r = await x.w.as<{ d: { date: string; title: string } }>(
      U.musicResp,
      `select public.get_meeting_staffing('${draft}') as d`,
    );
    expect(r.rows[0].d.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.rows[0].d.title).toBe("Domingo 2");
  });

  it("shows nothing for a closed meeting, an unknown org or a null org", async () => {
    await x.w.db.exec(
      `update public.meetings set status='cancelled' where id='${draft}'`,
    );
    await x.w.db
      .exec(`delete from public.assignments where id='${id(2320)}'`)
      .catch(() => undefined);
    expect(await list(U.soundResp)).toEqual([]);
    await x.w.db.exec(
      `update public.meetings set status='draft' where id='${draft}'`,
    );
    const other = await x.w.as<{ r: Row[] }>(
      U.soundResp,
      `select public.list_my_open_posts('${id(9999)}') as r`,
    );
    expect(other.rows[0].r).toEqual([]);
    const none = await x.w.as<{ r: Row[] }>(
      U.soundResp,
      `select public.list_my_open_posts(null) as r`,
    );
    expect(none.rows[0].r).toEqual([]);
  });

  it("get_meeting_staffing still refuses someone who cannot assign", async () => {
    await expect(
      x.w.as(U.plain, `select public.get_meeting_staffing('${draft}')`),
    ).rejects.toThrow(/Forbidden/);
  });

  it("refuses the anonymous role", async () => {
    await expect(
      x.w.as(null, `select public.list_my_open_posts('${org}')`),
    ).rejects.toThrow();
  });
});
