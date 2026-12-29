import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { P, U, e18World, id, org } from "../helpers/e18-world";

// Consultation view (owner, 22/12/2026): on a published meeting whoever may open
// it reads who is in charge and the song titles. Fictitious data.
let x: Awaited<ReturnType<typeof e18World>>;
const meeting = id(800),
  published = id(801),
  draft = id(802),
  block = id(810),
  key = id(811),
  draftBlock = id(812),
  other = id(813),
  otherKey = id(814),
  role = id(820),
  message = id(830),
  songA = id(840),
  songB = id(841);
type Person = { name: string; role: string | null };
const call = async <T>(u: number | null, fn: string, revision: string) =>
  (await x.w.as<{ r: T[] }>(u, `select public.${fn}('${revision}') r`)).rows[0]
    .r;
const people = async (u: number | null, revision = published) =>
  (
    await call<{ blockKey: string; people: Person[] }>(
      u,
      "get_program_people",
      revision,
    )
  ).flatMap((b) => b.people.map((p) => p.name));
const songs = (u: number | null, revision = published) =>
  call<{ blockKey: string; shared: boolean; songs: object[] }>(
    u,
    "get_program_songs",
    revision,
  );

beforeAll(async () => {
  x = await e18World();
  await x.w.db.exec(`
insert into public.roles(id,org_id,name) values('${role}','${org}','A cargo');
insert into public.songs(id,org_id,title,artist,lyrics,youtube_url) values
  ('${songA}','${org}','Primera','Artista privado','Letra secreta','https://www.youtube.com/watch?v=abcdefghijk'),
  ('${songB}','${org}','Segunda','Artista privado','Letra secreta',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo 2',current_date+21,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
  ('${published}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '21 days','Domingo 2',current_date+21,'10:00'),
  ('${draft}','${org}','${meeting}',2,'${id(U.admin)}',now()+interval '21 days','Domingo 2',current_date+21,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,client_key,name,kind,visibility,duration_seconds,sort_order) values
  ('${block}','${org}','${published}','${key}','Alabanza','activity','public',600,1),
  ('${other}','${org}','${published}','${otherKey}','Mensaje','activity','public',600,2),
  ('${draftBlock}','${org}','${draft}','${key}','Alabanza','activity','public',600,1);
insert into public.block_songs(org_id,block_id,song_id,sort_order) values('${org}','${block}','${songA}',1);
insert into public.messages(id,org_id,title) values('${message}','${org}','Mensaje');
insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${other}','${message}',1);
insert into public.message_preachers(org_id,message_id,person_id,hidden) values('${org}','${message}','${P.noAccount}',true);
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values
  ('${id(850)}','${org}','${meeting}','${block}','${role}','${P.musicCollab}','pending'),
  ('${id(851)}','${org}','${meeting}','${block}','${role}','${P.plain}','confirmed'),
  ('${id(852)}','${org}','${meeting}','${other}','${role}','${P.noAccount}','pending');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values
  ('${org}','${block}','${id(850)}'),('${org}','${block}','${id(851)}'),('${org}','${other}','${id(852)}'),('${org}','${draftBlock}','${id(850)}');
update public.meeting_revisions set published_at=now() where id='${published}';
update public.meetings set published_revision_id='${published}',draft_revision_id='${draft}',status='published' where id='${meeting}';`);
});
afterAll(async () => await x.w.db.close());

describe("who is in charge", () => {
  it("reaches whoever may open the published meeting, with name and function only", async () => {
    const [first] = (
      await call<{ people: object[] }>(
        U.soundCollab,
        "get_program_people",
        published,
      )
    ).flatMap((b) => b.people);
    expect(Object.keys(first).sort()).toEqual([
      "name",
      "personId",
      "role",
      "teamId",
      "teamName",
    ]);
    expect(await people(U.soundCollab)).toEqual(["Ana Demo", "Sofía Demo"]);
  });
  it("asks for the permissions once, whatever the number of people", async () => {
    await x.w.db.exec("begin;set local track_functions='all'");
    try {
      expect(await people(U.programResp)).toHaveLength(3);
      const { rows } = await x.w.db.query<{ name: string; calls: number }>(
        `select funcname as name, calls::int from pg_stat_xact_user_functions
          where funcname in ('editor_allowed','can_see_preacher','revision_visible') order by 1`,
      );
      expect(rows).toEqual([
        { name: "can_see_preacher", calls: 1 },
        { name: "editor_allowed", calls: 1 },
        { name: "revision_visible", calls: 1 },
      ]);
    } finally {
      await x.w.db.exec("rollback");
    }
  });
  it("keeps the hidden preacher from who may not know, and shows it to who may", async () => {
    expect(await people(U.soundCollab)).not.toContain("Pedro Sin cuenta");
    expect(await people(U.programResp)).toContain("Pedro Sin cuenta");
    expect(await people(U.admin)).toContain("Pedro Sin cuenta");
  });
  it("names nobody of a hidden message whose preacher is not loaded yet", async () => {
    const load = (person: string) =>
      x.w.db.exec(
        `update public.message_preachers set person_id=${person} where message_id='${message}'`,
      );
    await load("null");
    expect(await people(U.soundCollab)).not.toContain("Pedro Sin cuenta");
    expect(await people(U.programResp)).toContain("Pedro Sin cuenta");
    await load(`'${P.noAccount}'`);
  });
  it("gives nothing of a published rehearsal or parallel program the person is not in", async () => {
    const own = [id(880), id(881)],
      revisions = [id(882), id(883)];
    await x.w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id,parent_meeting_id) values
  ('${own[0]}','${org}','Ensayo ajeno',current_date+9,'20:00','${x.teams.music}',null),
  ('${own[1]}','${org}','Niños',current_date+21,'10:00',null,'${meeting}');
${own
  .map(
    (m, i) => `
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${revisions[i]}','${org}','${m}',1,'${id(U.admin)}',now()+interval '9 days','Ajena',current_date+9,'20:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(884 + i)}','${org}','${revisions[i]}','Actividad','activity','public',600,1);
insert into public.block_songs(org_id,block_id,song_id,sort_order) values('${org}','${id(884 + i)}','${songA}',1);
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values('${id(886 + i)}','${org}','${m}','${id(884 + i)}','${role}','${P.musicCollab}','pending');
insert into public.block_assignment_links(org_id,block_id,assignment_id) values('${org}','${id(884 + i)}','${id(886 + i)}');
update public.meeting_revisions set published_at=now() where id='${revisions[i]}';
update public.meetings set published_revision_id='${revisions[i]}',status='published' where id='${m}';`,
  )
  .join("")}`);
    for (const revision of revisions) {
      expect(await people(U.soundCollab, revision)).toEqual([]);
      expect(await songs(U.soundCollab, revision)).toEqual([]);
      expect(await people(U.musicCollab, revision)).toEqual(["Sofía Demo"]);
    }
  });
  it("leaves out who said they cannot come", async () => {
    await x.w.db.exec(
      `update public.assignments set status='unavailable' where id='${id(851)}'`,
    );
    expect(await people(U.soundCollab)).toEqual(["Sofía Demo"]);
    // Whoever edits still sees the gap, as before.
    expect(await people(U.programResp)).toContain("Ana Demo");
  });
  it("gives nothing of a version that is neither the draft nor the published one", async () => {
    const set = (revision: string) =>
      x.w.db.exec(
        `update public.meetings set draft_revision_id=${revision} where id='${meeting}'`,
      );
    await set("null");
    expect(await people(U.admin, draft)).toEqual([]);
    expect(await people(U.admin)).toContain("Pedro Sin cuenta");
    await set(`'${draft}'`);
  });
  it("gives nothing of a draft, of another organization or without a session", async () => {
    expect(await people(U.soundCollab, draft)).toEqual([]);
    expect(await people(U.programResp, draft)).toEqual(["Sofía Demo"]);
    expect(await people(U.foreignAdmin)).toEqual([]);
    await expect(people(null)).rejects.toThrow(/permission denied/);
  });
});

describe("song titles", () => {
  it("only says that there are songs while Música has not shared them", async () => {
    expect(await songs(U.soundCollab)).toEqual([
      { blockKey: key, shared: false, songs: [], programSongs: true },
    ]);
  });
  it("gives the shared titles in order, in their own activity, without key, artist or lyrics", async () => {
    const items = [
      {
        songId: songB,
        title: "Segunda",
        position: 2,
        blockKey: key,
        key: "Re",
        artist: "Artista privado",
        lyrics: "Letra secreta",
      },
      {
        songId: songA,
        title: "Primera",
        position: 1,
        blockKey: key,
        key: "Do",
        artist: "Artista privado",
        lyrics: "Letra secreta",
      },
    ];
    await x.w.db.exec(
      `insert into public.repertoire_shared(meeting_id,org_id,version,shared_by,shared_at,items) values('${meeting}','${org}',1,'${id(U.musicResp)}',now(),'${JSON.stringify(items)}'::jsonb)`,
    );
    expect(await songs(U.soundCollab)).toEqual([
      {
        blockKey: key,
        shared: true,
        songs: [
          {
            title: "Primera",
            youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk",
          },
          { title: "Segunda" },
        ],
        programSongs: true,
      },
    ]);
  });
  it("says it for an activity left out of what Música shared", async () => {
    await x.w.db.exec(
      `insert into public.repertoire_items(org_id,meeting_id,song_id,position,block_key) values('${org}','${meeting}','${songB}',3,'${otherKey}')`,
    );
    expect(await songs(U.soundCollab)).toContainEqual({
      blockKey: otherKey,
      shared: false,
      songs: [],
      programSongs: true,
    });
  });
  it("gives nothing of a draft, of another organization or without a session", async () => {
    expect(await songs(U.soundCollab, draft)).toEqual([]);
    expect(await songs(U.foreignAdmin)).toEqual([]);
    await expect(songs(null)).rejects.toThrow(/permission denied/);
  });
});
