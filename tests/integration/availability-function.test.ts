import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// Asking availability for a function: the leader may ask each person for one of
// their functions in the team (the primary one by default), the person reads it
// as «como <función>» and «puedo» assigns that function's position.
describe("availability asked for a function", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const guitar = id(910),
    voice = id(911),
    mic = id(912);
  let n = 0;
  const day = async (offset: number) =>
    (
      await x.w.db.query<{ d: string }>(
        `select (current_date+${offset})::text d`,
      )
    ).rows[0].d;
  /** A draft meeting with one open position per given role of the music team. */
  async function meetingOn(offset: number, roles: string[]) {
    n += 1;
    const m = id(920 + n),
      rev = id(940 + n),
      block = id(960 + n);
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Ensayo ${n}',current_date+${offset},'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
        values('${rev}','${org}','${m}',1,'${id(U.admin)}',(current_date+${offset})::timestamptz + interval '13 hours','Ensayo ${n}',current_date+${offset},'10:00');
      insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds) values('${block}','${org}','${rev}','Alabanza',1,3600);
      update public.meetings set draft_revision_id='${rev}' where id='${m}';
      ${roles
        .map(
          (r, i) =>
            `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(980 + n * 10 + i)}','${org}','${m}','${x.teams.music}','${r}','required',1)`,
        )
        .join(";\n")}`);
    return { m, pos: (i: number) => id(980 + n * 10 + i) };
  }
  const ask = (d: string, functions: string | null) =>
    x.outcome(
      U.musicResp,
      `select public.request_availability('${x.teams.music}',array['${d}']::date[],null,${functions ? `'${functions}'::jsonb` : "null"})`,
    );
  const mine = async (d: string) =>
    (
      await x.rows(
        U.musicCollab,
        `select role_name, answer from public.list_my_availability_requests() where date='${d}'`,
      )
    )[0] as { role_name: string | null; answer: string };
  const heads = async (m: string) =>
    (
      await x.w.db.query<{ position_id: string }>(
        `select position_id from public.assignments where meeting_id='${m}' and replaced_by_id is null`,
      )
    ).rows.map((r) => r.position_id);

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.sound}','${P.musicCollab}') on conflict do nothing;
      insert into public.roles(id,org_id,team_id,name) values
        ('${guitar}','${org}','${x.teams.music}','Guitarra'),('${voice}','${org}','${x.teams.music}','Voz'),
        ('${mic}','${org}','${x.teams.sound}','Micrófono');
      insert into public.team_member_roles(org_id,team_id,person_id,role_id) values
        ('${org}','${x.teams.music}','${P.musicCollab}','${guitar}'),('${org}','${x.teams.music}','${P.musicCollab}','${voice}'),
        ('${org}','${x.teams.sound}','${P.musicCollab}','${mic}');`);
    await x.w.as(
      U.musicCollab,
      `select public.set_primary_function('${x.teams.music}','${P.musicCollab}','${guitar}')`,
    );
  });
  afterAll(async () => await x.w.db.close());

  it("without a function the person is asked as their primary one", async () => {
    const d = await day(41);
    expect(await ask(d, null)).toBe("ALLOWED");
    expect((await mine(d)).role_name).toBe("Guitarra");
  });

  it("an asked function is shown to the person and «puedo» assigns that position", async () => {
    const t = await meetingOn(42, [guitar, voice]);
    const d = await day(42);
    expect(await ask(d, `{"${P.musicCollab}":"${voice}"}`)).toBe("ALLOWED");
    expect((await mine(d)).role_name).toBe("Voz");
    expect(
      await x.outcome(
        U.musicCollab,
        `select public.respond_availability('${x.teams.music}','${d}','can')`,
      ),
    ).toBe("ALLOWED");
    expect(await heads(t.m)).toEqual([t.pos(1)]);
  });

  it("an upper-case person id still applies the asked function", async () => {
    const abc = "abcdef00-0000-4000-8000-0000000000aa";
    const keys = "abcdef00-0000-4000-8000-0000000000bb";
    await x.w.db.exec(`
      insert into public.people(id,org_id,first_name,last_name) values('${abc}','${org}','Eva','Demo');
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${x.teams.music}','${abc}');
      insert into public.roles(id,org_id,team_id,name) values('${keys}','${org}','${x.teams.music}','Teclado');
      insert into public.team_member_roles(org_id,team_id,person_id,role_id) values('${org}','${x.teams.music}','${abc}','${keys}');`);
    const d = await day(47);
    expect(
      await ask(d, `{"${abc.toUpperCase()}":"${keys.toUpperCase()}"}`),
    ).toBe("ALLOWED");
    const { rows } = await x.w.db.query<{ role_id: string | null }>(
      `select role_id from private.availability_requests where person_id='${abc}' and date='${d}'`,
    );
    expect(rows.map((r) => r.role_id)).toEqual([keys]);
  });

  it("only people with permission over the team can ask or read its board", async () => {
    const d = await day(48);
    const call = `select public.request_availability('${x.teams.music}',array['${d}']::date[],null,null)`;
    expect(await x.outcome(U.soundResp, call)).toMatch(/Forbidden/);
    expect(await x.outcome(U.foreignResp, call)).toMatch(/Forbidden/);
    expect(await x.outcome(null, call)).toMatch(/permission denied/);
    expect(
      await x.outcome(
        null,
        `select * from public.team_askable_people('${x.teams.music}')`,
      ),
    ).toMatch(/permission denied/);
  });

  it("a function the person does not have in that team is rejected", async () => {
    const d = await day(43);
    expect(await ask(d, `{"${P.musicCollab}":"${mic}"}`)).toMatch(
      /Invalid function/,
    );
    expect(await ask(d, `{"${P.musicResp}":"${voice}"}`)).toMatch(
      /Invalid function/,
    );
    expect(await ask(d, `["x"]`)).toMatch(/Invalid function/);
  });

  it("the leader's board shows the function asked", async () => {
    const d = await day(44);
    await ask(d, `{"${P.musicCollab}":"${voice}"}`);
    const board = await x.rows(
      U.musicResp,
      `select person_id, role_name from public.team_availability('${x.teams.music}', array['${d}']::date[])`,
    );
    expect(board.find((r) => r.person_id === P.musicCollab)?.role_name).toBe(
      "Voz",
    );
  });

  it("lists each member with their functions and flags the primary one", async () => {
    const list = (await x.rows(
      U.musicResp,
      `select person_id, role_name, is_primary from public.team_askable_people('${x.teams.music}')`,
    )) as {
      person_id: string;
      role_name: string | null;
      is_primary: boolean;
    }[];
    expect(
      list
        .filter((r) => r.person_id === P.musicCollab)
        .map((r) => [r.role_name, r.is_primary]),
    ).toEqual([
      ["Guitarra", true],
      ["Voz", false],
    ]);
    expect(
      await x.outcome(
        U.musicCollab,
        `select * from public.team_askable_people('${x.teams.music}')`,
      ),
    ).toMatch(/Forbidden/);
  });
});
