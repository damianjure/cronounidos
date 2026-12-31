import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
import {
  loadPeopleList,
  loadPersonPanel,
} from "../../src/lib/people-desk-load";

vi.mock("server-only", () => ({}));

// A plain member cannot read the posts of a meeting, so «Personas» has to ask
// for their own dates the way «Mi servicio» does. Fictitious data only.
let db: PGlite;
const id = (n: number) =>
  `98000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  role = id(210),
  meetingId = id(300),
  user = id(1),
  person = id(21);
const day = "2026-12-31";

async function asMember<T>(sql: string) {
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${user}',false)`,
  );
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const joined = () =>
  asMember<{ id: string }>(
    `select m.id from public.meetings m
     join public.assignments a on a.meeting_id=m.id
     join public.meeting_required_positions p on p.id=a.position_id
     where a.person_id='${person}'`,
  );

// The queries the loader makes, answered by the database as this member.
const literal = (value: unknown) => (value === null ? "null" : `'${value}'`);
function memberClient() {
  const from = (table: string) => {
    const where: string[] = [];
    let single = false;
    const run = async () => {
      // The one embedded read: the join the policy of the posts empties.
      if (table === "meetings") return { data: await joined(), error: null };
      const rows = await asMember(
        `select * from public.${table} ${where.length ? `where ${where.join(" and ")}` : ""}`,
      );
      return { data: single ? (rows[0] ?? null) : rows, error: null };
    };
    const query: object = new Proxy(
      {},
      {
        get(_target, key) {
          if (key === "then")
            return (done: (value: unknown) => unknown, fail: () => unknown) =>
              run().then(done, fail);
          return (column: string, value: unknown) => {
            if (key === "eq") where.push(`${column}=${literal(value)}`);
            if (key === "maybeSingle") single = true;
            return query;
          };
        },
      },
    );
    return query;
  };
  const rpc = async (name: string, args: Record<string, unknown>) => {
    const [row] = await asMember<{ v: unknown }>(
      `select public.${name}(${Object.entries(args)
        .map(([key, value]) => `${key}=>${literal(value)}`)
        .join(",")}) v`,
    );
    return { data: row.v, error: null };
  };
  return {
    client: { from, rpc },
    orgId: org,
    user: { id: user },
  } as unknown as Parameters<typeof loadPeopleList>[0];
}

beforeAll(async () => {
  db = await migratedDb(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Iglesia','pdo');
insert into auth.users(id) values('${user}');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org}','${user}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${user}','read_agenda');
insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Una','Ficticia');
update public.profiles set org_id='${org}',person_id='${person}' where user_id='${user}';
insert into public.teams(id,org_id,name) values('${team}','${org}','Equipo ficticio');
insert into public.teams(id,org_id,name) values('${id(201)}','${org}','Otro equipo');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${user}','read_people','${id(201)}');
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Rol ficticio');
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}');`);
  // Triggers off: published content is frozen and this only prepares the scene.
  await db.exec(`set session_replication_role=replica;
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meetingId}','${org}','Culto ficticio','2026-12-27','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values('${id(301)}','${org}','${meetingId}',1,'${user}','2026-12-27 13:00+00','Culto ficticio','2026-12-27','10:00',now());
update public.meetings set published_revision_id='${id(301)}',status='published' where id='${meetingId}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(302)}','${org}','${meetingId}','${team}','${role}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status) values('${id(303)}','${org}','${meetingId}','${id(302)}','${person}','${team}','${role}','confirmed');
reset session_replication_role;`);
});
afterAll(async () => await db.close());

it("the join over the posts is empty for a plain member", async () => {
  expect(await joined()).toEqual([]);
});
it("their own dates still say when they served", async () => {
  const access = memberClient();
  expect((await loadPeopleList(access, day)).last).toEqual({
    [person]: "2026-12-27",
  });
  expect((await loadPersonPanel(access, person, day))?.dates).toEqual({
    times: 1,
    last: "2026-12-27",
    upcoming: [],
    partial: false,
  });
});
