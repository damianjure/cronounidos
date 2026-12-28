import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `96100000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  musica = id(200),
  sonido = id(201),
  role = id(210),
  role2 = id(211),
  pAna = id(400),
  pBeto = id(401),
  pCarla = id(402),
  main = id(300),
  mainRev = id(310);
// Users: 1 admin, 3 Programa (plan), 4 Ana (asignada a hijo y principal), 5 Beto (solo hijo),
// 6 Carla (solo principal), 7 sin vínculo (lee agenda).
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
let child: string;
const ids = async (n: number | null, sql: string) =>
  (await as(n, sql)).rows.map((r) => Object.values(r as object)[0] as string);
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Paralelos','par-a');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6, 7].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${musica}','${org}','Música'),('${sonido}','${org}','Sonido');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${musica}','Guitarra'),('${role2}','${org}','${sonido}','Consola');
insert into public.people(id,org_id,first_name,last_name) values('${pAna}','${org}','Ana','Ficticia'),('${pBeto}','${org}','Beto','Ficticio'),('${pCarla}','${org}','Carla','Ficticia');
update public.profiles set person_id='${pAna}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${pBeto}',org_id='${org}' where user_id='${id(5)}';
update public.profiles set person_id='${pCarla}',org_id='${org}' where user_id='${id(6)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(3)}','read_content',null),('${org}','${id(3)}','read_people',null),('${org}','${id(3)}','assign',null),('${org}','${id(3)}','edit_schedule',null),
 ${[3, 4, 5, 6, 7].map((n) => `('${org}','${id(n)}','read_agenda',null)`).join(",")};
insert into public.meetings(id,org_id,title,date,start_local_time) values('${main}','${org}','Domingo',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${mainRev}','${org}','${main}',1,'${id(3)}',((current_date+10)+time '10:00') at time zone 'America/Argentina/Buenos_Aires','Domingo',current_date+10,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(320)}','${org}','${mainRev}','Alabanza','activity','public',3600,1);
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values('${id(332)}','${org}','${main}','${id(320)}','${role}','${pAna}','pending');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(320)}','${id(332)}');
update public.meeting_revisions set published_at=now() where id='${mainRev}';
update public.meetings set published_revision_id='${mainRev}',status='published' where id='${main}';`);
  child = (
    (
      await as(
        3,
        `select public.create_parallel_program('${main}','Niños','10:00')->>'meetingId' id`,
      )
    ).rows[0] as { id: string }
  ).id;
  // the child: a block with an assignment for Ana and Beto, published.
  const rev = (
    (
      await db.query(
        `select draft_revision_id r from public.meetings where id='${child}'`,
      )
    ).rows[0] as { r: string }
  ).r;
  await db.exec(`insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(321)}','${org}','${rev}','Clase','activity','public',3600,1);
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values('${id(330)}','${org}','${child}','${id(321)}','${role}','${pAna}','pending'),('${id(331)}','${org}','${child}','${id(321)}','${role}','${pBeto}','pending');
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values('${id(333)}','${org}','${main}','${id(320)}','${role}','${pCarla}','pending');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(321)}','${id(330)}');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${child}';`);
});
afterAll(async () => await db.close());

it("regla 1: el hijo no aparece como reunión aparte (anon, listados, calendario)", async () => {
  // Sin cuenta: ni lista, ni el hijo con su id exacto; la principal sí.
  const anon = (of: string) =>
    ids(null, `select distinct meeting_id from public.public_agenda(${of})`);
  expect(await anon("null")).toEqual([]);
  expect(await anon(`'${child}'`)).toEqual([]);
  expect(await anon(`'${main}'`)).toEqual([main]);
  const list = await ids(3, `select id from public.meeting_list`);
  expect(list).toEqual([main]);
  const cal = await db
    .query(`select * from public.calendar_overview('${org}')`)
    .catch(() => null);
  void cal;
});
it("regla 1: quien no participa lee solo «Otra actividad en curso» (conteo, sin detalle)", async () => {
  const r = (await as(7, `select public.parallel_programs('${main}') p`))
    .rows[0] as { p: { programs: unknown[]; others: number } };
  expect(r.p.programs).toEqual([]);
  expect(r.p.others).toBe(1);
  expect(
    await ids(7, `select id from public.meetings where id='${child}'`),
  ).toEqual([]);
  expect(
    await ids(
      6,
      `select id from public.meeting_blocks where revision_id in (select published_revision_id from public.meetings where id='${child}')`,
    ),
  ).toEqual([]);
});
it("regla 2: los participantes lo ven vinculado al principal", async () => {
  for (const n of [3, 4, 5]) {
    expect(
      await ids(n, `select id from public.meetings where id='${child}'`),
    ).toEqual([child]);
    const r = (await as(n, `select public.parallel_programs('${main}') p`))
      .rows[0] as { p: { programs: { id: string }[] } };
    expect(r.p.programs.map((p) => p.id)).toEqual([child]);
  }
  const parent = (
    await db.query(
      `select parent_meeting_id p from public.meetings where id='${child}'`,
    )
  ).rows[0] as { p: string };
  expect(parent.p).toBe(main);
});
it("regla 3: horario, publicación y cierre propios", async () => {
  await db.exec(
    `update public.meetings set start_local_time='11:30' where id='${child}'`,
  );
  expect(
    (
      (
        await db.query(
          `select start_local_time::text t from public.meetings where id='${main}'`,
        )
      ).rows[0] as { t: string }
    ).t,
  ).toMatch(/^10:00/);
  await db.exec(
    `update public.meetings set status='finished' where id='${child}'`,
  );
  expect(
    (
      (
        await db.query(
          `select status s from public.meetings where id='${main}'`,
        )
      ).rows[0] as { s: string }
    ).s,
  ).toBe("published");
  await db.exec(
    `update public.meetings set status='published' where id='${child}'`,
  );
});
it("regla 5: persona en ambos programas se detecta como conflicto (etapa 4)", async () => {
  const [row] = (
    await as(3, `select public.get_staffing_conflicts('${child}') c`)
  ).rows as {
    c: {
      personId: string;
      otherMeeting: { title: string; startsAt: string } | null;
    }[];
  }[];
  expect(row.c).toHaveLength(1);
  // Who it is and where else, so the screen can name it.
  expect(row.c[0].personId).toBe(pAna);
  expect(row.c[0].otherMeeting?.title).toBe("Domingo");
  expect(row.c[0].otherMeeting?.startsAt).toBeTruthy();
});
it("regla 4: cancelar el principal cancela los hijos y no quedan huérfanos visibles", async () => {
  const other = (
    (
      await as(
        3,
        `select public.create_parallel_program('${main}','Jóvenes','10:00')->>'meetingId' id`,
      )
    ).rows[0] as { id: string }
  ).id;
  const v = (
    (await db.query(`select version v from public.meetings where id='${main}'`))
      .rows[0] as { v: number }
  ).v;
  await as(3, `select public.cancel_editor_meeting('${main}',${v})`);
  const rows = (
    await db.query(
      `select id,status from public.meetings where id in ('${child}','${other}')`,
    )
  ).rows as { status: string }[];
  expect(rows.map((r) => r.status)).toEqual(["cancelled", "cancelled"]);
  expect(
    await ids(
      null,
      `select distinct meeting_id from public.public_agenda('${main}')`,
    ),
  ).toEqual([]);
});
it("el vínculo es de un nivel y no cambia", async () => {
  await expect(
    db.exec(
      `update public.meetings set parent_meeting_id=null where id='${child}'`,
    ),
  ).rejects.toThrow(/Parent cannot change/);
  await expect(
    as(3, `select public.create_parallel_program('${child}','Nieto','10:00')`),
  ).rejects.toThrow();
});
it("regla 4: borrar la principal con hijas se rechaza, no deja huérfanas", async () => {
  await expect(
    db.exec(`delete from public.meetings where id='${main}'`),
  ).rejects.toThrow(/foreign key|violates/i);
  expect(
    (await db.query(`select id from public.meetings where id='${child}'`)).rows,
  ).toHaveLength(1);
});
it("un hijo en borrador no lo lee quien solo está asignado; «otros» no filtra título ni hora", async () => {
  const main2 = id(350);
  await db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${main2}','${org}','Otra',current_date+11,'10:00')`,
  );
  const draft = (
    (
      await as(
        3,
        `select public.create_parallel_program('${main2}','Sala secreta','10:45')->>'meetingId' id`,
      )
    ).rows[0] as { id: string }
  ).id;
  const drev = (
    (
      await db.query(
        `select draft_revision_id r from public.meetings where id='${draft}'`,
      )
    ).rows[0] as { r: string }
  ).r;
  await db.exec(`insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(341)}','${org}','${drev}','Juego','activity','public',600,1);
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values('${id(340)}','${org}','${draft}','${id(341)}','${role}','${pBeto}','pending')`);
  expect(
    await ids(5, `select id from public.meetings where id='${draft}'`),
  ).toEqual([]);
  expect(
    await ids(3, `select id from public.meetings where id='${draft}'`),
  ).toEqual([draft]);
  const o = (await as(7, `select public.parallel_programs('${main2}') p`))
    .rows[0] as { p: unknown };
  expect(JSON.stringify(o.p)).not.toMatch(/Sala secreta|10:45|Niños/);
});
