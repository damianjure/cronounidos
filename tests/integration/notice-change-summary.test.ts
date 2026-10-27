import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  team = id(200),
  meeting = id(300),
  rev1 = id(310),
  rev2 = id(311),
  rev3 = id(312),
  ana = id(400),
  asg = id(500),
  songA = id(600),
  songB = id(601);
const blk = (rev: number, n: number) => id(700 + rev * 10 + n);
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
const notices = async () =>
  (
    await as(
      4,
      "select kind,payload_json from public.assignment_notifications where kind='schedule_changed' order by created_at",
    )
  ).rows as { kind: string; payload_json: Record<string, unknown> }[];
// Publishes a revision of the meeting: blocks = [name, seconds, songs[]], and
// links Ana's block assignment to the block called "Ana".
async function publish(
  rev: string,
  n: number,
  blocks: [string, number, [string, string | null][]][],
) {
  await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
 ('${rev}','${org}','${meeting}',${n},'${id(3)}','2099-10-25T13:00:00Z','Reunión pública','2099-10-25','10:00');`);
  let order = 0;
  for (const [name, seconds, songs] of blocks) {
    const block = blk(n, order);
    await db.exec(
      `insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,team_id) values('${block}','${org}','${rev}',${order},'${name}',${seconds},'${team}');`,
    );
    // The first revision anchors the assignment; later ones link it.
    if (name === "Ana" && n === 1)
      await db.exec(
        `insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${asg}','${org}','${meeting}','${block}','${ana}','${team}');`,
      );
    else if (name === "Ana")
      await db.exec(
        `insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${block}','${asg}') on conflict do nothing;`,
      );
    let s = 0;
    for (const [song, key] of songs)
      await db.exec(
        `insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key) values('${org}','${block}','${song}',${s++},${key ? `'${key}'` : "null"});`,
      );
    order++;
  }
  await db.exec(
    `update public.meeting_revisions set published_at=now() where id='${rev}';update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';`,
  );
}
const state = async () =>
  (
    await db.query<{ payload_json: Record<string, unknown> }>(
      `select payload_json from private.assignment_notice_state where assignment_id='${asg}'`,
    )
  ).rows[0].payload_json;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Cambios','cambios-a');
insert into auth.users(id) values ('${id(1)}'),('${id(3)}'),('${id(4)}');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values ('${org}','${id(1)}','approved'),('${org}','${id(3)}','approved'),('${org}','${id(4)}','approved');
insert into public.teams(id,org_id,name) values('${team}','${org}','Música');
insert into public.people(id,org_id,first_name,last_name) values('${ana}','${org}','Ana','Ficticia');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(4)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','plan',null);
insert into public.songs(id,org_id,title) values('${songA}','${org}','Canción A'),('${songB}','${org}','Canción B');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Reunión pública',current_date+5,'10:00');`);
});
afterAll(async () => await db.close());
it("the first publication records order, duration and songs but notifies no change", async () => {
  await publish(rev1, 1, [
    ["Apertura", 300, []],
    ["Ana", 600, [[songA, "G"]]],
  ]);
  expect(await notices()).toEqual([]);
  expect(await state()).toMatchObject({
    blockOrder: 2,
    durationMin: 10,
    songs: ["Canción A (G)"],
  });
});
it("a new revision that only changes order, duration, song or key tells the person what changed", async () => {
  await publish(rev2, 2, [
    [
      "Ana",
      900,
      [
        [songA, "A"],
        [songB, null],
      ],
    ],
    ["Apertura", 300, []],
  ]);
  const rows = await notices();
  expect(rows).toHaveLength(1);
  expect(rows[0].payload_json).toMatchObject({
    blockOrder: 1,
    previousBlockOrder: 2,
    durationMin: 15,
    previousDurationMin: 10,
    songs: ["Canción A (A)", "Canción B"],
    previousSongs: ["Canción A (G)"],
  });
});
it("an identical re-publication is silent, and legacy state without the new fields is upgraded without a false notice", async () => {
  await db.exec(
    `update private.assignment_notice_state set payload_json = payload_json - 'blockOrder' - 'durationMin' - 'songs' where assignment_id='${asg}'`,
  );
  await publish(rev3, 3, [
    [
      "Ana",
      900,
      [
        [songA, "A"],
        [songB, null],
      ],
    ],
    ["Apertura", 300, []],
  ]);
  expect(await notices()).toHaveLength(1);
  expect(await state()).toMatchObject({ blockOrder: 1, durationMin: 15 });
});
