import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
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
const summary = async (n: number | null, m = meeting) =>
  (
    (await as(n, `select public.meeting_summary('${m}') s`)).rows[0] as {
      s: {
        positions: Record<string, number>;
        tasks: Record<string, number>;
        attention: { kind: string; label: string }[];
        live: string | null;
      };
    }
  ).s;
beforeAll(async () => {
  // meeting: ya tiene una crítica sin asignar; sumamos una requerida por confirmar y una opcional (no cuenta).
  await db.exec(`insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
('${id(333)}','${org}','${meeting}','${team}','${role}','required',2),
('${id(334)}','${org}','${meeting}','${team}','${role}','optional',3);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values('${org}','${meeting}','${id(333)}','${ana}','pending');
insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required) values
('${id(520)}','${org}','${meeting}','${team}','Preparar lecturas',true),
('${id(521)}','${org}','${meeting}','${team}','Opcional',false);
insert into public.area_task_assignees(task_id,org_id,person_id,is_responsible) values('${id(521)}','${org}','${beto}',true)`);
});
it("separa «sin asignar» de «por confirmar» y cuenta tareas", async () => {
  const s = await summary(3);
  expect(s.positions).toMatchObject({
    total: 2,
    unassigned: 1,
    pending: 1,
    confirmed: 0,
    criticalUnassigned: 1,
  });
  expect(s.tasks).toMatchObject({ required: 1, requiredDone: 0, unclaimed: 1 });
  expect(s.live).toBeNull();
});
it("«Necesitan atención» trae hasta tres asuntos, críticos primero", async () => {
  const s = await summary(3);
  expect(s.attention.length).toBeLessThanOrEqual(3);
  expect(s.attention.map((a) => a.kind)).toEqual([
    "critical",
    "required",
    "task",
  ]);
  expect(s.attention[0].label).toContain("Cámaras");
});
it("confirmar baja los pendientes y asignar baja los sin asignar", async () => {
  await db.exec(
    `update public.assignments set status='confirmed' where position_id='${id(333)}'`,
  );
  const s = await summary(3);
  expect(s.positions).toMatchObject({ pending: 0, confirmed: 1 });
  expect(s.attention.map((a) => a.kind)).toEqual(["critical", "task"]);
});
it("agrupa los cupos idénticos en una fila con su cantidad", async () => {
  // meeting2 ya tiene un cupo requerido sin asignar; otro del mismo rol y equipo suma dos.
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(335)}','${org}','${meeting2}','${team}','${role}','required',3)`,
  );
  try {
    const s = await summary(3, meeting2);
    const required = s.attention.filter((a) => a.kind === "required");
    expect(required.map((a) => a.label)).toEqual([
      "Cámaras · Media · 2 sin asignar",
    ]);
    expect(s.positions).toMatchObject({ total: 3, unassigned: 3 });
  } finally {
    await db.exec(
      `delete from public.meeting_required_positions where id='${id(335)}'`,
    );
  }
  const single = await summary(3, meeting2);
  expect(single.attention.map((a) => a.label)).toContain(
    "Cámaras · Media · sin asignar",
  );
});
it("solo planificación y administración lo ven; nadie de otro equipo ni otra organización", async () => {
  expect(await summary(1)).toBeTruthy();
  for (const n of [4, 5, 6, 7])
    await expect(summary(n)).rejects.toThrow(/Forbidden/);
  await expect(summary(null)).rejects.toThrow(/permission denied/);
});

it("cuenta a quién se avisará al publicar: personas con puesto y cuenta aprobada, una vez cada una", async () => {
  const r = async () =>
    (
      (
        await as(
          3,
          `select public.meeting_summary('${meeting}')->>'recipients' n`,
        )
      ).rows[0] as { n: string }
    ).n;
  expect(await r()).toBe("1");
  // Sin cuenta no hay aviso: Sin Cuenta tiene un puesto pero ninguna cuenta.
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${id(334)}','${sinCuenta}')`,
  );
  expect(await r()).toBe("1");
});

it("cuenta las personas asignadas sin cuenta sin cambiar los destinatarios, y dice si va a la agenda pública", async () => {
  const read = async (m = meeting) =>
    (
      await as(
        3,
        `select public.meeting_summary('${m}')->>'recipients' r, public.meeting_summary('${m}')->>'assignedWithoutAccount' w, public.meeting_summary('${m}')->>'onPublicAgenda' p`,
      )
    ).rows[0] as { r: string; w: string; p: string };
  // Ana (con cuenta) y Sin Cuenta (sin cuenta) tienen puesto: el aviso es solo a una.
  expect(await read()).toEqual({ r: "1", w: "1", p: "true" });
});
it("una reunión hija no aparece en la agenda pública", async () => {
  await db.exec(
    `update public.meetings set parent_meeting_id='${meeting}' where id='${meeting2}'`,
  );
  const r = (
    (
      await as(
        3,
        `select public.meeting_summary('${meeting2}')->>'onPublicAgenda' p`,
      )
    ).rows[0] as { p: string }
  ).p;
  expect(r).toBe("false");
});

it("anon no puede leer el resumen público y una asignación no disponible no cuenta como sin cuenta", async () => {
  await expect(
    as(null, `select public.meeting_summary('${meeting}')`),
  ).rejects.toThrow(/permission denied/);
  await db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${meeting}' and person_id='${sinCuenta}'`,
  );
  const w = (
    (
      await as(
        3,
        `select public.meeting_summary('${meeting}')->>'assignedWithoutAccount' w`,
      )
    ).rows[0] as { w: string }
  ).w;
  expect(w).toBe("0");
});

it("la lectura interna no la llama ningún cliente y anon queda afuera", async () => {
  for (const n of [1, 3, null])
    await expect(
      as(n, `select public.meeting_summary_core('${meeting}')`),
    ).rejects.toThrow(/permission denied/);
});
