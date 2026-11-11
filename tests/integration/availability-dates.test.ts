import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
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
const d = (n: number) => `current_date+${n}`;
const ask = (team_: string, dates: number[], people = "null") =>
  `select public.request_availability('${team_}',array[${dates.map(d).join(",")}]::date[],${people}) n`;
const reply = (team_: string, day: number, r: string) =>
  `select public.respond_availability('${team_}',${d(day)},'${r}')`;
const board = (n: number, team_: string, days: number[]) =>
  as(
    n,
    `select person_id,date::text,answer,auto_absence,assigned from public.team_availability('${team_}',array[${days.map(d).join(",")}]::date[]) order by person_id,date`,
  );
it("S1: el Responsable consulta varias fechas, aunque la reunión no exista; nadie más puede", async () => {
  const r = await as(
    5,
    ask(team, [10, 17], `array['${ana}','${sinCuenta}']::uuid[]`),
  );
  expect(r.rows).toEqual([{ n: 4 }]);
  // dos Responsables (planificación y líder) sobre la misma fecha: sin duplicar
  expect((await as(3, ask(team, [10, 17]))).rows).toEqual([{ n: 0 }]);
  await expect(as(5, ask(otherTeam, [10]))).rejects.toThrow(/Forbidden/);
  await expect(as(6, ask(team, [10]))).rejects.toThrow(/Forbidden/);
  await expect(as(7, ask(team, [10]))).rejects.toThrow(/Forbidden/);
  await expect(as(null, ask(team, [10]))).rejects.toThrow(/permission denied/);
  await expect(as(5, ask(team, [-3]))).rejects.toThrow(/Invalid dates/);
  await expect(
    as(5, ask(team, [10], `array['${beto}']::uuid[]`)),
  ).rejects.toThrow(/Invalid people/);
});
it("S7: la fecha se vincula con la reunión cuando esta se crea", async () => {
  const m = (
    await db.query(
      `select meeting_id from private.availability_requests where date=current_date+10 limit 1`,
    )
  ).rows as { meeting_id: string | null }[];
  expect(m[0].meeting_id).toBe(meeting);
  expect(
    (
      await db.query(
        `select count(*)::int n from private.availability_requests where date=current_date+17 and meeting_id is null`,
      )
    ).rows,
  ).toEqual([{ n: 2 }]);
  await db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(302)}','${org}','Nueva',current_date+17,'10:00')`,
  );
  expect(
    (
      await db.query(
        `select count(*)::int n from private.availability_requests where date=current_date+17 and meeting_id='${id(302)}'`,
      )
    ).rows,
  ).toEqual([{ n: 2 }]);
});
it("S2: cada persona responde su fecha y equipo; solo las suyas y las consultadas", async () => {
  await as(4, reply(team, 10, "can"));
  await expect(as(4, reply(team, 10, "maybe"))).rejects.toThrow(
    /Invalid response/,
  );
  await expect(as(4, reply(team, 24, "can"))).rejects.toThrow(/Not requested/);
  await expect(as(6, reply(team, 10, "cannot"))).rejects.toThrow(
    /Not requested/,
  );
  await expect(as(null, reply(team, 10, "can"))).rejects.toThrow(
    /permission denied/,
  );
  const mine = (
    await as(
      4,
      `select team_id,date::text,answer,auto_absence,responded_at is not null responded from public.list_my_availability_requests() order by date`,
    )
  ).rows;
  expect(mine).toEqual([
    {
      team_id: team,
      date: expect.any(String),
      answer: "can",
      auto_absence: false,
      responded: true,
    },
    {
      team_id: team,
      date: expect.any(String),
      answer: "pending",
      auto_absence: false,
      responded: false,
    },
  ]);
  expect(
    (
      await as(
        6,
        `select count(*)::int n from public.list_my_availability_requests()`,
      )
    ).rows,
  ).toEqual([{ n: 0 }]);
});
it("S3: una ausencia responde «no puedo» sola y se retira sola; la nota no sale", async () => {
  await as(
    4,
    `select public.add_unavailability('${ana}',${d(16)},${d(18)},'Nota privada')`,
  );
  const mine = (
    await as(
      4,
      `select answer,auto_absence from public.list_my_availability_requests() order by date`,
    )
  ).rows;
  expect(mine).toEqual([
    { answer: "can", auto_absence: false },
    { answer: "cannot", auto_absence: true },
  ]);
  const leader = (await board(5, team, [10, 17])).rows as {
    person_id: string;
    answer: string;
    auto_absence: boolean;
  }[];
  expect(
    leader.find((r) => r.person_id === ana && r.auto_absence)?.answer,
  ).toBe("cannot");
  expect(JSON.stringify(leader)).not.toContain("Nota privada");
  const row = (
    await as(
      4,
      `select id from public.list_unavailability('${ana}') where starts_on=${d(16)}`,
    )
  ).rows[0] as { id: string };
  await as(4, `select public.remove_unavailability('${row.id}')`);
  expect(
    (
      await as(
        4,
        `select answer from public.list_my_availability_requests() order by date desc limit 1`,
      )
    ).rows,
  ).toEqual([{ answer: "pending" }]);
});
it("el tablero del Responsable cuenta respuestas y falla cerrado fuera de su equipo", async () => {
  const rows = (await board(5, team, [10, 17])).rows as {
    person_id: string;
    date: string;
    answer: string;
  }[];
  expect(rows).toHaveLength(4);
  expect(rows.filter((r) => r.answer === "can")).toHaveLength(1);
  expect(rows.filter((r) => r.answer === "pending")).toHaveLength(3);
  await expect(board(6, team, [10])).rejects.toThrow(/Forbidden/);
  await expect(board(5, otherTeam, [10])).rejects.toThrow(/Forbidden/);
  await expect(board(7, team, [10])).rejects.toThrow(/Forbidden/);
  await expect(
    as(4, `select * from private.availability_requests`),
  ).rejects.toThrow(/permission denied/);
});
it("S4: quien dijo «puedo» entra confirmado; sin respuesta queda por confirmar", async () => {
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${position}','${ana}')`,
  );
  expect(
    (
      await db.query(
        `select status,responded_at is not null r from public.assignments where position_id='${position}'`,
      )
    ).rows,
  ).toEqual([{ status: "confirmed", r: true }]);
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting2}','${position2}','${ana}')`,
  );
  expect(
    (
      await db.query(
        `select status from public.assignments where position_id='${position2}'`,
      )
    ).rows,
  ).toEqual([{ status: "pending" }]);
  const b = (await board(5, team, [10])).rows as {
    person_id: string;
    assigned: boolean;
  }[];
  expect(b.find((r) => r.person_id === ana)?.assigned).toBe(true);
});
it("una vez asignada, la persona ya no puede cambiar su «puedo»", async () => {
  await expect(as(4, reply(team, 10, "cannot"))).rejects.toThrow(
    /Already assigned/,
  );
});
it("lista los equipos donde se puede consultar, sin otros", async () => {
  const teams = async (n: number) =>
    (
      (await as(n, `select public.list_askable_teams('${org}') t`)).rows[0] as {
        t: { teamId: string }[];
      }
    ).t.map((x) => x.teamId);
  expect(await teams(5)).toEqual([team]);
  expect((await teams(3)).sort()).toEqual([team, otherTeam].sort());
  expect(await teams(4)).toEqual([]);
  await expect(
    as(null, `select public.list_askable_teams('${org}')`),
  ).rejects.toThrow(/permission denied/);
});
it("borrar una reunión vinculada desvincula la consulta sin romper el borrado", async () => {
  await db.exec(`delete from public.meetings where id='${id(302)}'`);
  expect(
    (
      await db.query(
        `select count(*)::int n from private.availability_requests where date=current_date+17 and meeting_id is null`,
      )
    ).rows,
  ).toEqual([{ n: 2 }]);
});
it("la persona consultada no ve título ni hora de una reunión sin publicar", async () => {
  const rows = (
    await as(
      4,
      `select meeting_id,meeting_title,start_local_time from public.list_my_availability_requests()`,
    )
  ).rows as Record<string, unknown>[];
  expect(rows.length).toBeGreaterThan(0);
  for (const r of rows)
    expect(r).toEqual({
      meeting_id: null,
      meeting_title: null,
      start_local_time: null,
    });
});
it("solo «puedo» sin ausencia entra confirmado: «no puedo», ausencia u otro equipo quedan por confirmar", async () => {
  const pos = [id(340), id(341), id(342)];
  await db.exec(
    pos
      .map(
        (p, i) =>
          `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${p}','${org}','${meeting}','${team}','${role}','required',${i + 5});`,
      )
      .join(""),
  );
  await db.exec(
    `update private.availability_requests set response='cannot' where person_id='${sinCuenta}' and date=current_date+10`,
  );
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${pos[0]}','${sinCuenta}')`,
  );
  await db.exec(
    `update private.availability_requests set response='can' where person_id='${sinCuenta}' and date=current_date+10;insert into public.person_unavailability(org_id,person_id,starts_on,ends_on) values('${org}','${sinCuenta}',current_date+10,current_date+10);insert into private.assignment_unavailability_overrides(meeting_id,person_id,org_id,reason,created_by) values('${meeting}','${sinCuenta}','${org}','Motivo de prueba','${id(3)}')`,
  );
  await db.exec(
    `insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${pos[1]}','${sinCuenta}')`,
  );
  const r = await db.query(
    `select status from public.assignments where position_id in ('${pos[0]}','${pos[1]}') order by position_id`,
  );
  expect(r.rows).toEqual([{ status: "pending" }, { status: "pending" }]);
});
it("quien salió del equipo ya no aparece en el tablero", async () => {
  await db.exec(
    `delete from public.team_memberships where person_id='${sinCuenta}' and team_id='${team}'`,
  );
  const rows = (await board(5, team, [10, 17])).rows as { person_id: string }[];
  expect(rows.some((x) => x.person_id === sinCuenta)).toBe(false);
});

it("avisa si alguien ya sirve en otro equipo ese día, solo a quien consulta al equipo", async () => {
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${beto}');
     insert into public.roles(id,org_id,team_id,name) values('${id(211)}','${org}','${otherTeam}','Voz');
     insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(350)}','${org}','${meeting}','${otherTeam}','${id(211)}','required',1);
     insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${meeting}','${id(350)}','${beto}')`,
  );
  const rows = (
    await as(
      5,
      `select person_id,date::text,other_team from public.team_cross_assignments('${team}',array[${d(10)}]::date[])`,
    )
  ).rows;
  expect(rows).toEqual([
    { person_id: beto, date: expect.any(String), other_team: "Alabanza" },
  ]);
  await expect(
    as(6, `select * from public.team_cross_assignments('${team}',null)`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(null, `select * from public.team_cross_assignments('${team}',null)`),
  ).rejects.toThrow(/permission denied/);
});

it("el aviso de cruce ignora reuniones canceladas, otras fechas y el propio equipo", async () => {
  const cross = (n: number, days: number[]) =>
    as(
      n,
      `select person_id from public.team_cross_assignments('${team}',array[${days.map(d).join(",")}]::date[])`,
    );
  expect((await cross(5, [11])).rows).toEqual([]);
  expect((await cross(1, [10])).rows).toEqual([{ person_id: beto }]);
  await db.exec(
    `update public.meetings set status='cancelled' where id='${meeting}'`,
  );
  expect((await cross(5, [10])).rows).toEqual([]);
  await db.exec(
    `update public.meetings set status='draft' where id='${meeting}'`,
  );
  await db.exec(
    `update public.assignments set status='unavailable' where position_id='${id(350)}'`,
  );
  expect((await cross(5, [10])).rows).toEqual([]);
});
