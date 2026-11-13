import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E20 T6 (S5): corregir una letra se refleja en los repertorios de reuniones
// futuras o en curso; la terminada conserva la letra vieja; los demás campos no
// cambian; hay historial de la versión anterior y, en el vivo, aviso a Multimedia,
// Sonido y Sonido Stream.
let w: World;
const song = id(310),
  past = id(300),
  future = id(301),
  live = id(302),
  rev = id(330),
  rev0 = id(331);
const STREAM = 14,
  MM = 15;
const OLD = "Letra vieja ficticia",
  NEW = "Letra corregida ficticia";
beforeAll(async () => {
  w = await World.create(2);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: w.teams.sound, level: "collaborator" },
  ]);
  await w.save(STREAM, null, [
    { team: w.teams.sound_stream, level: "collaborator" },
  ]);
  await w.save(MM, null, [{ team: w.teams.multimedia, level: "collaborator" }]);
  await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time,status) values
('${past}','${org}','Pasada ficticia',current_date-7,'10:00','draft'),('${future}','${org}','Futura ficticia',current_date+7,'10:00','draft'),('${live}','${org}','En curso ficticia',current_date,'10:00','draft');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${live}',1,'${id(1)}',now(),'En curso ficticia',current_date,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev0}','${org}','${past}',1,'${id(1)}',now()-interval '7 days','Pasada ficticia',current_date-7,'10:00');
insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,closed_at,version) values('${live}','${org}','${rev}','running',now(),null,1),('${past}','${org}','${rev0}','finished',now()-interval '7 days 2 hours',now()-interval '7 days',1);
insert into public.songs(id,org_id,title,artist,lyrics) values('${song}','${org}','Canción ficticia','Autor Ficticio','${OLD}');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key,musical_key) select m,'${org}','${song}',0,'${id(320)}','D' from unnest(array['${past}','${future}','${live}']::uuid[]) m;
insert into public.repertoire_shared(meeting_id,org_id,version,items) select m,'${org}',1,jsonb_build_array(jsonb_build_object('songId','${song}','title','Canción ficticia','lyrics','${OLD}','key','D','position',0)) from unnest(array['${past}','${future}','${live}']::uuid[]) m;
`);
});
afterAll(async () => await w.db.close());

const save = (n: number | null, lyrics: string) =>
  w.as(n, `select public.save_song_lyrics('${org}','${song}','${lyrics}')`);
const rep = async (m: string) =>
  (
    await w.as<{
      r: { items: { lyrics: string; title: string; key: string }[] };
    }>(U.admin, `select public.get_repertoire('${m}') r`)
  ).rows[0].r;
const shared = async (m: string) =>
  (
    await w.db.query<{
      items: { lyrics: string; key: string; title: string }[];
      version: number;
    }>(
      `select items,version from public.repertoire_shared where meeting_id='${m}'`,
    )
  ).rows[0];

describe("corrección de letra", () => {
  it("solo Música escribe la letra", async () => {
    for (const n of [U.soundCollab, U.plain, null])
      await expect(save(n, NEW)).rejects.toThrow(/Forbidden|permission denied/);
    await expect(save(U.musicResp, "")).rejects.toThrow(/Invalid/);
  });
  it("se refleja en futuras y en curso, y la terminada conserva la vieja", async () => {
    await save(U.musicResp, NEW);
    expect((await rep(future)).items[0].lyrics).toBe(NEW);
    expect((await rep(live)).items[0].lyrics).toBe(NEW);
    expect((await rep(past)).items[0].lyrics).toBe(OLD);
    expect((await shared(future)).items[0].lyrics).toBe(NEW);
    expect((await shared(live)).items[0].lyrics).toBe(NEW);
    expect((await shared(past)).items[0].lyrics).toBe(OLD);
  });
  it("no cambia los demás campos ni la versión compartida", async () => {
    const s = await shared(future);
    expect(s.version).toBe(1);
    expect(s.items[0]).toMatchObject({ title: "Canción ficticia", key: "D" });
    expect((await rep(future)).items[0]).toMatchObject({
      title: "Canción ficticia",
      key: "D",
    });
  });
  it("guarda la versión anterior en el historial con autor", async () => {
    const h = await w.db.query<{
      previous_lyrics: string;
      new_lyrics: string;
      changed_by: string;
    }>(
      `select previous_lyrics,new_lyrics,changed_by from private.song_lyrics_history where song_id='${song}'`,
    );
    expect(h.rows).toHaveLength(1);
    expect(h.rows[0]).toMatchObject({
      previous_lyrics: OLD,
      new_lyrics: NEW,
      changed_by: id(U.musicResp),
    });
  });
  it("en el vivo avisa a Multimedia, Sonido y Sonido Stream, sin la letra", async () => {
    const n = await w.db.query<{
      user_id: string;
      meeting_id: string;
      payload_json: unknown;
    }>(
      `select user_id,meeting_id,payload_json from public.assignment_notifications where kind='lyrics_updated'`,
    );
    expect(n.rows.map((r) => r.user_id).sort()).toEqual(
      [id(U.soundCollab), id(STREAM), id(MM)].sort(),
    );
    expect(n.rows.every((r) => r.meeting_id === live)).toBe(true);
    expect(JSON.stringify(n.rows)).not.toContain("corregida");
    expect(JSON.stringify(n.rows)).toContain("Canción ficticia");
  });
  it("repetir la misma letra no duplica historial ni avisos", async () => {
    await save(U.musicResp, NEW);
    expect(
      (await w.db.query(`select 1 from private.song_lyrics_history`)).rows,
    ).toHaveLength(1);
    expect(
      (
        await w.db.query(
          `select 1 from public.assignment_notifications where kind='lyrics_updated'`,
        )
      ).rows,
    ).toHaveLength(3);
  });
  it("la señal «Letra actualizada» del vivo lista las canciones corregidas desde el inicio", async () => {
    const r = await w.as<{ r: { songId: string; title: string }[] }>(
      U.admin,
      `select public.live_lyrics_updates('${live}') r`,
    );
    expect(r.rows[0].r.map((x) => x.songId)).toEqual([song]);
    const none = await w.as<{ r: unknown[] }>(
      U.admin,
      `select public.live_lyrics_updates('${future}') r`,
    );
    expect(none.rows[0].r).toEqual([]);
    await expect(
      w.as(U.plain, `select public.live_lyrics_updates('${live}')`),
    ).rejects.toThrow(/Forbidden/);
  });
});
