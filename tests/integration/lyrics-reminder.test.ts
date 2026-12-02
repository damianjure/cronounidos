import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, meeting, id, org } from "../helpers/e18-world";

// Alabanza: 48 h antes de la reunión, quien armó el repertorio
// recibe un aviso con cuántas letras faltan. Una vez por persona y reunión.
describe("recordatorio de letras", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const withLyrics = id(810);
  const noLyrics = id(811);
  const block = id(820);
  // La reunión de la fixture es a las 10:00 de Buenos Aires, 14 días adelante.
  const startAt = `((current_date + 14 + time '10:00') at time zone 'America/Argentina/Buenos_Aires')`;
  const run = async (hoursBefore: number) =>
    (
      await x.w.db.query<{ n: number }>(
        `select private.dispatch_lyrics_reminders(${startAt} - interval '${hoursBefore} hours') n`,
      )
    ).rows[0].n;
  const notices = (user: number) => x.notices(user, "lyrics_missing_reminder");

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(`
      insert into public.songs(id,org_id,title,lyrics,active) values
        ('${withLyrics}','${org}','Con letra','Estrofa uno',true),
        ('${noLyrics}','${org}','Sin letra','  ',true);
      insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values
        ('${meeting}','${org}','${withLyrics}',0,'${block}'),
        ('${meeting}','${org}','${noLyrics}',1,'${block}');`);
  });
  afterAll(async () => await x.w.db.close());

  it("no avisa antes de las 48 h ni después del inicio", async () => {
    expect(await run(49)).toBe(0);
    expect(await run(-1)).toBe(0);
    expect(await notices(U.musicResp)).toHaveLength(0);
  });

  it("avisa solo a quien armó el repertorio, con los conteos", async () => {
    await x.w.db
      .exec(`insert into public.meeting_repertoire(meeting_id,org_id,updated_by) values ('${meeting}','${org}','${id(U.musicCollab)}')
      on conflict (meeting_id) do update set updated_by=excluded.updated_by;`);
    expect(await run(47)).toBe(1);
    const n = await notices(U.musicCollab);
    expect(n).toHaveLength(1);
    expect(n[0].payload_json as unknown).toMatchObject({
      songsCount: 2,
      lyricsMissing: 1,
    });
    // La letra no viaja en el aviso.
    expect(JSON.stringify(n[0].payload_json)).not.toContain("Estrofa");
    for (const who of [U.musicResp, U.soundCollab, U.plain])
      expect(await notices(who)).toHaveLength(0);
  });

  it("sin autor que califique, avisa a los Responsables de Música", async () => {
    await x.w.db.exec(`delete from private.worship_lyrics_reminders;
      update public.meeting_repertoire set updated_by='${id(U.plain)}' where meeting_id='${meeting}';`);
    expect(await run(47)).toBe(1);
    expect(await notices(U.musicResp)).toHaveLength(1);
    expect(await notices(U.musicCollab)).toHaveLength(1); // el de antes, sin repetir
  });

  it("reintentos y ejecuciones solapadas no lo repiten", async () => {
    expect(await run(47)).toBe(0);
    expect(await run(24)).toBe(0);
    expect(await notices(U.musicResp)).toHaveLength(1);
  });

  it("una reunión en borrador también avisa", async () => {
    await x.w.db.exec(`
      delete from private.worship_lyrics_reminders;
      update public.meetings set status='draft' where id='${meeting}';`);
    expect(await run(47)).toBe(1);
    await x.w.db.exec(`
      delete from private.worship_lyrics_reminders;
      update public.meetings set status='published' where id='${meeting}';`);
  });

  it("sin letras faltantes, sin repertorio, cancelada o empezada no avisa", async () => {
    await x.w.db.exec(`
      delete from private.worship_lyrics_reminders;
      update public.songs set lyrics='Estrofa dos' where id='${noLyrics}';`);
    expect(await run(47)).toBe(0);
    await x.w.db.exec(`
      update public.songs set lyrics=null where id='${noLyrics}';
      update public.meetings set status='cancelled', cancelled_at=now() where id='${meeting}';`);
    expect(await run(47)).toBe(0);
    await x.w.db.exec(`
      update public.meetings set status='published', cancelled_at=null where id='${meeting}';
      delete from public.repertoire_items where meeting_id='${meeting}';`);
    expect(await run(47)).toBe(0);
  });
});
