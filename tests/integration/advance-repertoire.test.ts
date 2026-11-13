import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E20 T8 (S7): repertorio preparado antes de existir la reunión. Se vincula y
// se comparte una sola vez cuando se crea la reunión (no la publica); con varias
// reuniones posibles pide elegir; si falla el compartido queda parcial y se
// reintenta sin duplicar.
let w: World;
const s1 = id(310),
  s2 = id(311),
  type = id(340);
const day = (n: number) => `current_date+${n}`;
let seq = 600;
type Adv = {
  id: string;
  status: string;
  meetingId: string | null;
  error: string | null;
  candidates: { id: string }[];
};
beforeAll(async () => {
  w = await World.create(1);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.musicCollab, null, [
    { team: w.teams.music, level: "collaborator" },
  ]);
  await w.db.exec(`
insert into public.songs(id,org_id,title,artist,lyrics) values('${s1}','${org}','Canción Uno','X','Letra uno'),('${s2}','${org}','Canción Dos','X','Letra dos');
insert into public.meeting_types(id,org_id,name,color) values('${type}','${org}','Domingo ficticio','#336699');`);
});
afterAll(async () => await w.db.close());

const items = JSON.stringify([
  { songId: s1, key: "G" },
  { songId: s2, key: "A" },
]);
const saveAdv = async (
  n: number | null,
  kind: string,
  date: number | null,
  typeId: string | null = null,
) =>
  (
    await w.as<{ i: string }>(
      n,
      `select public.save_advance_repertoire('${org}','${kind}',${date === null ? "null" : day(date)},${typeId ? `'${typeId}'` : "null"},'${items}'::jsonb,null) i`,
    )
  ).rows[0].i;
const advs = async () =>
  (
    await w.as<{ r: Adv[] }>(
      U.musicResp,
      `select public.list_advance_repertoires('${org}') r`,
    )
  ).rows[0].r;
const adv = async (i: string) => (await advs()).find((a) => a.id === i)!;
const meeting = async (
  date: number,
  typeId: string | null = null,
  blocks = true,
) => {
  const m = id(seq++),
    r = id(seq++);
  await w.db
    .exec(`insert into public.meetings(id,org_id,title,date,start_local_time,meeting_type_id) values('${m}','${org}','Reunión ficticia',${day(date)},'10:00',${typeId ? `'${typeId}'` : "null"});
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${r}','${org}','${m}',1,'${id(1)}',now()+interval '${date} days','Reunión ficticia',${day(date)},'10:00');
update public.meetings set draft_revision_id='${r}' where id='${m}';
${blocks ? `insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${r}',0,'Alabanza',1200,'${id(seq++)}');` : ""}`);
  return m;
};
const addBlock = async (m: string) => {
  const r = (
    await w.db.query<{ id: string }>(
      `select id from public.meeting_revisions where meeting_id='${m}'`,
    )
  ).rows[0].id;
  await w.db.exec(
    `insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${r}',0,'Alabanza',1200,'${id(seq++)}')`,
  );
};
const shared = async (m: string) =>
  (
    await w.db.query<{ version: number }>(
      `select version from public.repertoire_shared where meeting_id='${m}'`,
    )
  ).rows;
const itemCount = async (m: string) =>
  (
    await w.db.query(
      `select 1 from public.repertoire_items where meeting_id='${m}'`,
    )
  ).rows.length;
const notices = async (m: string) =>
  (
    await w.db.query(
      `select 1 from public.assignment_notifications where kind='repertoire_shared' and meeting_id='${m}'`,
    )
  ).rows.length;

describe("repertorio previo", () => {
  it("solo Música escribe; valida canciones", async () => {
    for (const n of [U.plain, U.soundCollab, null])
      await expect(saveAdv(n, "date", 40)).rejects.toThrow(
        /Forbidden|permission denied/,
      );
    await expect(
      w.as(
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',${day(40)},null,'[{"songId":"${id(999)}"}]'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Invalid song/);
    await expect(
      w.as(
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',null,null,'${items}'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Invalid target/);
    await expect(
      w.as(
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',${day(40)},null,'[]'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Invalid items/);
  });
  it("al crear la reunión de esa fecha se vincula y comparte una vez, sin publicarla", async () => {
    const a = await saveAdv(U.musicResp, "date", 20);
    expect((await adv(a)).status).toBe("waiting");
    const m = await meeting(20);
    const s = await adv(a);
    expect(s).toMatchObject({ status: "linked", meetingId: m });
    expect(await itemCount(m)).toBe(2);
    expect((await shared(m)).map((x) => x.version)).toEqual([1]);
    expect(await notices(m)).toBeGreaterThan(0);
    const n = await notices(m);
    await w.db.exec(
      `update public.meetings set title='Otro título ficticio' where id='${m}'`,
    );
    expect((await shared(m)).map((x) => x.version)).toEqual([1]);
    expect(await notices(m)).toBe(n);
    const st = await w.db.query<{
      status: string;
      published_revision_id: string | null;
    }>(
      `select status,published_revision_id from public.meetings where id='${m}'`,
    );
    expect(st.rows[0]).toMatchObject({
      status: "draft",
      published_revision_id: null,
    });
  });
  it("si la reunión se crea sin bloques espera y vincula cuando aparecen", async () => {
    const a = await saveAdv(U.musicResp, "date", 21);
    const m = await meeting(21, null, false);
    expect((await adv(a)).status).toBe("waiting");
    expect(await itemCount(m)).toBe(0);
    const r = (
      await w.db.query<{ id: string }>(
        `select id from public.meeting_revisions where meeting_id='${m}'`,
      )
    ).rows[0].id;
    await w.db.exec(
      `insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${r}',0,'Alabanza',1200,'${id(seq++)}')`,
    );
    expect(await adv(a)).toMatchObject({ status: "linked", meetingId: m });
    expect((await shared(m)).map((x) => x.version)).toEqual([1]);
  });
  it("con dos reuniones posibles no comparte sin elegir", async () => {
    const a = await saveAdv(U.musicResp, "date", 22);
    const m1 = await meeting(22, null, false),
      m2 = await meeting(22, null, false);
    for (const m of [m1, m2]) await addBlock(m);
    const s = await adv(a);
    expect(s.status).toBe("choose");
    expect(s.candidates.map((c) => c.id).sort()).toEqual([m1, m2].sort());
    expect(await shared(m1)).toHaveLength(0);
    expect(await shared(m2)).toHaveLength(0);
    await expect(
      w.as(
        U.musicResp,
        `select public.choose_advance_meeting('${a}','${id(999)}')`,
      ),
    ).rejects.toThrow(/Invalid meeting/);
    await expect(
      w.as(U.plain, `select public.choose_advance_meeting('${a}','${m2}')`),
    ).rejects.toThrow(/Forbidden/);
    await w.as(
      U.musicResp,
      `select public.choose_advance_meeting('${a}','${m2}')`,
    );
    expect(await adv(a)).toMatchObject({ status: "linked", meetingId: m2 });
    expect(await shared(m2)).toHaveLength(1);
    expect(await shared(m1)).toHaveLength(0);
  });
  it("por base (tipo de reunión): una reunión posible se vincula", async () => {
    const a = await saveAdv(U.musicResp, "type", null, type);
    const m = await meeting(23, type);
    expect(await adv(a)).toMatchObject({ status: "linked", meetingId: m });
  });
  it("si falla el compartido queda parcial y se reintenta sin duplicar", async () => {
    await w.db
      .exec(`create function pg_temp_fail() returns trigger language plpgsql as $$ begin if new.kind='repertoire_shared' then raise exception 'boom'; end if; return new; end $$;
create trigger fail_notice before insert on public.assignment_notifications for each row execute function pg_temp_fail();`);
    const a = await saveAdv(U.musicResp, "date", 24);
    const m = await meeting(24);
    expect(await adv(a)).toMatchObject({
      status: "partial",
      meetingId: m,
      error: "share_failed",
    });
    expect(await itemCount(m)).toBe(2);
    expect(await shared(m)).toHaveLength(0);
    await w.db.exec(
      `drop trigger fail_notice on public.assignment_notifications`,
    );
    await expect(
      w.as(U.plain, `select public.retry_advance_repertoire('${a}')`),
    ).rejects.toThrow(/Forbidden/);
    await w.as(U.musicResp, `select public.retry_advance_repertoire('${a}')`);
    await w.as(U.musicResp, `select public.retry_advance_repertoire('${a}')`);
    expect(await adv(a)).toMatchObject({ status: "linked", error: null });
    expect((await shared(m)).map((x) => x.version)).toEqual([1]);
  });
  it("la lista es solo para Música; se puede descartar uno en espera", async () => {
    await expect(
      w.as(U.plain, `select public.list_advance_repertoires('${org}')`),
    ).rejects.toThrow(/Forbidden/);
    const a = await saveAdv(U.musicResp, "date", 60);
    await w.as(U.musicResp, `select public.discard_advance_repertoire('${a}')`);
    expect((await advs()).some((x) => x.id === a)).toBe(false);
  });
});
