import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  blockKey,
  createWorld,
  id,
  meeting,
  org,
  otherOrg,
} from "../helpers/music-fixture";

// Registro de cambios de Música y Multimedia (10/12/2026): cada escritura de
// contenido queda en el Historial (public.action_history) con quién, qué y
// cuándo, sin copiar nunca el texto (notas internas, acordes, aclaraciones).
let db: Db;
const song = id(900),
  song2 = id(901),
  secret = "NOTA-INTERNA-SECRETA";
const spotify = "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC";
const person = id(U.plain + 1000);

type Row = {
  source: string;
  kind: string;
  actorId: string | null;
  teamId: string | null;
  meetingId: string | null;
  subject: string | null;
  detail: Record<string, unknown>;
};
const history = async (who: number, sources = "music,multimedia") =>
  (
    await as(
      db,
      who,
      `select public.action_history('${org}',p_source=>'${sources}',p_limit=>100) h`,
    )
  ).rows[0].h.rows as Row[];
const kinds = async (who: number = U.admin) =>
  (await history(who)).map((r) => `${r.source}:${r.kind}`);
const count = async (kind: string, who: number = U.admin) =>
  (await kinds(who)).filter((k) => k === kind).length;

beforeAll(async () => {
  db = await createWorld();
  await db.exec(`select set_config('request.jwt.claim.sub','',false);
    insert into public.songs(id,org_id,title,lyrics) values
    ('${song}','${org}','Canción ficticia','Letra original'),
    ('${song2}','${org}','Otra ficticia','Letra dos')`);
});
afterAll(async () => await db.close());

const rep = (u: number, ...songs: string[]) =>
  as(
    db,
    u,
    `select public.save_repertoire('${meeting}','${JSON.stringify(songs.map((s) => ({ songId: s, blockKey })))}'::jsonb,null,coalesce((public.get_repertoire('${meeting}')->>'version')::integer,0))`,
  );

describe("tanda 1 · registro de Música", () => {
  it("records adding a song, with the actor and the title but no text", async () => {
    await as(
      db,
      U.musicCollab,
      `select public.add_library_song('${org}','Canción nueva','X','music')`,
    );
    const r = (await history(U.admin)).find((x) => x.kind === "song_added")!;
    expect(r.source).toBe("music");
    expect(r.actorId).toBe(id(U.musicCollab));
    expect(r.subject).toBe("Canción nueva");
  });

  it("does not record a repeated add (the existing song is returned)", async () => {
    const before = await count("music:song_added");
    await as(
      db,
      U.musicCollab,
      `select public.add_library_song('${org}','Canción nueva','X','music')`,
    );
    expect(await count("music:song_added")).toBe(before);
  });

  it("records who deleted a song and its title, never its text", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false);
      insert into public.songs(id,org_id,title,lyrics) values
      ('${id(902)}','${org}','Para borrar','${secret}')`);
    const remove = (who: number) =>
      as(db, who, `delete from public.songs where id='${id(902)}'`);
    // Nobody without the delete rule removes it, so nothing is recorded.
    await remove(U.musicCollab);
    expect(await count("music:song_deleted")).toBe(0);
    await remove(U.admin);
    const r = (await history(U.admin)).find((x) => x.kind === "song_deleted")!;
    expect(r.actorId).toBe(id(U.admin));
    expect(r.subject).toBe("Para borrar");
    expect(r.detail).toEqual({});
    expect(JSON.stringify(await history(U.admin))).not.toContain(secret);
  });

  it("records the media edit only when something changed", async () => {
    const edit = (bpm: number) =>
      as(
        db,
        U.musicCollab,
        `select public.update_song_media('${song}',${bpm},'${spotify}',null)`,
      );
    await edit(90);
    expect(await count("music:song_media_changed")).toBe(1);
    await edit(90);
    expect(await count("music:song_media_changed")).toBe(1);
    await edit(95);
    expect(await count("music:song_media_changed")).toBe(2);
  });

  it("records a title or artist change, not a no-op", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','${id(U.mmCollab)}',false);
      update public.songs set title='Título nuevo' where id='${song2}'`);
    await db.exec(
      `update public.songs set title='Título nuevo' where id='${song2}'`,
    );
    const rows = (await history(U.admin)).filter(
      (r) => r.kind === "song_details_changed",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      source: "multimedia",
      actorId: id(U.mmCollab),
      subject: "Título nuevo",
    });
  });

  it("records chords and the private note separately, never their text", async () => {
    await as(
      db,
      U.musicCollab,
      `select public.save_song_chords('${org}','${song}','G  C  D','G')`,
    );
    await as(
      db,
      U.musicCollab,
      `select public.save_song_private('${org}','${song}','G  C  D','${secret}')`,
    );
    const k = await kinds();
    expect(k.filter((x) => x === "music:chords_saved")).toHaveLength(1);
    expect(k.filter((x) => x === "music:song_note_saved")).toHaveLength(1);
    expect(JSON.stringify(await history(U.admin))).not.toContain(secret);
  });

  it("records repertoire, lead voices, worship team and note once per save", async () => {
    await rep(U.musicCollab, song, song2);
    expect(await count("music:repertoire_saved")).toBe(1);
    await as(
      db,
      U.musicCollab,
      `select public.save_song_lead_voices('${meeting}','${song}',array['${person}']::uuid[])`,
    );
    await as(
      db,
      U.musicCollab,
      `select public.save_worship_day_team('${meeting}',array['${person}']::uuid[],'${person}')`,
    );
    await as(
      db,
      U.musicCollab,
      `select public.save_worship_note('${meeting}','Salida por el fondo')`,
    );
    const k = await kinds();
    for (const kind of [
      "lead_voices_saved",
      "worship_team_saved",
      "worship_note_saved",
    ])
      expect(k.filter((x) => x === `music:${kind}`)).toHaveLength(1);
    const row = (await history(U.admin)).find(
      (x) => x.kind === "lead_voices_saved",
    )!;
    expect(row.meetingId).toBe(meeting);
    expect(row.subject).toBe("Canción ficticia");
    expect(JSON.stringify(await history(U.admin))).not.toContain("fondo");
  });

  it("records a note removal and an empty team save too", async () => {
    await as(
      db,
      U.musicCollab,
      `select public.save_worship_note('${meeting}',null)`,
    );
    await as(
      db,
      U.musicCollab,
      `select public.save_worship_day_team('${meeting}','{}'::uuid[],null)`,
    );
    expect(await count("music:worship_note_saved")).toBe(2);
    expect(await count("music:worship_team_saved")).toBe(2);
  });

  it("records the advance repertoire: save, choose and retry, once each", async () => {
    const adv = (
      await as(
        db,
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',current_date+40,null,'[{"songId":"${song}"}]'::jsonb,null) i`,
      )
    ).rows[0].i;
    expect(await count("music:advance_saved")).toBe(1);
    // Two possible meetings: the save waits for a choice.
    const ms = [id(950), id(952)];
    for (const [i, m] of ms.entries())
      await db.exec(`select set_config('request.jwt.claim.sub','',false);
        insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Reunión ficticia',current_date+40,'10:00');
        insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(951 + i * 2)}','${org}','${m}',1,'${id(U.admin)}',now()+interval '40 days','Reunión ficticia',current_date+40,'10:00');
        update public.meetings set draft_revision_id='${id(951 + i * 2)}' where id='${m}'`);
    // Blocks arrive after both meetings exist, so the save asks to choose.
    for (const [i] of ms.entries())
      await db.exec(
        `insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${id(951 + i * 2)}',0,'Alabanza',1200,'${id(960 + i)}')`,
      );
    // The automatic link/wait that creating meetings triggers is nobody's act.
    expect(await count("music:repertoire_saved")).toBe(1);
    expect(await count("music:advance_chosen")).toBe(0);
    await as(
      db,
      U.musicResp,
      `select public.choose_advance_meeting('${adv}','${ms[0]}')`,
    );
    expect(await count("music:advance_chosen")).toBe(1);
    expect(await count("music:advance_retried")).toBe(0);
    // A plain choose does not look like a repertoire save by the chooser.
    expect(await count("music:repertoire_saved")).toBe(1);
    const row = (await history(U.admin)).find(
      (x) => x.kind === "advance_chosen",
    )!;
    expect([row.actorId, row.meetingId]).toEqual([id(U.musicResp), ms[0]]);
  });

  it("does not attribute an automatic link to whoever created the meeting", async () => {
    await as(
      db,
      U.musicResp,
      `select public.save_advance_repertoire('${org}','date',current_date+50,null,'[{"songId":"${song2}"}]'::jsonb,null)`,
    );
    const before = (await kinds()).length;
    // Another account (not Música) creates the meeting and its first block.
    await db.exec(`select set_config('request.jwt.claim.sub','${id(U.plain)}',false);
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(970)}','${org}','Otra',current_date+50,'10:00')`);
    await db.exec(`insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(971)}','${org}','${id(970)}',1,'${id(U.admin)}',now()+interval '50 days','Otra',current_date+50,'10:00');
      update public.meetings set draft_revision_id='${id(971)}' where id='${id(970)}';
      insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${id(971)}',0,'Alabanza',1200,'${id(972)}')`);
    const linked = await db.query(
      `select 1 from public.repertoire_items where meeting_id='${id(970)}'`,
    );
    expect(linked.rows).toHaveLength(1); // the advance repertoire did link
    expect((await kinds()).length).toBe(before);
  });

  it("saving an advance repertoire that links at once is not a retry", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false);
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(990)}','${org}','Reunión ficticia',current_date+70,'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(991)}','${org}','${id(990)}',1,'${id(U.admin)}',now()+interval '70 days','Reunión ficticia',current_date+70,'10:00');
      update public.meetings set draft_revision_id='${id(991)}' where id='${id(990)}';
      insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${id(991)}',0,'Alabanza',1200,'${id(992)}')`);
    const saved = await count("music:advance_saved");
    const retried = await count("music:advance_retried");
    const adv = (
      await as(
        db,
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',current_date+70,null,'[{"songId":"${song2}"}]'::jsonb,null) i`,
      )
    ).rows[0].i;
    const status = await db.query<{ status: string }>(
      `select status from public.advance_repertoires where id='${adv}'`,
    );
    expect(status.rows[0].status).toBe("linked");
    expect(await count("music:advance_saved")).toBe(saved + 1);
    expect(await count("music:advance_retried")).toBe(retried);
  });

  it("records a retry of the shared repertoire once", async () => {
    await db.exec(`select set_config('request.jwt.claim.sub','',false);
      create function pg_temp_fail() returns trigger language plpgsql as $$ begin if new.kind='repertoire_shared' then raise exception 'boom'; end if; return new; end $$;
      create trigger fail_notice before insert on public.assignment_notifications for each row execute function pg_temp_fail();`);
    const adv = (
      await as(
        db,
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',current_date+60,null,'[{"songId":"${song}"}]'::jsonb,null) i`,
      )
    ).rows[0].i;
    await db.exec(`select set_config('request.jwt.claim.sub','',false);
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(980)}','${org}','Reunión ficticia',current_date+60,'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(981)}','${org}','${id(980)}',1,'${id(U.admin)}',now()+interval '60 days','Reunión ficticia',current_date+60,'10:00');
      update public.meetings set draft_revision_id='${id(981)}' where id='${id(980)}';
      insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${org}','${id(981)}',0,'Alabanza',1200,'${id(982)}');
      drop trigger fail_notice on public.assignment_notifications`);
    const status = await db.query<{ status: string }>(
      `select status from public.advance_repertoires where id='${adv}'`,
    );
    expect(status.rows[0].status).toBe("partial");
    expect(await count("music:advance_retried")).toBe(0);
    await as(
      db,
      U.musicResp,
      `select public.retry_advance_repertoire('${adv}')`,
    );
    expect(await count("music:advance_retried")).toBe(1);
  });

  it("does not record a rejected write", async () => {
    const before = (await kinds()).length;
    await expect(
      as(
        db,
        U.plain,
        `select public.save_song_chords('${org}','${song}','Am','A')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect((await kinds()).length).toBe(before);
  });
});

describe("tanda 1 · registro de Multimedia", () => {
  it("records «Preparado» with the actor and the meeting", async () => {
    await as(
      db,
      U.mmCollab,
      `select public.mark_material_prepared('${meeting}','${blockKey}',(select b->>'contentVersion' from jsonb_array_elements(public.get_material('${meeting}')->'blocks') b where b->>'blockKey'='${blockKey}'))`,
    );
    const r = (await history(U.admin)).find(
      (x) => x.kind === "material_prepared",
    )!;
    expect(r.source).toBe("multimedia");
    expect(r.actorId).toBe(id(U.mmCollab));
    expect(r.meetingId).toBe(meeting);
  });

  it("records «Revisé la letra» and «Actualicé en ProPresenter»", async () => {
    await as(
      db,
      U.musicResp,
      `select public.save_song_lyrics('${org}','${song}','Letra corregida')`,
    );
    await as(
      db,
      U.mmCollab,
      `select public.mark_lyrics_reviewed('${meeting}','${song}','reviewed')`,
    );
    await as(
      db,
      U.musicResp,
      `select public.save_song_lyrics('${org}','${song}','Letra corregida 2')`,
    );
    await as(
      db,
      U.mmCollab,
      `select public.mark_lyrics_reviewed('${meeting}','${song}','propresenter')`,
    );
    const k = await kinds();
    expect(k).toContain("multimedia:lyrics_reviewed");
    expect(k).toContain("multimedia:propresenter_updated");
  });

  it("records block links added and removed, each in its area", async () => {
    const link = (
      await as(
        db,
        U.mmCollab,
        `select public.add_block_link('${meeting}','${blockKey}','Canva','https://canva.com/x') i`,
      )
    ).rows[0].i;
    await as(db, U.mmCollab, `select public.remove_block_link('${link}')`);
    await as(
      db,
      U.musicCollab,
      `select public.add_block_link('${meeting}','${blockKey}','Drive','https://drive.google.com/x')`,
    );
    const k = await kinds();
    expect(k).toContain("multimedia:link_added");
    expect(k).toContain("multimedia:link_removed");
    expect(k).toContain("music:link_added");
    // The label stays out of the history (each area reads only its own links).
    expect(JSON.stringify(await history(U.admin))).not.toContain("Canva");
  });
});

describe("tanda 1 · quién lo lee", () => {
  it("Música Responsable sees Música events, not Multimedia ones", async () => {
    const mine = await kinds(U.musicResp);
    expect(mine).toContain("music:chords_saved");
    expect(mine.some((x) => x.startsWith("multimedia:"))).toBe(false);
  });

  it("Multimedia Responsable sees Multimedia events, not Música ones", async () => {
    const theirs = await kinds(U.mmResp);
    expect(theirs).toContain("multimedia:material_prepared");
    expect(theirs.some((x) => x.startsWith("music:"))).toBe(false);
  });

  it("nobody without a led team reads them", async () => {
    for (const u of [U.musicCollab, U.mmCollab, U.plain])
      await expect(history(u)).rejects.toThrow(/Forbidden/);
  });

  it("the event table and its functions are closed to every API role", async () => {
    for (const u of [U.admin, null])
      await expect(
        as(db, u, "select * from private.music_change_events"),
      ).rejects.toThrow();
    const r = await db.query<{ n: number }>(
      `select count(*)::int n from pg_proc p join pg_namespace s on s.oid=p.pronamespace
        where s.nspname='private' and (p.proname like 'log\\_%' or p.proname='library_event_source')
          and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))`,
    );
    expect(r.rows[0].n).toBe(0);
  });

  it("Producción links and other organizations stay out of the leaders' reads", async () => {
    // A Producción/Admin link has no team: only Administración reads it.
    await as(
      db,
      U.admin,
      `select public.add_block_link('${meeting}','${blockKey}','Interno','https://example.com/p')`,
    );
    const adminOnly = (await history(U.admin)).filter(
      (r) => r.kind === "link_added" && r.teamId === null,
    );
    expect(adminOnly).toHaveLength(1);
    for (const u of [U.musicResp, U.mmResp])
      expect((await history(u)).filter((r) => r.teamId === null)).toHaveLength(
        0,
      );
    // The other organization's leader reads none of this organization's events.
    const foreign = (
      await as(
        db,
        U.foreignResp,
        `select public.action_history('${otherOrg}',p_limit=>100) h`,
      )
    ).rows[0].h.rows as Row[];
    expect(
      foreign.filter((r) => /^(music|multimedia)$/.test(r.source)),
    ).toEqual([]);
  });
});

describe("tanda 1 · un cambio hecho por el sistema no se registra", () => {
  it("a write without a signed-in user leaves no event", async () => {
    const before = (await kinds()).length;
    await db.exec(`select set_config('request.jwt.claim.sub','',false);
      update public.songs set bpm=77 where id='${song2}'`);
    expect((await kinds()).length).toBe(before);
  });
});

describe("tanda 1 · el registro nunca frena un guardado válido", () => {
  it("saves the content even when the actor has no account row", async () => {
    // A signed-in claim for a user the table cannot reference: the write wins.
    await db.exec(
      `select set_config('request.jwt.claim.sub','${id(999)}',false)`,
    );
    const ghostBefore = await db.query<{ n: number }>(
      "select count(*)::int n from private.music_change_events",
    );
    await db.exec(`update public.songs set bpm=88 where id='${song2}'`);
    const after = await db.query<{ n: number }>(
      "select count(*)::int n from private.music_change_events",
    );
    expect(after.rows[0].n).toBe(ghostBefore.rows[0].n);
    const bpm = await db.query<{ bpm: number }>(
      `select bpm from public.songs where id='${song2}'`,
    );
    expect(bpm.rows[0].bpm).toBe(88);
  });
});

// Last on purpose: it saves a repertoire of its own.
describe("eliminar una canción en uso", () => {
  it("a refused delete leaves no trace in the history", async () => {
    const before = await count("music:song_deleted");
    await rep(U.musicCollab, song2);
    await expect(
      as(db, U.admin, `delete from public.songs where id='${song2}'`),
    ).rejects.toThrow(/foreign key/);
    expect(await count("music:song_deleted")).toBe(before);
  });
});
