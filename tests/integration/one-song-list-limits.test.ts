import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { agendaSongs } from "@/lib/agenda/songs";
import { U, World, id, org } from "../helpers/access-world";

// One list of songs per meeting (owner, 29/12/2026, step 8): what joining the
// programme must NOT do. The songs of a draft stay with who loads, a stale save
// removes nothing, a removed song stays removed, and Multimedia is told.
// The meetings exist before the migration. Fictitious data.
const FIRST = "20270218135700";
const MM = 14;
let w: World;
const N = {
  draft: 0,
  published: 1,
  edited: 2,
  twice: 3,
  sharedDraft: 4,
  removed: 5,
  advance: 6,
  legacy: 7,
  voices: 8,
  unsaved: 9,
};
const M = (n: number) => id(300 + n);
const R = (n: number) => id(1300 + n);
const B = (n: number, k: number) => id(2000 + n * 10 + k);
const K = (n: number, k: number) => id(4000 + n * 10 + k);
const S = (n: number) => id(7000 + n);
const token = "a".repeat(64);

type Song = { songId: string; title: string; blockKey: string };
type Block = {
  blockKey: string;
  state: string;
  contentVersion: string;
  songs: { title: string }[];
};
const rpc = async <T>(u: number | null, call: string) =>
  (await w.as<{ r: T }>(u, `select public.${call} r`)).rows[0].r;
const attempt = (u: number | null, call: string) =>
  rpc(u, call).then(
    () => "ok",
    (e: Error) => e.message,
  );
const titles = (list: { title: string }[] = []) => list.map((s) => s.title);
const setlist = (u: number, n: number) =>
  rpc<{ version: number; items: Song[]; shared?: { items: Song[] } | null }>(
    u,
    `get_repertoire('${M(n)}')`,
  );
const material = async (n: number) =>
  (await rpc<{ blocks: Block[] }>(MM, `get_material('${M(n)}')`)).blocks;
const materialSongs = async (n: number) =>
  (await material(n)).flatMap((b) => titles(b.songs));
const save = (n: number, list: [song: number, block: number][], v: number) =>
  attempt(
    U.musicResp,
    `save_repertoire('${M(n)}','${JSON.stringify(
      list.map(([s, k]) => ({ songId: S(s), blockKey: K(n, k) })),
    )}'::jsonb,null,${v})`,
  );
const share = (n: number) =>
  attempt(U.musicResp, `share_repertoire('${M(n)}')`);
const version = async (n: number) => (await setlist(U.musicResp, n)).version;
/** Each activity in /ver and the public page, as who has a team reads it. */
async function ver(n: number) {
  const rows = await rpc<Parameters<typeof agendaSongs>[0][]>(
    U.programResp,
    `get_program_songs('${R(n)}')`,
  );
  const out: string[][] = [];
  for (const k of [1, 2]) {
    const own = await w.as<{ id: string; title: string }>(
      U.programResp,
      `select s.id,s.title from public.block_songs bs join public.songs s on s.id=bs.song_id where bs.block_id='${B(n, k)}' order by bs.sort_order`,
    );
    out.push(
      titles(
        agendaSongs(
          rows.find((r) => r?.blockKey === K(n, k)),
          own.rows,
        ).songs,
      ),
    );
  }
  return out;
}
/** What the projection program reads of the only meeting left that day. */
async function screen(n: number) {
  await w.db.exec(
    `update public.meetings set status=(case when id='${M(n)}' then 'published' else 'cancelled' end)::public.editorial_status where published_revision_id is not null`,
  );
  try {
    const { rows } = await w.db.query<{
      r: {
        meeting: { title: string; blocks: { songs: { title: string }[] }[] };
      };
    }>(`select public.external_screen('${token}') r`);
    expect(rows[0].r.meeting.title).toBe(`Reunión ${n}`);
    return rows[0].r.meeting.blocks.map((b) => titles(b.songs));
  } finally {
    await w.db.exec(
      `update public.meetings set status='published' where published_revision_id is not null`,
    );
  }
}

/** The Coordinador adds a song to an activity of the draft, as before step 8. */
async function editProgram(n: number, block: number, song: number) {
  const s = await rpc<{
    version: number;
    metadata: object;
    blocks: { songIds: string[] }[];
  }>(U.programResp, `get_editor_snapshot('${M(n)}')`);
  s.blocks[block].songIds.push(S(song));
  await rpc(
    U.programResp,
    `save_editor_snapshot('${M(n)}',${s.version},'${JSON.stringify(s.metadata)}'::jsonb,'${JSON.stringify(s.blocks)}'::jsonb)`,
  );
}

beforeAll(async () => {
  w = await World.create(1, FIRST);
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.programResp, "program", "responsible");
  await area(U.musicResp, "music", "responsible");
  await area(U.musicCollab, "music", "collaborator");
  await area(U.soundResp, "sound", "responsible");
  await area(U.soundCollab, "sound", "collaborator");
  await w.save(U.pastor, "consulta", []);
  await area(MM, "multimedia", "collaborator");
  const placed: [meeting: number, block: number, song: number][] = [
    [N.draft, 1, 1],
    [N.draft, 1, 6],
    [N.published, 1, 1],
    [N.published, 1, 2],
    [N.edited, 1, 1],
    [N.twice, 1, 1],
    [N.twice, 2, 1],
    [N.twice, 2, 2],
    [N.removed, 1, 1],
    [N.removed, 2, 2],
    [N.advance, 1, 1],
    [N.legacy, 1, 1],
    [N.legacy, 1, 6],
    [N.legacy, 2, 2],
    [N.voices, 1, 1],
    [N.voices, 1, 2],
    [N.unsaved, 1, 1],
  ];
  await w.db.exec(`
insert into private.external_screen_keys(org_id,token_hash) values('${org}',encode(sha256(convert_to('${token}','utf8')),'hex'));
insert into public.block_types(id,org_id,name,kind) values('${id(500)}','${org}','Alabanza del día','worship');
insert into public.songs(id,org_id,title,lyrics) values ${[1, 2, 3, 4, 5, 6].map((n) => `('${S(n)}','${org}','C${n}',${n === 6 ? "null" : `'Letra ${n}'`})`).join(",")};
${Object.values(N)
  .map(
    (n) => `
insert into public.meetings(id,org_id,title,date,start_local_time) values('${M(n)}','${org}','Reunión ${n}',current_date+${10 + n},'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
  values('${R(n)}','${org}','${M(n)}',1,'${id(U.admin)}',now()+interval '${10 + n} days','Reunión ${n}',current_date+${10 + n},'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,client_key,name,kind,visibility,duration_seconds,sort_order,block_type_id) values
  ('${B(n, 1)}','${org}','${R(n)}','${K(n, 1)}','Alabanza','activity','public',600,1,'${id(500)}'),('${B(n, 2)}','${org}','${R(n)}','${K(n, 2)}','Ofrenda','activity','public',600,2,null);
update public.meetings set draft_revision_id='${R(n)}' where id='${M(n)}';`,
  )
  .join("")}
insert into public.block_songs(org_id,block_id,song_id,sort_order) values ${placed.map(([n, k, s], i) => `('${org}','${B(n, k)}','${S(s)}',${i})`).join(",")};
${Object.values(N)
  .filter((n) => n !== N.draft && n !== N.sharedDraft)
  .map(
    (n) =>
      `update public.meeting_revisions set published_at=now() where id='${R(n)}';update public.meetings set published_revision_id='${R(n)}',draft_revision_id=null,status='published' where id='${M(n)}';`,
  )
  .join("")}`);
  // Published with C1; a later draft of the programme adds C3.
  await editProgram(N.edited, 0, 3);
  // Shared before the migration with C1 only: C2 lives in the programme.
  expect(await save(N.legacy, [[1, 1]], 0)).toBe("ok");
  expect(await share(N.legacy)).toBe("ok");
  // Saved but not shared: C2 lives in the programme.
  expect(await save(N.voices, [[1, 1]], 0)).toBe("ok");
  await w.applyFrom(FIRST);
}, 60_000);
afterAll(async () => await w.db.close());

describe("the songs of a draft programme", () => {
  it("are read by who loads, and by nobody else until they are published", async () => {
    expect(titles((await setlist(U.musicResp, N.draft)).items)).toEqual([
      "C1",
      "C6",
    ]);
    expect(titles((await setlist(U.musicResp, N.edited)).items)).toEqual([
      "C1",
      "C3",
    ]);
    for (const u of [U.soundResp, U.soundCollab, MM]) {
      expect(titles((await setlist(u, N.draft)).items), `${u}`).toEqual([]);
      expect(titles((await setlist(u, N.edited)).items), `${u}`).toEqual([
        "C1",
      ]);
    }
    expect(await materialSongs(N.draft)).toEqual([]);
    expect(await materialSongs(N.edited)).toEqual(["C1"]);
    expect(await ver(N.edited)).toEqual([["C1"], []]);
    expect(JSON.stringify(await screen(N.edited))).not.toContain("C3");
  });
  it("do not reveal the meeting through the usage of the songs", async () => {
    const used = async (u: number, n: number) =>
      (
        await w.as<{ published: boolean; song_id: string }>(
          u,
          `select published,song_id from public.setlist_songs('${org}',array['${M(n)}']::uuid[])`,
        )
      ).rows;
    expect(await save(N.sharedDraft, [[4, 1]], 0)).toBe("ok");
    expect(await share(N.sharedDraft)).toBe("ok");
    for (const n of [N.draft, N.sharedDraft])
      for (const u of [U.soundResp, U.soundCollab, U.plain, MM])
        expect(await used(u, n), `${u} ${n}`).toEqual([]);
    expect(await used(U.programResp, N.sharedDraft)).toEqual([
      { published: false, song_id: S(4) },
    ]);
    expect(await used(U.programResp, N.edited)).toEqual(
      expect.arrayContaining([
        { published: true, song_id: S(1) },
        { published: false, song_id: S(3) },
      ]),
    );
  });
  it("are not shared by an advance repertoire, only its own songs are", async () => {
    // The programme of the draft of that day has C3 besides the published C1.
    expect(
      await attempt(
        U.musicResp,
        `save_advance_repertoire('${org}','date',current_date+${10 + N.edited},null,'[{"songId":"${S(5)}"}]'::jsonb,null)`,
      ),
    ).toBe("ok");
    const { rows } = await w.db.query<{ items: Song[] }>(
      `select items from public.repertoire_shared where meeting_id='${M(N.edited)}'`,
    );
    expect(rows.map((r) => titles(r.items))).toEqual([["C5"]]);
    expect(JSON.stringify(await screen(N.edited))).toContain("C5");
    expect(JSON.stringify(await screen(N.edited))).not.toContain("C3");
    expect(JSON.stringify(await ver(N.edited))).not.toContain("C3");
  });
});

describe("the day's reading of a meeting never published", () => {
  const view = (u: number, n: number) =>
    rpc<{ date: string; songs: Song[]; blockTitle: string | null }>(
      u,
      `get_worship_view('${M(n)}')`,
    );
  it("is only for who plans or loads; the rest get the empty answer", async () => {
    for (const n of [N.draft, N.sharedDraft]) {
      for (const u of [U.programResp, U.musicResp, U.musicCollab, U.admin])
        expect(await view(u, n), `${u}`).toMatchObject({
          blockTitle: "Alabanza",
          date: expect.stringMatching(/^\d{4}-/),
        });
      for (const u of [U.plain, U.pastor, U.soundResp, U.soundCollab, MM])
        expect(await view(u, n), `${u}`).toEqual({
          date: "",
          hasBlock: false,
          blockId: null,
          blockTypeId: id(500),
          blockTitle: null,
          shared: { shared: false, version: null, sharedAt: null },
          source: null,
          programSongs: true,
          leaderName: null,
          songs: [],
        });
      await expect(view(U.foreignAdmin, n)).rejects.toThrow(/Forbidden/);
    }
    expect(titles((await view(U.musicResp, N.draft)).songs)).toEqual([
      "C1",
      "C6",
    ]);
    // Published: as always, and the later draft says nothing.
    expect(titles((await view(U.plain, N.published)).songs)).toEqual([
      "C1",
      "C2",
    ]);
    expect(JSON.stringify(await view(U.plain, N.edited))).not.toContain("C3");
  });
});

describe("saving over the programme's songs", () => {
  it("refuses a screen that never saw them, or saw others", async () => {
    const conflict = "Repertoire version conflict";
    expect(await save(N.advance, [[5, 1]], 0)).toBe(conflict);
    expect(await save(N.advance, [[5, 1]], 1)).toBe(conflict);
    const seen = await version(N.advance);
    await editProgram(N.advance, 1, 6);
    expect(await save(N.advance, [[1, 1]], seen)).toBe(conflict);
    expect(titles((await setlist(U.musicResp, N.advance)).items)).toEqual([
      "C1",
      "C6",
    ]);
    expect(await save(N.advance, [[1, 1]], await version(N.advance))).toBe(
      "ok",
    );
    // From there on, the usual count.
    expect(await version(N.advance)).toBe(1);
    expect(titles((await setlist(U.musicResp, N.advance)).items)).toEqual([
      "C1",
    ]);
  });
  it("leaves as they were the meetings shared before, until Música saves", async () => {
    expect(await ver(N.legacy)).toEqual([["C1"], ["C2"]]);
    expect(
      await rpc(U.soundResp, `get_worship_view('${M(N.legacy)}')`),
    ).toMatchObject({ programSongs: true });
  });
  it("refuses it too when somebody only chose voices or shared meanwhile", async () => {
    const conflict = "Repertoire version conflict";
    const saves = async (n: number) =>
      (
        await w.db.query(
          `select 1 from private.music_change_events where kind='repertoire_saved' and meeting_id='${M(n)}'`,
        )
      ).rows.length;
    const logged = await saves(N.voices);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(8000)}','${org}','Ana','Ficticia')`,
    );
    expect(
      await attempt(
        U.musicResp,
        `save_song_lead_voices('${M(N.voices)}','${S(1)}',array['${id(8000)}']::uuid[])`,
      ),
    ).toBe("ok");
    // The screen opened before the migration: version 1, only C1.
    expect(await save(N.voices, [[1, 1]], 1)).toBe(conflict);
    expect(titles((await setlist(U.musicResp, N.voices)).items)).toEqual([
      "C1",
      "C2",
    ]);
    expect(await version(N.voices)).toBe(2);
    // Nobody saved the list: the history of Música does not say so.
    expect(await saves(N.voices)).toBe(logged);
    // More voices change no version: the open screen is still good.
    await rpc(
      U.musicResp,
      `save_song_lead_voices('${M(N.voices)}','${S(2)}',array['${id(8000)}']::uuid[])`,
    );
    expect(await save(N.voices, [[1, 1]], 2)).toBe("ok");
    expect(await saves(N.voices)).toBe(logged + 1);

    // Shared by somebody else: saved once before, and never saved.
    for (const [n, seen] of [
      [N.legacy, 1],
      [N.unsaved, 0],
    ]) {
      expect(await share(n)).toBe("ok");
      expect(await version(n)).toBe(seen + 1);
      expect(await save(n, [], seen)).toBe(conflict);
      expect(await saves(n)).toBe(seen);
    }
  });
  it("does not bring a removed song back in any activity", async () => {
    expect(await ver(N.removed)).toEqual([["C1"], ["C2"]]);
    expect(await save(N.removed, [[1, 1]], await version(N.removed))).toBe(
      "ok",
    );
    expect(await share(N.removed)).toBe("ok");
    expect(await ver(N.removed)).toEqual([["C1"], []]);
    expect(await screen(N.removed)).toEqual([["C1"], []]);
    const view = await rpc<{ programSongs: boolean; songs: Song[] }>(
      U.soundResp,
      `get_worship_view('${M(N.removed)}')`,
    );
    expect(view).toMatchObject({ programSongs: false });
    expect(titles(view.songs)).toEqual(["C1"]);
    // Moved to the activity whose own songs were replaced: only the new one.
    await save(N.removed, [[4, 2]], await version(N.removed));
    await share(N.removed);
    expect(await ver(N.removed)).toEqual([[], ["C4"]]);
  });
});

describe("Material", () => {
  it("lets Multimedia prepare the programme's songs, and tells it when Música saves them", async () => {
    const notices = async () =>
      (
        await w.db.query(
          `select 1 from public.assignment_notifications where meeting_id='${M(N.published)}' and kind='material_new' and user_id='${id(MM)}'`,
        )
      ).rows.length;
    const mark = async () => {
      const [block] = await material(N.published);
      return attempt(
        MM,
        `mark_material_prepared('${M(N.published)}','${block.blockKey}','${block.contentVersion}')`,
      );
    };
    expect(await notices()).toBe(0);
    const list = [
      [1, 1],
      [2, 1],
    ] as [number, number][];
    expect(await save(N.published, list, await version(N.published))).toBe(
      "ok",
    );
    expect(await notices()).toBe(1);
    expect((await material(N.published))[0].state).toBe("new");
    expect(await mark()).toBe("ok");
    expect((await material(N.published))[0].state).toBe("prepared");
    // Nothing changed: it stays prepared and nobody is told again.
    expect(await save(N.published, list, await version(N.published))).toBe(
      "ok",
    );
    expect(await notices()).toBe(1);
  });
  it("can be prepared before Música saves, and only where there are songs", async () => {
    const [block, empty] = [K(N.twice, 1), K(N.draft, 1)];
    const version = (await material(N.twice)).find(
      (b) => b.blockKey === block,
    )!.contentVersion;
    expect(
      await attempt(
        MM,
        `mark_material_prepared('${M(N.twice)}','${block}','${version}')`,
      ),
    ).toBe("ok");
    expect(
      await attempt(
        MM,
        `mark_material_prepared('${M(N.draft)}','${empty}','${version}')`,
      ),
    ).toBe("No material");
    // Adopting the same songs does not undo what Multimedia prepared.
    const { items, version: seen } = await setlist(U.musicResp, N.twice);
    expect(
      await save(
        N.twice,
        items.map((i) => [
          Number(i.songId.slice(-2)),
          i.blockKey === K(N.twice, 1) ? 1 : 2,
        ]),
        seen,
      ),
    ).toBe("ok");
    expect(
      (await material(N.twice)).find((b) => b.blockKey === block)?.state,
    ).toBe("prepared");
  });
});

describe("a song the programme plays in two activities", () => {
  it("is in both, before and after Música saves and shares", async () => {
    // Not shared yet: who only serves does not even learn which song it is.
    const unshared = await setlist(U.pastor, N.twice);
    expect(unshared).toMatchObject({ scope: "shared", shared: null });
    expect(unshared).not.toHaveProperty("repeats");
    const both = [["C1"], ["C1", "C2"]];
    const sorted = async () => (await ver(N.twice)).map((l) => [...l].sort());
    expect(await sorted()).toEqual(both);
    expect(await share(N.twice)).toBe("ok");
    expect(await sorted()).toEqual(both);
    const view = await rpc<{
      songs: { title: string; blockId: string; alsoBlockIds?: string[] }[];
    }>(U.soundResp, `get_worship_view('${M(N.twice)}')`);
    const song = view.songs.find((s) => s.title === "C1")!;
    expect([song.blockId, ...(song.alsoBlockIds ?? [])].sort()).toEqual([
      B(N.twice, 1),
      B(N.twice, 2),
    ]);
    for (const u of [U.soundResp, U.programResp])
      expect(await setlist(u, N.twice)).toMatchObject({
        repeats: expect.arrayContaining([
          { songId: S(1), blockKey: K(N.twice, 1), alsoIn: K(N.twice, 2) },
        ]),
      });
  });
});

describe("the lyrics", () => {
  const legacySong = S(2);
  it("remind and ask for a review of the programme's songs too, never of a draft's", async () => {
    // C2 of the legacy meeting is only in its published programme.
    await w.db.exec(
      `update public.songs set lyrics='Letra nueva' where id='${legacySong}'`,
    );
    const pending = async (n: number) =>
      (
        await rpc<{ songId: string }[]>(
          U.admin,
          `lyrics_review_status('${M(n)}')`,
        )
      ).map((r) => r.songId);
    expect(await pending(N.legacy)).toEqual([legacySong]);
    await w.db.exec(
      `update public.songs set lyrics='Letra nueva' where id='${S(1)}'`,
    );
    expect(await pending(N.draft)).toEqual([]);
    expect(
      await attempt(
        U.admin,
        `mark_lyrics_reviewed_everywhere('${legacySong}','reviewed')`,
      ),
    ).toBe("ok");

    // Published without lyrics in the programme; the draft's says nothing.
    await w.db.exec(
      `select private.dispatch_lyrics_reminders(((m.date+m.start_local_time) at time zone m.timezone)-interval '1 hour') from public.meetings m where m.id in ('${M(N.legacy)}','${M(N.draft)}')`,
    );
    const { rows } = await w.db.query<{ meeting_id: string; missing: number }>(
      `select meeting_id,(payload_json->>'lyricsMissing')::int missing from public.assignment_notifications where kind='lyrics_missing_reminder' and user_id='${id(U.musicResp)}' and meeting_id in ('${M(N.legacy)}','${M(N.draft)}')`,
    );
    expect(rows).toEqual([{ meeting_id: M(N.legacy), missing: 1 }]);
  });
});
