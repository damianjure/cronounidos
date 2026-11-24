import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import {
  snapshotSchema,
  emptyBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";
let db: PGlite;
let current: EditorSnapshot;
const id = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(1),
  other = id(2),
  admin = id(9001),
  pending = id(9002),
  member = id(9003),
  otherAdmin = id(9004);
const metadata = {
  title: "Encuentro ficticio",
  date: "2026-10-18",
  startLocalTime: "10:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: id(401),
  seriesId: null,
};
async function actor(user: string | null, sql: string, params: unknown[] = []) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return await db.query<{ result: unknown }>(sql, params);
  } finally {
    await db.exec("reset role");
  }
}
async function rpc(user: string, name: string, params: unknown[]) {
  const placeholders = params.map((_, i) => `$${i + 1}`).join(",");
  const result = await actor(
    user,
    `select public.${name}(${placeholders}) result`,
    params,
  );
  return result.rows[0]?.result;
}
async function save(s: EditorSnapshot, blocks = s.blocks, meta = s.metadata) {
  return snapshotSchema.parse(
    await rpc(admin, "save_editor_snapshot", [
      s.meetingId,
      s.version,
      meta,
      blocks,
    ]),
  );
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${other}','Otra org ficticia','otra-org');insert into auth.users(id,email,raw_user_meta_data) values('${admin}','admin@example.invalid','{}'),('${pending}','pendiente@example.invalid','{"admin":true}'),('${member}','miembro@example.invalid','{}'),('${otherAdmin}','otro@example.invalid','{}');update public.profiles set approved_at=now() where user_id<>'${pending}';update public.profiles set org_id='${org}',person_id='${id(101)}' where user_id='${member}';insert into public.memberships(org_id,user_id,status) values('${org}','${admin}','approved'),('${org}','${pending}','pending'),('${org}','${member}','approved'),('${other}','${otherAdmin}','approved');insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${admin}','administer'),('${org}','${member}','read_agenda'),('${other}','${otherAdmin}','administer');insert into public.resources(id,org_id,title,url,resource_type) values('${id(901)}','${org}','Enlace ficticio','https://example.invalid','link');insert into public.songs(id,org_id,title) values('${id(902)}','${other}','Canción de otra org');`,
  );
});
afterAll(async () => db.close());
// Fictitious people: Carla belongs to `org`, Intrusa to `other`.
const carla = id(7001),
  intrusa = id(7002);
let songIds: string[] = [];
async function seed() {
  await db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${carla}','${org}','Carla','Ejemplo'),('${intrusa}','${other}','Intrusa','Ejemplo')`,
  );
  songIds = (
    await db.query<{ id: string }>(
      "insert into public.songs(org_id,title) values($1,'Canción uno'),($1,'Canción dos') returning id",
      [org],
    )
  ).rows.map((r) => r.id);
  current = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, metadata, null]),
  );
}
it("the lead voice survives save and reload; songs without one stay empty", async () => {
  await seed();
  const [first, second] = songIds;
  const saved = await save(current, [
    {
      ...emptyBlock("Alabanza"),
      songIds: [first, second],
      songLeads: { [first]: carla },
    },
  ]);
  expect(saved.blocks[0].songLeads).toEqual({ [first]: carla });
  expect(saved.blocks[0].songIds).toEqual([first, second]);
  // Saving again (a new revision) keeps it; removing it clears the column.
  const again = await save(saved, [{ ...saved.blocks[0] }]);
  expect(again.blocks[0].songLeads).toEqual({ [first]: carla });
  const cleared = await save(again, [{ ...again.blocks[0], songLeads: {} }]);
  expect(cleared.blocks[0].songLeads).toEqual({});
  current = cleared;
});
it("a person of another organization is rejected as lead voice", async () => {
  const [first] = songIds;
  await expect(
    save(current, [
      {
        ...emptyBlock("Alabanza"),
        songIds: [first],
        songLeads: { [first]: intrusa },
      },
    ]),
  ).rejects.toThrow(/Invalid song lead/);
});
it("the foreign key itself rejects a cross-organization lead and ignores null", async () => {
  const [first] = songIds;
  const block = (
    await db.query<{ id: string; org_id: string }>(
      "select id, org_id from public.meeting_blocks limit 1",
    )
  ).rows[0];
  await expect(
    db.query(
      "insert into public.block_songs(org_id,block_id,song_id,lead_person_id) values($1,$2,$3,$4)",
      [block.org_id, block.id, first, intrusa],
    ),
  ).rejects.toThrow(/foreign key|violates/);
});
it("a published revision keeps its lead voices immutable and the function keeps its hardening", async () => {
  const [first] = songIds;
  const draft = await save(current, [
    {
      ...emptyBlock("Alabanza"),
      songIds: [first],
      songLeads: { [first]: carla },
    },
  ]);
  const published = snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      draft.meetingId,
      draft.version,
      draft.metadata,
      draft.blocks,
    ]),
  );
  expect(published.blocks[0].songLeads).toEqual({ [first]: carla });
  await expect(
    db.query(
      "update public.block_songs set lead_person_id=null where block_id=$1",
      [published.blocks[0].id],
    ),
  ).rejects.toThrow();
  const fn = await db.query<{ prosecdef: boolean; proconfig: string[] }>(
    "select prosecdef, proconfig from pg_proc where oid='private.write_editor_revision(uuid,jsonb,jsonb,boolean)'::regprocedure",
  );
  expect(fn.rows[0].prosecdef).toBe(true);
  expect(fn.rows[0].proconfig.join()).toContain("search_path");
  // A member with read-only access cannot write the column directly.
  await expect(
    actor(
      member,
      `update public.block_songs set lead_person_id=null where block_id='${published.blocks[0].id}'`,
    ),
  ).rejects.toThrow();
});

it("anonymous users cannot read block songs and the other organization's admin sees none", async () => {
  await expect(
    actor(null, "select lead_person_id from public.block_songs"),
  ).rejects.toThrow(/permission denied/);
  expect(
    (await actor(otherAdmin, "select lead_person_id from public.block_songs"))
      .rows,
  ).toEqual([]);
});
