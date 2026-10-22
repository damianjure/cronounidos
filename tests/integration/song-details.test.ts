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
// Two fictitious songs of organization `org`, created once.
let created: string[] = [];
async function songs() {
  if (!created.length)
    created = (
      await db.query<{ id: string }>(
        "insert into public.songs(org_id,title,artist) values($1,'Canción uno','Autor'),($1,'Canción dos','Autor') returning id",
        [org],
      )
    ).rows.map((r) => r.id);
  return created;
}
it("a key per performance survives save and reload; the song keeps its own data", async () => {
  const [first, second] = await songs();
  current = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, metadata, null]),
  );
  const block = {
    ...emptyBlock("Alabanza"),
    songIds: [first, second],
    songKeys: { [first]: "Re", [second]: "  " },
  };
  const saved = await save(current, [block]);
  expect(saved.blocks[0].songIds).toEqual([first, second]);
  expect(saved.blocks[0].songKeys).toEqual({ [first]: "Re" });
  // A key longer than a musical key is rejected, not truncated.
  await expect(
    save(saved, [
      { ...saved.blocks[0], songKeys: { [first]: "x".repeat(13) } },
    ]),
  ).rejects.toThrow();
  current = saved;
});
it("songs accept tempo and an https lyrics link only", async () => {
  const [first] = await songs();
  await db.exec(
    `update public.songs set bpm=72, lyrics_url='https://example.invalid/letra' where id='${first}'`,
  );
  await expect(
    db.exec(`update public.songs set bpm=5 where id='${first}'`),
  ).rejects.toThrow();
  await expect(
    db.exec(
      `update public.songs set lyrics_url='http://inseguro' where id='${first}'`,
    ),
  ).rejects.toThrow();
});
it("last played counts published plans up to today only", async () => {
  const [first, second] = await songs();
  await db.exec(
    `update public.meeting_revisions set local_date=current_date-7 where id='${current.revisionId}'`,
  );
  const published = snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      current.meetingId,
      current.version,
      {
        ...current.metadata,
        date: new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10),
      },
      current.blocks,
    ]),
  );
  expect(published.publishedRevisionId).toBeTruthy();
  const rows = (
    await actor(
      admin,
      `select song_id,last_played::text from public.song_last_played('${org}') order by song_id`,
    )
  ).rows as unknown as { song_id: string; last_played: string }[];
  const dates = Object.fromEntries(rows.map((r) => [r.song_id, r.last_played]));
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  expect(dates[first]).toBe(weekAgo);
  expect(dates[second]).toBe(weekAgo);
  await expect(
    actor(null, `select * from public.song_last_played('${org}')`),
  ).rejects.toThrow(/permission denied/);
  expect(
    (await actor(otherAdmin, `select * from public.song_last_played('${org}')`))
      .rows,
  ).toEqual([]);
});
