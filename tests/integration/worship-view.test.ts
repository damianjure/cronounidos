import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Alabanza (S9, S10) 🔒 · «Lectura acotada para la tarjeta cerrada y "Sigue"».
// La copia compartida del repertorio lleva la letra completa y el artista, así
// que En vivo y la tarjeta cerrada no la leen: leen esta función, que devuelve
// solo posición, título, si tiene letra, los enlaces y las voces como ids (más
// el nombre resuelto del responsable del día, que fue pedido). Nunca letra,
// artista, acordes ni otros nombres. Datos ficticios.
let w: World;
const meeting = id(300),
  rev = id(310),
  block = id(320),
  blockKey = id(321);
const oldMeeting = id(350),
  oldRev = id(351),
  oldBlock = id(352);
const emptyMeeting = id(360),
  emptyRev = id(361),
  emptyBlock = id(362);
const draftMeeting = id(370),
  draftRev = id(371),
  draftBlock = id(372);
const rehearsal = id(380),
  rehearsalRev = id(381),
  rehearsalBlock = id(382);
const leaderRole = id(700);
const leader = id(330),
  voiceB = id(331),
  voiceC = id(332),
  foreignVoice = id(334);
const songWithLyricsAndYoutube = id(340),
  songWithoutLyrics = id(341),
  songWithBothLinks = id(342);
const worship = id(500),
  plain = id(501);

type SongView = {
  position: number;
  title: string;
  hasLyrics: boolean;
  leadIds: string[];
  youtubeUrl?: string;
  spotifyUrl?: string;
};
type View = {
  date: string;
  hasBlock: boolean;
  blockId: string | null;
  blockTypeId: string | null;
  blockTitle: string | null;
  shared: { shared: boolean; version: number | null; sharedAt: string | null };
  source: "shared" | "block_songs" | null;
  leaderName: string | null;
  songs: SongView[];
};

const view = async (u: number | null, target: string = meeting) =>
  (await w.as<{ r: View }>(u, `select public.get_worship_view('${target}') r`))
    .rows[0].r;
const raw = async (u: number | null, target: string = meeting) =>
  (
    await w.as<{ r: unknown }>(
      u,
      `select public.get_worship_view('${target}') r`,
    )
  ).rows[0].r;

beforeAll(async () => {
  w = await World.create();
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.musicResp, "music", "responsible");
  await area(U.musicCollab, "music", "collaborator");
  await area(U.soundResp, "sound", "responsible");
  await w.db.exec(`
insert into public.people(id,org_id,first_name,last_name) values
  ('${leader}','${org}','Carla','Díaz'),('${voiceB}','${org}','Tomás','Benítez'),
  ('${voiceC}','${org}','Rocío','Alba'),('${foreignVoice}','${id(101)}','Ajena','Ficticia');
insert into public.roles(id,org_id,name) values('${leaderRole}','${org}','Líder de alabanza');
insert into public.songs(id,org_id,title,artist,lyrics,youtube_url,spotify_url) values
  ('${songWithLyricsAndYoutube}','${org}','Digno es el Cordero','Artista privado','Letra secreta uno','https://www.youtube.com/watch?v=unoFicticio',null),
  ('${songWithoutLyrics}','${org}','Sublime gracia','Otro artista privado',null,null,'https://open.spotify.com/track/2222222222222222222222'),
  ('${songWithBothLinks}','${org}','Rey de reyes',null,'Letra secreta tres','https://www.youtube.com/watch?v=tresFictici','https://open.spotify.com/track/3333333333333333333333');
insert into public.block_types(id,org_id,name,kind) values('${worship}','${org}','Alabanza','worship'),('${plain}','${org}','Predicación',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${meeting}','${org}','Domingo ficticio',current_date+6,'10:00'),
  ('${oldMeeting}','${org}','Domingo viejo',current_date+7,'10:00'),
  ('${emptyMeeting}','${org}','Domingo vacío',current_date+8,'10:00'),
  ('${draftMeeting}','${org}','Domingo en borrador',current_date+9,'10:00'),
  ('${rehearsal}','${org}','Ensayo de Música',current_date+10,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
  ('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '6 days','Domingo ficticio',current_date+6,'10:00'),
  ('${oldRev}','${org}','${oldMeeting}',1,'${id(U.admin)}',now()+interval '7 days','Domingo viejo',current_date+7,'10:00'),
  ('${emptyRev}','${org}','${emptyMeeting}',1,'${id(U.admin)}',now()+interval '8 days','Domingo vacío',current_date+8,'10:00'),
  ('${draftRev}','${org}','${draftMeeting}',1,'${id(U.admin)}',now()+interval '9 days','Domingo en borrador',current_date+9,'10:00'),
  ('${rehearsalRev}','${org}','${rehearsal}',1,'${id(U.admin)}',now()+interval '10 days','Ensayo de Música',current_date+10,'10:00');
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';
update public.meetings set draft_revision_id='${oldRev}' where id='${oldMeeting}';
update public.meetings set draft_revision_id='${emptyRev}' where id='${emptyMeeting}';
update public.meetings set draft_revision_id='${draftRev}' where id='${draftMeeting}';
update public.meetings set draft_revision_id='${rehearsalRev}', owner_team_id='${w.teams.music}' where id='${rehearsal}';
insert into public.meeting_blocks(id,org_id,revision_id,block_type_id,sort_order,name,duration_seconds,client_key) values
  ('${block}','${org}','${rev}','${worship}',0,'Adoración',1200,'${blockKey}'),
  ('${oldBlock}','${org}','${oldRev}','${worship}',0,'Alabanza vieja',1200,'${id(353)}'),
  ('${emptyBlock}','${org}','${emptyRev}','${worship}',0,'Alabanza vacía',1200,'${id(363)}'),
  ('${draftBlock}','${org}','${draftRev}','${worship}',0,'Alabanza sin compartir',1200,'${id(373)}'),
  ('${rehearsalBlock}','${org}','${rehearsalRev}','${worship}',0,'Alabanza del ensayo',1200,'${id(383)}');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values
  ('${meeting}','${org}','${songWithLyricsAndYoutube}',0,'${blockKey}'),
  ('${meeting}','${org}','${songWithoutLyrics}',1,'${blockKey}'),
  ('${meeting}','${org}','${songWithBothLinks}',2,'${blockKey}'),
  ('${draftMeeting}','${org}','${songWithLyricsAndYoutube}',0,'${id(373)}');
insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values
  ('${org}','${meeting}','${songWithLyricsAndYoutube}',0,'${voiceB}'),
  ('${org}','${meeting}','${songWithLyricsAndYoutube}',1,'${leader}'),
  ('${org}','${meeting}','${songWithBothLinks}',0,'${leader}'),
  ('${org}','${meeting}','${songWithBothLinks}',1,'${voiceB}'),
  ('${org}','${meeting}','${songWithBothLinks}',2,'${voiceC}');
update public.profiles set org_id='${org}', person_id='${voiceC}' where user_id='${id(U.other)}';
insert into public.assignments(org_id,meeting_id,block_id,person_id,role_id,status) values
  ('${org}','${meeting}','${block}','${leader}','${leaderRole}','confirmed');
-- La reunión vieja conserva sus canciones en block_songs (S1, S11).
insert into public.block_songs(org_id,block_id,song_id,sort_order,lead_person_id) values
  ('${org}','${oldBlock}','${songWithLyricsAndYoutube}',0,'${voiceB}'),
  ('${org}','${oldBlock}','${songWithoutLyrics}',1,null);`);
  // El OK de Música es el «Compartir» que ya existe (S5): solo la reunión nueva
  // y su prima en borrador tiene copia compartida.
  await w.as(U.musicResp, `select public.share_repertoire('${meeting}')`);
  // Publicada: sin publicar, solo la lee quien planifica o carga.
  await w.db.exec(`
insert into public.block_songs(org_id,block_id,song_id,sort_order,lead_person_id) values('${org}','${block}','${songWithoutLyrics}',9,'${leader}');
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',draft_revision_id=null,status='published' where id='${meeting}';`);
});

afterAll(async () => await w.db.close());

describe("lectura acotada: lo que ve la tarjeta cerrada y «Sigue»", () => {
  it("un miembro de Música en la audiencia lee el día, su responsable y las canciones en orden", async () => {
    const r = await view(U.musicResp);
    expect(r.hasBlock).toBe(true);
    expect(r.blockId).toBe(block);
    expect(r.blockTypeId).toBe(worship);
    // El título es el que se editó, no el del tipo: se reconoce por el tipo.
    expect(r.blockTitle).toBe("Adoración");
    expect(r.date).toBe(
      (await w.db.query<{ d: string }>(`select (current_date+6)::text d`))
        .rows[0].d,
    );
    expect(r.shared.shared).toBe(true);
    expect(r.shared.version).toBe(1);
    expect(typeof r.shared.sharedAt).toBe("string");
    expect(r.source).toBe("shared");
    expect(r.leaderName).toBe("Carla Díaz");
    expect(r.songs.map((s) => [s.position, s.title])).toEqual([
      [0, "Digno es el Cordero"],
      [1, "Sublime gracia"],
      [2, "Rey de reyes"],
    ]);
  });

  it("cada canción dice si tiene letra, sin devolver la letra", async () => {
    const [withLyrics, withoutLyrics, both] = (await view(U.musicResp)).songs;
    expect(withLyrics.hasLyrics).toBe(true);
    expect(withoutLyrics.hasLyrics).toBe(false);
    expect(both.hasLyrics).toBe(true);
  });

  it("los enlaces van solo cuando existen", async () => {
    const [withYoutube, withSpotify, both] = (await view(U.musicResp)).songs;
    expect(withYoutube).toMatchObject({
      youtubeUrl: "https://www.youtube.com/watch?v=unoFicticio",
    });
    expect(Object.keys(withYoutube)).not.toContain("spotifyUrl");
    expect(withSpotify).toMatchObject({
      spotifyUrl: "https://open.spotify.com/track/2222222222222222222222",
    });
    expect(Object.keys(withSpotify)).not.toContain("youtubeUrl");
    expect(both).toMatchObject({
      youtubeUrl: "https://www.youtube.com/watch?v=tresFictici",
      spotifyUrl: "https://open.spotify.com/track/3333333333333333333333",
    });
  });

  it("las voces viajan como ids, en orden y topadas en tres", async () => {
    const [first, withoutVoice, three] = (await view(U.musicResp)).songs;
    expect(first.leadIds).toEqual([voiceB, leader]);
    expect(withoutVoice.leadIds).toEqual([]);
    expect(three.leadIds).toEqual([leader, voiceB, voiceC]);
  });

  it("nunca devuelve letra, artista, acordes ni otros nombres", async () => {
    const payload = await raw(U.musicResp);
    const text = JSON.stringify(payload);
    for (const hidden of [
      "Letra secreta uno",
      "Letra secreta tres",
      "Artista privado",
      "Otro artista privado",
      "Tomás Benítez",
      "Tomás",
      "Rocío",
    ])
      expect(text).not.toContain(hidden);
    for (const song of (await view(U.musicResp)).songs) {
      expect(Object.keys(song).sort()).toEqual(
        [
          "blockId",
          "hasLyrics",
          "leadIds",
          "position",
          "title",
          ...("youtubeUrl" in song ? ["youtubeUrl"] : []),
          ...("spotifyUrl" in song ? ["spotifyUrl"] : []),
        ].sort(),
      );
      expect(Object.keys(song)).not.toContain("lyrics");
      expect(Object.keys(song)).not.toContain("artist");
      expect(Object.keys(song)).not.toContain("chords");
    }
  });

  it("el mismo día se lee igual desde la audiencia de la reunión", async () => {
    const r = await view(U.other);
    expect(r.songs.map((s) => s.title)).toEqual([
      "Digno es el Cordero",
      "Sublime gracia",
      "Rey de reyes",
    ]);
    // Las voces son ids: quien no puede ver a las personas igual las recibe.
    expect(r.songs[0].leadIds).toEqual([voiceB, leader]);
  });
});

describe("quién puede leerla", () => {
  it("alguien de otra iglesia no la lee", async () => {
    await expect(view(U.foreignAdmin)).rejects.toThrow(/Forbidden/);
    await expect(view(U.foreignResp)).rejects.toThrow(/Forbidden/);
  });

  it("un ensayo de otro equipo se rechaza", async () => {
    // Pastor es miembro pero no es del equipo dueño del ensayo ni está asignado.
    await expect(view(U.pastor, rehearsal)).rejects.toThrow(/Forbidden/);
    // El equipo dueño sí lo lee.
    expect((await view(U.musicResp, rehearsal)).blockTitle).toBe(
      "Alabanza del ensayo",
    );
  });

  it("el anónimo no ejecuta la función", async () => {
    const grants = (
      await w.db.query<{ f: boolean }>(
        `select has_function_privilege('anon','public.get_worship_view(uuid)','execute') f`,
      )
    ).rows[0];
    expect(grants.f).toBe(false);
    await expect(view(null)).rejects.toThrow(/permission denied/);
  });

  it("una reunión que no existe responde Forbidden, no vacío", async () => {
    await expect(view(U.musicResp, id(999))).rejects.toThrow(/Forbidden/);
  });
});

describe("reuniones nuevas y viejas", () => {
  it("sin repertorio compartido y sin canciones devuelve lista vacía, no error", async () => {
    const r = await view(U.musicResp, emptyMeeting);
    expect(r.songs).toEqual([]);
    expect(r.hasBlock).toBe(true);
    expect(r.source).toBeNull();
    expect(r.shared).toEqual({ shared: false, version: null, sharedAt: null });
  });

  it("el líder que Música marca en el equipo del día es el responsable de la tarjeta (S4, S10)", async () => {
    // S10: el nombre que se ve cerrado junto al título lo marca Música al elegir
    // el equipo del día, no el responsable de la actividad del programa.
    const marked = id(331);
    await w.db.exec(
      `insert into public.meeting_worship_team(org_id,meeting_id,person_id,position,leads)
       values('${org}','${emptyMeeting}','${marked}',0,true)`,
    );
    const r = await view(U.musicResp, emptyMeeting);
    expect(r.leaderName).toBe("Tomás Benítez");
    await w.db.exec(
      `delete from public.meeting_worship_team where meeting_id='${emptyMeeting}'`,
    );
  });

  it("antes del OK la lista es un borrador y el programa no la ve (S5)", async () => {
    const r = await view(U.musicResp, draftMeeting);
    expect(r.songs).toEqual([]);
    expect(r.source).toBeNull();
    expect(r.shared.shared).toBe(false);
    expect(r.leaderName).toBeNull();
  });

  it("las reuniones viejas siguen leyendo block_songs, como hoy (S1, S11)", async () => {
    const r = await view(U.musicResp, oldMeeting);
    expect(r.source).toBe("block_songs");
    expect(r.shared.shared).toBe(false);
    expect(r.songs).toEqual([
      {
        position: 0,
        title: "Digno es el Cordero",
        hasLyrics: true,
        leadIds: [voiceB],
        youtubeUrl: "https://www.youtube.com/watch?v=unoFicticio",
      },
      {
        position: 1,
        title: "Sublime gracia",
        hasLyrics: false,
        leadIds: [],
        spotifyUrl: "https://open.spotify.com/track/2222222222222222222222",
      },
    ]);
  });

  it("con copia compartida manda el repertorio y no se mezcla con block_songs", async () => {
    // La reunión nueva también tiene block_songs: la copia compartida gana.
    const r = await view(U.musicResp);
    expect(r.source).toBe("shared");
    expect(r.songs.map((s) => s.title)).toEqual([
      "Digno es el Cordero",
      "Sublime gracia",
      "Rey de reyes",
    ]);
    expect(r.songs[1].leadIds).toEqual([]);
  });
});
