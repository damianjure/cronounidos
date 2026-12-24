import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// Decision 05/12/2026: the team list and the access go together. An account
// approved as Integrante of a team was left out of the list, so nobody could
// assign that person.
let db: PGlite;
const id = (n: number) =>
  `94000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  music = id(200),
  sound = id(201),
  program = id(202);
async function as(user: number | null, sql: string) {
  await db.exec(
    `set role ${user === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${user === null ? "" : id(user)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const save = (
  areas: { team: string; level: string }[],
  person: string | null,
) =>
  `select public.save_member_access('${org}','${id(2)}',${person ? `'${person}'` : "null"},null,'${JSON.stringify(areas)}'::jsonb,false)`;
const teamsOf = async (user = 2) =>
  (
    await db.query<{ name: string }>(
      `select t.name from public.team_memberships tm join public.teams t on t.id=tm.team_id join public.profiles p on p.person_id=tm.person_id where p.user_id='${id(user)}' order by t.name`,
    )
  ).rows.map((r) => r.name);
const member = (team: string) => ({ team, level: "collaborator" });

beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','teamlink');
 insert into auth.users(id) values ('${id(1)}'),('${id(2)}'),('${id(3)}');
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ('${org}','${id(1)}','approved'),('${org}','${id(2)}','approved'),('${org}','${id(3)}','approved');
 insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${sound}','${org}','Luces');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null);`);
});
afterAll(async () => await db.close());

beforeEach(async () => {
  await db.exec(`select set_config('request.jwt.claim.sub','',false); delete from public.area_roles where user_id='${id(2)}';
   update public.profiles set person_id=null, org_id=null, first_name='Nadia', last_name='Ficticia' where user_id='${id(2)}';
   delete from public.team_memberships; delete from public.people;
   update public.teams set active=true;`);
});

describe("an approved Integrante is in the team list", () => {
  it("when the person is created on their first visit", async () => {
    await as(1, save([member(music)], null));
    expect(await teamsOf()).toEqual([]);
    await as(2, "select public.ensure_my_person()");
    expect(await teamsOf()).toEqual(["Música"]);
  });
  it("when approved already linked to a person, and once only", async () => {
    await db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(50)}','${org}','Nadia','Ficticia');
       insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sound}','${id(50)}')`,
    );
    await as(1, save([member(music), member(sound)], id(50)));
    expect(await teamsOf()).toEqual(["Luces", "Música"]);
  });
  it("never adds an archived team or an inactive person", async () => {
    await db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(51)}','${org}','Nadia','Ficticia')`,
    );
    await db.exec(`update public.teams set active=false where id='${sound}'`);
    await as(1, save([member(sound)], id(51)));
    expect(await teamsOf()).toEqual([]);
    await db.exec(
      `update public.teams set active=true; update public.people set active=false`,
    );
    await as(1, save([member(music)], id(51)));
    expect(await teamsOf()).toEqual([]);
  });
  // Decision 23/12/2026: whoever leads a team also serves in it.
  it("a Responsable is in the list of the team they lead, Programa included", async () => {
    await db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(54)}','${org}','Nadia','Ficticia');
       insert into public.teams(id,org_id,name,area_key) values('${program}','${org}','Programa','program') on conflict do nothing`,
    );
    const leads = (team: string) => ({ team, level: "responsible" });
    await as(1, save([leads(music), leads(program)], id(54)));
    expect(await teamsOf()).toEqual(["Música", "Programa"]);
  });
  it("whoever starts leading a team they were not listed in is added", async () => {
    await db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(55)}','${org}','Nadia','Ficticia')`,
    );
    await as(1, save([member(music)], id(55)));
    await db.exec(`delete from public.team_memberships;
      update public.area_roles set level='responsible' where user_id='${id(2)}'`);
    expect(await teamsOf()).toEqual(["Música"]);
  });
  it("linking and moving to another team in one save leaves only the new one", async () => {
    await db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(52)}','${org}','Nadia','Ficticia')`,
    );
    await as(1, save([member(music)], null));
    await as(1, save([member(sound)], id(52)));
    expect(await teamsOf()).toEqual(["Luces"]);
  });
  it("a suspended account is not added", async () => {
    await as(1, save([member(music)], null));
    await db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(53)}','${org}','Nadia','Ficticia');
       update public.memberships set status='suspended' where user_id='${id(2)}';
       update public.profiles set org_id='${org}', person_id='${id(53)}' where user_id='${id(2)}'`,
    );
    expect(await teamsOf()).toEqual([]);
    await db.exec(
      `update public.memberships set status='approved' where user_id='${id(2)}'`,
    );
  });
  it("removing from the team still takes both", async () => {
    await as(1, save([member(music)], null));
    await as(2, "select public.ensure_my_person()");
    const person = (
      await db.query<{ person_id: string }>(
        `select person_id from public.profiles where user_id='${id(2)}'`,
      )
    ).rows[0].person_id;
    await as(
      1,
      `select public.remove_team_member('${org}','${music}','${person}')`,
    );
    expect(await teamsOf()).toEqual([]);
    expect(
      (
        await db.query(
          `select 1 from public.area_roles where user_id='${id(2)}'`,
        )
      ).rows,
    ).toEqual([]);
  });
});
