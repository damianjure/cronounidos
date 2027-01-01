import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  team = id(200),
  otherTeam = id(201),
  role = id(210),
  ana = id(400),
  beto = id(401),
  sinCuenta = id(402),
  meeting = id(300),
  meeting2 = id(301),
  rev = id(310),
  rev2 = id(311),
  position = id(330),
  position2 = id(331),
  position3 = id(332);
// Users: 1 admin, 3 planner, 4 Ana (team), 5 leader of team, 6 Beto (other team), 7 other org.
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
const add = (person: string, from: string, to: string, note = "Viaje") =>
  `select public.add_unavailability('${person}',${from},${to},'${note}') id`;
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Disponibilidad','disp-a'),('${otherOrg}','Otra','disp-b');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(7)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Media'),('${otherTeam}','${org}','Alabanza');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Cámaras');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${sinCuenta}','${org}','Sin','Cuenta');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${beto}',org_id='${org}' where user_id='${id(6)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}'),('${org}','${team}','${sinCuenta}'),('${org}','${otherTeam}','${beto}');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(5)}','assign','${team}'),('${otherOrg}','${id(7)}','administer',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo',current_date+10,'10:00'),('${meeting2}','${org}','Martes',current_date+12,'20:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}',now()+interval '10 days','Domingo',current_date+10,'10:00'),('${rev2}','${org}','${meeting2}',1,'${id(3)}',now()+interval '12 days','Martes',current_date+12,'20:00');
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';update public.meetings set draft_revision_id='${rev2}' where id='${meeting2}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${meeting}','${team}','${role}','critical',1),('${position2}','${org}','${meeting2}','${team}','${role}','critical',1),('${position3}','${org}','${meeting2}','${team}','${role}','required',2);`);
});
afterAll(async () => await db.close());
it("a person records their own days; validation rejects impossible ranges", async () => {
  const added = await as(4, add(ana, "current_date+9", "current_date+11"));
  expect(added.rows).toHaveLength(1);
  for (const [from, to] of [
    ["current_date+5", "current_date+4"],
    ["current_date+1", "current_date+200"],
    ["current_date-10", "current_date-2"],
  ])
    await expect(as(4, add(ana, from, to))).rejects.toThrow(/Invalid range/);
  await expect(
    as(
      4,
      `select public.add_unavailability('${ana}',current_date+1,current_date+2,'${"x".repeat(301)}')`,
    ),
  ).rejects.toThrow(/Invalid range|note/i);
});
it("team leaders and planning record for their people; nobody else can", async () => {
  await as(
    5,
    add(sinCuenta, "current_date+12", "current_date+12", "Avisó por WhatsApp"),
  );
  await as(3, add(beto, "current_date+20", "current_date+21"));
  await expect(
    as(5, add(beto, "current_date+1", "current_date+2")),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(6, add(ana, "current_date+1", "current_date+2")),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(7, add(ana, "current_date+1", "current_date+2")),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(null, add(ana, "current_date+1", "current_date+2")),
  ).rejects.toThrow(/permission denied/);
});
it("dates are visible to who can assign; the note only to the person and admins", async () => {
  const rows = async (n: number) =>
    (
      await as(
        n,
        `select person_id,note from public.list_unavailability(null) order by starts_on`,
      )
    ).rows as { person_id: string; note: string | null }[];
  expect((await rows(4)).map((r) => [r.person_id, r.note])).toEqual([
    [ana, "Viaje"],
  ]);
  expect((await rows(6)).map((r) => r.person_id)).toEqual([beto]);
  const leader = await rows(5);
  expect(leader.map((r) => r.person_id).sort()).toEqual(
    [ana, sinCuenta].sort(),
  );
  expect(leader.every((r) => r.note === null)).toBe(true);
  const planner = await rows(3);
  expect(planner).toHaveLength(3);
  expect(planner.every((r) => r.note === null)).toBe(true);
  expect((await rows(1)).map((r) => r.note).filter(Boolean)).toHaveLength(3);
  expect(await rows(7)).toEqual([]);
  expect(
    (await as(5, `select count(*)::int n from public.person_unavailability`))
      .rows,
  ).toEqual([{ n: 2 }]);
  await expect(
    as(5, `select note from public.person_unavailability`),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(null, `select * from public.person_unavailability`),
  ).rejects.toThrow(/permission denied/);
});
it("clients cannot write the tables directly", async () => {
  for (const sql of [
    `insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${ana}',current_date,current_date)`,
    `update public.person_unavailability set ends_on=ends_on+1`,
    `delete from public.person_unavailability`,
    `select * from private.assignment_unavailability_overrides`,
  ])
    await expect(as(1, sql)).rejects.toThrow(/permission denied/);
});
it("assigning someone unavailable requires a recorded reason first", async () => {
  const assign = `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position}','${ana}')`;
  await expect(db.exec(assign)).rejects.toThrow(/Person unavailable/);
  await expect(
    as(
      3,
      `select public.justify_unavailable_assignment('${meeting}','${ana}','ok')`,
    ),
  ).rejects.toThrow(/reason/i);
  await expect(
    as(
      4,
      `select public.justify_unavailable_assignment('${meeting}','${ana}','Me asigno igual')`,
    ),
  ).rejects.toThrow(/Forbidden/);
  await as(
    3,
    `select public.justify_unavailable_assignment('${meeting}','${ana}','Es la única operadora disponible')`,
  );
  await db.exec(assign);
  expect(
    (
      await db.query(
        `select reason,created_by from private.assignment_unavailability_overrides where meeting_id='${meeting}' and person_id='${ana}'`,
      )
    ).rows,
  ).toEqual([
    { reason: "Es la única operadora disponible", created_by: id(3) },
  ]);
});
it("rolls back a stale staffing reason and keeps each reason on its own meeting date", async () => {
  const shiftedMeeting = id(350);
  const originalRevision = id(351);
  const shiftedRevision = id(352);
  const vacancy = id(353);
  const block = id(354);
  const key = id(355);
  const originalPosition = id(356);
  await db.exec(`
    insert into public.meetings(id,org_id,title,date,start_local_time)
      values('${shiftedMeeting}','${org}','Reunión de prueba',current_date+74,'10:00');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
      values('${originalRevision}','${org}','${shiftedMeeting}',1,'${id(3)}',now()+interval '74 days','Reunión de prueba',current_date+74,'10:00');
    insert into public.meeting_blocks(id,org_id,revision_id,name,sort_order,duration_seconds,client_key)
      values('${block}','${org}','${originalRevision}','Bienvenida',0,300,'${key}');
    update public.meeting_revisions set published_at=now() where id='${originalRevision}';
    update public.meetings set published_revision_id='${originalRevision}', status='published' where id='${shiftedMeeting}';
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${vacancy}','${org}','${shiftedMeeting}','${team}','${role}','critical',1),
        ('${originalPosition}','${org}','${shiftedMeeting}','${team}','${role}','required',2);
    insert into public.person_unavailability(org_id,person_id,starts_on,ends_on)
      values('${org}','${sinCuenta}',current_date+74,current_date+75);
  `);
  const assign = (reason?: string, version = 1) =>
    as(
      1,
      reason
        ? `select public.staff_meeting_position_with_reason('${vacancy}',${version},'${sinCuenta}',null,null,null,'${reason}')`
        : `select public.staff_meeting_position('${vacancy}',${version},'${sinCuenta}',null,null,null)`,
    );
  const overrides = () =>
    db.query(
      `select meeting_day-current_date as day_offset, reason from private.assignment_unavailability_overrides where meeting_id='${shiftedMeeting}' order by meeting_day`,
    );
  await expect(assign("Suplencia inicial", 999)).rejects.toMatchObject({
    code: "CU102",
  });
  expect((await overrides()).rows).toEqual([]);
  expect(
    (
      await db.query(
        `select id from public.assignments where meeting_id='${shiftedMeeting}'`,
      )
    ).rows,
  ).toEqual([]);
  await as(
    1,
    `select public.justify_unavailable_assignment('${shiftedMeeting}','${sinCuenta}','Motivo original')`,
  );
  await db.exec(`
    insert into public.assignments(org_id,meeting_id,position_id,person_id,team_id,role_id)
      values('${org}','${shiftedMeeting}','${originalPosition}','${sinCuenta}','${team}','${role}');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
      values('${shiftedRevision}','${org}','${shiftedMeeting}',2,'${id(3)}',now()+interval '75 days','Reunión de prueba',current_date+75,'10:00');
    update public.meetings set draft_revision_id='${shiftedRevision}' where id='${shiftedMeeting}';
  `);
  await expect(assign()).rejects.toMatchObject({ code: "CU101" });
  await as(
    1,
    `select public.add_block_participant_with_reason('${shiftedMeeting}','${key}','${sinCuenta}','Oración','Motivo para la fecha publicada')`,
  );
  await expect(assign()).rejects.toMatchObject({ code: "CU101" });
  await assign("Motivo para la nueva fecha");
  expect(
    (
      await db.query(
        `select person_id from public.assignments where position_id='${vacancy}'`,
      )
    ).rows,
  ).toEqual([{ person_id: sinCuenta }]);
  expect((await overrides()).rows).toEqual([
    { day_offset: 74, reason: "Motivo para la fecha publicada" },
    { day_offset: 75, reason: "Motivo para la nueva fecha" },
  ]);
});
it("someone already in the meeting is not blocked when the plan is saved again", async () => {
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting2}','${position2}','${ana}')`,
  );
  await as(4, add(ana, "current_date+12", "current_date+12", "Turno médico"));
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting2}','${position3}','${ana}')`,
  );
  // A new person on that unavailable day is still checked.
  await expect(
    db.exec(
      `update public.assignments set person_id='${sinCuenta}' where position_id='${position3}'`,
    ),
  ).rejects.toThrow(/Person unavailable/);
});
it("only who can manage a person removes their days", async () => {
  const target = (
    await db.query<{ id: string }>(
      `select id from public.person_unavailability where person_id='${beto}'`,
    )
  ).rows[0].id;
  await expect(
    as(5, `select public.remove_unavailability('${target}')`),
  ).rejects.toThrow(/Forbidden/);
  await as(6, `select public.remove_unavailability('${target}')`);
  expect(
    (
      await db.query(
        `select count(*)::int n from public.person_unavailability where id='${target}'`,
      )
    ).rows,
  ).toEqual([{ n: 0 }]);
});
it("checks the day of the revision being written, not the previous one", async () => {
  // Same order as write_editor_revision: the new revision row exists before
  // its assignments, while draft_revision_id still points at the old one.
  const m3 = id(303),
    oldRev = id(313),
    newRev = id(314),
    p4 = id(334);
  await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${m3}','${org}','Mueve fecha',current_date+41,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${oldRev}','${org}','${m3}',1,'${id(3)}',now()+interval '41 days','Mueve fecha',current_date+41,'10:00');
update public.meetings set draft_revision_id='${oldRev}' where id='${m3}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${p4}','${org}','${m3}','${team}','${role}','critical',1);`);
  await as(3, add(beto, "current_date+50", "current_date+50"));
  await db.exec(
    `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${newRev}','${org}','${m3}',2,'${id(3)}',now()+interval '50 days','Mueve fecha',current_date+50,'10:00')`,
  );
  await expect(
    db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${m3}','${p4}','${beto}')`,
    ),
  ).rejects.toThrow(/Person unavailable/);
});
it("a declined or replaced row does not exempt someone from the reason", async () => {
  const m4 = id(304),
    rev4 = id(315),
    p5 = id(335),
    p6 = id(336);
  await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${m4}','${org}','Rechazo',current_date+60,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev4}','${org}','${m4}',1,'${id(3)}',now()+interval '60 days','Rechazo',current_date+60,'10:00');
update public.meetings set draft_revision_id='${rev4}' where id='${m4}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${p5}','${org}','${m4}','${team}','${role}','critical',1),('${p6}','${org}','${m4}','${team}','${role}','required',2);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status,responded_at) values('${org}','${m4}','${p5}','${ana}','unavailable',now());`);
  await as(4, add(ana, "current_date+60", "current_date+60", "No llego"));
  await expect(
    db.exec(
      `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${m4}','${p6}','${ana}')`,
    ),
  ).rejects.toThrow(/Person unavailable/);
});
