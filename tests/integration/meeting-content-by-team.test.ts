import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Opción C del propietario (30/11/2026): en «Preparar → Personas» cada equipo dice
// si tiene canciones y cómo está su material. No cuenta ni decide si «falta»:
// solo dos estados simples. Quien no puede leer contenido no recibe nada.
let w: World;
let meeting: string;
let revision: string;
let music: string;
let sound: string;
const song = "72000000-0000-4000-8000-000000000001";
const blockA = "73000000-0000-4000-8000-000000000001";
const blockB = "73000000-0000-4000-8000-000000000002";
const clientA = "73000000-0000-4000-8000-0000000000a1";
const clientB = "73000000-0000-4000-8000-0000000000b1";

const read = async (by: number | null) =>
  (
    (
      await w.as<{ j: { teamId: string; songs: number; material: string }[] }>(
        by,
        `select public.meeting_content_by_team('${meeting}') j`,
      )
    ).rows[0] ?? { j: [] }
  ).j;

beforeAll(async () => {
  w = await World.create();
  music = w.teams.music;
  sound = w.teams.sound;
  await w.db.exec(`
    insert into public.meetings(id,org_id,title,date,start_local_time)
      values('${(meeting = id(720))}','${org}','Culto','2099-12-06','10:00');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start)
      values('${(revision = id(721))}','${org}','${meeting}',1,'${id(U.admin)}','2099-12-06 10:00-03');
    insert into public.meeting_blocks(org_id,revision_id,team_id,sort_order,name,duration_seconds,client_key)
      values('${org}','${revision}','${music}',0,'Alabanza',900,'${clientA}'),
            ('${org}','${revision}','${sound}',1,'Sonido',600,'${clientB}');
    insert into public.songs(id,org_id,title) values('${song}','${org}','Canción Ficticia');
    insert into public.repertoire_items(org_id,meeting_id,song_id,position,block_key)
      values('${org}','${meeting}','${song}',0,'${clientA}');
    insert into public.material_state(org_id,meeting_id,block_key,state)
      values('${org}','${meeting}','${clientA}','prepared'),
            ('${org}','${meeting}','${clientB}','new');`);
});
afterAll(async () => await w.db.close());

describe("meeting_content_by_team", () => {
  it("dice, por equipo, si tiene canciones y cómo está el material (solo dos estados)", async () => {
    const rows = await read(U.admin); // control positivo: Administración lee material
    expect(rows).toEqual([
      { teamId: music, songs: 1, material: "prepared" },
      { teamId: sound, songs: 0, material: "pending" },
    ]);
  });

  it("un integrante sin permiso de contenido no recibe el estado", async () => {
    expect(await read(U.plain)).toEqual([]);
  });

  it("sin sesión no se puede preguntar, y una reunión inexistente falla", async () => {
    await expect(read(null)).rejects.toThrow();
    await expect(
      w.as(U.admin, `select public.meeting_content_by_team('${id(799)}')`),
    ).rejects.toThrow(/Forbidden/);
  });
});
