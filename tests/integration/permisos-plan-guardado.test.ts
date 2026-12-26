import { afterAll, beforeAll, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Speed work of 26/12/2026: the permission checks keep their plan and the song
// library asks for permission once. What each person sees must not move.
let w: World;
const MM = 14,
  SUSPENDED = 15,
  SOUND = 16,
  UNAPPROVED = 17;
const REVISION = id(321),
  BLOCK = id(322);
beforeAll(async () => {
  w = await World.create(4);
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  await w.save(MM, null, [{ team: w.teams.multimedia, level: "collaborator" }]);
  await w.save(SOUND, null, [{ team: w.teams.sound, level: "collaborator" }]);
  await w.save(UNAPPROVED, null, [
    { team: w.teams.multimedia, level: "collaborator" },
  ]);
  await w.save(SUSPENDED, null, [
    { team: w.teams.multimedia, level: "collaborator" },
  ]);
  await w.db.exec(`
update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(SUSPENDED)}';
update public.profiles set approved_at=null where user_id='${id(UNAPPROVED)}';
insert into public.songs(id,org_id,title,artist) values
('${id(311)}','${org}','Uno','Ána'),('${id(312)}','${org}','Dos','ana'),('${id(313)}','${org}','Tres',null),
('${id(314)}','${otherOrg}','Ajena','Otra');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(320)}','${org}','Publicada','2031-03-02','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${REVISION}','${org}','${id(320)}',1,'${id(1)}',now(),'Publicada','2031-03-02','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values('${BLOCK}','${org}','${REVISION}',0,'Alabanza',60,'${id(323)}','${w.teams.sound}');
insert into public.block_songs(org_id,block_id,song_id) values('${org}','${BLOCK}','${id(311)}');
update public.meeting_revisions set published_at=now() where id='${REVISION}';
update public.meetings set published_revision_id='${REVISION}',status='published' where id='${id(320)}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.plain)}','read_content','${w.teams.sound}'),('${org}','${id(U.plain)}','read_agenda',null) on conflict do nothing;`);
});
afterAll(async () => await w.db.close());

it("the two checks that run on every row keep their plan", async () => {
  const { rows } = await w.db.query<{ name: string; kept: boolean }>(
    `select p.proname as name, l.lanname = 'plpgsql' and p.prosecdef and p.provolatile = 's' as kept
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
      where n.nspname = 'private' and p.proname in ('can', 'is_member') order by 1`,
  );
  expect(rows).toEqual([
    { name: "can", kept: true },
    { name: "is_member", kept: true },
  ]);
});

it("the song library asks for permission once, not once per song", async () => {
  const { rows } = await w.db.query<{ name: string; definer: boolean }>(
    `select p.proname as name, p.prosecdef as definer
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in ('library_song_artists', 'search_song_library') order by 1`,
  );
  expect(rows).toEqual([
    { name: "library_song_artists", definer: true },
    { name: "search_song_library", definer: true },
  ]);
});

it.each([
  ["team Responsable", U.soundResp, 3],
  ["Multimedia Integrante", MM, 3],
  ["suspended Multimedia Integrante", SUSPENDED, 0],
  ["Multimedia Integrante whose account is not approved", UNAPPROVED, 0],
])("a %s finds exactly the songs the table shows", async (_who, user, seen) => {
  const table = await w.as<{ id: string }>(
    user,
    `select id from public.songs where org_id = '${org}' order by title, id`,
  );
  const found = await w.as<{ id: string }>(
    user,
    `select id from public.search_song_library('${org}')`,
  );
  expect(found.rows).toHaveLength(seen);
  expect(found.rows).toEqual(table.rows);
  const artists = await w.as(
    user,
    `select artist from public.library_song_artists('${org}')`,
  );
  const names = await w.db.query(
    `select min(artist) as artist from public.songs where org_id = '${org}'`,
  );
  expect(artists.rows).toEqual(seen ? names.rows : []);
});

// The rule on `songs` also shows the song of an activity the person can see.
// That opens the one song, never the library: these functions skip that rule.
it.each([
  ["with one activity in view", U.plain],
  ["Integrante of the team of the activity", SOUND],
])("a person %s gets nothing from the library", async (_who, user) => {
  for (const call of ["search_song_library", "library_song_artists"])
    expect(
      (await w.as(user, `select * from public.${call}('${org}')`)).rows,
    ).toHaveLength(0);
});

it("the person with one activity in view does see that song", async () => {
  const table = await w.as<{ id: string }>(
    U.plain,
    `select id from public.songs`,
  );
  expect(table.rows).toEqual([{ id: id(311) }]);
});

it("anonymous callers cannot run either function", async () => {
  for (const call of ["search_song_library", "library_song_artists"])
    await expect(
      w.as(null, `select * from public.${call}('${org}')`),
    ).rejects.toThrow(/permission denied/);
});

it("nobody reads the library of another organization", async () => {
  for (const user of [U.soundResp, MM, SOUND, U.plain])
    for (const call of ["search_song_library", "library_song_artists"])
      expect(
        (await w.as(user, `select * from public.${call}('${otherOrg}')`)).rows,
      ).toHaveLength(0);
});
