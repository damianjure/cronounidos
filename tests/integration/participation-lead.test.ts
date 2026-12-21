import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `93000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
// V2 E17 T11 (S10): Responsable de participación por reunión y equipo, entre quienes
// dijeron «puedo». Elige el Responsable del equipo, Programa (planificación) o
// Administración. Es un pendiente visible, no bloquea publicar.
const d = (n: number) => `current_date+${n}`;
type Lead = {
  teamId: string;
  teamName: string;
  personId: string | null;
  personName: string | null;
  canSet: boolean;
  candidates: { id: string; name: string }[];
};
const leads = async (n: number | null, m = meeting) =>
  (
    (await as(n, `select public.participation_leads('${m}') as r`)).rows[0] as {
      r: Lead[];
    }
  ).r;
const setLead = (
  n: number | null,
  team_: string,
  person: string | null,
  m = meeting,
) =>
  as(
    n,
    `select public.set_participation_lead('${m}','${team_}',${person ? `'${person}'` : "null"})`,
  );

it("antes de elegir: «falta elegir responsable»; solo ven quienes gestionan ese equipo o planifican", async () => {
  await as(
    5,
    `select public.request_availability('${team}',array[${d(10)}]::date[],array['${ana}','${sinCuenta}']::uuid[])`,
  );
  await as(4, `select public.respond_availability('${team}',${d(10)},'can')`);
  for (const u of [5, 3, 1]) {
    const r = await leads(u);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      teamId: team,
      teamName: "Media",
      personId: null,
      canSet: true,
    });
    // candidatos: solo quien dijo «puedo» (Ana); Sin Cuenta no respondió
    expect(r[0].candidates.map((c) => c.id)).toEqual([ana]);
  }
  for (const u of [4, 6, 7])
    await expect(leads(u)).rejects.toThrow(/Forbidden/);
  await expect(leads(null)).rejects.toThrow(/permission denied/);
});

it("eligen el Responsable del equipo, Programa y Administración; nadie más", async () => {
  await setLead(5, team, ana);
  expect((await leads(1))[0]).toMatchObject({
    personId: ana,
    personName: "Ana Ficticia",
  });
  await setLead(3, team, null);
  expect((await leads(1))[0].personId).toBeNull();
  await setLead(1, team, ana);
  expect((await leads(5))[0].personId).toBe(ana);
  for (const u of [4, 6, 7])
    await expect(setLead(u, team, ana)).rejects.toThrow(/Forbidden/);
  await expect(setLead(null, team, ana)).rejects.toThrow(/permission denied/);
});

it("solo entre quienes dieron su OK, y solo un equipo de la reunión", async () => {
  await expect(setLead(5, team, sinCuenta)).rejects.toThrow(/Invalid person/);
  await expect(setLead(5, team, beto)).rejects.toThrow(/Invalid person/);
  await expect(setLead(1, otherTeam, ana)).rejects.toThrow(/Invalid team/);
  // «no puedo» tampoco vale
  await as(
    4,
    `select public.respond_availability('${team}',${d(10)},'cannot')`,
  );
  await expect(setLead(5, team, ana)).rejects.toThrow(/Invalid person/);
  await as(4, `select public.respond_availability('${team}',${d(10)},'can')`);
});

it("si quien fue elegido deja de decir «puedo», se ve y se puede elegir a otra persona", async () => {
  await setLead(5, team, ana);
  await as(
    4,
    `select public.respond_availability('${team}',${d(10)},'cannot')`,
  );
  const r = (await leads(5))[0];
  expect(r.personId).toBeNull(); // ya no cuenta: vuelve a «falta elegir responsable»
  await as(4, `select public.respond_availability('${team}',${d(10)},'can')`);
});

it("las tablas no se leen ni escriben directo; otra organización no ve nada", async () => {
  await expect(
    as(1, `select * from public.meeting_participation_leads`),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(7, `select public.participation_leads('${meeting}')`),
  ).rejects.toThrow(/Forbidden/);
});

it("elegir o no elegir no toca la reunión: sigue en borrador y sin cambios de estado", async () => {
  const before = (
    await db.query(
      `select status, draft_revision_id from public.meetings where id='${meeting}'`,
    )
  ).rows;
  await setLead(5, team, ana);
  expect(
    (
      await db.query(
        `select status, draft_revision_id from public.meetings where id='${meeting}'`,
      )
    ).rows,
  ).toEqual(before);
});

it("quien gestiona otro equipo ve que ya hay responsable, pero no su nombre", async () => {
  const role2 = id(211);
  await db.exec(
    `insert into public.roles(id,org_id,team_id,name) values('${role2}','${org}','${otherTeam}','Voces');
     insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(333)}','${org}','${meeting2}','${otherTeam}','${role2}','required',1);
     insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(6)}','assign','${otherTeam}');`,
  );
  await as(
    5,
    `select public.request_availability('${team}',array[${d(12)}]::date[],array['${ana}']::uuid[])`,
  );
  await as(4, `select public.respond_availability('${team}',${d(12)},'can')`);
  await setLead(5, team, ana, meeting2);
  const vistoPor6 = (await leads(6, meeting2)).find((l) => l.teamId === team)!;
  expect(vistoPor6).toMatchObject({
    chosen: true,
    personId: null,
    personName: null,
    canSet: false,
    candidates: [],
  });
  await expect(setLead(6, team, ana, meeting2)).rejects.toThrow(/Forbidden/);
});

it("un equipo desactivado no admite elección; una persona inactiva o fuera de la nómina deja de ser candidata", async () => {
  // Preparación como el sistema (sin identidad de usuario): desactivar a una
  // persona es de Administración y la sesión de la prueba arrastra al último actor.
  await db.exec(
    "reset role; select set_config('request.jwt.claim.sub','',false)",
  );
  await db.exec(`update public.people set active=false where id='${ana}'`);
  expect((await leads(5))[0].candidates).toEqual([]);
  await expect(setLead(5, team, ana)).rejects.toThrow(/Invalid person/);
  await db.exec(
    `update public.people set active=true where id='${ana}'; delete from public.team_memberships where person_id='${ana}' and team_id='${team}'`,
  );
  expect((await leads(5))[0].candidates).toEqual([]);
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${ana}')`,
  );
  await db.exec(`update public.teams set active=false where id='${team}'`);
  await expect(setLead(1, team, ana)).rejects.toThrow(/Invalid team/);
  await db.exec(`update public.teams set active=true where id='${team}'`);
});

// Asignar por rol (S6): «Lidera hoy» is deduced on read. With nobody picked, the
// Responsable of the team leads when they said «puedo»; a pick by hand wins.
type Deduced = Lead & { chosen: boolean; deduced: boolean };
const deduced = async (n: number, m: string) =>
  (
    (await as(n, `select public.participation_leads('${m}') as r`)).rows[0] as {
      r: Deduced[];
    }
  ).r.find((l) => l.teamId === team)!;

it("lidera hoy: sin elección, el Responsable que dijo «puedo»; la elección manual gana; sin «puedo» no hay", async () => {
  const lia = id(403),
    meeting3 = id(302),
    rev3 = id(312);
  await db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values('${lia}','${org}','Lía','Ficticia');
    update public.profiles set person_id='${lia}',org_id='${org}' where user_id='${id(5)}';
    insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${lia}');
    insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(5)}','${team}','responsible');
    insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting3}','${org}','Jueves',current_date+14,'20:00');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev3}','${org}','${meeting3}',1,'${id(3)}',now()+interval '14 days','Jueves',current_date+14,'20:00');
    update public.meetings set draft_revision_id='${rev3}' where id='${meeting3}';
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(334)}','${org}','${meeting3}','${team}','${role}','required',1)`);
  // The admin asks: whoever asks is never asked, and Lía must be asked.
  await as(
    1,
    `select public.request_availability('${team}',array[${d(14)}]::date[],array['${ana}','${lia}']::uuid[])`,
  );
  // Nobody has answered yet: nobody leads.
  expect(await deduced(1, meeting3)).toMatchObject({
    chosen: false,
    deduced: false,
    personId: null,
  });
  // Ana says «puedo»; the Responsable has not: still nobody.
  await as(4, `select public.respond_availability('${team}',${d(14)},'can')`);
  expect(await deduced(1, meeting3)).toMatchObject({ chosen: false });
  // The Responsable says «puedo»: deduced.
  await as(5, `select public.respond_availability('${team}',${d(14)},'can')`);
  expect(await deduced(1, meeting3)).toMatchObject({
    chosen: true,
    deduced: true,
    personId: lia,
    personName: "Lía Ficticia",
  });
  // A pick by hand wins over the deduced one.
  await setLead(5, team, ana, meeting3);
  expect(await deduced(1, meeting3)).toMatchObject({
    chosen: true,
    deduced: false,
    personId: ana,
  });
  // Clearing the pick goes back to the deduced lead.
  await setLead(5, team, null, meeting3);
  expect(await deduced(1, meeting3)).toMatchObject({
    deduced: true,
    personId: lia,
  });
  // The Responsable becomes absent that day: nobody leads again.
  await as(
    5,
    `select public.respond_availability('${team}',${d(14)},'cannot')`,
  );
  expect(await deduced(1, meeting3)).toMatchObject({
    chosen: false,
    deduced: false,
  });
});

it("lidera hoy: quien gestiona otro equipo ve que hay quien lidere, no el nombre", async () => {
  const meeting3 = id(302);
  await as(5, `select public.respond_availability('${team}',${d(14)},'can')`);
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(335)}','${org}','${meeting3}','${otherTeam}','${id(211)}','required',1)`,
  );
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(6)}','assign','${otherTeam}') on conflict do nothing`,
  );
  const seen = await deduced(6, meeting3);
  expect(seen).toMatchObject({
    chosen: true,
    personId: null,
    personName: null,
    candidates: [],
  });
});
