import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Alabanza (S7, S8) 🔒 · «La función de creación es estrecha». Cuando el día no
// tiene programa, Música arma un borrador con la actividad Alabanza ya puesta y
// nada más; Coordinación lo retoma después con el editor que ya tiene. La
// función nueva no reutiliza la puerta del editor: un editor completo de
// Coordinación no lee personas ni arma reuniones por acá. Datos ficticios.
let w: World;

const mtDominical = id(600);
const pubMeeting = id(700),
  pubRev = id(701),
  liveMeeting = id(710),
  liveRev = id(711),
  coordMeeting = id(720),
  coordRev = id(721),
  coordBlock = id(722),
  rehearsal = id(730);

// Un día propio por prueba (salvo donde se comparte a propósito): +9 … +18.
const OFFSET = {
  collab: 9,
  resp: 10,
  coord: 11,
  published: 12,
  live: 13,
  coordDraft: 14,
  rehearsal: 15,
  badType: 16,
  typeReuse: 19,
  other: 18,
};
let days: Record<keyof typeof OFFSET, string> & {
  past: string;
  today: string;
  sunday: string;
  typed: string;
};

const day = async (n: number) =>
  (await w.db.query<{ d: string }>(`select (current_date + (${n}))::text d`))
    .rows[0].d;
const count = async (sql: string) =>
  (await w.db.query<{ n: number }>(sql)).rows[0].n;

const create = (
  u: number | null,
  dayText: string,
  type: string | null = null,
  target: string = org,
) =>
  w.as<{ id: string }>(
    u,
    `select public.create_worship_draft_program('${target}','${dayText}'${type ? `,'${type}'` : ""}) id`,
  );
const draft = async (
  u: number | null,
  dayText: string,
  type: string | null = null,
  target: string = org,
) => (await create(u, dayText, type, target)).rows[0].id;

const meetingsOn = (dayText: string, target: string = org) =>
  count(
    `select count(*)::int n from public.meetings where org_id='${target}' and date='${dayText}'`,
  );
const worshipType = async (target: string = org) =>
  (
    await w.db.query<{ id: string }>(
      `select id from public.block_types where org_id='${target}' and kind='worship'`,
    )
  ).rows[0]?.id;
const worshipTypes = (target: string = org) =>
  count(
    `select count(*)::int n from public.block_types where org_id='${target}' and kind='worship'`,
  );

type MeetingRow = {
  title: string;
  status: string;
  published_revision_id: string | null;
  draft_revision_id: string | null;
  owner_team_id: string | null;
  series_id: string | null;
  meeting_type_id: string | null;
  date: string;
  start: string;
};
const meetingRow = async (m: string) =>
  (
    await w.db.query<MeetingRow>(
      `select m.title, m.status::text status, m.published_revision_id, m.draft_revision_id,
              m.owner_team_id, m.series_id, m.meeting_type_id, m.date::text date,
              to_char(m.start_local_time,'HH24:MI') start
         from public.meetings m where m.id='${m}'`,
    )
  ).rows[0];
type BlockRow = {
  block_id: string;
  name: string;
  block_type_id: string | null;
  visibility: string;
  details: number;
};
const blocksOf = async (m: string) =>
  (
    await w.db.query<BlockRow>(
      `select b.id block_id, b.name, b.block_type_id, b.visibility,
              (select count(*)::int from public.block_details d where d.block_id=b.id) details
         from public.meeting_blocks b join public.meeting_revisions r on r.id=b.revision_id
        where r.meeting_id='${m}' order by r.revision, b.sort_order`,
    )
  ).rows;
const revisionsOf = (m: string) =>
  count(
    `select count(*)::int n from public.meeting_revisions where meeting_id='${m}'`,
  );
const kidsOf = async (m: string) => ({
  songs: await count(
    `select count(*)::int n from public.block_songs where block_id in
       (select b.id from public.meeting_blocks b join public.meeting_revisions r on r.id=b.revision_id where r.meeting_id='${m}')`,
  ),
  subactivities: await count(
    `select count(*)::int n from public.block_subactivities where block_id in
       (select b.id from public.meeting_blocks b join public.meeting_revisions r on r.id=b.revision_id where r.meeting_id='${m}')`,
  ),
  messages: await count(
    `select count(*)::int n from public.block_messages where block_id in
       (select b.id from public.meeting_blocks b join public.meeting_revisions r on r.id=b.revision_id where r.meeting_id='${m}')`,
  ),
  assignments: await count(
    `select count(*)::int n from public.assignments where meeting_id='${m}'`,
  ),
  teams: await count(
    `select count(*)::int n from public.meeting_teams where meeting_id='${m}'`,
  ),
});

// Reunión con revisión publicada: se arma en borrador y se publica al final,
// como el editor (el bloque no puede nacer en una revisión ya publicada).
const published = async (meeting: string, rev: string, dayText: string) =>
  w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time)
  values('${meeting}','${org}','Reunión ficticia','${dayText}','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
  values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '9 days','Reunión ficticia','${dayText}','10:00');
insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key)
  values('${org}','${rev}',0,'Predicación',1800,gen_random_uuid());
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}',status='published' where id='${meeting}';`);

beforeAll(async () => {
  w = await World.create();
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.musicResp, "music", "responsible");
  await area(U.musicCollab, "music", "collaborator");
  await area(U.programResp, "program", "responsible");
  await w.db.exec(
    `insert into public.meeting_types(id,org_id,name,color) values('${mtDominical}','${org}','Reunión dominical','#334455')`,
  );
  const resolved = {} as Record<string, string>;
  for (const [key, offset] of Object.entries(OFFSET))
    resolved[key] = await day(offset);
  resolved.past = await day(-2);
  resolved.today = await day(0);
  // Un domingo futuro, y otro tres semanas después (con tipo de reunión).
  resolved.sunday = (
    await w.db.query<{ d: string }>(
      `select d::date::text d from generate_series((current_date + 1)::timestamp,(current_date + 400)::timestamp, interval '1 day') d
        where extract(dow from d) = 0 order by d limit 1`,
    )
  ).rows[0].d;
  resolved.typed = (
    await w.db.query<{ d: string }>(
      `select ('${resolved.sunday}'::date + 21)::text d`,
    )
  ).rows[0].d;
  days = resolved as typeof days;
});

afterAll(async () => await w.db.close());

describe("quién puede crear el borrador de Alabanza", () => {
  it("un Integrante de Música lo crea", async () => {
    const made = await draft(U.musicCollab, days.collab);
    expect(made).toMatch(/^[0-9a-f-]{36}$/);
    expect(await meetingsOn(days.collab)).toBe(1);
  });

  it("el Responsable de Música también", async () => {
    expect(await draft(U.musicResp, days.resp)).toBeTruthy();
    expect(await meetingsOn(days.resp)).toBe(1);
  });

  it("Coordinación con el editor completo no: no es Música", async () => {
    // Tiene el editor de siempre…
    expect(
      (
        await w.as<{ ok: boolean }>(
          U.programResp,
          `select public.can_edit_meetings('${org}') ok`,
        )
      ).rows,
    ).toEqual([{ ok: true }]);
    // …y aun así la función estrecha le dice que no, sin escribir nada.
    await expect(create(U.programResp, days.coord)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await meetingsOn(days.coord)).toBe(0);
  });

  it("el anónimo no ejecuta la función", async () => {
    const fn = (
      await w.db.query<{
        sig: string;
        anon: boolean;
        auth: boolean;
        definer: boolean;
        config: string[] | null;
      }>(
        `select p.oid::regprocedure::text sig, has_function_privilege('anon',p.oid,'execute') anon,
                has_function_privilege('authenticated',p.oid,'execute') auth,
                p.prosecdef definer, p.proconfig config
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='create_worship_draft_program'`,
      )
    ).rows;
    expect(fn).toHaveLength(1);
    expect(fn[0].sig).toBe("create_worship_draft_program(uuid,date,uuid)");
    expect(fn[0]).toMatchObject({
      anon: false,
      auth: true,
      definer: true,
    });
    expect(fn[0].config?.join(",")).toMatch(/search_path=/);
    await expect(create(null, days.collab)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("Administración puede, y cada iglesia arma lo suyo", async () => {
    // Administración pasa la misma puerta que Música (private.is_music_writer).
    const foreign = await draft(U.foreignAdmin, days.other, null, otherOrg);
    expect(foreign).toBeTruthy();
    // Y no puede crear en esta iglesia.
    await expect(create(U.foreignAdmin, days.coord)).rejects.toThrow(
      /Forbidden/,
    );
    expect(await meetingsOn(days.coord)).toBe(0);
  });
});

describe("la forma del borrador", () => {
  it("es un borrador común: sin publicar, sin equipo dueño, sin serie y sin nada adentro", async () => {
    const made = await draft(U.musicCollab, days.collab);
    const row = await meetingRow(made);
    expect(row).toMatchObject({
      status: "draft",
      published_revision_id: null,
      owner_team_id: null,
      series_id: null,
      meeting_type_id: null,
      date: days.collab,
      start: "11:00",
    });
    expect(row.draft_revision_id).toBeTruthy();
    expect(await kidsOf(made)).toEqual({
      songs: 0,
      subactivities: 0,
      messages: 0,
      assignments: 0,
      teams: 0,
    });
  });

  it("lleva un único bloque, del tipo propio de la iglesia, llamado «Alabanza»", async () => {
    const made = (
      await w.db.query<{ id: string }>(
        `select id from public.meetings where org_id='${org}' and date='${days.collab}'`,
      )
    ).rows[0].id;
    const blocks = await blocksOf(made);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      name: "Alabanza",
      block_type_id: await worshipType(),
      visibility: "public",
      details: 1,
    });
  });

  it("el título sale del día y del tipo de reunión", async () => {
    // Sin tipo de reunión: el ejemplo del propietario.
    const plain = await draft(U.musicResp, days.sunday);
    expect((await meetingRow(plain)).title).toBe("Reunión de domingo");
    // Con tipo de reunión se usa su nombre, como ya nombra la app.
    const typed = await draft(U.musicResp, days.typed, mtDominical);
    expect((await meetingRow(typed)).title).toBe("Reunión dominical");
    expect((await meetingRow(typed)).meeting_type_id).toBe(mtDominical);
  });

  it("el tipo de la actividad se crea una vez por iglesia y se reusa", async () => {
    expect(await worshipTypes()).toBe(1);
    expect(await worshipTypes(otherOrg)).toBe(1);
    expect(await worshipType(otherOrg)).not.toBe(await worshipType());
    // Una tercera reunión en la misma iglesia no crea otro tipo.
    await draft(U.musicResp, days.typeReuse);
    expect(await worshipTypes()).toBe(1);
  });
});

describe("idempotencia y bloqueo", () => {
  it("dos creaciones seguidas devuelven la misma reunión y no duplican nada", async () => {
    const first = (
      await w.db.query<{ id: string }>(
        `select id from public.meetings where org_id='${org}' and date='${days.collab}'`,
      )
    ).rows[0].id;
    const again = await draft(U.musicResp, days.collab);
    expect(again).toBe(first);
    expect(await meetingsOn(days.collab)).toBe(1);
    expect(await revisionsOf(first)).toBe(1);
    expect(await blocksOf(first)).toHaveLength(1);
  });

  it("con tipo de reunión también: mismo id, una sola revisión", async () => {
    const first = await draft(U.musicResp, days.typed, mtDominical);
    expect(await draft(U.musicCollab, days.typed, mtDominical)).toBe(first);
    expect(await meetingsOn(days.typed)).toBe(1);
    expect(await revisionsOf(first)).toBe(1);
  });

  it("la función toma un bloqueo por iglesia y fecha", async () => {
    // PGlite tiene una sola conexión: la contención no se puede provocar, pero
    // el bloqueo se toma (y se libera) en cada llamada.
    const src = (
      await w.db.query<{ src: string }>(
        `select p.prosrc src from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='public' and p.proname='create_worship_draft_program'`,
      )
    ).rows[0].src;
    expect(src).toMatch(/pg_advisory_xact_lock\(hashtextextended\(/);
  });
});

describe("rechazos: no se adopta ni se crea nada", () => {
  it("un día con reunión publicada", async () => {
    await published(pubMeeting, pubRev, days.published);
    await expect(create(U.musicCollab, days.published)).rejects.toThrow(
      /Meeting exists/,
    );
    expect(await meetingsOn(days.published)).toBe(1);
    expect(await meetingRow(pubMeeting)).toMatchObject({
      status: "published",
      published_revision_id: pubRev,
    });
    expect(await revisionsOf(pubMeeting)).toBe(1);
  });

  it("un día en vivo", async () => {
    await published(liveMeeting, liveRev, days.live);
    await w.db.exec(
      `insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version)
       values('${liveMeeting}','${org}','${liveRev}','running',now(),1)`,
    );
    await expect(create(U.musicCollab, days.live)).rejects.toThrow(
      /Meeting exists/,
    );
    expect(await meetingsOn(days.live)).toBe(1);
    expect(await revisionsOf(liveMeeting)).toBe(1);
  });

  it("un día con el borrador de Coordinación", async () => {
    await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${coordMeeting}','${org}','Armada por Coordinación','${days.coordDraft}','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time)
  values('${coordRev}','${org}','${coordMeeting}',1,'${id(U.programResp)}',now()+interval '9 days','Armada por Coordinación','${days.coordDraft}','10:00');
update public.meetings set draft_revision_id='${coordRev}' where id='${coordMeeting}';
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key)
  values('${coordBlock}','${org}','${coordRev}',0,'Predicación',1800,gen_random_uuid());`);
    await expect(create(U.musicCollab, days.coordDraft)).rejects.toThrow(
      /Meeting exists/,
    );
    expect(await meetingsOn(days.coordDraft)).toBe(1);
    expect(await revisionsOf(coordMeeting)).toBe(1);
    expect((await blocksOf(coordMeeting)).map((b) => b.name)).toEqual([
      "Predicación",
    ]);
  });

  it("un día con un ensayo de equipo", async () => {
    await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id)
  values('${rehearsal}','${org}','Ensayo ficticio','${days.rehearsal}','19:00','${w.teams.music}');`);
    await expect(create(U.musicCollab, days.rehearsal)).rejects.toThrow(
      /Rehearsal/,
    );
    expect(await meetingsOn(days.rehearsal)).toBe(1);
    expect(await revisionsOf(rehearsal)).toBe(0);
  });

  it("un tipo de reunión de otra iglesia no escribe nada", async () => {
    const foreignType = (
      await w.db.query<{ id: string }>(
        `insert into public.meeting_types(org_id,name,color) values('${otherOrg}','Ajena','#112233') returning id`,
      )
    ).rows[0].id;
    const typesBefore = await count(
      `select count(*)::int n from public.block_types where org_id='${org}'`,
    );
    await expect(
      create(U.musicCollab, days.badType, foreignType),
    ).rejects.toThrow(/Invalid meeting type/);
    expect(await meetingsOn(days.badType)).toBe(0);
    expect(
      await count(
        `select count(*)::int n from public.block_types where org_id='${org}'`,
      ),
    ).toBe(typesBefore);
  });

  it("una fecha pasada se rechaza; hoy se puede", async () => {
    await expect(create(U.musicCollab, days.past)).rejects.toThrow(/Past date/);
    expect(await meetingsOn(days.past)).toBe(0);
    expect(await draft(U.musicCollab, days.today)).toBeTruthy();
    expect(await meetingsOn(days.today)).toBe(1);
  });
});

describe("lo público y lo que Música no gana", () => {
  it("el borrador no sale en la agenda pública", async () => {
    const made = (
      await w.db.query<{ id: string }>(
        `select id from public.meetings where org_id='${org}' and date='${days.collab}'`,
      )
    ).rows[0].id;
    const agenda = await w.as<{ meeting_id: string }>(
      null,
      `select meeting_id from public.public_agenda('${made}')`,
    );
    expect(agenda.rows.map((r) => r.meeting_id)).not.toContain(made);
    // El anónimo no lee la tabla de reuniones: el borrador no está en ningún lado.
    await expect(
      w.as(null, `select id from public.meetings where id='${made}'`),
    ).rejects.toThrow(/permission denied/);
  });

  it("Música no abre el editor, no publica, no asigna ni arma otras reuniones", async () => {
    const made = (
      await w.db.query<{ id: string }>(
        `select id from public.meetings where org_id='${org}' and date='${days.collab}'`,
      )
    ).rows[0].id;
    const rev = (await meetingRow(made)).draft_revision_id;
    const attempts = [
      `select public.get_editor_snapshot('${made}')`,
      `select public.save_editor_snapshot('${made}',1,'{"title":"x","date":"${days.collab}","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,'[]'::jsonb)`,
      `select public.publish_revision('${made}','${rev}',1)`,
      `select public.create_editor_meeting('${org}','{"title":"Otra","date":"${days.coord}","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,null)`,
      `select public.get_editor_snapshot('${coordMeeting}')`,
      `select public.save_editor_snapshot('${coordMeeting}',1,'{"title":"x","date":"${days.coordDraft}","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,'[]'::jsonb)`,
      `select public.duplicate_editor_meeting('${coordMeeting}','{"title":"Copia","date":"${days.coord}","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,'{"structure":true}'::jsonb)`,
    ];
    for (const sql of attempts)
      await expect(w.as(U.musicCollab, sql)).rejects.toThrow(/Forbidden/);
    expect(await meetingsOn(days.coord)).toBe(0);
  });
});

describe("Coordinación retoma el borrador", () => {
  it("lo abre con el editor que ya tiene y lo guarda sin crear canciones", async () => {
    const made = (
      await w.db.query<{ id: string }>(
        `select id from public.meetings where org_id='${org}' and date='${days.collab}'`,
      )
    ).rows[0].id;
    type Snap = {
      version: number;
      revisionId: string;
      metadata: Record<string, unknown>;
      blocks: {
        id: string;
        blockTypeId: string | null;
        name: string;
        songIds: string[];
        subactivities: unknown[];
        responsibles: unknown[];
      }[];
    };
    const snapshot = (
      await w.as<{ r: Snap }>(
        U.programResp,
        `select public.get_editor_snapshot('${made}') r`,
      )
    ).rows[0].r;
    expect(snapshot.blocks).toHaveLength(1);
    expect(snapshot.blocks[0]).toMatchObject({
      name: "Alabanza",
      blockTypeId: await worshipType(),
      songIds: [],
      subactivities: [],
      responsibles: [],
    });
    const saved = (
      await w.as<{ r: Snap }>(
        U.programResp,
        `select public.save_editor_snapshot('${made}',${snapshot.version},'${JSON.stringify(snapshot.metadata).replaceAll("'", "''")}'::jsonb,'${JSON.stringify(snapshot.blocks).replaceAll("'", "''")}'::jsonb) r`,
      )
    ).rows[0].r;
    expect(saved.blocks).toHaveLength(1);
    expect(saved.blocks[0].blockTypeId).toBe(await worshipType());
    expect(await kidsOf(made)).toEqual({
      songs: 0,
      subactivities: 0,
      messages: 0,
      assignments: 0,
      teams: 0,
    });
    expect(await meetingRow(made)).toMatchObject({
      status: "draft",
      published_revision_id: null,
      owner_team_id: null,
    });
  });

  it("después de retomado, Música no duplica: la misma reunión", async () => {
    const made = (
      await w.db.query<{ id: string }>(
        `select id from public.meetings where org_id='${org}' and date='${days.collab}'`,
      )
    ).rows[0].id;
    expect(await draft(U.musicCollab, days.collab)).toBe(made);
    expect(await meetingsOn(days.collab)).toBe(1);
  });
});
