import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  role = id(210),
  ana = id(400),
  beto = id(401),
  caro = id(402),
  meeting = id(300),
  rev = id(310),
  block = id(320),
  other = id(321),
  draft = id(350);
async function as(n: number, sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
type Block = {
  id: string;
  liveNote: string | null;
  areaIndications: { team: string; body: string }[];
  people: { name: string | null; team: string | null; role: string | null }[];
  files: { title: string; url: string | null; hasFile: boolean }[];
};
async function snapshot(n: number) {
  const row = (
    await as(n, `select public.get_live_snapshot('${meeting}') as s`)
  ).rows[0] as { s: { confirmations: unknown; blocks: Block[] } };
  return row.s;
}
beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // 3 = planning (plan + read_people), 4 = Ana, a member who reads the agenda,
  // 5 = someone who reads the agenda and serves in nothing here.
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','En vivo','live-v2');
insert into auth.users(id) values ${[3, 4, 5].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ${[3, 4, 5].map((n) => `('${org}','${id(n)}','approved')`).join(",")};
insert into public.teams(id,org_id,name) values('${team}','${org}','Música');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Batería');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio'),('${caro}','${org}','Caro','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
 ('${org}','${id(3)}','plan',null),('${org}','${id(3)}','read_people',null),('${org}','${id(3)}','read_content',null),('${org}','${id(4)}','read_agenda',null),('${org}','${id(5)}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Celebración',current_date+3,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(3)}',now()+interval '3 days','Celebración',current_date+3,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,team_id,sort_order,name,duration_seconds,live_note) values
 ('${block}','${org}','${rev}','${team}',0,'Alabanza',1200,'Entrar por el costado'),
 ('${other}','${org}','${rev}',null,1,'Mensaje',1800,null);
insert into public.resources(id,org_id,title,url,resource_type) values('${id(600)}','${org}','Setlist','https://example.invalid/setlist','link');
insert into public.resource_links(org_id,resource_id,block_id) values('${org}','${id(600)}','${block}');
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,role_id,status) values
 ('${id(500)}','${org}','${meeting}','${block}','${ana}','${team}','${role}','confirmed'),
 ('${id(501)}','${org}','${meeting}','${block}','${beto}','${team}','${role}','pending'),
 ('${id(502)}','${org}','${meeting}','${block}','${caro}','${team}','${role}','unavailable');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';
insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador',current_date+5,'10:00');`);
});
afterAll(async () => await db.close());
it("the general indication reaches planning and who serves in the meeting, nobody else", async () => {
  const planner = await snapshot(3);
  expect(planner.blocks[0].liveNote).toBe("Entrar por el costado");
  expect(planner.blocks[1].liveNote).toBeNull();
  await db.exec("begin");
  try {
    // Ana is assigned here; reading the agenda alone is not enough.
    expect((await snapshot(4)).blocks[0].liveNote).toBe(
      "Entrar por el costado",
    );
    expect((await snapshot(5)).blocks[0].liveNote).toBeNull();
    // Being in the team without serving in this meeting opens nothing (A27),
    // and neither does an assignment the person declined.
    await db.exec(
      `insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values ('${org}','${id(5)}','${team}','collaborator','${id(3)}');
update public.profiles set person_id='${caro}',org_id='${org}' where user_id='${id(5)}';`,
    );
    expect((await snapshot(5)).blocks[0].liveNote).toBeNull();
  } finally {
    await db.exec("rollback");
  }
});
it("each person gets their team's indication of the activity, never another team's", async () => {
  await db.exec("begin");
  try {
    await db.exec(`insert into public.teams(id,org_id,name) values('${id(201)}','${org}','Sonido');
insert into public.block_indications(org_id,meeting_id,block_key,team_id,body)
 select '${org}','${meeting}',b.client_key,t.team,t.body from public.meeting_blocks b,
 (values('${team}'::uuid,'Entra la batería'),('${id(201)}'::uuid,'Canal 5 abierto')) t(team,body) where b.id='${block}';`);
    expect((await snapshot(4)).blocks[0].areaIndications).toEqual([
      { team: "Música", body: "Entra la batería" },
    ]);
    expect((await snapshot(4)).blocks[1].areaIndications).toEqual([]);
    expect((await snapshot(5)).blocks[0].areaIndications).toEqual([]);
  } finally {
    await db.exec("rollback");
  }
});
it("people exclude declines and follow the read_people rule for names", async () => {
  const planner = await snapshot(3);
  expect(planner.blocks[0].people).toEqual([
    { name: "Ana Ficticia", team: "Música", role: "Batería" },
    { name: "Beto Ficticio", team: "Música", role: "Batería" },
  ]);
  // A member sees their own name, and only the role for the others.
  const member = await snapshot(4);
  expect(member.blocks[0].people).toEqual([
    { name: "Ana Ficticia", team: "Música", role: "Batería" },
    { name: null, team: "Música", role: "Batería" },
  ]);
  expect(member.blocks[1].people).toEqual([]);
});
it("linked files follow the resources rule: read_content, not just the agenda", async () => {
  // Reading the agenda never implies reading content (foundation rule).
  expect((await snapshot(4)).blocks[0].files).toEqual([]);
  const planner = await snapshot(3);
  expect(planner.blocks[0].files).toEqual([
    {
      id: id(600),
      title: "Setlist",
      url: "https://example.invalid/setlist",
      hasFile: false,
    },
  ]);
  expect(planner.blocks[1].files).toEqual([]);
});
it("the draft's copies of the assignments do not count twice (V02)", async () => {
  // Editing a published meeting copies its blocks and assignments to a draft.
  await db.exec("begin");
  try {
    await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(311)}','${org}','${meeting}',2,'${id(3)}',now()+interval '3 days','Celebración',current_date+3,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,team_id,sort_order,name,duration_seconds) values('${id(330)}','${org}','${id(311)}','${team}',0,'Alabanza',1200);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,role_id,status) values
 ('${id(511)}','${org}','${meeting}','${id(330)}','${beto}','${team}','${role}','pending'),
 ('${id(512)}','${org}','${meeting}','${id(330)}','${caro}','${team}','${role}','unavailable');
update public.meetings set draft_revision_id='${id(311)}' where id='${meeting}';`);
    expect((await snapshot(3)).confirmations).toEqual({
      unavailable: 1,
      pending: 1,
    });
    // Who only operates the live reads the same numbers.
    await db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(4)}','operate_live',null);`,
    );
    expect((await snapshot(4)).confirmations).toEqual({
      unavailable: 1,
      pending: 1,
    });
    // Posts belong to the meeting, not to a revision: they always count, and
    // «Aún no lo sé» still waits for an answer.
    await db.exec(`insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(520)}','${org}','${meeting}','${team}','${role}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(513)}','${org}','${meeting}','${id(520)}','${ana}','${team}','${role}','unsure');`);
    expect((await snapshot(3)).confirmations).toEqual({
      unavailable: 1,
      pending: 2,
    });
  } finally {
    await db.exec("rollback");
  }
});
it("before the start, planning sees declined and unanswered counts; after, nobody", async () => {
  expect((await snapshot(3)).confirmations).toEqual({
    unavailable: 1,
    pending: 1,
  });
  expect((await snapshot(4)).confirmations).toBeNull();
  await db.exec(
    `insert into public.meeting_live_state(meeting_id,org_id,revision_id,active_block_id,status,started_at,version) values('${meeting}','${org}','${rev}','${block}','running',now(),1);`,
  );
  expect((await snapshot(3)).confirmations).toBeNull();
});
it("the editor saves and returns the live indication, max 140 characters", async () => {
  const blocks = (liveNote: string) =>
    JSON.stringify([
      {
        name: "Bienvenida",
        durationSeconds: 300,
        visibility: "public",
        notes: "",
        liveNote,
      },
    ]).replace(/'/g, "''");
  const metadata = `'{"title":"Borrador","date":"2030-01-01","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'`;
  await db.exec(
    `select set_config('request.jwt.claim.sub','${id(3)}',false);update public.meetings set draft_revision_id=private.write_editor_revision('${draft}',${metadata},'${blocks("  Abrir la puerta lateral  ")}') where id='${draft}'`,
  );
  const saved = (
    await db.query(
      `select private.editor_snapshot('${draft}') -> 'blocks' -> 0 ->> 'liveNote' as note`,
    )
  ).rows[0] as { note: string };
  expect(saved.note).toBe("Abrir la puerta lateral");
  await expect(
    db.exec(
      `select private.write_editor_revision('${draft}',${metadata},'${blocks("x".repeat(141))}')`,
    ),
  ).rejects.toThrow("Invalid block");
});
// A member who reads the agenda; optionally tied to a person of the org.
const member = (n: number, person?: string) =>
  `insert into auth.users(id) values('${id(n)}');
update public.profiles set approved_at=now()${person ? `,person_id='${person}',org_id='${org}'` : ""} where user_id='${id(n)}';
insert into public.memberships(org_id,user_id,status) values('${org}','${id(n)}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(n)}','read_agenda');`;
const teamIndication = (teamId: string, body: string) =>
  `insert into public.block_indications(org_id,meeting_id,block_key,team_id,body)
 select '${org}','${meeting}',b.client_key,'${teamId}','${body}' from public.meeting_blocks b where b.id='${block}'`;
async function inTransaction(setup: string, check: () => Promise<void>) {
  await db.exec("begin");
  try {
    await db.exec(setup);
    await check();
  } finally {
    await db.exec("rollback");
  }
}
it("anonymous callers cannot read the live snapshot", async () => {
  await db.exec("set role anon");
  try {
    await expect(
      db.query(`select public.get_live_snapshot('${meeting}')`),
    ).rejects.toThrow(/permission denied/i);
  } finally {
    await db.exec("reset role");
  }
});
it("a member of another organization gets no snapshot", async () => {
  await inTransaction(
    `insert into public.organizations(id,name,slug) values('${id(101)}','Otra','otra-live');
insert into auth.users(id) values('${id(6)}');
update public.profiles set approved_at=now() where user_id='${id(6)}';
insert into public.memberships(org_id,user_id,status) values('${id(101)}','${id(6)}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${id(101)}','${id(6)}','read_agenda');`,
    async () => {
      await expect(snapshot(6)).rejects.toThrow();
    },
  );
});
it("a replaced assignment no longer opens the indications", async () => {
  await inTransaction(
    `insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id,role_id,status) values('${id(503)}','${org}','${meeting}','${block}','${caro}','${team}','${role}','confirmed');
update public.assignments set replaced_by_id='${id(503)}' where id='${id(500)}';
${teamIndication(team, "Entra la batería")}`,
    async () => {
      const ana = await snapshot(4);
      expect(ana.blocks[0].liveNote).toBeNull();
      expect(ana.blocks[0].areaIndications).toEqual([]);
    },
  );
});
it("a finished meeting opens nothing to who served in it", async () => {
  await inTransaction(
    `update public.meeting_live_state set status='finished',closed_at=now(),active_block_id=null where meeting_id='${meeting}';
update public.meetings set status='finished',closed_at=(select closed_at from public.meeting_live_state where meeting_id='${meeting}') where id='${meeting}';
${teamIndication(team, "Entra la batería")}`,
    async () => {
      const ana = await snapshot(4);
      expect(ana.blocks[0].liveNote).toBeNull();
      expect(ana.blocks[0].areaIndications).toEqual([]);
    },
  );
});
it("a pending assignment already gets the general and its team's indication", async () => {
  await inTransaction(
    `${member(7, beto)};
${teamIndication(team, "Entra la batería")}`,
    async () => {
      const pending = await snapshot(7);
      expect(pending.blocks[0].liveNote).toBe("Entrar por el costado");
      expect(pending.blocks[0].areaIndications).toEqual([
        { team: "Música", body: "Entra la batería" },
      ]);
    },
  );
});
it("an area responsible without an assignment sees their own area's indication and the general, not another team's", async () => {
  await inTransaction(
    `${member(8)}
insert into public.teams(id,org_id,name) values('${id(201)}','${org}','Sonido');
insert into public.area_roles(org_id,user_id,team_id,level,granted_by) values('${org}','${id(8)}','${team}','responsible','${id(3)}');
${teamIndication(team, "Entra la batería")};
${teamIndication(id(201), "Canal 5 abierto")}`,
    async () => {
      const resp = await snapshot(8);
      expect(resp.blocks[0].liveNote).toBe("Entrar por el costado");
      expect(resp.blocks[0].areaIndications).toEqual([
        { team: "Música", body: "Entra la batería" },
      ]);
    },
  );
});
it("a person with an area task opens only that team's indication, and only once the task is theirs to do", async () => {
  const dani = id(403);
  await inTransaction(
    `insert into public.people(id,org_id,first_name,last_name) values('${dani}','${org}','Dani','Ficticio');
${member(9, dani)}
insert into public.teams(id,org_id,name) values('${id(201)}','${org}','Sonido');
insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required) values('${id(700)}','${org}','${meeting}','${team}','Afinar la batería',true);
insert into public.area_task_assignees(task_id,org_id,person_id) values('${id(700)}','${org}','${dani}');
${teamIndication(team, "Entra la batería")};
${teamIndication(id(201), "Canal 5 abierto")}`,
    async () => {
      const own = await snapshot(9);
      expect(own.blocks[0].areaIndications).toEqual([
        { team: "Música", body: "Entra la batería" },
      ]);
      // A task still waiting for review does not open the team.
      await db.exec(
        `update public.area_task_assignees set review_pending=true where task_id='${id(700)}'`,
      );
      expect((await snapshot(9)).blocks[0].areaIndications).toEqual([]);
    },
  );
});
