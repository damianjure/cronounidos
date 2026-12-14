import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// E18 T1 (S9): safety net before touching tasks. Who reads `area_tasks` and
// `meeting_tasks_for_me`. Regression test: it must already pass.
const id = (n: number) =>
  `98000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("area_tasks read access", () => {
  let db: PGlite;
  const org = id(100);
  const admin = 1,
    musicResp = 2,
    musicMember = 3,
    soundMember = 4,
    anonymousUser = 5;
  const pMusic = id(300),
    pSound = id(301);
  const meeting = id(400);
  let music = "",
    sound = "";

  async function actor(n: number | null, sql: string) {
    await db.exec(
      `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
    );
    try {
      return await db.query<Record<string, unknown>>(sql);
    } finally {
      await db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  }
  const outcome = (who: number | null, sql: string) =>
    actor(who, sql).then(
      () => "ALLOWED",
      (e: Error) => e.message,
    );
  const rows = async (who: number | null, sql: string) =>
    (await actor(who, sql)).rows;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    const users = [1, 2, 3, 4, 5];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','tasks-read');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.people(id,org_id,first_name,last_name) values
  ('${pMusic}','${org}','Sofía','Demo'),('${pSound}','${org}','Luis','Demo');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null);
 insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo 1','2026-11-29','10:00');
 insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${id(500)}','${org}','${meeting}',1,'${id(admin)}',now()+interval '10 days','Domingo 1','2026-11-29','10:00',now());
 update public.meetings set published_revision_id='${id(500)}',draft_revision_id=null,status='published' where id='${meeting}';
 select private.ensure_base_teams('${org}');`);
    const team = async (key: string) =>
      (
        await db.query<{ id: string }>(
          `select id from public.teams where org_id='${org}' and area_key='${key}'`,
        )
      ).rows[0].id;
    music = await team("music");
    sound = await team("sound");
    const save = (user: number, areas: unknown[], person = "null") =>
      actor(
        admin,
        `select public.save_member_access('${org}','${id(user)}',${person},null,'${JSON.stringify(areas)}'::jsonb)`,
      );
    await save(musicResp, [{ team: music, level: "responsible" }]);
    await save(
      musicMember,
      [{ team: music, level: "collaborator" }],
      `'${pMusic}'`,
    );
    await save(
      soundMember,
      [{ team: sound, level: "collaborator" }],
      `'${pSound}'`,
    );
    await db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${music}','${pMusic}'),('${org}','${sound}','${pSound}') on conflict (team_id,person_id) do nothing;
       insert into public.area_tasks(org_id,meeting_id,team_id,title,note,required) values
       ('${org}','${meeting}','${music}','Afinar','nota interna de música',true),
       ('${org}','${meeting}','${sound}','Cables',null,true)`,
    );
  });
  afterAll(async () => await db.close());

  it("does not let anon or an account with no team read any task", async () => {
    expect(await outcome(null, "select * from public.area_tasks")).not.toBe(
      "ALLOWED",
    );
    expect(
      await rows(anonymousUser, "select title from public.area_tasks"),
    ).toEqual([]);
  });

  it("lets a member read only the tasks of the area they can see", async () => {
    const own = await rows(
      musicResp,
      "select title from public.area_tasks order by title",
    );
    expect(own.map((r) => r.title)).toEqual(["Afinar"]);
    const sc = await rows(
      soundMember,
      "select title from public.area_tasks order by title",
    );
    // A plain member sees the table only once a task of that area is theirs.
    expect(sc).toEqual([]);
    await db.exec(
      `insert into public.area_task_assignees(task_id,org_id,person_id,is_responsible) select id,org_id,'${pSound}',true from public.area_tasks where title='Cables'`,
    );
    const after = await rows(
      soundMember,
      "select title from public.area_tasks",
    );
    expect(after.map((r) => r.title)).toEqual(["Cables"]);
    await db.exec("delete from public.area_task_assignees");
  });

  it("lets Administración read every task", async () => {
    const all = await rows(admin, "select title from public.area_tasks");
    expect(all.length).toBe(2);
  });

  it("a member of another team gets Forbidden from the area RPC and no note", async () => {
    expect(
      await outcome(
        soundMember,
        `select public.list_area_prep('${meeting}','${music}')`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("meeting_tasks_for_me shows only my teams' tasks and never the note", async () => {
    const mine = await rows(
      musicMember,
      `select * from public.meeting_tasks_for_me('${meeting}')`,
    );
    expect(mine.map((r) => r.title)).toEqual(["Afinar"]);
    expect(JSON.stringify(mine)).not.toContain("nota interna");
    expect(
      await rows(
        anonymousUser,
        `select * from public.meeting_tasks_for_me('${meeting}')`,
      ),
    ).toEqual([]);
    expect(
      await outcome(
        null,
        `select * from public.meeting_tasks_for_me('${meeting}')`,
      ),
    ).not.toBe("ALLOWED");
  });
});
