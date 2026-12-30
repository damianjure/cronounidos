import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Siete ajustes de roles (30/12/2026): qué lee cada rol del borrador, del
// setlist y del material, y quién cambia a un predicador oculto.
const mmCollab = 14,
  streamResp = 15,
  streamCollab = 16,
  pastorProgram = 17,
  musicProgram = 18,
  streamProgram = 19;
const draft = id(500),
  published = id(501),
  cancelled = id(502),
  rehearsal = id(503),
  past = id(504),
  parallel = id(505);
const key = (m: string) => m.replace(/^97/, "98");
const CHORDS = "TESTIGO-CIFRADO",
  NOTES = "TESTIGO-NOTA-PRIVADA";
let w: World;
let song: string;
let message: string;
/* eslint-disable @typescript-eslint/no-explicit-any */
const call = async (u: number | null, sql: string): Promise<any> =>
  ((await w.as(u, `select ${sql} as r`)).rows[0] as { r: any }).r;
/* eslint-enable @typescript-eslint/no-explicit-any */
const setlist = (u: number | null, m: string) =>
  call(u, `public.get_repertoire('${m}')`);
const share = (m: string) =>
  call(U.musicResp, `public.share_repertoire('${m}')`);

beforeAll(async () => {
  w = await World.create(6);
  const t = w.teams;
  const give = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team, level }]);
  await give(U.programResp, t.program, "responsible");
  await give(U.programCollab, t.program, "collaborator");
  await give(U.musicResp, t.music, "responsible");
  await give(U.soundResp, t.sound, "responsible");
  await give(U.soundCollab, t.sound, "collaborator");
  await give(mmCollab, t.multimedia, "collaborator");
  await give(streamResp, t.stream, "responsible");
  await give(streamCollab, t.stream, "collaborator");
  await w.save(U.pastor, "consulta", []);
  await w.save(pastorProgram, "consulta", [
    { team: t.program, level: "collaborator" },
  ]);
  await w.save(streamProgram, null, [
    { team: t.program, level: "collaborator" },
    { team: t.stream, level: "collaborator" },
  ]);
  await w.save(musicProgram, null, [
    { team: t.program, level: "collaborator" },
    { team: t.music, level: "collaborator" },
  ]);
  const make = async (m: string, n: number, days: number, owner = "null") => {
    const rev = id(n + 100);
    await w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${m}','${org}','Reunión ${n}',current_date+(${days}),'10:00',${owner});
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${m}',1,'${id(U.admin)}',now(),'Reunión ${n}',current_date+(${days}),'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(n + 200)}','${org}','${rev}',0,'Alabanza',1200,'${key(m)}')`,
    );
  };
  await make(draft, 500, 5);
  await make(published, 501, 6);
  await make(cancelled, 502, 7);
  await make(rehearsal, 503, 8, `'${t.music}'`);
  await make(past, 504, -5);
  await make(parallel, 505, 6);
  for (const [m, n] of [
    [draft, 600],
    [rehearsal, 603],
    [past, 604],
    [parallel, 605],
  ] as const)
    await w.db.exec(
      `update public.meetings set draft_revision_id='${id(n)}' where id='${m}'`,
    );
  await w.db.exec(
    `update public.meetings set parent_meeting_id='${published}' where id='${parallel}';
update public.meeting_revisions set published_at=now() where id in ('${id(601)}','${id(602)}');
update public.meetings set status='published',published_revision_id='${id(601)}' where id='${published}';
update public.meetings set status='cancelled',published_revision_id='${id(602)}' where id='${cancelled}'`,
  );
  song = await call(
    U.musicResp,
    `public.add_library_song('${org}','Canción Uno','X','both')`,
  );
  await w.db.exec(
    `update public.songs set lyrics='Letra uno',youtube_url='https://www.youtube.com/watch?v=abcdefghijk' where id='${song}';
insert into public.song_private(song_id,org_id,chords,notes) values('${song}','${org}','${CHORDS}','${NOTES}') on conflict (song_id) do update set chords=excluded.chords,notes=excluded.notes`,
  );
  for (const m of [draft, published, rehearsal])
    await call(
      U.musicResp,
      `public.save_repertoire('${m}','${JSON.stringify([{ songId: song, blockKey: key(m), key: "G" }])}'::jsonb,null,0)`,
    );
  message = id(950);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${id(900)}','${org}','Oculto','Z'),('${id(901)}','${org}','Otra','Y');
insert into public.messages(id,org_id,title) values('${message}','${org}','Mensaje')`,
  );
});
afterAll(async () => await w.db.close());

describe("Coordinación ve el setlist en preparación", () => {
  it("Responsable e Integrante lo leen en borrador, sin cifrados ni notas", async () => {
    for (const u of [U.programResp, U.programCollab]) {
      const r = await setlist(u, draft);
      expect(r.scope, `u${u}`).toBe("shared");
      expect(r.shared, `u${u}`).toBeNull();
      expect(r.preparation.items, `u${u}`).toHaveLength(1);
      expect(r.preparation.items[0]).toMatchObject({
        title: "Canción Uno",
        key: "G",
        lyrics: "Letra uno",
      });
      expect(JSON.stringify(r)).not.toContain(CHORDS);
      expect(JSON.stringify(r)).not.toContain(NOTES);
    }
  });
  it("no pasa a escribirlo ni entra a un ensayo privado de Música", async () => {
    await expect(
      call(
        U.programCollab,
        `public.save_repertoire('${draft}','[]'::jsonb,null,1)`,
      ),
    ).rejects.toThrow();
    for (const u of [U.programResp, U.programCollab])
      await expect(setlist(u, rehearsal), `u${u}`).rejects.toThrow(/Forbidden/);
  });
});

describe("Transmisión lee el setlist como Multimedia", () => {
  it("Responsable e Integrante: canción, letra y enlaces; sin tono, cifrados ni notas", async () => {
    const mm = await setlist(mmCollab, draft);
    for (const u of [streamResp, streamCollab]) {
      const r = await setlist(u, draft);
      expect(r, `u${u}`).toEqual(mm);
      expect(r.items[0].lyrics).toBe("Letra uno");
      expect(r.items[0].youtubeUrl).toContain("youtube.com");
      expect(r.items[0]).not.toHaveProperty("key");
      expect(JSON.stringify(r)).not.toContain(CHORDS);
      expect(JSON.stringify(r)).not.toContain(NOTES);
    }
  });
  it("quien además es de Coordinación lee lo de Coordinación, con el tono", async () => {
    const both = await setlist(streamProgram, draft);
    expect(both).toEqual(await setlist(U.programCollab, draft));
    expect(both.preparation.items[0].key).toBe("G");
  });
  it("no abre el material de Multimedia ni un ensayo privado de Música", async () => {
    expect(await call(streamResp, `public.can_open_material('${org}')`)).toBe(
      false,
    );
    await expect(
      call(streamResp, `public.get_material('${draft}')`),
    ).rejects.toThrow(/Forbidden/);
    for (const u of [streamResp, streamProgram])
      await expect(setlist(u, rehearsal), `u${u}`).rejects.toThrow(/Forbidden/);
  });
});

describe("Pastor y el setlist", () => {
  it("publicada sin compartir: entra y no ve canciones", async () => {
    const r = await setlist(U.pastor, published);
    expect(r.shared).toBeNull();
    expect(JSON.stringify(r)).not.toContain("Canción Uno");
  });
  it("publicada y compartida: ve la copia compartida, sin cifrados ni notas", async () => {
    await share(published);
    const r = await setlist(U.pastor, published);
    expect(r.shared.items).toHaveLength(1);
    expect(r).not.toHaveProperty("preparation");
    // What the «Música» tab of the meeting asks.
    expect(
      (
        await w.as(
          U.pastor,
          `select shared from public.repertoire_song_counts(array['${published}']::uuid[])`,
        )
      ).rows,
    ).toEqual([{ shared: true }]);
    // Transmisión plus Coordinación also reads the shared copy as Coordinación.
    const both = await setlist(streamProgram, published);
    expect(both).toEqual(await setlist(U.programCollab, published));
    expect(both.shared.items[0].key).toBe("G");
    expect(JSON.stringify(r)).not.toContain(CHORDS);
    expect(JSON.stringify(r)).not.toContain(NOTES);
  });
  it("borrador, cancelada y ensayo de Música siguen cerrados", async () => {
    await share(draft);
    for (const m of [draft, cancelled, rehearsal])
      await expect(setlist(U.pastor, m), m).rejects.toThrow(/Forbidden/);
  });
  it("sin equipo ni cuenta: nada, tampoco en la publicada", async () => {
    await expect(setlist(U.plain, published)).rejects.toThrow(/Forbidden/);
    await expect(setlist(U.foreignResp, published)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(setlist(null, published)).rejects.toThrow();
  });
});

describe("Coordinación después de compartir", () => {
  it("al día no hay preparación; si Música cambia, vuelve a verla", async () => {
    expect((await setlist(U.programCollab, published)).preparation).toBeNull();
    await call(
      U.musicResp,
      `public.save_repertoire('${published}','${JSON.stringify([{ songId: song, blockKey: key(published), key: "A" }])}'::jsonb,null,(public.get_repertoire('${published}')->>'version')::integer)`,
    );
    const r = await setlist(U.programCollab, published);
    expect(r.shared.items[0].key).toBe("G");
    expect(r.preparation.items[0].key).toBe("A");
  });
});

describe("material de Multimedia para el Integrante de Coordinación", () => {
  it("lo abre y no lo puede marcar como preparado", async () => {
    const u = U.programCollab;
    expect(await call(u, `public.can_open_material('${org}')`)).toBe(true);
    const mat = await call(u, `public.get_material('${draft}')`);
    expect(mat.blocks[0].songs[0].title).toBe("Canción Uno");
    for (const f of ["lyrics_review_status", "lyrics_review_changes"])
      expect(await call(u, `public.${f}('${draft}')`), f).toEqual([]);
    const caps = await call(u, `public.material_capabilities('${draft}')`);
    expect(caps).toMatchObject({
      canMark: false,
      canLink: false,
      canNoteAll: false,
    });
    await expect(
      call(
        u,
        `public.mark_material_prepared('${draft}','${key(draft)}','${mat.blocks[0].contentVersion}')`,
      ),
    ).rejects.toThrow();
  });
  it("lee los enlaces y sigue sin poder agregarlos", async () => {
    await w.db.exec(
      `insert into public.block_links(org_id,meeting_id,block_key,area,label,url,added_by) values('${org}','${draft}','${key(draft)}','multimedia','Fondo','https://example.org/fondo','${id(mmCollab)}')`,
    );
    const links = await call(
      U.programCollab,
      `public.list_block_links('${draft}')`,
    );
    expect(links).toHaveLength(1);
    await w.db.exec(
      `insert into public.block_links(id,org_id,meeting_id,block_key,area,label,url,added_by) values('${id(1030)}','${org}','${draft}','${key(draft)}','music','Partitura','https://example.org/partitura','${id(U.musicResp)}')`,
    );
    const labels = async (u: number) =>
      (
        (await call(u, `public.list_block_links('${draft}')`)) as {
          label: string;
        }[]
      ).map((l) => l.label);
    expect(await labels(U.programCollab)).toEqual(["Fondo"]);
    expect(await labels(musicProgram)).toEqual(["Fondo", "Partitura"]);
    await w.db.exec(`delete from public.block_links where id='${id(1030)}'`);
    expect(
      await call(streamResp, `public.list_block_links('${draft}')`),
    ).toEqual([]);
  });
  it("quien también es de Música lee los mismos enlaces", async () => {
    expect(
      await call(musicProgram, `public.list_block_links('${draft}')`),
    ).toHaveLength(1);
  });
  it("no agrega, quita ni marca nada de Multimedia", async () => {
    const link = (
      await w.db.query<{ id: string }>(
        `select id from public.block_links where meeting_id='${draft}'`,
      )
    ).rows[0].id;
    for (const sql of [
      `public.add_block_link('${draft}','${key(draft)}','Otro','https://example.org/otro')`,
      `public.remove_block_link('${link}')`,
      `public.set_message_slides_shared('${draft}','${key(draft)}',true)`,
    ])
      await expect(call(U.programCollab, sql), sql).rejects.toThrow();
    expect(
      (await w.db.query(`select id from public.block_links`)).rows,
    ).toHaveLength(1);
  });
  it("un ensayo privado de Música sigue cerrado, también para Multimedia", async () => {
    for (const u of [U.programCollab, mmCollab])
      for (const f of [
        "get_material",
        "lyrics_review_status",
        "lyrics_review_changes",
        "list_block_links",
      ])
        await expect(
          call(u, `public.${f}('${rehearsal}')`),
          `u${u} ${f}`,
        ).rejects.toThrow();
  });
  it("Sonido, Pastor y sin equipo siguen sin abrirlo", async () => {
    for (const u of [U.soundResp, U.pastor, U.plain])
      expect(await call(u, `public.can_open_material('${org}')`), `u${u}`).toBe(
        false,
      );
  });
});

describe("predicador oculto", () => {
  const set = (
    u: number,
    person: string | null,
    hidden: boolean | null,
    clear = false,
  ) =>
    call(
      u,
      `public.set_message_preacher('${message}',${person ? `'${person}'` : "null"},${hidden},${clear})`,
    );
  const current = async () =>
    (
      await w.db.query<{ person_id: string; hidden: boolean }>(
        `select person_id,hidden from public.message_preachers where message_id='${message}'`,
      )
    ).rows[0];
  it("sin ocultar, el Integrante de Coordinación lo sigue cambiando", async () => {
    await set(U.programCollab, id(901), null);
    expect((await current()).person_id).toBe(id(901));
  });
  it("oculto: no lo reemplaza ni lo borra, y queda como estaba", async () => {
    await set(U.admin, id(900), true);
    await expect(set(U.programCollab, id(901), null)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(set(U.programCollab, null, null, true)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await current()).toEqual({ person_id: id(900), hidden: true });
  });
  it("oculto: Pastor que además es de Coordinación guarda sin error", async () => {
    await set(pastorProgram, id(900), null);
    expect(await current()).toEqual({ person_id: id(900), hidden: true });
    await expect(set(pastorProgram, null, false)).rejects.toThrow(/Forbidden/);
  });
  it("oculto: el Responsable de Coordinación y Admin lo siguen cambiando", async () => {
    await set(U.programResp, id(901), null);
    expect(await current()).toEqual({ person_id: id(901), hidden: true });
    await set(U.admin, id(900), null);
    expect((await current()).person_id).toBe(id(900));
  });
});

describe("borradores para el Responsable de equipo", () => {
  const drafts = async (u: number | null) =>
    (await call(u, `public.led_drafts('${org}')`)) as { id: string }[];
  it("lista solo borradores generales de hoy en adelante", async () => {
    for (const u of [U.soundResp, U.musicResp, streamResp])
      expect(
        (await drafts(u)).map((d) => d.id),
        `u${u}`,
      ).toEqual([draft]);
    expect(Object.keys((await drafts(U.soundResp))[0]).sort()).toEqual([
      "date",
      "id",
      "startLocalTime",
      "title",
    ]);
  });
  it("abre el programa sin notas ni canciones, y sin nombrar al predicador oculto", async () => {
    const [plain, preached] = [id(700), id(1000)];
    await w.db.exec(
      `update public.meeting_blocks set live_note='TESTIGO-NOTA-EN-VIVO' where id='${plain}';
insert into public.block_details(block_id,org_id,notes,custom_fields_json) values('${plain}','${org}','TESTIGO-NOTA-DE-ACTIVIDAD','{"campo":"TESTIGO-CAMPO"}') on conflict (block_id) do update set notes=excluded.notes,custom_fields_json=excluded.custom_fields_json;
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values('${preached}','${org}','${id(600)}',1,'Mensaje',1800,'${id(1001)}','${w.teams.sound}');
insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${preached}','${message}',0);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${id(1002)}','${org}','${draft}','${preached}','${id(900)}','${w.teams.program}'),('${id(1003)}','${org}','${draft}','${preached}','${id(901)}','${w.teams.sound}');
insert into public.people(id,org_id,first_name,last_name) values('${id(902)}','${org}','Ajena','X');
insert into public.block_parts(id,org_id,block_id,client_key,sort_order,title,duration_seconds,person_id,note) values('${id(1004)}','${org}','${preached}','${id(1005)}',0,'Lectura',300,'${id(900)}','TESTIGO-NOTA-DE-PARTE'),('${id(1006)}','${org}','${preached}','${id(1007)}',1,'Oración',300,'${id(902)}','')`,
    );
    const read = await call(U.soundResp, `public.led_draft('${draft}')`);
    expect(read).toMatchObject({
      title: "Reunión 500",
      startLocalTime: "10:00",
    });
    expect(read.blocks.map((b: { name: string }) => b.name)).toEqual([
      "Alabanza",
      "Mensaje",
    ]);
    expect(read.blocks[1]).toMatchObject({ myTeam: true, mine: false });
    expect(read.blocks[1].people.map((p: { name: string }) => p.name)).toEqual([
      "Otra Y",
    ]);
    for (const secret of ["TESTIGO", "Oculto", "Canción Uno", id(900)])
      expect(JSON.stringify(read), secret).not.toContain(secret);
    // A person in a part is named as in the published programme: only to who
    // may see them in the directory.
    const parts = (view: typeof read) =>
      view.blocks[1].parts.map(
        (x: { title: string; person: string | null }) => [x.title, x.person],
      );
    expect(parts(read)).toEqual([
      ["Lectura", null],
      ["Oración", null],
    ]);
    const lead = await call(U.programResp, `public.led_draft('${draft}')`);
    expect(JSON.stringify(lead)).toContain("Oculto Z");
    expect(parts(lead)).toEqual([
      ["Lectura", "Oculto Z"],
      ["Oración", "Ajena X"],
    ]);
  });
  it("no da pistas del predicador oculto: ni «Mi equipo» ni el invitado", async () => {
    const [own, unnamed, secret] = [id(1010), id(1011), id(951)];
    await w.db.exec(
      `insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${own}','${org}','${id(600)}',2,'Segundo mensaje',600,'${id(1012)}'),('${unnamed}','${org}','${id(600)}',3,'Tercer mensaje',600,'${id(1013)}');
insert into public.messages(id,org_id,title) values('${secret}','${org}','Otro');
insert into public.message_preachers(message_id,org_id,person_id,hidden) values('${secret}','${org}',null,true);
insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${own}','${message}',0),('${org}','${unnamed}','${secret}',0);
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${id(1014)}','${org}','${draft}','${own}','${id(900)}','${w.teams.sound}');
insert into public.block_guests(id,org_id,block_id,name,role,sort_order) values('${id(1015)}','${org}','${unnamed}','Visita Sorpresa','Predicador',0)`,
    );
    const read = await call(U.soundResp, `public.led_draft('${draft}')`);
    expect(read.blocks[2]).toMatchObject({ myTeam: false, people: [] });
    expect(read.blocks[3].guests).toEqual([]);
    const lead = await call(U.programResp, `public.led_draft('${draft}')`);
    expect(lead.blocks[2].people).toHaveLength(1);
    expect(lead.blocks[3].guests).toHaveLength(1);
  });
  it("no abre publicadas, canceladas ni ensayos, ni a quien no es Responsable", async () => {
    for (const m of [published, cancelled, rehearsal, past, parallel])
      await expect(
        call(U.soundResp, `public.led_draft('${m}')`),
        m,
      ).rejects.toThrow(/Forbidden/);
    for (const u of [U.soundCollab, mmCollab, U.pastor, U.plain, U.foreignResp])
      await expect(
        call(u, `public.led_draft('${draft}')`),
        `u${u}`,
      ).rejects.toThrow(/Forbidden/);
    await expect(call(null, `public.led_draft('${draft}')`)).rejects.toThrow();
  });
  it("integrantes, Pastor y sin equipo reciben una lista vacía", async () => {
    for (const u of [U.soundCollab, mmCollab, U.pastor, U.plain])
      expect(await drafts(u), `u${u}`).toEqual([]);
  });
  it("otra iglesia y sin cuenta: rechazados", async () => {
    await expect(drafts(U.foreignResp)).rejects.toThrow(/Forbidden/);
    await expect(drafts(null)).rejects.toThrow();
  });
});

describe("ensayo privado de Música con invitación aceptada", () => {
  it("Coordinación y Transmisión esperan a que Música comparta", async () => {
    for (const team of [w.teams.program, w.teams.stream])
      await w.db.exec(
        `insert into public.rehearsal_invitations(org_id,meeting_id,team_id,status,invited_by,responded_by,responded_at) values('${org}','${rehearsal}','${team}','accepted','${id(U.musicResp)}','${id(U.admin)}',now())`,
      );
    for (const u of [U.programResp, streamResp]) {
      const r = await setlist(u, rehearsal);
      expect(r.scope, `u${u}`).toBe("shared");
      expect(r.shared, `u${u}`).toBeNull();
      expect(JSON.stringify(r), `u${u}`).not.toContain("Canción Uno");
    }
  });
  it("un Integrante de Coordinación con un puesto ahí no llega a las canciones por el material", async () => {
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(903)}','${org}','Coordina','W');
update public.profiles set org_id='${org}',person_id='${id(903)}' where user_id='${id(U.programCollab)}';
insert into public.assignments(id,org_id,meeting_id,block_id,person_id,team_id) values('${id(1020)}','${org}','${rehearsal}','${id(703)}','${id(903)}','${w.teams.program}')`,
    );
    const r = await setlist(U.programCollab, rehearsal);
    expect(r.shared).toBeNull();
    expect(JSON.stringify(r)).not.toContain("Canción Uno");
    for (const f of [
      "get_material",
      "lyrics_review_status",
      "lyrics_review_changes",
    ])
      await expect(
        call(U.programCollab, `public.${f}('${rehearsal}')`),
        f,
      ).rejects.toThrow(/Forbidden/);
    // The Responsable keeps what they already read there.
    expect(
      (await call(U.programResp, `public.get_material('${rehearsal}')`)).blocks,
    ).toHaveLength(1);
  });
});

describe("equipo desactivado y cuenta suspendida", () => {
  it("dejan de leer", async () => {
    await w.db.exec(
      `update public.teams set active=false where id='${w.teams.stream}'`,
    );
    await expect(setlist(streamCollab, draft)).rejects.toThrow(/Forbidden/);
    expect(await call(streamResp, `public.led_drafts('${org}')`)).toEqual([]);
    await expect(
      call(streamResp, `public.led_draft('${draft}')`),
    ).rejects.toThrow(/Forbidden/);
    await w.db.exec(
      `update public.memberships set status='suspended' where user_id='${id(U.soundResp)}'`,
    );
    await expect(
      call(U.soundResp, `public.led_draft('${draft}')`),
    ).rejects.toThrow(/Forbidden/);
    await w.db.exec(
      `update public.memberships set status='suspended' where user_id='${id(U.programCollab)}'`,
    );
    await expect(setlist(U.programCollab, draft)).rejects.toThrow();
    await expect(
      call(U.programCollab, `public.get_material('${draft}')`),
    ).rejects.toThrow(/Forbidden/);
  });
});
