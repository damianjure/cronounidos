import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `95100000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  musica = id(200),
  sonido = id(201),
  multimedia = id(202),
  role = id(210),
  pAna = id(400),
  pBeto = id(401),
  pCarla = id(402),
  pDiego = id(403),
  general = id(300),
  genRev = id(310);
// Users: 1 admin, 3 Programa (plan), 4 Responsable Música, 5 colaborador Música,
// 6 Responsable Sonido, 7 Responsable Multimedia, 8 integrante Sonido (roster).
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
export const rehearsalSql = (team: string, title = "Ensayo de Música") =>
  `select (public.create_team_rehearsal('${team}','{"title":"${title}","date":"${new Date(Date.now() + 8 * 864e5).toISOString().slice(0, 10)}","startLocalTime":"20:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb)->>'id') id`;
let rehearsal: string;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Ensayos','ens-a');
insert into auth.users(id) values ${[1, 3, 4, 5, 6, 7, 8].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[1, 3, 4, 5, 6, 7, 8].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${musica}','${org}','Música'),('${sonido}','${org}','Sonido'),('${multimedia}','${org}','Multimedia');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${musica}','Guitarra'),('${id(211)}','${org}','${sonido}','Consola');
insert into public.people(id,org_id,first_name,last_name) values('${pAna}','${org}','Ana','Ficticia'),('${pBeto}','${org}','Beto','Ficticio'),('${pCarla}','${org}','Carla','Ficticia'),('${pDiego}','${org}','Diego','Ficticio');
update public.profiles set person_id='${pAna}',org_id='${org}' where user_id='${id(4)}';
update public.profiles set person_id='${pBeto}',org_id='${org}' where user_id='${id(8)}';
update public.profiles set person_id='${pCarla}',org_id='${org}' where user_id='${id(5)}';
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sonido}','${pBeto}');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(4)}','${musica}','responsible'),('${org}','${id(5)}','${musica}','collaborator'),('${org}','${id(6)}','${sonido}','responsible'),('${org}','${id(7)}','${multimedia}','responsible');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null),('${org}','${id(3)}','read_agenda',null),('${org}','${id(8)}','read_agenda',null),('${org}','${id(7)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${general}','${org}','Domingo',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${genRev}','${org}','${general}',1,'${id(3)}',now()+interval '10 days','Domingo',current_date+10,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(320)}','${org}','${genRev}','Alabanza','activity','public',600,1);
update public.meeting_revisions set published_at=now() where id='${genRev}';
update public.meetings set published_revision_id='${genRev}',status='published' where id='${general}';`);
});
afterAll(async () => await db.close());
const visible = async (n: number | null, table = "meetings") =>
  (
    await as(n, `select id from public.${table} order by 1`).catch(() => ({
      rows: [],
    }))
  ).rows.map((r) => (r as { id: string }).id);
const invite = (n: number, team: string) =>
  as(n, `select public.invite_team_to_rehearsal('${rehearsal}','${team}') id`);
const invitations = async () =>
  (
    await db.query(
      `select team_id,status,id from public.rehearsal_invitations where meeting_id='${rehearsal}'`,
    )
  ).rows as { team_id: string; status: string; id: string }[];
it("solo el Responsable del equipo dueño invita, y no a su propio equipo", async () => {
  rehearsal = ((await as(4, rehearsalSql(musica))).rows[0] as { id: string })
    .id;
  await expect(invite(6, sonido)).rejects.toThrow(/Forbidden/);
  await expect(invite(5, sonido)).rejects.toThrow(/Forbidden/);
  await expect(invite(3, sonido)).rejects.toThrow(/Forbidden/);
  await expect(invite(4, musica)).rejects.toThrow(/Invalid team/);
  await invite(4, sonido);
  await invite(4, multimedia);
  await expect(invite(4, sonido)).rejects.toThrow(/Already invited/);
  expect((await invitations()).map((i) => i.status)).toEqual([
    "pending",
    "pending",
  ]);
});
it("la invitación pendiente no da lectura; el panel lo ven los dos lados", async () => {
  expect(await visible(6)).not.toContain(rehearsal);
  const mine = await as(
    6,
    `select title,owner_team_name,team_name from public.my_rehearsal_invitations()`,
  );
  expect(mine.rows).toEqual([
    {
      title: "Ensayo de Música",
      owner_team_name: "Música",
      team_name: "Sonido",
    },
  ]);
  expect(
    (
      await as(
        5,
        `select team_name,status from public.rehearsal_invitations_for('${rehearsal}') order by 1`,
      )
    ).rows,
  ).toHaveLength(2);
  await expect(
    as(6, `select * from public.rehearsal_invitations_for('${rehearsal}')`),
  ).rejects.toThrow(/Forbidden/);
});
it("solo el Responsable del equipo invitado responde, una vez", async () => {
  const sonidoInv = (await invitations()).find((i) => i.team_id === sonido)!.id;
  await expect(
    as(4, `select public.respond_rehearsal_invitation('${sonidoInv}',true)`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(7, `select public.respond_rehearsal_invitation('${sonidoInv}',true)`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(8, `select public.respond_rehearsal_invitation('${sonidoInv}',true)`),
  ).rejects.toThrow(/Forbidden/);
  await as(
    6,
    `select public.respond_rehearsal_invitation('${sonidoInv}',true)`,
  );
  await expect(
    as(6, `select public.respond_rehearsal_invitation('${sonidoInv}',false)`),
  ).rejects.toThrow(/Not pending/);
  expect(
    (await as(6, `select * from public.my_rehearsal_invitations()`)).rows,
  ).toEqual([]);
});
it("aceptada: la ve el Responsable invitado, no el resto de su equipo salvo que lo asignen", async () => {
  expect(await visible(6)).toContain(rehearsal);
  expect(await visible(8)).not.toContain(rehearsal);
  await db.exec(
    `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(330)}','${org}','${rehearsal}','${sonido}','${id(211)}','required',1);insert into public.assignments(org_id,meeting_id,position_id,person_id) values('${org}','${rehearsal}','${id(330)}','${pBeto}')`,
  );
  expect(await visible(8)).toContain(rehearsal);
  expect(await visible(7)).not.toContain(rehearsal);
  expect(await visible(3)).not.toContain(rehearsal);
});
it("rechazada o cancelada no da lectura; se puede volver a invitar", async () => {
  const mm = (await invitations()).find((i) => i.team_id === multimedia)!.id;
  await as(4, `select public.cancel_rehearsal_invitation('${mm}')`);
  await expect(
    as(7, `select public.respond_rehearsal_invitation('${mm}',true)`),
  ).rejects.toThrow(/Not pending/);
  expect(await visible(7)).not.toContain(rehearsal);
  await invite(4, multimedia);
  const again = (await invitations()).find((i) => i.team_id === multimedia)!;
  expect(again.status).toBe("pending");
  await as(
    7,
    `select public.respond_rehearsal_invitation('${again.id}',false)`,
  );
  expect(
    (await invitations()).find((i) => i.team_id === multimedia)!.status,
  ).toBe("rejected");
  expect(await visible(7)).not.toContain(rehearsal);
  await expect(
    as(4, `select public.cancel_rehearsal_invitation('${again.id}')`),
  ).rejects.toThrow(/Only pending/);
  const sonidoInv = (await invitations()).find((i) => i.team_id === sonido)!.id;
  await expect(
    as(4, `select public.cancel_rehearsal_invitation('${sonidoInv}')`),
  ).rejects.toThrow(/Only pending/);
});
it("las invitaciones no se escriben directo desde el cliente", async () => {
  await expect(
    as(
      4,
      `insert into public.rehearsal_invitations(org_id,meeting_id,team_id,invited_by) values('${org}','${rehearsal}','${sonido}','${id(4)}')`,
    ),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(null, `select * from public.rehearsal_invitations`),
  ).rejects.toThrow(/permission denied/);
  await expect(
    as(
      4,
      `insert into public.meetings(org_id,title,date,start_local_time,owner_team_id) values('${org}','x',current_date,'10:00','${musica}')`,
    ),
  ).rejects.toThrow();
  await expect(
    as(null, `select public.create_team_rehearsal('${musica}','{}')`),
  ).rejects.toThrow(/permission denied/);
});

// E18 T11 (S8): withdrawing an invited team that already accepted.
it("retirar a un equipo que ya aceptó: solo el dueño; quita asignaciones y acceso, avisa y conserva el historial", async () => {
  const sonidoInv = (await invitations()).find((i) => i.team_id === sonido)!.id;
  const task = id(340);
  await db.exec(
    `insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required,status) values('${task}','${org}','${rehearsal}','${sonido}','Probar cables',true,'active')`,
  );
  expect(await visible(8)).toContain(rehearsal); // Beto, assigned
  await expect(
    as(6, `select public.withdraw_rehearsal_team('${sonidoInv}')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(3, `select public.withdraw_rehearsal_team('${sonidoInv}')`),
  ).rejects.toThrow(/Forbidden/);
  await as(4, `select public.withdraw_rehearsal_team('${sonidoInv}')`);
  const inv = (
    await db.query(
      `select status, withdrawn_by, withdrawn_at is not null w, responded_by from public.rehearsal_invitations where id='${sonidoInv}'`,
    )
  ).rows[0] as {
    status: string;
    withdrawn_by: string;
    w: boolean;
    responded_by: string;
  };
  expect(inv.status).toBe("withdrawn");
  expect(inv.w).toBe(true);
  expect(inv.withdrawn_by).toBe(id(4));
  expect(inv.responded_by).toBe(id(6)); // the acceptance stays
  expect(await visible(6)).not.toContain(rehearsal);
  expect(await visible(8)).not.toContain(rehearsal);
  // Their assignments stop counting; the task stops counting; history remains.
  expect(
    (
      await db.query(
        `select status::text from public.assignments where meeting_id='${rehearsal}' and position_id='${id(330)}'`,
      )
    ).rows,
  ).toEqual([{ status: "unavailable" }]);
  expect(
    (await db.query(`select status from public.area_tasks where id='${task}'`))
      .rows,
  ).toEqual([{ status: "cancelled" }]);
  const notified = (
    await db.query(
      `select user_id from public.assignment_notifications where meeting_id='${rehearsal}' and kind::text='rehearsal_team_withdrawn' order by 1`,
    )
  ).rows.map((r) => (r as { user_id: string }).user_id);
  expect(notified).toEqual(expect.arrayContaining([id(6), id(8)]));
  expect(
    (
      await db.query(
        `select event from public.rehearsal_invitation_events where invitation_id='${sonidoInv}' order by at, id`,
      )
    ).rows,
  ).toEqual([{ event: "withdrawn" }]);
  await expect(
    as(4, `select public.withdraw_rehearsal_team('${sonidoInv}')`),
  ).rejects.toThrow(/Only accepted/);
});
it("una nueva invitación tras el retiro pide aceptar de nuevo", async () => {
  await invite(4, sonido);
  const again = (await invitations()).find((i) => i.team_id === sonido)!;
  expect(again.status).toBe("pending");
  expect(await visible(6)).not.toContain(rehearsal);
  await as(6, `select public.respond_rehearsal_invitation('${again.id}',true)`);
  expect(await visible(6)).toContain(rehearsal);
});
