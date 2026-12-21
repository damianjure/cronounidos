import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  block2Key,
  blockKey,
  createWorld,
  foreignMeeting,
  id,
  meeting,
  multimedia,
  music,
  org,
  rev,
} from "./helpers/music-fixture";

// Etapa E · Producción marks an activity; Multimedia reads only the link of the
// message slides of the PUBLISHED revision: never the title, the preacher or
// any other column, and nothing is copied.
const draftMeeting = id(302),
  draftRev = id(311),
  draftBlock = id(324),
  draftKey = id(325),
  rev2 = id(312),
  block2Draft = id(326),
  msgA = id(330),
  msgB = id(331),
  msgC = id(332),
  msgNone = id(333);
const bothAreas = (u: number, teams: string) =>
  as(
    db,
    U.admin,
    `select public.save_member_access('${org}','${id(u)}','${id(u + 1000)}',null,'${teams}'::jsonb)`,
  );
const SLIDES_A = "https://www.canva.com/design/AAA/view";
const SLIDES_B = "https://www.canva.com/design/BBB/view";
const SLIDES_C = "https://www.canva.com/design/CCC/view";
const SECRET_TITLE = "Titulo secreto del mensaje";

let db: Db;
const mark = (u: number | null, shared = true, bk = block2Key, m = meeting) =>
  as(
    db,
    u,
    `select public.set_message_slides_shared('${m}','${bk}',${shared})`,
  );
const slides = async (u: number | null, m = meeting) =>
  (await as(db, u, `select public.get_message_slides('${m}') as s`)).rows[0]
    .s as { blockKey: string; name: string; position: number; url: string }[];
const marks = async (u: number | null) =>
  (
    await as(
      db,
      u,
      `select public.list_message_slides_marks('${meeting}') as s`,
    )
  ).rows[0].s as string[] | null;
const material = async () =>
  (await as(db, U.mmResp, `select public.get_material('${meeting}') as m`))
    .rows[0].m;
// A published revision is immutable (and rightly so): the fixture edits its
// messages bypassing the freeze triggers, as a superuser would.
const fixture = (sql: string) =>
  db.exec(
    `set session_replication_role=replica;${sql};set session_replication_role=origin`,
  );
const reset = async () => {
  await db.exec("delete from public.message_slides_shares");
  await fixture(
    `delete from public.block_messages where block_id='${id(322)}';
     insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${id(322)}','${msgA}',0)`,
  );
};

beforeAll(async () => {
  db = await createWorld();
  await db.exec(`insert into public.messages(id,org_id,title,slides_url) values
    ('${msgA}','${org}','${SECRET_TITLE}','${SLIDES_A}'),
    ('${msgB}','${org}','Otro','${SLIDES_B}'),
    ('${msgC}','${org}','Tercero','${SLIDES_C}'),
    ('${msgNone}','${org}','Sin diapositivas',null);
   insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${id(322)}','${msgA}',0);
   update public.meeting_revisions set published_at=now() where id='${rev}';
   update public.meetings set status='published',published_revision_id='${rev}' where id='${meeting}';
   insert into public.meetings(id,org_id,title,date,start_local_time) values('${draftMeeting}','${org}','Solo borrador',current_date+4,'10:00');
   insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${draftRev}','${org}','${draftMeeting}',1,'${id(U.admin)}',now()+interval '4 days','Solo borrador',current_date+4,'10:00');
   insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${draftBlock}','${org}','${draftRev}',0,'Prédica',600,'${draftKey}');
   insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${draftBlock}','${msgA}',0)`);
});
afterAll(async () => await db.close());

describe("marking", () => {
  it("is allowed only to who receives the Producción area", async () => {
    await mark(U.admin);
    expect(await marks(U.admin)).toEqual([block2Key]);
    await mark(U.admin, false);
    for (const u of [
      U.mmResp,
      U.mmCollab,
      U.musicResp,
      U.soundResp,
      U.plain,
      U.pastor,
      U.foreignResp,
      null,
    ])
      await expect(mark(u)).rejects.toThrow();
    await expect(mark(U.mmResp)).rejects.toThrow(/Forbidden/);
    expect(await marks(U.admin)).toEqual([]);
  });
  it("keeps the guards of add_block_link: foreign meeting, unknown block, closed meeting", async () => {
    await expect(
      mark(U.admin, true, block2Key, foreignMeeting),
    ).rejects.toThrow(/Forbidden/);
    await expect(mark(U.admin, true, id(399))).rejects.toThrow(/Invalid block/);
    await db.exec(
      `update public.meetings set status='cancelled' where id='${draftMeeting}'`,
    );
    await expect(mark(U.admin, true, draftKey, draftMeeting)).rejects.toThrow(
      /Closed meeting/,
    );
    await db.exec(
      `update public.meetings set status='draft' where id='${draftMeeting}'`,
    );
  });
  it("tells the editor who may mark: keys for Producción, null for another member", async () => {
    await mark(U.admin);
    expect(await marks(U.admin)).toEqual([block2Key]);
    expect(await marks(U.mmResp)).toBeNull();
    expect(await marks(U.plain)).toBeNull();
    await expect(marks(U.foreignResp)).rejects.toThrow(/Forbidden/);
    await expect(marks(null)).rejects.toThrow();
    await reset();
  });
});

describe("reading", () => {
  it("gives Multimedia the link, name and position and nothing else", async () => {
    await mark(U.admin);
    const rows = await slides(U.mmResp);
    expect(rows).toEqual([
      { blockKey: block2Key, name: "Prédica", position: 1, url: SLIDES_A },
    ]);
    expect(Object.keys(rows[0]).sort()).toEqual([
      "blockKey",
      "name",
      "position",
      "url",
    ]);
    expect(JSON.stringify(rows)).not.toContain(SECRET_TITLE);
    expect(JSON.stringify(rows)).not.toContain(msgA);
    expect(await slides(U.mmCollab)).toHaveLength(1);
    expect(await slides(U.admin)).toHaveLength(1);
    await reset();
  });
  it("gives an empty list to «Solo ve» and another team, Forbidden to a non-member", async () => {
    await mark(U.admin);
    for (const u of [U.musicViewer, U.soundResp, U.assigned, U.plain, U.pastor])
      expect(await slides(u)).toEqual([]);
    await expect(slides(U.foreignResp)).rejects.toThrow(/Forbidden/);
    await expect(slides(null)).rejects.toThrow();
    await reset();
  });
  it("is not for Música alone, but reaches who writes in both Música and Multimedia", async () => {
    await mark(U.admin);
    expect(await slides(U.musicResp)).toEqual([]);
    expect(await slides(U.musicCollab)).toEqual([]);
    await bothAreas(
      U.plain,
      JSON.stringify([
        { team: music, level: "collaborator" },
        { team: multimedia, level: "collaborator" },
      ]),
    );
    expect(await slides(U.plain)).toHaveLength(1);
    await bothAreas(U.plain, "[]");
    expect(await slides(U.plain)).toEqual([]);
    await reset();
  });
  it("lists nothing for a block without mark or whose message has no link", async () => {
    expect(await slides(U.mmResp)).toEqual([]);
    await mark(U.admin, true, blockKey);
    expect(await slides(U.mmResp)).toEqual([]);
    await fixture(
      `update public.block_messages set message_id='${msgNone}' where block_id='${id(322)}'`,
    );
    await mark(U.admin);
    expect(await slides(U.mmResp)).toEqual([]);
    await reset();
  });
  it("lists nothing while the meeting only has a draft", async () => {
    await mark(U.admin, true, draftKey, draftMeeting);
    expect(await slides(U.mmResp, draftMeeting)).toEqual([]);
    await db.exec(
      "delete from public.message_slides_shares where meeting_id is not null",
    );
  });
  it("does not leak a message swapped only in the draft", async () => {
    await db.exec(
      `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev2}','${org}','${meeting}',2,'${id(U.admin)}',now()+interval '3 days','Celebración',current_date+3,'10:00');
       insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${block2Draft}','${org}','${rev2}',1,'Prédica nueva',1800,'${block2Key}');
       insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${block2Draft}','${msgB}',0)`,
    );
    await mark(U.admin);
    expect(await slides(U.mmResp)).toEqual([
      { blockKey: block2Key, name: "Prédica", position: 1, url: SLIDES_A },
    ]);
    await db.exec(
      `delete from public.block_messages where block_id='${block2Draft}';delete from public.meeting_blocks where id='${block2Draft}';delete from public.meeting_revisions where id='${rev2}'`,
    );
    await reset();
  });
  it("returns each distinct link of an activity with several messages", async () => {
    await fixture(
      `insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${id(322)}','${msgB}',1),('${org}','${id(322)}','${msgC}',2),('${org}','${id(322)}','${msgB}',3)`,
    );
    await mark(U.admin);
    expect((await slides(U.mmResp)).map((r) => r.url)).toEqual([
      SLIDES_A,
      SLIDES_B,
      SLIDES_C,
    ]);
    await reset();
  });
  it("stops showing it when unmarked and follows a corrected link", async () => {
    await mark(U.admin);
    expect(await slides(U.mmResp)).toHaveLength(1);
    await db.exec(
      `update public.messages set slides_url='${SLIDES_C}' where id='${msgA}'`,
    );
    expect((await slides(U.mmResp))[0].url).toBe(SLIDES_C);
    await db.exec(
      `update public.messages set slides_url='${SLIDES_A}' where id='${msgA}'`,
    );
    await mark(U.admin, false);
    expect(await slides(U.mmResp)).toEqual([]);
    expect(await marks(U.admin)).toEqual([]);
  });
});

describe("a team's private rehearsal", () => {
  it("keeps its slides from Multimedia and from marking by others outside its audience", async () => {
    await mark(U.admin);
    const own = (team: string | null) =>
      db.exec(
        `update public.meetings set owner_team_id=${team ? `'${team}'` : "null"} where id='${meeting}'`,
      );
    await own(music);
    await expect(slides(U.mmResp)).rejects.toThrow(/Forbidden/);
    await expect(marks(U.mmResp)).rejects.toThrow(/Forbidden/);
    await expect(mark(U.mmResp)).rejects.toThrow(/Forbidden/);
    expect(await slides(U.admin)).toHaveLength(1);
    // The Responsable of Programa marks every ordinary meeting, not this one.
    const program = id(240);
    await db.exec(
      `insert into public.teams(id,org_id,name,area_key) values('${program}','${org}','Programa','program') on conflict do nothing`,
    );
    const key = (
      await db.query<{ id: string }>(
        `select id from public.teams where org_id='${org}' and area_key='program'`,
      )
    ).rows[0].id;
    await bothAreas(
      U.streamCollab,
      JSON.stringify([{ team: key, level: "responsible" }]),
    );
    await expect(slides(U.streamCollab)).rejects.toThrow(/Forbidden/);
    await expect(marks(U.streamCollab)).rejects.toThrow(/Forbidden/);
    await expect(mark(U.streamCollab)).rejects.toThrow(/Forbidden/);
    await own(null);
    await mark(U.streamCollab);
    expect(await slides(U.streamCollab)).toHaveLength(1);
    await bothAreas(U.streamCollab, "[]");
    await own(multimedia);
    expect(await slides(U.mmResp)).toHaveLength(1);
    await own(null);
    expect(await slides(U.mmResp)).toHaveLength(1);
    await reset();
  });
});

describe("accounts that lost their place", () => {
  it("refuses suspended and pending accounts that still hold the Multimedia role", async () => {
    await mark(U.admin);
    for (const status of ["suspended", "pending"]) {
      await db.exec(
        `update public.memberships set status='${status}' where user_id='${id(U.mmResp)}'`,
      );
      await expect(slides(U.mmResp)).rejects.toThrow(/Forbidden/);
      await expect(marks(U.mmResp)).rejects.toThrow(/Forbidden/);
      await expect(mark(U.mmResp)).rejects.toThrow(/Forbidden/);
    }
    await db.exec(
      `update public.memberships set status='approved' where user_id='${id(U.mmResp)}'`,
    );
    await reset();
  });
  it("cannot have an inactive Multimedia team: the base refuses it", async () => {
    await expect(
      db.exec(`update public.teams set active=false where id='${multimedia}'`),
    ).rejects.toThrow(/Base team is locked/);
  });
});

describe("what stays closed", () => {
  it("denies direct access to the table to everyone", async () => {
    await mark(U.admin);
    for (const u of [U.admin, U.mmResp, null]) {
      await expect(
        as(db, u, "select * from public.message_slides_shares"),
      ).rejects.toThrow(/permission denied/);
      await expect(
        as(
          db,
          u,
          `insert into public.message_slides_shares(org_id,meeting_id,block_key) values('${org}','${meeting}','${blockKey}')`,
        ),
      ).rejects.toThrow(/permission denied/);
    }
    await reset();
  });
  it("leaves get_material exactly as it was", async () => {
    const before = await material();
    await mark(U.admin);
    expect(await material()).toEqual(before);
    await reset();
  });
});
