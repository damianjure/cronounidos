import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { P, U, e18World, id, meeting, org } from "../helpers/e18-world";

// «Grupos y especiales» (owner, 29/12/2026, step 8): the Responsable of Música
// and the Coordinador load the song, and who sings too, with an account. The song
// may wait for its lyrics. Fictitious data.
let x: Awaited<ReturnType<typeof e18World>>;
const choir = id(810),
  special = id(811),
  worship = id(812);
type Block = {
  blockKey: string;
  name: string;
  canLoad: boolean;
  songs: { id: string; title: string; lyrics: string; version: string }[];
};
const view = async (u: number | null) =>
  (
    await x.w.as<{ r: { watches: boolean; locked: boolean; blocks: Block[] } }>(
      u,
      `select public.get_group_songs('${meeting}') r`,
    )
  ).rows[0].r;
const add = (u: number | null, block: string, title: string, lyrics = "") =>
  x.outcome(
    u,
    `select public.add_material_note('${meeting}','${block}','${title}','${lyrics}')`,
  );
/** Saves what this person was looking at: by default, the song as it is now. */
const change = async (
  u: number | null,
  note: string,
  title: string,
  lyrics = "",
  seen?: string,
) =>
  x.outcome(
    u,
    `select public.update_material_note('${note}','${title}','${lyrics}','${seen ?? (await versionOf(note))}')`,
  );
const versionOf = async (note: string) =>
  (await view(U.admin)).blocks
    .flatMap((b) => b.songs)
    .find((s) => s.id === note)!.version;
const noteOf = async (block: string) =>
  (await view(U.admin)).blocks.find((b) => b.blockKey === block)!.songs[0];
const loadable = async (u: number) =>
  (await view(u)).blocks.filter((b) => b.canLoad).map((b) => b.name);
const NOBODY = [
  U.programCollab,
  U.musicCollab,
  U.soundResp,
  U.soundCollab,
  U.pastor,
];

beforeAll(async () => {
  x = await e18World();
  await x.w.db.exec(`
insert into public.block_types(id,org_id,name,kind) values('${id(500)}','${org}','Alabanza del día','worship');
insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.pastor)}') on conflict do nothing;
alter table public.meeting_blocks disable trigger user;
insert into public.meeting_blocks(id,org_id,revision_id,client_key,name,kind,visibility,duration_seconds,sort_order,block_type_id) values
  ('${id(820)}','${org}','${id(701)}','${choir}','Coro','activity','public',600,1,null),
  ('${id(821)}','${org}','${id(701)}','${special}','Especial','activity','public',600,2,null),
  ('${id(822)}','${org}','${id(701)}','${worship}','Alabanza','activity','public',600,3,'${id(500)}');
alter table public.meeting_blocks enable trigger user;
insert into public.roles(id,org_id,name) values('${id(830)}','${org}','Canta');
insert into public.roles(id,org_id,team_id,name) values('${id(831)}','${org}','${x.teams.sound}','Operador ficticio');
insert into public.assignments(id,org_id,meeting_id,block_id,role_id,person_id,status) values
  ('${id(850)}','${org}','${meeting}','${id(820)}','${id(830)}','${P.plain}','confirmed'),
  ('${id(851)}','${org}','${meeting}','${id(821)}','${id(830)}','${P.noAccount}','pending'),
  ('${id(852)}','${org}','${meeting}','${id(821)}','${id(831)}','${P.soundCollab}','confirmed');`);
}, 60_000);
beforeEach(async () => {
  await x.w.db.exec("delete from public.material_notes");
});
afterAll(async () => await x.w.db.close());

describe("groups and special numbers", () => {
  it("are loaded by who sings, with an account, and always by Música and the Coordinador", async () => {
    expect(await loadable(U.plain)).toEqual(["Coro"]);
    expect(await add(U.plain, choir, "Himno")).toBe("ALLOWED");
    for (const u of [U.musicResp, U.programResp]) {
      expect(await loadable(u)).toEqual(["Coro", "Especial"]);
      expect(await add(u, choir, "Otro")).toBe("ALLOWED");
    }
    for (const u of [...NOBODY, U.foreignAdmin, U.foreignResp])
      expect(await add(u, choir, "Otro")).toBe("Forbidden");
    expect(await add(null, choir, "Otro")).toMatch(/permission denied/);
  });
  it("are not of who operates there: the singer without an account does not block anybody", async () => {
    // «Especial»: the singer has no account and somebody of Sonido, with one, operates.
    expect(await add(U.soundCollab, special, "Otro")).toBe("Forbidden");
    expect(await view(U.soundCollab)).toMatchObject({ blocks: [] });
    expect(await add(U.programResp, special, "Solo")).toBe("ALLOWED");
    expect(await add(U.musicResp, special, "Dúo", "Letra")).toBe("ALLOWED");
    expect(await add(U.plain, special, "Otro")).toBe("Forbidden");
  });
  it("are refused, and not overwritten, when somebody changed them meanwhile", async () => {
    await add(U.programResp, special, "Solo");
    const seen = await noteOf(special);
    expect(
      await change(U.musicResp, seen.id, "Solo", "Letra larga", seen.version),
    ).toBe("ALLOWED");
    expect(
      await change(U.programResp, seen.id, "Solo bis", "", seen.version),
    ).toBe("Material version conflict");
    expect(await change(U.programResp, seen.id, "Solo bis", "", "")).toBe(
      "Material version conflict",
    );
    expect(await noteOf(special)).toMatchObject({
      title: "Solo",
      lyrics: "Letra larga",
    });
  });
  it("show nothing of a meeting the singer cannot read yet", async () => {
    const set = (sql: string) =>
      x.w.db.exec(`update public.meetings set ${sql} where id='${meeting}'`);
    await set(
      `status='draft',published_revision_id=null,draft_revision_id='${id(701)}'`,
    );
    try {
      expect(await view(U.plain)).toMatchObject({ blocks: [] });
      expect(await add(U.plain, choir, "Himno")).toBe("Forbidden");
      expect(await loadable(U.programResp)).toEqual(["Coro", "Especial"]);
    } finally {
      await set(
        `status='published',published_revision_id='${id(701)}',draft_revision_id=null`,
      );
    }
    expect(await loadable(U.plain)).toEqual(["Coro"]);
    // Published, with a later draft: the singer keeps reading what was published.
    await x.w.db.exec(`
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
  values('${id(702)}','${org}','${meeting}',2,'${id(U.admin)}',now()+interval '14 days','Domingo 1',current_date+14,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,client_key,name,kind,visibility,duration_seconds,sort_order)
  values('${id(829)}','${org}','${id(702)}','${choir}','Coro sorpresa','activity','public',300,1);`);
    try {
      expect(await loadable(U.plain)).toEqual(["Coro"]);
      expect(await loadable(U.programResp)).toEqual(["Coro sorpresa"]);
    } finally {
      await x.w.db.exec(
        `delete from public.meeting_blocks where id='${id(829)}';delete from public.meeting_revisions where id='${id(702)}'`,
      );
    }
  });
  it("miss their lyrics for both until either one loads them", async () => {
    await add(U.programResp, special, "Solo");
    const { id: note } = await noteOf(special);
    const missing = async (u: number) =>
      (await view(u)).blocks.flatMap((b) => b.songs.filter((s) => !s.lyrics))
        .length;
    expect([await missing(U.musicResp), await missing(U.programResp)]).toEqual([
      1, 1,
    ]);
    for (const u of [U.plain, ...NOBODY, U.foreignAdmin])
      expect(await change(u, note, "Solo", "Letra")).toBe("Forbidden");
    expect(await change(null, note, "Solo", "Letra")).toMatch(
      /permission denied/,
    );
    expect(await change(U.musicResp, note, "Solo", "Letra")).toBe("ALLOWED");
    expect([await missing(U.musicResp), await missing(U.programResp)]).toEqual([
      0, 0,
    ]);
  });
  it("are always open to Admin, and never to who has nothing to do there", async () => {
    expect(await loadable(U.admin)).toEqual(["Coro", "Especial"]);
    expect(await add(U.admin, choir, "Himno")).toBe("ALLOWED");
    for (const u of NOBODY)
      expect(await view(u)).toMatchObject({ watches: false, blocks: [] });
    for (const u of [U.foreignAdmin, U.foreignResp])
      await expect(view(u)).rejects.toThrow("Forbidden");
    await expect(view(null)).rejects.toThrow(/permission denied/);
  });
  it("reach Material without breaking the reader that expects a text", async () => {
    await add(U.admin, choir, "Himno");
    const material = async () =>
      (
        await x.w.as<{
          r: { blocks: { state: string; notes: { lyrics: string }[] }[] };
        }>(U.admin, `select public.get_material('${meeting}') r`)
      ).rows[0].r.blocks[0];
    expect((await material()).notes[0].lyrics).toBe("");
    // Loading the lyrics tells Multimedia again.
    await x.w.db.exec(
      "update public.material_state set state='prepared',prepared_at=now()",
    );
    await change(U.admin, (await noteOf(choir)).id, "Himno", "Letra");
    expect(await material()).toMatchObject({
      state: "new",
      notes: [{ lyrics: "Letra" }],
    });
  });
  it("want a title, and stop once the meeting is live", async () => {
    expect(await add(U.admin, choir, " ")).toBe("Invalid note");
    await add(U.admin, choir, "Himno");
    const { id: note } = await noteOf(choir);
    expect(await change(U.admin, note, " ")).toBe("Invalid note");
    await x.w.db.exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,version,started_at) values('${meeting}','${org}','${id(701)}','running',1,now())`,
    );
    expect(await add(U.admin, choir, "Tarde")).toBe("Live started");
    expect(await change(U.admin, note, "Tarde")).toBe("Live started");
  });
});
