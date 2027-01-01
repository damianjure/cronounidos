import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// One list of songs per meeting (owner, 29/12/2026, step 8). The two kinds of
// meeting that exist today are built BEFORE the migration and read again after
// it: songs only in the programme, and songs in the programme and the Setlist.
// Each place has to show the same songs. Fictitious data.
const FIRST = "20270218135700";
let w: World;
const onlyProgram = id(300),
  both = id(301),
  uneven = id(302),
  fresh = id(303),
  shareThenClear = id(304);
const revision = (m: string) => m.replace("0003", "0013");
const worshipBlock = (m: string) => m.replace("0003", "0023");
const otherBlock = (m: string) => m.replace("0003", "0033");
const worshipKey = (m: string) => m.replace("0003", "0043");
const otherKey = (m: string) => m.replace("0003", "0053");
const partA = id(6001),
  partB = id(6002);
const song = (n: number) => id(7000 + n);
const singer = id(8000),
  voice = id(8001);
const MM = 14,
  MM_RESP = 15;
// Opens the published meeting without loading songs.
const READER = U.programCollab;

type Item = {
  songId: string;
  title: string;
  blockKey: string;
  key?: string | null;
  partKey?: string;
};
const rpc = async <T>(u: number | null, call: string) =>
  (await w.as<{ r: T }>(u, `select public.${call} r`)).rows[0].r;
const attempt = (u: number | null, call: string) =>
  rpc(u, call).then(
    () => "ok",
    (e: Error) => e.message,
  );
const setlist = async (u: number | null, m: string) => {
  const r = await rpc<{
    scope: string;
    version: number;
    canWrite?: boolean;
    canPrivate?: boolean;
    programSongs?: boolean;
    items?: Item[];
    shared?: { items: Item[] } | null;
    preparation?: { items: Item[] } | null;
  }>(u, `get_repertoire('${m}')`);
  return r;
};
const titles = (list: { title: string }[] = []) => list.map((s) => s.title);
const items = async (u: number, m: string) =>
  titles((await setlist(u, m)).items);
const saveItems = (u: number | null, m: string, list: object[], version = 0) =>
  attempt(
    u,
    `save_repertoire('${m}','${JSON.stringify(list)}'::jsonb,null,${version})`,
  );

/** The songs of a meeting in each place, as the person who opens it reads them. */
async function everywhere(m: string) {
  const editor = await rpc<{ blocks: { songIds: string[] }[] }>(
    U.programResp,
    `get_editor_snapshot('${m}')`,
  );
  const material = await rpc<{ blocks: { songs: { title: string }[] }[] }>(
    MM,
    `get_material('${m}')`,
  );
  const worship = await rpc<{ songs: { title: string }[] }>(
    U.programResp,
    `get_worship_view('${m}')`,
  );
  const own = await w.as<{ title: string }>(
    U.programResp,
    `select s.title from public.block_songs bs join public.songs s on s.id=bs.song_id join public.meeting_blocks b on b.id=bs.block_id
      where b.revision_id='${revision(m)}' order by b.sort_order,bs.sort_order`,
  );
  const program = await rpc<{ shared: boolean; songs: { title: string }[] }[]>(
    READER,
    `get_program_songs('${revision(m)}')`,
  );
  // Who opens the meeting knows there are songs: shared, or only prepared.
  expect(program.length).toBeGreaterThan(0);
  return {
    editor: editor.blocks.flatMap((b) => b.songIds),
    ver: program.some((b) => b.shared)
      ? program.flatMap((b) => titles(b.songs))
      : titles(own.rows),
    live: titles(worship.songs),
    setlist: await items(U.musicResp, m),
    material: material.blocks.flatMap((b) => titles(b.songs)),
  };
}
const before: Record<string, Awaited<ReturnType<typeof everywhere>>> = {};

beforeAll(async () => {
  w = await World.create(2, FIRST);
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.programResp, "program", "responsible");
  await area(U.programCollab, "program", "collaborator");
  await area(U.musicResp, "music", "responsible");
  await area(U.musicCollab, "music", "collaborator");
  await area(U.soundResp, "sound", "responsible");
  await area(U.soundCollab, "sound", "collaborator");
  await area(MM, "multimedia", "collaborator");
  await area(MM_RESP, "multimedia", "responsible");
  await w.save(U.pastor, "consulta");
  await w.db.exec(
    `insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.pastor)}') on conflict do nothing`,
  );
  const meetings = [onlyProgram, both, uneven, fresh, shareThenClear];
  await w.db.exec(`
insert into public.block_types(id,org_id,name,kind) values('${id(500)}','${org}','Alabanza del día','worship');
insert into public.people(id,org_id,first_name,last_name) values('${singer}','${org}','Ana','Ficticia'),('${voice}','${org}','Luz','Ficticia');
update public.profiles set person_id='${singer}',org_id='${org}' where user_id='${id(U.plain)}';
insert into public.songs(id,org_id,title,lyrics) values ${[1, 2, 3, 4, 5].map((n) => `('${song(n)}','${org}','Canción ${n}','Letra ${n}')`).join(",")};
${meetings
  .map(
    (m, i) => `
insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Reunión ${i}',current_date+${10 + i},'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
  values('${revision(m)}','${org}','${m}',1,'${id(U.admin)}',now()+interval '${10 + i} days','Reunión ${i}',current_date+${10 + i},'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,client_key,name,kind,visibility,duration_seconds,sort_order,block_type_id) values
  ('${worshipBlock(m)}','${org}','${revision(m)}','${worshipKey(m)}','Alabanza','activity','public',600,1,'${id(500)}'),
  ('${otherBlock(m)}','${org}','${revision(m)}','${otherKey(m)}','Ofrenda','activity','public',600,2,null);`,
  )
  .join("")}
insert into public.block_parts(id,org_id,block_id,client_key,title,duration_seconds,sort_order) values
  ('${id(6101)}','${org}','${worshipBlock(fresh)}','${partA}','Entrada',300,0),('${id(6102)}','${org}','${worshipBlock(fresh)}','${partB}','Cierre',300,1);
insert into public.block_songs(org_id,block_id,song_id,sort_order,musical_key,lead_person_id) values
  ('${org}','${worshipBlock(onlyProgram)}','${song(1)}',0,'G','${voice}'),('${org}','${worshipBlock(onlyProgram)}','${song(2)}',1,null,null),
  ('${org}','${worshipBlock(both)}','${song(1)}',0,null,null),('${org}','${worshipBlock(both)}','${song(2)}',1,null,null),
  ('${org}','${worshipBlock(uneven)}','${song(1)}',0,null,null),('${org}','${otherBlock(uneven)}','${song(4)}',0,null,null);
${meetings.map((m) => `update public.meeting_revisions set published_at=now() where id='${revision(m)}';update public.meetings set published_revision_id='${revision(m)}',status='published' where id='${m}';`).join("")}`);
  for (const [m, list] of [
    [both, [1, 2]],
    [uneven, [1, 5]],
  ] as const) {
    expect(
      await saveItems(
        U.musicResp,
        m,
        list.map((n) => ({ songId: song(n), blockKey: worshipKey(m) })),
      ),
    ).toBe("ok");
    expect(await attempt(U.musicResp, `share_repertoire('${m}')`)).toBe("ok");
  }
  for (const m of [onlyProgram, both, uneven]) before[m] = await everywhere(m);
  const rows = "select count(*)::int n from public.repertoire_items";
  const stored = (await w.db.query(rows)).rows;
  await w.applyFrom(FIRST);
  // The migration joins the lists when reading: it stores nothing.
  expect((await w.db.query(rows)).rows).toEqual(stored);
}, 60_000);
afterAll(async () => await w.db.close());

describe("the meetings that already have songs", () => {
  it("shows the same songs in the five places when they were in both lists", async () => {
    const after = await everywhere(both);
    expect(after).toEqual(before[both]);
    const same = ["Canción 1", "Canción 2"];
    expect(after).toMatchObject({
      ver: same,
      live: same,
      setlist: same,
      material: same,
    });
  });
  it("keeps the editor, /ver and En vivo, and fills the Setlist and Material, when they were only in the programme", async () => {
    expect(before[onlyProgram]).toMatchObject({ setlist: [], material: [] });
    const after = await everywhere(onlyProgram);
    const same = ["Canción 1", "Canción 2"];
    expect(after).toEqual({
      ...before[onlyProgram],
      setlist: same,
      material: same,
    });
    expect(after).toMatchObject({ ver: same, live: same });
    expect(after.editor).toEqual([song(1), song(2)]);
  });
  it("loses none when the two lists differ: the programme's go at the end", async () => {
    const after = await everywhere(uneven);
    expect(before[uneven].setlist).toEqual(["Canción 1", "Canción 5"]);
    expect(after.setlist).toEqual(["Canción 1", "Canción 5", "Canción 4"]);
    expect(after.ver).toEqual(before[uneven].ver);
    expect(after.editor).toEqual(before[uneven].editor);
  });
  it("carries key and activity, and keeps the unshared list private", async () => {
    const list = await setlist(U.musicResp, onlyProgram);
    expect(list.items?.[0]).toMatchObject({
      key: "G",
      blockKey: worshipKey(onlyProgram),
    });
    expect(list.programSongs).toBe(true);
    // Coordinación reads it while Música prepares it (30/12/2026); who only
    // gets the shared copy does not.
    const coordination = await setlist(U.programResp, onlyProgram);
    expect(coordination).toMatchObject({ scope: "shared", shared: null });
    expect(titles(coordination.preparation?.items)).toEqual(titles(list.items));
    const reader = await setlist(U.pastor, onlyProgram);
    expect(reader).toMatchObject({ scope: "shared", shared: null });
    expect(JSON.stringify(reader)).not.toContain("Canción");
  });
  it("stops reading the programme once somebody saves, so a removed song does not come back", async () => {
    const { items: list = [], version } = await setlist(
      U.musicResp,
      onlyProgram,
    );
    // Opened before the programme's songs counted: refused, not dropped.
    expect(await saveItems(U.musicResp, onlyProgram, [], 0)).toBe(
      "Repertoire version conflict",
    );
    const first = list.slice(0, 1).map(({ songId, blockKey, key }) => ({
      songId,
      blockKey,
      key,
    }));
    const save = `save_repertoire_with_version('${onlyProgram}','${JSON.stringify(first)}'::jsonb,null,${version})`;
    expect(await attempt(U.pastor, save)).toBe("Forbidden");
    expect(await attempt(null, save)).toMatch(/permission denied/);
    expect(version).toBeGreaterThan(1_000_000_000);
    expect(await rpc(U.musicResp, save)).toBe(1);
    expect(await items(U.musicResp, onlyProgram)).toEqual(["Canción 1"]);
    const saved = await setlist(U.musicResp, onlyProgram);
    expect(saved).toMatchObject({ programSongs: false, version: 1 });
    // The voice chosen in the programme came along; the programme rows stay.
    expect(
      (
        await w.db.query(
          `select person_id from public.meeting_song_leads where meeting_id='${onlyProgram}' and song_id='${song(1)}'`,
        )
      ).rows,
    ).toEqual([{ person_id: voice }]);
    expect(
      (
        await w.db.query(
          `select 1 from public.block_songs where block_id='${worshipBlock(onlyProgram)}'`,
        )
      ).rows,
    ).toHaveLength(2);
    // «Deshacer» brings back the programme's list.
    const [entry] = await rpc<{ id: string; canUndo: boolean }[]>(
      U.musicResp,
      `list_repertoire_history('${onlyProgram}')`,
    );
    expect(entry.canUndo).toBe(true);
    expect(
      await attempt(
        U.musicResp,
        `undo_repertoire('${onlyProgram}','${entry.id}')`,
      ),
    ).toBe("ok");
    expect(await items(U.musicResp, onlyProgram)).toEqual([
      "Canción 1",
      "Canción 2",
    ]);
  });
  it("saves the programme with the songs it already had", async () => {
    const s = await rpc<{
      version: number;
      metadata: object;
      blocks: { songIds: string[] }[];
    }>(U.programResp, `get_editor_snapshot('${uneven}')`);
    const again = await rpc<{ blocks: { songIds: string[] }[] }>(
      U.programResp,
      `save_editor_snapshot('${uneven}',${s.version},'${JSON.stringify(s.metadata)}'::jsonb,'${JSON.stringify(s.blocks)}'::jsonb)`,
    );
    expect(again.blocks.map((b) => b.songIds)).toEqual([[song(1)], [song(4)]]);
  });
});

describe("who loads the Setlist", () => {
  const one = [{ songId: song(3), blockKey: worshipKey(fresh) }];
  it("is Música while it has a Responsable with an account", async () => {
    for (const u of [
      U.programResp,
      U.programCollab,
      U.plain,
      U.pastor,
      U.soundResp,
      U.foreignAdmin,
      MM,
    ]) {
      expect(await saveItems(u, fresh, one)).toBe("Forbidden");
      expect(await attempt(u, `share_repertoire('${fresh}')`)).toBe(
        "Forbidden",
      );
    }
    expect(await saveItems(null, fresh, one)).toMatch(/permission denied/);
    expect((await setlist(U.programResp, fresh)).scope).toBe("shared");
    for (const u of [U.musicResp, U.musicCollab, U.admin])
      expect((await setlist(u, fresh)).canWrite).toBe(true);
  });
  it("is the Coordinador when Música has none, without chords or notes", async () => {
    await w.db.exec(
      `insert into public.song_private(org_id,song_id,chords,chords_key,notes) values('${org}','${song(3)}','[C]','C','Nota privada')`,
    );
    await w.save(U.musicResp, null, []);
    const mine = await setlist(U.programResp, fresh);
    expect(mine).toMatchObject({
      scope: "music",
      canWrite: true,
      canPrivate: false,
    });
    expect(await saveItems(U.programResp, fresh, one)).toBe("ok");
    const read = await setlist(U.programResp, fresh);
    expect(titles(read.items)).toEqual(["Canción 3"]);
    expect(JSON.stringify(read)).not.toContain("Nota privada");
    expect(JSON.stringify(read)).not.toContain("[C]");
    // A new song and its lyrics too: they are part of loading the list.
    const created = await rpc<string>(
      U.programResp,
      `add_library_song('${org}','Nueva ficticia',null,'music')`,
    );
    expect(
      await attempt(
        U.programResp,
        `save_song_lyrics('${org}','${created}','Una letra')`,
      ),
    ).toBe("ok");
    expect(
      await attempt(
        U.programResp,
        `save_song_chords('${org}','${created}','[C]','C')`,
      ),
    ).toBe("Forbidden");
    // Nobody else gains anything from it.
    for (const u of [
      U.programCollab,
      U.plain,
      U.pastor,
      U.soundResp,
      U.foreignAdmin,
      U.foreignResp,
    ])
      expect(await saveItems(u, fresh, one, 1)).toBe("Forbidden");
    for (const u of [U.programCollab, U.plain, U.pastor, U.soundResp])
      expect(
        await attempt(u, `add_library_song('${org}','Otra',null,'music')`),
      ).toBe("Forbidden");
    await w.save(U.musicResp, null, [
      { team: w.teams.music, level: "responsible" },
    ]);
    expect(await saveItems(U.programResp, fresh, one, 1)).toBe("Forbidden");
  });
});

describe("in which part it is played", () => {
  type Parts = {
    blockKey: string;
    parts: { key: string; songIds: string[]; songTitles?: string[] }[];
  }[];
  const parts = async (u: number | null) =>
    (await rpc<Parts>(u, `get_program_parts('${revision(fresh)}')`))[0].parts;
  const entry = (partKey?: string | null) => [
    {
      songId: song(3),
      blockKey: worshipKey(fresh),
      ...(partKey === undefined ? {} : { partKey }),
    },
  ];
  const version = async () => (await setlist(U.musicResp, fresh)).version;
  const partOf = async () =>
    (await setlist(U.musicResp, fresh)).items?.[0].partKey;
  it("is chosen in the Setlist and reaches the programme when it is shared", async () => {
    expect(
      await saveItems(U.musicResp, fresh, entry(partB), await version()),
    ).toBe("ok");
    expect(await partOf()).toBe(partB);
    expect((await parts(READER)).map((p) => p.songTitles ?? [])).toEqual([
      [],
      [],
    ]);
    expect(await attempt(U.musicResp, `share_repertoire('${fresh}')`)).toBe(
      "ok",
    );
    expect((await parts(READER)).map((p) => p.songTitles ?? [])).toEqual([
      [],
      ["Canción 3"],
    ]);
  });
  it("stays when an older client saves without it, and leaves when it is cleared", async () => {
    await saveItems(U.musicResp, fresh, entry(), await version());
    expect(await partOf()).toBe(partB);
    await saveItems(U.musicResp, fresh, entry(null), await version());
    expect(await partOf()).toBeUndefined();
  });
  it("is undone like the rest, and ignores a part of another activity", async () => {
    await saveItems(U.musicResp, fresh, entry(partA), await version());
    const [last] = await rpc<{ id: string }[]>(
      U.musicResp,
      `list_repertoire_history('${fresh}')`,
    );
    await rpc(U.musicResp, `undo_repertoire('${fresh}','${last.id}')`);
    expect(await partOf()).toBeUndefined();
    await saveItems(U.musicResp, fresh, entry(id(6999)), await version());
    expect(await partOf()).toBeUndefined();
  });
});

describe("the rest of the readers", () => {
  it("does not copy songs with the meeting, whatever the old option says", async () => {
    const options = JSON.stringify({
      structure: true,
      responsibles: true,
      songs: true,
      announcements: true,
      notes: true,
      resources: true,
    });
    const metadata = (
      await rpc<{ metadata: object }>(
        U.programResp,
        `get_editor_snapshot('${both}')`,
      )
    ).metadata;
    const copy = await rpc<{
      meetingId: string;
      blocks: { songIds: string[] }[];
    }>(
      U.programResp,
      `duplicate_editor_meeting('${both}','${JSON.stringify(metadata)}'::jsonb,'${options}'::jsonb)`,
    );
    expect(copy.blocks).toHaveLength(2);
    expect(copy.blocks.flatMap((b) => b.songIds)).toEqual([]);
    expect(await items(U.musicResp, copy.meetingId)).toEqual([]);
  });
  it("tells En vivo which activity each shared song belongs to", async () => {
    await saveItems(
      U.musicResp,
      fresh,
      [
        { songId: song(3), blockKey: worshipKey(fresh) },
        { songId: song(4), blockKey: otherKey(fresh) },
      ],
      (await setlist(U.musicResp, fresh)).version,
    );
    await rpc(U.musicResp, `share_repertoire('${fresh}')`);
    const view = await rpc<{ songs: { title: string; blockId: string }[] }>(
      U.plain,
      `get_worship_view('${fresh}')`,
    );
    expect(view.songs.map((s) => [s.title, s.blockId])).toEqual([
      ["Canción 3", worshipBlock(fresh)],
      ["Canción 4", otherBlock(fresh)],
    ]);
  });
  it("shares removals with Multimedia when the shared setlist becomes empty", async () => {
    const m = shareThenClear;
    const share = `share_repertoire('${m}')`;
    expect(await attempt(U.musicResp, share)).toBe("Empty repertoire");
    expect(
      await saveItems(U.musicResp, m, [
        { songId: song(3), blockKey: worshipKey(m) },
      ]),
    ).toBe("ok");
    expect(await rpc(U.musicResp, share)).toBe(1);

    const current = await setlist(U.musicResp, m);
    expect(await saveItems(U.musicResp, m, [], current.version)).toBe("ok");
    expect(await rpc(U.musicResp, share)).toBe(2);
    const view = await rpc<{ songs: object[] }>(
      U.plain,
      `get_worship_view('${m}')`,
    );
    expect(view.songs).toEqual([]);
    const notices = async () =>
      (
        await w.db.query<{
          kind: string;
          read_at: Date | null;
          payload_json: Record<string, unknown>;
        }>(
          `select kind, read_at, payload_json from public.assignment_notifications
           where meeting_id = '${m}' and user_id = '${id(MM_RESP)}'
           and kind in ('alabanza_habilitada', 'repertoire_shared')`,
        )
      ).rows;
    const afterClear = await notices();
    expect(afterClear).toHaveLength(2);
    expect(afterClear).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "alabanza_habilitada",
          read_at: expect.any(Date),
          payload_json: expect.objectContaining({ songsCount: 1 }),
        }),
        expect.objectContaining({
          kind: "repertoire_shared",
          read_at: null,
          payload_json: expect.objectContaining({ removed: ["Canción 3"] }),
        }),
      ]),
    );

    expect(
      await saveItems(
        U.musicResp,
        m,
        [
          { songId: song(3), blockKey: worshipKey(m) },
          { songId: song(4), blockKey: worshipKey(m) },
        ],
        (await setlist(U.musicResp, m)).version,
      ),
    ).toBe("ok");
    expect(await rpc(U.musicResp, share)).toBe(3);
    const afterRefill = await notices();
    expect(afterRefill).toHaveLength(3);
    expect(afterRefill).toContainEqual(
      expect.objectContaining({
        kind: "alabanza_habilitada",
        read_at: null,
        payload_json: expect.objectContaining({ songsCount: 2 }),
      }),
    );
  });
  it("lists where each song is used: all for who plans, only the shared for the rest", async () => {
    const rows = async (u: number | null) =>
      (
        await w.as<{ meeting_id: string; song_id: string }>(
          u,
          `select meeting_id,song_id from public.setlist_songs('${org}',array['${onlyProgram}','${both}']::uuid[])`,
        )
      ).rows;
    expect(await rows(U.programResp)).toHaveLength(4);
    expect((await rows(U.soundResp)).map((r) => r.meeting_id)).toEqual([
      both,
      both,
    ]);
    for (const u of [U.foreignAdmin, U.foreignResp])
      expect(await rows(u)).toEqual([]);
    await expect(rows(null)).rejects.toThrow(/permission denied/);
  });
  it("stops counting a use once the song leaves the settled Setlist", async () => {
    // A published date is fixed: the triggers step aside to make it a past one.
    const past = (sql: string) =>
      w.db.exec(
        `set session_replication_role=replica;${sql};set session_replication_role=origin`,
      );
    await past(
      `update public.meetings set date=current_date-7 where id='${both}';
       update public.meeting_revisions set local_date=current_date-7 where id='${revision(both)}'`,
    );
    const lastPlayed = async (songId: string) =>
      (
        await w.as<{ song_id: string }>(
          U.programResp,
          `select song_id from public.song_last_played('${org}',array['${songId}']::uuid[])`,
        )
      ).rows.length;
    const settled = async (u: number | null) =>
      (
        await w.as<{ id: string }>(
          u,
          `select public.settled_setlists(array['${onlyProgram}','${both}']::uuid[]) id`,
        )
      ).rows.map((r) => r.id);
    const [gone, ...rest] = (await setlist(U.musicResp, both)).items!;
    // The programme that was published still carries it.
    const inProgram = await w.db.query(
      `select 1 from public.block_songs bs join public.meeting_blocks b on b.id=bs.block_id where b.revision_id='${revision(both)}' and bs.song_id='${gone.songId}'`,
    );
    expect(inProgram.rows).toHaveLength(1);
    expect(await lastPlayed(gone.songId)).toBe(1);
    expect(
      await saveItems(
        U.musicResp,
        both,
        rest.map((item) => ({ songId: item.songId, blockKey: item.blockKey })),
        (await setlist(U.musicResp, both)).version,
      ),
    ).toBe("ok");
    await rpc(U.musicResp, `share_repertoire('${both}')`);
    expect(await lastPlayed(gone.songId)).toBe(0);
    expect(await lastPlayed(rest[0].songId)).toBe(1);
    // Who may read the meeting learns only that its Setlist is the final list.
    expect(await settled(U.programResp)).toEqual([both]);
    for (const u of [U.foreignAdmin, U.foreignResp])
      expect(await settled(u)).toEqual([]);
    await expect(settled(null)).rejects.toThrow(/permission denied/);
    // A suspended account reads nothing, and a rehearsal is only its team's.
    expect(await settled(U.soundCollab)).toEqual([both]);
    await past(
      `update public.memberships set status='suspended' where org_id='${org}' and user_id='${id(U.soundCollab)}';
       update public.meetings set owner_team_id='${w.teams.music}' where id='${both}'`,
    );
    expect(await settled(U.soundCollab)).toEqual([]);
    expect(await settled(U.soundResp)).toEqual([]);
    expect(await settled(U.musicResp)).toEqual([both]);
  });
});
