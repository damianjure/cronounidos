import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `98000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  meeting = id(300),
  admin = id(3),
  reader = id(4);
const metadata = `'{"title":"Programa","date":"2099-11-06","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'`;
async function as(n: number | null, sql: string) {
  await db.exec(
    n === null
      ? "set role anon"
      : `set role authenticated;select set_config('request.jwt.claim.sub','${id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const write = (blocks: unknown[]) =>
  `select set_config('request.jwt.claim.sub','${admin}',false);update public.meetings set draft_revision_id=private.write_editor_revision('${meeting}',${metadata},'${JSON.stringify(blocks).replace(/'/g, "''")}') where id='${meeting}'`;
const block = (name: string, extra: object = {}) => ({
  name,
  durationSeconds: 1800,
  visibility: "public",
  notes: "",
  ...extra,
});
const guests = [
  { name: "Pr. Juan Ficticio", role: "Predicador" },
  { name: "Lic. Ana Ejemplo", role: "" },
];
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Invitados','guests');
insert into auth.users(id) values ('${admin}'),('${reader}');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ('${org}','${admin}','approved'),('${org}','${reader}','approved');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Programa','2099-11-06','10:00');`);
});
afterAll(async () => await db.close());
it("the editor saves guests per activity and returns them in order", async () => {
  await db.exec(write([block("Plenaria", { guests }), block("Cierre")]));
  const snapshot = (
    await db.query(`select private.editor_snapshot('${meeting}') as s`)
  ).rows[0] as { s: { blocks: { guests: unknown[] }[] } };
  expect(snapshot.s.blocks.map((b) => b.guests)).toEqual([guests, []]);
  // A guest is not a person and has no assignment.
  const counts = (
    await db.query(
      `select (select count(*)::int from public.people where org_id='${org}') as people,(select count(*)::int from public.assignments where org_id='${org}') as assignments`,
    )
  ).rows[0];
  expect(counts).toEqual({ people: 0, assignments: 0 });
});
it("rejects invalid guests and guests on free time", async () => {
  for (const bad of [
    [block("A", { guests: [{ name: " ", role: "" }] })],
    [block("A", { guests: [{ name: "x".repeat(121), role: "" }] })],
    [block("A", { guests: [{ name: "Ana", role: "x".repeat(81) }] })],
    [
      block("A", {
        guests: Array.from({ length: 21 }, (_, i) => ({
          name: `G${i}`,
          role: "",
        })),
      }),
    ],
    [block("Libre", { kind: "free", guests: [guests[0]] })],
  ])
    await expect(db.exec(write(bad))).rejects.toThrow("Invalid block");
});
const publish = `select set_config('request.jwt.claim.sub','${admin}',false);select public.publish_revision('${meeting}',(select draft_revision_id from public.meetings where id='${meeting}'),(select version from public.meetings where id='${meeting}'))`;
it("reading guests follows the agenda, never anonymous", async () => {
  await db.exec(write([block("Plenaria", { guests })]));
  // A reader never sees a draft.
  expect((await as(4, `select name from public.block_guests`)).rows).toEqual(
    [],
  );
  await db.exec(publish);
  const rows = (
    await as(4, `select name from public.block_guests order by sort_order`)
  ).rows;
  expect(rows).toEqual([
    { name: "Pr. Juan Ficticio" },
    { name: "Lic. Ana Ejemplo" },
  ]);
  await expect(as(null, "select * from public.block_guests")).rejects.toThrow(
    /permission denied/,
  );
  await expect(
    as(
      3,
      `insert into public.block_guests(org_id,block_id,name) select org_id,id,'Colado' from public.meeting_blocks limit 1`,
    ),
  ).rejects.toThrow(/permission denied/);
});
it("duplication and the live snapshot keep the guests", async () => {
  await db.exec(write([block("Plenaria", { guests })]));
  await db.exec(publish);
  const live = (
    await as(3, `select public.get_live_snapshot('${meeting}') as s`)
  ).rows[0] as { s: { blocks: { guests: unknown[] }[] } };
  expect(live.s.blocks[0].guests).toEqual(guests);
  const options = JSON.stringify({
    structure: true,
    responsibles: true,
    songs: false,
    announcements: false,
    notes: false,
    resources: false,
  });
  const copy = (
    await as(
      3,
      `select public.duplicate_editor_meeting('${meeting}','{"title":"Copia","date":"2099-11-13","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}','${options}') as s`,
    )
  ).rows[0] as { s: { blocks: { guests: unknown[] }[] } };
  expect(copy.s.blocks[0].guests).toEqual(guests);
  // Without the responsibles, a one-time guest is not copied either.
  const bare = (
    await as(
      3,
      `select public.duplicate_editor_meeting('${meeting}','{"title":"Copia sin personas","date":"2099-11-20","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}','${options.replace('"responsibles":true', '"responsibles":false')}') as s`,
    )
  ).rows[0] as { s: { blocks: { guests: unknown[] }[] } };
  expect(bare.s.blocks[0].guests).toEqual([]);
  // Published guests are frozen like every other part of the block.
  await expect(
    db.exec(
      `delete from public.block_guests where block_id in (select b.id from public.meeting_blocks b join public.meetings m on m.published_revision_id=b.revision_id where m.id='${meeting}')`,
    ),
  ).rejects.toThrow();
});
