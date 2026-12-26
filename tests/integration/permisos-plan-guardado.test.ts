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

// `confirmation_current` looks at one meeting. The function as it was before is
// kept here to compare the answers row by row.
it("an assignment asks for an answer in the same cases as before", async () => {
  const team = w.teams.sound,
    role = id(330);
  const meetings: [number, string, boolean][] = [
    [340, "published", true],
    [341, "draft", false],
    [342, "cancelled", true],
    [343, "finished", true],
    // Published, with a newer draft: the published program decides.
    [344, "published", true],
  ];
  await w.db.exec(`begin;
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${team}','Puesto ficticio');
insert into public.people(id,org_id,first_name,last_name) values('${id(331)}','${org}','Ana','Ficticia');`);
  try {
    for (const [n, status, published] of meetings) {
      const revision = id(n + 10),
        block = id(n + 20),
        old = id(n + 30),
        position = id(n + 40);
      await w.db
        .exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(n)}','${org}','Reunión ${n}','2031-04-02','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${old}','${org}','${id(n)}',1,'${id(1)}',now(),'Vieja','2031-04-02','10:00'),('${revision}','${org}','${id(n)}',2,'${id(1)}',now(),'Actual','2031-04-02','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values('${block}','${org}','${revision}',0,'Actual',60,'${block}','${team}'),('${old}','${org}','${old}',0,'Vieja',60,'${old}','${team}');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority) values('${position}','${org}','${id(n)}','${team}','${role}','required');
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id) values('${id(n + 50)}','${org}','${id(n)}','${position}','${id(331)}','${team}');
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${id(n + 60)}','${org}','${id(n)}','${block}','${id(331)}','${team}'),('${id(n + 70)}','${org}','${id(n)}','${old}','${id(331)}','${team}'),('${id(n + 80)}','${org}','${id(n)}','${old}','${id(331)}','${team}'),('${id(n + 90)}','${org}','${id(n)}','${block}','${id(331)}','${team}');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${block}','${id(n + 80)}');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(n + 130)}','${org}','${id(n)}','${team}','${role}','required',2),('${id(n + 140)}','${org}','${id(n)}','${team}','${role}','required',3);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id) values('${id(n + 100)}','${org}','${id(n)}','${id(n + 130)}','${id(331)}',null),('${id(n + 110)}','${org}','${id(n)}','${id(n + 140)}','${id(331)}','${w.teams.music}');
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${id(n + 120)}','${org}','${id(n)}','${block}','${id(331)}',null);
update public.assignments set replaced_by_id='${id(n + 60)}' where id='${id(n + 90)}';
${published ? `update public.meeting_revisions set published_at=now() where id='${n === 344 ? old : revision}';` : ""}
update public.meetings set status='${status}',draft_revision_id='${revision}'${published ? `,published_revision_id='${n === 344 ? old : revision}'` : ""} where id='${id(n)}';`);
    }
    await w.db
      .exec(`create function private.current_before(p_assignment uuid) returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.assignments a join public.meetings m on m.id=a.meeting_id
 left join public.meeting_required_positions p on p.id=a.position_id
 left join public.meeting_blocks anchor on anchor.id=a.block_id
 where a.id=p_assignment and a.replaced_by_id is null and m.status not in ('finished','cancelled') and private.is_member(m.org_id)
 and (m.published_revision_id is not null or private.can(m.org_id,'plan',coalesce(p.team_id,a.team_id,anchor.team_id)))
 and (a.position_id is not null or exists(select 1 from public.meeting_blocks b where b.revision_id=coalesce(m.published_revision_id,m.draft_revision_id)
 and (b.id=a.block_id or exists(select 1 from public.block_assignment_links l where l.block_id=b.id and l.assignment_id=a.id)))))$$;`);
    // Who plans a single team: the team comes from the post, then from the
    // assignment, then from the activity.
    await w.db.exec(
      `insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(SOUND)}','plan','${team}'),('${org}','${id(U.soundResp)}','plan','${w.teams.music}');`,
    );
    const seen: Record<string, number> = {};
    for (const user of [
      1,
      U.soundResp,
      U.plain,
      SOUND,
      SUSPENDED,
      UNAPPROVED,
      999,
    ]) {
      await w.db.exec(
        `select set_config('request.jwt.claim.sub','${id(user)}',true)`,
      );
      const { rows } = await w.db.query<{ now: boolean; before: boolean }>(
        `select private.confirmation_current(id) as now, private.current_before(id) as before from public.assignments order by id`,
      );
      expect(rows.length).toBeGreaterThanOrEqual(20);
      expect(rows.map((r) => r.now)).toEqual(rows.map((r) => r.before));
      seen[user] = rows.filter((r) => r.now).length;
    }
    // Not all the same: who plans that team also sees the draft, who plans
    // another one does not, and who is out sees nothing.
    expect(seen).toEqual({
      1: 17,
      [SOUND]: 17,
      [U.soundResp]: 11,
      [U.plain]: 11,
      [SUSPENDED]: 0,
      [UNAPPROVED]: 0,
      999: 0,
    });
    // Nobody, nothing and an unknown assignment ask for nothing.
    await w.db.exec("select set_config('request.jwt.claim.sub','',true)");
    const none = await w.db.query<{ now: boolean; before: boolean }>(
      `select private.confirmation_current(x) as now, private.current_before(x) as before from unnest(array[null,'${id(999)}','${id(390)}']::uuid[]) x`,
    );
    for (const row of none.rows)
      expect(row).toEqual({ now: false, before: false });
    // Same owner, rights and settings as the other private permission checks.
    const { rows: rights } = await w.db.query(
      `select r.rolname as owner, p.prosecdef, p.provolatile, p.proconfig, has_function_privilege('anon',p.oid,'execute') as anon, has_function_privilege('authenticated',p.oid,'execute') as member from pg_proc p join pg_roles r on r.oid=p.proowner where p.oid='private.confirmation_current(uuid)'::regprocedure`,
    );
    expect(rights[0]).toEqual({
      owner: "postgres",
      prosecdef: true,
      provolatile: "s",
      proconfig: ['search_path=""'],
      anon: false,
      member: false,
    });
    // One question about membership per assignment, however many meetings exist.
    await w.db.exec(
      `set local track_functions='all';select set_config('request.jwt.claim.sub','${id(1)}',true);select private.confirmation_current('${id(390)}')`,
    );
    const { rows } = await w.db.query<{ calls: number }>(
      `select calls::int from pg_stat_xact_user_functions where schemaname='private' and funcname='is_member'`,
    );
    expect(rows[0].calls).toBeLessThanOrEqual(1);
  } finally {
    await w.db.exec("rollback");
  }
}, 60_000);
