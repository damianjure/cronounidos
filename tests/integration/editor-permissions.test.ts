import { afterAll, beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock } from "@/lib/editor/model";

let db: PGlite;
const id = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  other = id(101),
  team = id(200),
  person = id(300);
async function actor(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"}; select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
  // Slice 5 redefines save_member_access, which the publish migration rewrites
  // by text: this test fixes the state as of the publish slice.
  const files = readdirSync("supabase/migrations")
    .sort()
    .filter((f) => f < "20261103090900");
  for (const file of files.filter(
    (f) =>
      !f.endsWith("editor_contact_contract.sql") &&
      !f.endsWith("publish_permission_enforced.sql"),
  ))
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Prueba','editor-test'),('${other}','Otra','editor-other');
    insert into auth.users(id) values ${[1, 2, 3, 4, 5, 6, 7].map((n) => `('${id(n)}')`).join(",")};
    update public.profiles set approved_at=now() where user_id='${id(1)}' or user_id='${id(3)}';
    insert into public.memberships(org_id,user_id,status) values ${[1, 2, 3, 4, 5, 6, 7].map((n) => `('${org}','${id(n)}','${[1, 3].includes(n) ? "approved" : "pending"}')`).join(",")};
    insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(1)}','administer'),('${org}','${id(3)}','plan');
    insert into public.teams(id,org_id,name) values('${team}','${org}','Música');
    insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Demo');
    insert into public.person_contacts(org_id,person_id,email) values('${org}','${person}','ana@example.invalid');`);
  // The publish migration rewrites approve_member as defined by the contact one.
  for (const file of files.filter(
    (f) =>
      f.endsWith("editor_contact_contract.sql") ||
      f.endsWith("publish_permission_enforced.sql"),
  ))
    await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
});
afterAll(async () => {
  await db.close();
});

it("preserves preexisting global planner contact access during migration", async () => {
  expect(
    (
      await actor(
        3,
        `select email from public.person_contacts where org_id='${org}'`,
      )
    ).rows,
  ).toEqual([{ email: "ana@example.invalid" }]);
  expect(
    (
      await actor(
        3,
        `select public.has_permission('${org}','manage_contacts') allowed`,
      )
    ).rows,
  ).toEqual([{ allowed: true }]);
});
it("approves Editor with working schedule RPCs but without contact/directory/admin writes", async () => {
  await actor(1, `select public.approve_member('${org}','${id(2)}','editor')`);
  expect(
    (await actor(2, `select public.can_edit_meetings('${org}') allowed`)).rows,
  ).toEqual([{ allowed: true }]);
  const metadata = JSON.stringify({
    title: "Encuentro DEMO",
    date: "2026-11-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  });
  const created = await actor(
    2,
    `select public.create_editor_meeting('${org}','${metadata}'::jsonb,null) result`,
  );
  const snapshot = (created.rows[0] as { result: unknown }).result as {
    meetingId: string;
    version: number;
    metadata: unknown;
    blocks: unknown[];
  };
  expect(snapshot.meetingId).toBeTruthy();
  const block = {
    ...emptyBlock("Actividad DEMO"),
    responsibles: [
      { assignmentId: null, personId: person, teamId: team, roleId: null },
    ],
  };
  await actor(
    2,
    `select public.save_editor_snapshot('${snapshot.meetingId}',${snapshot.version},'${JSON.stringify(snapshot.metadata)}'::jsonb,'${JSON.stringify([block])}'::jsonb)`,
  );
  // Editing a schedule includes selecting EXISTING block responsibles. It does
  // not grant organization-wide directory management or others confirmation.
  const assignments = await db.query<{ id: string }>(
    `select id from public.assignments where meeting_id='${snapshot.meetingId}'`,
  );
  expect(assignments.rows).toHaveLength(1);
  await expect(
    actor(
      2,
      `select public.confirm_assignment('${assignments.rows[0].id}','confirmed')`,
    ),
  ).rejects.toThrow();
  await expect(
    actor(
      2,
      `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}')`,
    ),
  ).rejects.toThrow();
  await expect(
    actor(
      2,
      `insert into public.teams(org_id,name) values('${org}','No permitido')`,
    ),
  ).rejects.toThrow();
  await expect(
    actor(
      2,
      `insert into public.roles(org_id,team_id,name) values('${org}','${team}','No permitido')`,
    ),
  ).rejects.toThrow();
  expect(
    (
      await actor(
        2,
        `update public.teams set name='No permitido' where id='${team}' returning id`,
      )
    ).rows,
  ).toEqual([]);
  await expect(
    actor(2, `select public.register_invited_member('${org}','${id(7)}')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    actor(
      2,
      `select public.link_member_person('${org}','${id(2)}','${person}')`,
    ),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    actor(
      2,
      `select public.set_member_status('${org}','${id(4)}','suspended')`,
    ),
  ).rejects.toThrow(/Forbidden/);
  await actor(
    2,
    `insert into public.songs(org_id,title) values('${org}','Canción ficticia')`,
  );
  expect(
    (
      await actor(
        2,
        `select * from public.person_contacts where org_id='${org}'`,
      )
    ).rows,
  ).toEqual([]);
  expect(
    (
      await actor(
        2,
        `update public.person_contacts set email=null returning person_id`,
      )
    ).rows,
  ).toEqual([]);
  expect(
    (await actor(2, `delete from public.person_contacts returning person_id`))
      .rows,
  ).toEqual([]);
  await expect(
    actor(
      2,
      `insert into public.person_contacts(org_id,person_id) values('${org}','${person}')`,
    ),
  ).rejects.toThrow();
  await expect(
    actor(
      2,
      `insert into public.people(org_id,first_name,last_name) values('${org}','No','Permitido')`,
    ),
  ).rejects.toThrow();
  expect(
    (
      await actor(
        2,
        `update public.people set first_name='No' where id='${person}' returning id`,
      )
    ).rows,
  ).toEqual([]);
  await expect(
    actor(2, `select public.approve_member('${org}','${id(4)}','admin')`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    actor(
      2,
      `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(2)}','administer')`,
    ),
  ).rejects.toThrow();
  expect(
    (await actor(2, `select public.can_edit_meetings('${other}') allowed`))
      .rows,
  ).toEqual([{ allowed: false }]);
});
it("plan alone no longer grants contacts; new planners retain explicit contact management", async () => {
  await actor(1, `select public.approve_member('${org}','${id(4)}','planner')`);
  expect(
    (
      await actor(
        4,
        `select public.has_permission('${org}','manage_contacts') allowed`,
      )
    ).rows,
  ).toEqual([{ allowed: true }]);
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(5)}','plan');update public.memberships set status='approved' where user_id='${id(5)}';update public.profiles set approved_at=now() where user_id='${id(5)}'`,
  );
  expect((await actor(5, `select * from public.person_contacts`)).rows).toEqual(
    [],
  );
});
it("leader contacts stay team-only; pending/suspended accounts and anon stay denied", async () => {
  await db.exec(
    `insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${person}')`,
  );
  await actor(
    1,
    `select public.approve_member('${org}','${id(6)}','leader','${team}')`,
  );
  expect(
    (await actor(6, `select * from public.person_contacts`)).rows,
  ).toHaveLength(1);
  expect(
    (
      await actor(
        6,
        `update public.person_contacts set email=null returning person_id`,
      )
    ).rows,
  ).toEqual([]);
  await db.exec(
    `insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(7)}','plan'),('${org}','${id(7)}','edit_schedule'),('${org}','${id(7)}','read_people'),('${org}','${id(7)}','read_content')`,
  );
  expect(
    (await actor(7, `select public.can_edit_meetings('${org}') allowed`)).rows,
  ).toEqual([{ allowed: false }]);
  await db.exec(
    `update public.memberships set status='suspended' where user_id='${id(2)}'`,
  );
  expect(
    (await actor(2, `select public.can_edit_meetings('${org}') allowed`)).rows,
  ).toEqual([{ allowed: false }]);
  await expect(
    actor(null, `select * from public.person_contacts`),
  ).rejects.toThrow(/permission denied/);
});
it("approval adds a preset, never pretends to revoke preexisting grants", async () => {
  await actor(1, `select public.approve_member('${org}','${id(4)}','editor')`);
  expect(
    (
      await actor(
        4,
        `select public.has_permission('${org}','manage_contacts') allowed`,
      )
    ).rows,
  ).toEqual([{ allowed: true }]);
});
