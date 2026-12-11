import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E20 T7 (S6): revisión de Multimedia tras una corrección de letra. Avisa a los
// Responsables de Multimedia y a las personas de Multimedia asignadas a la reunión;
// «Revisé la letra» y «Actualicé en ProPresenter» (da por revisada); una nueva
// corrección vuelve a pendiente; la marca guarda autor y hora.
let w: World;
const song = id(310),
  future = id(301),
  past = id(300),
  rev0 = id(331),
  person = id(500),
  role = id(510),
  pos = id(520);
const MM_RESP = 14,
  MM_COLLAB = 15,
  ASSIGNED = U.other;
type Status = {
  songId: string;
  title: string;
  status: string;
  via: string | null;
  by: string | null;
  at: string | null;
}[];
beforeAll(async () => {
  w = await World.create(2);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(MM_RESP, null, [
    { team: w.teams.multimedia, level: "responsible" },
  ]);
  await w.save(MM_COLLAB, null, [
    { team: w.teams.multimedia, level: "collaborator" },
  ]);
  await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${future}','${org}','Futura ficticia',current_date+7,'10:00'),('${past}','${org}','Pasada ficticia',current_date-7,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev0}','${org}','${past}',1,'${id(1)}',now()-interval '7 days','Pasada ficticia',current_date-7,'10:00');
insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,closed_at,version) values('${past}','${org}','${rev0}','finished',now()-interval '7 days 2 hours',now()-interval '7 days',1);
insert into public.songs(id,org_id,title,lyrics) values('${song}','${org}','Canción ficticia','Letra vieja');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) select m,'${org}','${song}',0,'${id(320)}' from unnest(array['${past}','${future}']::uuid[]) m;
insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Mara','Ficticia');
update public.profiles set person_id='${person}',org_id='${org}' where user_id='${id(ASSIGNED)}';
insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${w.teams.multimedia}','Proyección');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${future}','${w.teams.multimedia}','${role}','required',1);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values('${org}','${future}','${pos}','${person}','confirmed');
`);
});
afterAll(async () => await w.db.close());

const correct = (t: string) =>
  w.as(
    U.musicResp,
    `select public.save_song_lyrics('${org}','${song}','${t}')`,
  );
const status = async (n: number, m = future) =>
  (await w.as<{ r: Status }>(n, `select public.lyrics_review_status('${m}') r`))
    .rows[0].r;
const mark = (n: number | null, via: string, m = future) =>
  w.as(n, `select public.mark_lyrics_reviewed('${m}','${song}','${via}')`);
const reviewNotices = async () =>
  (
    await w.db.query<{ user_id: string }>(
      `select user_id from public.assignment_notifications where kind='lyrics_review_pending'`,
    )
  ).rows.map((r) => r.user_id);

describe("revisión de letra de Multimedia", () => {
  it("una corrección deja pendiente y avisa a Responsables y a personas de Multimedia asignadas", async () => {
    await correct("Letra uno");
    expect((await status(MM_RESP))[0]).toMatchObject({
      songId: song,
      status: "pending",
      title: "Canción ficticia",
    });
    expect((await reviewNotices()).sort()).toEqual(
      [id(MM_RESP), id(ASSIGNED)].sort(),
    );
    expect(
      JSON.stringify(
        (
          await w.db.query(
            `select payload_json from public.assignment_notifications where kind='lyrics_review_pending'`,
          )
        ).rows,
      ),
    ).not.toContain("Letra uno");
  });
  it("la reunión terminada no queda pendiente", async () => {
    expect(await status(U.admin, past)).toEqual([]);
  });
  it("«Revisé la letra» guarda autor y hora", async () => {
    await mark(MM_COLLAB, "reviewed");
    const s = (await status(MM_RESP))[0];
    expect(s).toMatchObject({ status: "reviewed", via: "reviewed" });
    expect(s.by).toBeTruthy();
    expect(s.at).toBeTruthy();
  });
  it("una nueva corrección vuelve a pendiente y avisa de nuevo", async () => {
    expect((await reviewNotices()).length).toBe(2); // agrupado mientras no se lee
    await w.db.exec(
      `update public.assignment_notifications set read_at=now() where kind='lyrics_review_pending'`,
    );
    await correct("Letra dos");
    expect((await status(MM_RESP))[0]).toMatchObject({
      status: "pending",
      by: null,
    });
    expect((await reviewNotices()).length).toBe(4);
  });
  it("«Actualicé en ProPresenter» da por revisada; no existe «no requiere actualización»", async () => {
    await mark(MM_RESP, "propresenter");
    expect((await status(MM_RESP))[0]).toMatchObject({
      status: "reviewed",
      via: "propresenter",
    });
    await expect(mark(MM_RESP, "not_required")).rejects.toThrow(/Invalid/);
  });
  it("solo Multimedia (o Administración) marca; los demás no", async () => {
    for (const n of [U.soundCollab, U.musicResp, U.plain, null])
      await expect(mark(n, "reviewed")).rejects.toThrow(
        /Forbidden|permission denied/,
      );
    await expect(status(U.plain)).rejects.toThrow(/Forbidden/);
    await mark(U.admin, "reviewed");
  });

  it("muestra qué cambió y en cuántas reuniones más está pendiente", async () => {
    const other = id(302);
    await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${other}','${org}','Otra futura',current_date+14,'10:00');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values('${other}','${org}','${song}',0,'${id(321)}');`);
    await correct("Letra tres");
    const r = (
      await w.as<{
        r: {
          songId: string;
          previous: string;
          current: string;
          otherMeetings: number;
        }[];
      }>(MM_RESP, `select public.lyrics_review_changes('${future}') r`)
    ).rows[0].r;
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      songId: song,
      previous: "Letra dos",
      current: "Letra tres",
      otherMeetings: 1,
    });
    await expect(
      w.as(U.plain, `select public.lyrics_review_changes('${future}')`),
    ).rejects.toThrow(/Forbidden/);
  });
  it("otra organización y las reuniones cerradas quedan afuera", async () => {
    await w.db.exec(
      `insert into private.lyrics_reviews(meeting_id,song_id,org_id,status) values('${past}','${song}','${org}','pending')`,
    );
    await expect(
      w.as(U.foreignAdmin, `select public.lyrics_review_changes('${future}')`),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      w.as(
        U.foreignAdmin,
        `select public.mark_lyrics_reviewed_everywhere('${song}','reviewed')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(
      (
        await w.as<{ r: unknown[] }>(
          U.admin,
          `select public.lyrics_review_changes('${past}') r`,
        )
      ).rows[0].r,
    ).toEqual([]);
  });
  it("marcar «en todas» cubre las reuniones abiertas y respeta los permisos", async () => {
    const other = id(302);
    for (const n of [U.soundCollab, U.musicResp, U.plain, null])
      await expect(
        w.as(
          n,
          `select public.mark_lyrics_reviewed_everywhere('${song}','reviewed')`,
        ),
      ).rejects.toThrow(/Forbidden|permission denied/);
    await expect(
      w.as(
        MM_RESP,
        `select public.mark_lyrics_reviewed_everywhere('${song}','not_required')`,
      ),
    ).rejects.toThrow(/Invalid/);
    const n = (
      await w.as<{ n: number }>(
        MM_RESP,
        `select public.mark_lyrics_reviewed_everywhere('${song}','propresenter') n`,
      )
    ).rows[0].n;
    expect(n).toBe(2);
    for (const m of [future, other])
      expect((await status(MM_RESP, m))[0]).toMatchObject({
        status: "reviewed",
        via: "propresenter",
      });
    await expect(
      w.as(
        MM_RESP,
        `select public.mark_lyrics_reviewed_everywhere('${song}','reviewed')`,
      ),
    ).rejects.toThrow(/No pending review/);
    // The closed meeting was left alone by the bulk mark.
    expect(
      (
        await w.db.query<{ status: string }>(
          `select status from private.lyrics_reviews where meeting_id='${past}' and song_id='${song}'`,
        )
      ).rows[0].status,
    ).toBe("pending");
  });
});
