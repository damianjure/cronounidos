import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Auditoría de permisos del 10/12/2026 (PENDIENTES): las funciones de escritura
// de Música revisaban `is_music_writer` pero no `rehearsal_ok`, que sí revisa la
// lectura. Quien escribe en Música no debe poder escribir en el ensayo privado
// de otro equipo, aunque no pueda leerlo.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);

const rehearsal = id(800); // ensayo de Multimedia: privado de ese equipo
const ordinary = id(801); // reunión común (sin equipo dueño)
const song = id(802);
const lead = id(803);

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  // Escribe en Música Y es del equipo dueño del ensayo (Multimedia).
  await w.save(U.musicResp, null, [
    { team: t.music, level: "responsible" },
    { team: t.multimedia, level: "collaborator" },
  ]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id)
       values('${rehearsal}','${org}','Ensayo de Multimedia',current_date+5,'10:00','${t.multimedia}');
     insert into public.meetings(id,org_id,title,date,start_local_time)
       values('${ordinary}','${org}','Reunión común',current_date+6,'10:00');
     insert into public.songs(id,org_id,title,artist,lyrics) values('${song}','${org}','Canción ficticia','X','Letra');
     insert into public.people(id,org_id,first_name,last_name) values('${lead}','${org}','Ana','Ficticia');
     insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key)
       values('${rehearsal}','${org}','${song}',0,'${id(804)}'),('${ordinary}','${org}','${song}',0,'${id(805)}');
     insert into public.meeting_song_leads(org_id,meeting_id,song_id,position,person_id)
       values('${org}','${rehearsal}','${song}',0,'${lead}')`,
  );
});
afterAll(async () => await w.db.close());

const rows = async (table: string, meeting: string) =>
  (
    await w.db.query(
      `select 1 from public.${table} where meeting_id='${meeting}'`,
    )
  ).rows.length;

describe("quien escribe en Música no escribe en el ensayo privado de otro equipo", () => {
  it("la nota de salida: se rechaza y no se guarda nada", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.save_worship_note('${rehearsal}','Entrar por la derecha')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(await rows("meeting_worship_note", rehearsal)).toBe(0);
  });

  it("el equipo del día: se rechaza y no se guarda nada", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.save_worship_day_team('${rehearsal}',array[]::uuid[],null)`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("el repertorio: se rechaza", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.save_repertoire('${rehearsal}','[]'::jsonb,null,0)`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("las voces de una canción: se rechaza y la voz sembrada queda", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.save_song_lead_voices('${rehearsal}','${song}',array[]::uuid[])`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect(await rows("meeting_song_leads", rehearsal)).toBe(1);
  });
});

describe("lo que ya estaba permitido sigue igual", () => {
  it("en una reunión común el mismo Integrante de Música sigue escribiendo", async () => {
    await run(
      U.musicCollab,
      `select public.save_song_lead_voices('${ordinary}','${song}',array['${lead}']::uuid[])`,
    );
    expect(await rows("meeting_song_leads", ordinary)).toBe(1);
    await run(
      U.musicCollab,
      `select public.save_worship_note('${ordinary}','Entrar por la derecha')`,
    );
    expect(await rows("meeting_worship_note", ordinary)).toBe(1);
    await run(
      U.musicCollab,
      `select public.save_worship_day_team('${ordinary}',array[]::uuid[],null)`,
    );
  });
});

describe("quien escribe en Música y es del equipo dueño del ensayo sí escribe", () => {
  it("la nota de salida, el equipo del día, el repertorio y las voces se guardan", async () => {
    await run(
      U.musicResp,
      `select public.save_worship_note('${rehearsal}','Entrar por la derecha')`,
    );
    expect(await rows("meeting_worship_note", rehearsal)).toBe(1);
    await run(
      U.musicResp,
      `select public.save_worship_day_team('${rehearsal}',array[]::uuid[],null)`,
    );
    await run(
      U.musicResp,
      `select public.save_song_lead_voices('${rehearsal}','${song}',array[]::uuid[])`,
    );
    expect(await rows("meeting_song_leads", rehearsal)).toBe(0);
    await run(
      U.musicResp,
      `select public.save_repertoire('${rehearsal}','[]'::jsonb,null,0)`,
    );
  });
});
