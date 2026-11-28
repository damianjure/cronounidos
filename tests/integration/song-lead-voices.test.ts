import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Alabanza (S3) 🔒 · «Voces principales: de una a tres por canción». Hoy es una
// sola (block_songs.lead_person_id) y esa lectura no cambia: las voces nuevas
// viven en una tabla aditiva por reunión y canción, se guardan como ids de
// persona y el nombre se resuelve con los permisos de siempre —quien no puede
// ver a la persona recibe el id sin nombre y sin error—. Datos ficticios.
let w: World;
const meeting = id(300),
  rev = id(310),
  block = id(320),
  blockKey = id(321);
const leadA = id(330),
  leadB = id(331),
  leadC = id(332),
  leadD = id(333),
  foreignLead = id(334);
const song1 = id(340),
  song2 = id(341),
  song3 = id(342),
  song4 = id(343);
const worship = id(500);

type Voices = {
  songId: string;
  leads: { personId: string; name: string | null }[];
}[];
type Snap = {
  version: number;
  revisionId: string;
  metadata: Record<string, unknown>;
  blocks: { id: string; blockTypeId: string | null; clientKey: string }[];
};
const sql = (value: string) => `'${value.replaceAll("'", "''")}'`;

const voices = async (u: number | null): Promise<Voices> =>
  (
    await w.as<{ r: Voices }>(
      u,
      `select public.get_song_lead_voices('${meeting}') r`,
    )
  ).rows[0].r;
const saveVoices = (u: number | null, song: string, people: string[] | null) =>
  w.as(
    u,
    `select public.save_song_lead_voices('${meeting}','${song}',${people === null ? "null" : `array[${people.map((p) => `'${p}'`).join(",")}]::uuid[]`}) r`,
  );
const ids = async (song: string) =>
  (await voices(U.musicResp))
    .find((v) => v.songId === song)
    ?.leads.map((l) => l.personId) ?? [];
const stored = async () =>
  (
    await w.db.query<{
      meeting_id: string;
      song_id: string;
      position: number;
      person_id: string;
    }>(
      `select meeting_id, song_id, position, person_id from public.meeting_song_leads where meeting_id='${meeting}' order by song_id, position`,
    )
  ).rows;
const snapshot = async (u: number): Promise<Snap> =>
  (
    await w.as<{ r: Snap }>(
      u,
      `select public.get_editor_snapshot('${meeting}') r`,
    )
  ).rows[0].r;
const saveRevision = async (u: number, s: Snap): Promise<Snap> =>
  (
    await w.as<{ r: Snap }>(
      u,
      `select public.save_editor_snapshot('${meeting}',${s.version},${sql(JSON.stringify(s.metadata))}::jsonb,${sql(JSON.stringify(s.blocks))}::jsonb) r`,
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
  ('${leadA}','${org}','Carla','Díaz'),('${leadB}','${org}','Tomás','Benítez'),
  ('${leadC}','${org}','Rocío','Alba'),('${leadD}','${org}','Nadia','Paz'),
  ('${foreignLead}','${id(101)}','Ajena','Ficticia');
insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${w.teams.music}','${leadA}');
insert into public.songs(id,org_id,title,artist) values
  ('${song1}','${org}','Canción uno','Artista'),('${song2}','${org}','Canción dos',null),
  ('${song3}','${org}','Canción tres',null),('${song4}','${org}','Fuera del repertorio',null);
insert into public.block_types(id,org_id,name,kind) values('${worship}','${org}','Alabanza','worship');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo ficticio',current_date+6,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '6 days','Domingo ficticio',current_date+6,'10:00');
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';
insert into public.meeting_blocks(id,org_id,revision_id,block_type_id,sort_order,name,duration_seconds,client_key) values('${block}','${org}','${rev}','${worship}',0,'Alabanza',1200,'${blockKey}');
insert into public.block_songs(org_id,block_id,song_id,sort_order,lead_person_id) values('${org}','${block}','${song1}',0,'${leadA}');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values
  ('${meeting}','${org}','${song1}',0,'${blockKey}'),('${meeting}','${org}','${song2}',1,'${blockKey}'),
  ('${meeting}','${org}','${song3}',2,'${blockKey}');
update public.profiles set org_id='${org}', person_id='${leadD}' where user_id='${id(U.other)}';
insert into public.assignments(org_id,meeting_id,block_id,person_id,status) values('${org}','${meeting}','${block}','${leadD}','confirmed');`);
});
afterAll(async () => await w.db.close());

describe("lo de siempre: una sola voz por canción", () => {
  it("block_songs.lead_person_id y el mapa songLeads del editor siguen igual", async () => {
    const row = await w.as<{ p: string | null }>(
      U.admin,
      `select lead_person_id p from public.block_songs where block_id='${block}' and song_id='${song1}'`,
    );
    expect(row.rows).toEqual([{ p: leadA }]);
    const s = await snapshot(U.admin);
    expect((s.blocks[0] as unknown as { songLeads: object }).songLeads).toEqual(
      {
        [song1]: leadA,
      },
    );
  });

  it("la migración no toca la columna vieja: sigue aceptando una voz y null", async () => {
    const columns = (
      await w.db.query<{ is_nullable: string }>(
        `select is_nullable from information_schema.columns where table_name='block_songs' and column_name='lead_person_id'`,
      )
    ).rows;
    expect(columns).toEqual([{ is_nullable: "YES" }]);
    await w.db.exec(
      `insert into public.block_songs(org_id,block_id,song_id,sort_order,lead_person_id) values('${org}','${block}','${song2}',1,'${leadB}'),('${org}','${block}','${song3}',2,null)`,
    );
    expect(
      (
        await w.db.query<{ p: string | null }>(
          `select lead_person_id p from public.block_songs where block_id='${block}' and song_id='${song2}'`,
        )
      ).rows,
    ).toEqual([{ p: leadB }]);
  });
});

describe("guardar de una a tres voces", () => {
  it("Música Responsable, Colabora y Admin guardan hasta tres en orden", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.admin]) {
      await saveVoices(u, song1, [leadC, leadA, leadB]);
      expect(await ids(song1)).toEqual([leadC, leadA, leadB]);
    }
    expect((await stored()).filter((r) => r.song_id === song1)).toEqual([
      { meeting_id: meeting, song_id: song1, position: 0, person_id: leadC },
      { meeting_id: meeting, song_id: song1, position: 1, person_id: leadA },
      { meeting_id: meeting, song_id: song1, position: 2, person_id: leadB },
    ]);
  });

  it("la cuarta se rechaza y no toca lo guardado", async () => {
    await saveVoices(U.musicResp, song1, [leadA, leadB, leadC]);
    await expect(
      saveVoices(U.musicResp, song1, [leadA, leadB, leadC, leadD]),
    ).rejects.toThrow(/Invalid lead voices/);
    expect(await ids(song1)).toEqual([leadA, leadB, leadC]);
    // La base también lo impide: la posición 3 no existe.
    await expect(
      w.db.exec(
        `insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values('${org}','${meeting}','${song1}',3,'${leadD}')`,
      ),
    ).rejects.toThrow(/meeting_song_leads_position_check|violates check/i);
  });

  it("reemplaza el conjunto: repetir una persona, un nulo o alguien de otra iglesia se rechaza", async () => {
    await saveVoices(U.musicResp, song1, [leadB]);
    for (const bad of [
      () => saveVoices(U.musicResp, song1, [leadB, leadB]),
      () => saveVoices(U.musicResp, song1, [leadB, leadC, leadC]),
      () => saveVoices(U.musicResp, song1, [leadB, foreignLead]),
      () => saveVoices(U.musicResp, song1, null),
    ])
      await expect(bad()).rejects.toThrow(/Invalid (lead voices|person)/);
    expect(await ids(song1)).toEqual([leadB]);
    // Un nulo dentro de la lista tampoco entra.
    await expect(
      w.as(
        U.musicResp,
        `select public.save_song_lead_voices('${meeting}','${song1}',array['${leadC}',null]::uuid[])`,
      ),
    ).rejects.toThrow(/Invalid lead voices/);
    expect(await ids(song1)).toEqual([leadB]);
  });

  it("la lista vacía deja la canción sin voces y el conjunto se reemplaza entero", async () => {
    await saveVoices(U.musicResp, song1, [leadA, leadB, leadC]);
    await saveVoices(U.musicResp, song1, [leadD]);
    expect(await ids(song1)).toEqual([leadD]);
    await saveVoices(U.musicResp, song1, []);
    expect(await voices(U.musicResp)).toEqual(
      expect.not.arrayContaining([expect.objectContaining({ songId: song1 })]),
    );
    expect((await stored()).filter((r) => r.song_id === song1)).toEqual([]);
  });

  it("solo Música escribe: Sonido, un miembro sin área y el anónimo no pueden", async () => {
    await saveVoices(U.musicResp, song2, [leadA]);
    for (const u of [U.soundResp, U.plain, U.viewer, U.pastor])
      await expect(saveVoices(u, song2, [leadB])).rejects.toThrow(/Forbidden/);
    await expect(saveVoices(null, song2, [leadB])).rejects.toThrow(
      /permission denied/,
    );
    expect(await ids(song2)).toEqual([leadA]);
  });

  it("una canción fuera del repertorio o de otra iglesia se rechaza", async () => {
    await expect(saveVoices(U.musicResp, song4, [leadA])).rejects.toThrow(
      /Invalid song/,
    );
    await expect(saveVoices(U.musicResp, id(999), [leadA])).rejects.toThrow(
      /Invalid song/,
    );
    expect((await stored()).filter((r) => r.song_id === song4)).toEqual([]);
  });

  it("guardar el repertorio no borra las voces", async () => {
    await saveVoices(U.musicResp, song2, [leadA, leadB]);
    const key = (
      await w.db.query<{ k: string }>(
        `select b.client_key k from public.meeting_blocks b join public.meeting_revisions r on r.id=b.revision_id where r.meeting_id='${meeting}' order by r.revision desc, b.sort_order limit 1`,
      )
    ).rows[0].k;
    const items = [song1, song2, song3].map((songId, position) => ({
      songId,
      blockKey: key,
      ...(position === 0 ? { key: "D" } : {}),
    }));
    await w.as(
      U.musicResp,
      `select public.save_repertoire('${meeting}','${JSON.stringify(items)}'::jsonb,null,
        coalesce((public.get_repertoire('${meeting}')->>'version')::integer,0))`,
    );
    expect(await ids(song2)).toEqual([leadA, leadB]);
  });
});

describe("leer las voces", () => {
  it("devuelve los ids en orden y el nombre solo a quien puede ver a la persona", async () => {
    await saveVoices(U.musicResp, song1, [leadB, leadA]);
    const only = (all: Voices) => all.find((v) => v.songId === song1);
    // Responsable de Música ve a Carla (compañera del equipo de Música) y no a
    // Tomás (sin equipo); igual recibe los dos ids, en orden.
    expect(only(await voices(U.musicResp))).toEqual({
      songId: song1,
      leads: [
        { personId: leadB, name: null },
        { personId: leadA, name: "Carla Díaz" },
      ],
    });
    // Administración ve los dos nombres.
    expect(only(await voices(U.admin))?.leads.map((l) => l.name)).toEqual([
      "Tomás Benítez",
      "Carla Díaz",
    ]);
    // Alguien de la audiencia que no ve a esas personas recibe los ids sin
    // nombre y sin error (es su propia ficha, y nadie más).
    expect(only(await voices(U.other))).toEqual({
      songId: song1,
      leads: [
        { personId: leadB, name: null },
        { personId: leadA, name: null },
      ],
    });
  });

  it("quien no es de la audiencia de la reunión no lee las voces", async () => {
    expect(await voices(U.plain)).toEqual([]);
    expect(await voices(U.soundResp)).toEqual([]);
    expect(await voices(U.foreignAdmin)).toEqual([]);
    expect(
      (await w.as(U.plain, `select person_id from public.meeting_song_leads`))
        .rows,
    ).toEqual([]);
  });
});

describe("sin acceso para el anónimo", () => {
  it("no lee la tabla y no ejecuta ninguna función nueva", async () => {
    await expect(
      w.as(null, `select person_id from public.meeting_song_leads`),
    ).rejects.toThrow(/permission denied/);
    await expect(voices(null)).rejects.toThrow(/permission denied/);
    await expect(saveVoices(null, song1, [leadA])).rejects.toThrow(
      /permission denied/,
    );
    const grants = (
      await w.db.query<{ t: boolean; g: boolean; s: boolean; p: boolean }>(
        `select has_table_privilege('anon','public.meeting_song_leads','select') t,
                has_function_privilege('anon','public.get_song_lead_voices(uuid)','execute') g,
                has_function_privilege('anon','public.save_song_lead_voices(uuid,uuid,uuid[])','execute') s,
                has_function_privilege('anon','private.can_read_song_leads(uuid,uuid)','execute') p`,
      )
    ).rows[0];
    expect(grants).toEqual({ t: false, g: false, s: false, p: false });
  });
});

describe("el editor no pierde ni el tipo ni las voces", () => {
  it("dos guardados dejan el tipo 'worship' y las voces donde estaban", async () => {
    await saveVoices(U.musicResp, song1, [leadA, leadC]);
    let s = await snapshot(U.admin);
    const before = s.blocks[0].id;
    s = await saveRevision(U.admin, s);
    s = await saveRevision(U.admin, s);
    expect(s.blocks[0].id).not.toBe(before);
    expect(s.blocks[0].blockTypeId).toBe(worship);
    expect(
      (
        await w.db.query<{ kind: string | null }>(
          `select kind from public.block_types where id='${worship}'`,
        )
      ).rows,
    ).toEqual([{ kind: "worship" }]);
    // Las voces cuelgan de la reunión y la canción, no del bloque reinsertado.
    expect(await ids(song1)).toEqual([leadA, leadC]);
    // Y la voz única de siempre sigue viajando en el snapshot.
    expect(
      (s.blocks[0] as unknown as { songLeads: object }).songLeads,
    ).toMatchObject({ [song1]: leadA });
  });
});

describe("integridad", () => {
  it("la tabla tiene RLS, no admite filas cruzadas y borra con la reunión", async () => {
    const flags = (
      await w.db.query<{ r: boolean }>(
        `select relrowsecurity r from pg_class where oid='public.meeting_song_leads'::regclass`,
      )
    ).rows[0];
    expect(flags.r).toBe(true);
    await expect(
      w.db.exec(
        `insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values('${id(101)}','${meeting}','${song1}',0,'${leadA}')`,
      ),
    ).rejects.toThrow(/foreign key|violates/i);
    await expect(
      w.db.exec(
        `insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values('${org}','${meeting}','${song1}',0,'${foreignLead}')`,
      ),
    ).rejects.toThrow(/foreign key|violates/i);
    const spare = id(301);
    await w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time) values('${spare}','${org}','Otra ficticia',current_date+7,'10:00');insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values('${org}','${spare}','${song2}',0,'${leadA}')`,
    );
    expect(
      (
        await w.db.query(
          `select 1 from public.meeting_song_leads where meeting_id='${spare}'`,
        )
      ).rows,
    ).toHaveLength(1);
    await w.db.exec(`delete from public.meetings where id='${spare}'`);
    expect(
      (
        await w.db.query(
          `select 1 from public.meeting_song_leads where meeting_id='${spare}'`,
        )
      ).rows,
    ).toEqual([]);
  });

  it("nadie escribe la tabla directamente: solo por la función", async () => {
    const before = await stored();
    for (const u of [U.admin, U.musicResp, U.plain]) {
      await expect(
        w.as(
          u,
          `insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id) values('${org}','${meeting}','${song1}',0,'${leadA}')`,
        ),
      ).rejects.toThrow(/permission denied/);
      await expect(
        w.as(
          u,
          `delete from public.meeting_song_leads where meeting_id='${meeting}'`,
        ),
      ).rejects.toThrow(/permission denied/);
    }
    expect(await stored()).toEqual(before);
  });
});
