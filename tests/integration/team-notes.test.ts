import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  id,
  as,
  createWorld,
  meeting,
  music,
  multimedia,
  sound,
  stream,
  org,
  otherOrg,
  foreignMusic,
  foreignMeeting,
} from "../helpers/music-fixture";

// V2 etapa 8 — notas dirigidas entre equipos. El acceso se calcula al abrir.
let db: Db;
const WITNESS = "TEXTO-TESTIGO-NOTA";
const arr = (xs: string[]) =>
  xs.length
    ? `array[${xs.map((x) => `'${x}'`).join(",")}]::uuid[]`
    : "array[]::uuid[]";
const create = (
  u: number | null,
  teams: string[],
  o: { meeting?: string | null; mentions?: number[]; body?: string } = {},
) =>
  as(
    db,
    u,
    `select public.create_team_note('${org}',${o.meeting ? `'${o.meeting}'` : "null"},${arr(teams)},${arr((o.mentions ?? []).map((n) => idOf(n)))},'${o.body ?? WITNESS}') as id`,
  );
let idOf: (n: number) => string;
const mk = async (...a: Parameters<typeof create>) =>
  (await create(...a)).rows[0].id as string;
const open = (u: number | null, nid: string) =>
  as(db, u, `select public.open_team_note('${nid}') as n`);
const canOpen = async (u: number | null, nid: string) => {
  try {
    return (await open(u, nid)).rows[0].n != null;
  } catch {
    return false;
  }
};
const listed = async (u: number) =>
  (
    (await as(db, u, `select public.list_team_notes('${org}') as r`)).rows[0]
      .r as { id: string; unread: boolean; archived: boolean }[]
  ).map((r) => r.id);
const reply = (u: number | null, nid: string, body = "Gracias") =>
  as(db, u, `select public.reply_team_note('${nid}','${body}') as id`);
const notices = async (u: number, kind: string) =>
  (
    await as(
      db,
      u,
      `select payload_json, meeting_id from public.assignment_notifications where kind='${kind}'`,
    )
  ).rows;
const asSvc = (sql: string) => db.exec(`${sql}`);

beforeAll(async () => {
  db = await createWorld();
  idOf = (n) => id(n);
});
afterAll(async () => await db.close());

describe("quién envía y a quién", () => {
  it("envían integrantes de Música, Sonido, Stream y Multimedia", async () => {
    for (const u of [
      U.musicResp,
      U.musicCollab,
      U.soundResp,
      U.streamCollab,
      U.mmCollab,
      U.assigned,
    ])
      expect((await create(u, [sound])).rows[0].id).toBeTruthy();
  });
  it("no envían quien no integra un equipo, Pastor, Producción, Administración ni anon", async () => {
    for (const u of [
      U.plain,
      U.musicViewer,
      U.pastor,
      U.production,
      U.admin,
      null,
    ])
      await expect(create(u, [sound])).rejects.toThrow();
  });
  it("rechaza sin equipos, equipo ajeno y texto vacío o largo", async () => {
    await expect(create(U.musicCollab, [])).rejects.toThrow();
    await expect(create(U.musicCollab, [foreignMusic])).rejects.toThrow();
    await expect(
      create(U.musicCollab, [sound], { body: "  " }),
    ).rejects.toThrow();
    await expect(
      create(U.musicCollab, [sound], { body: "x".repeat(2001) }),
    ).rejects.toThrow();
  });
  it("no acepta una reunión de otra organización", async () => {
    await expect(
      create(U.musicCollab, [sound], { meeting: foreignMeeting }),
    ).rejects.toThrow();
  });
});

describe("nota general sin reunión", () => {
  it("la lee todo el equipo destinatario, la autora y Administración; nadie más", async () => {
    const n = await mk(U.musicCollab, [sound]);
    for (const u of [U.soundResp, U.assigned, U.musicCollab, U.admin])
      expect(await canOpen(u, n)).toBe(true);
    for (const u of [
      U.musicResp,
      U.mmCollab,
      U.plain,
      U.pastor,
      U.production,
      U.streamCollab,
    ])
      expect(await canOpen(u, n)).toBe(false);
    expect(await canOpen(null, n)).toBe(false);
  });
  it("aparece solo en la lista de quien puede leerla", async () => {
    const n = await mk(U.musicCollab, [multimedia]);
    expect(await listed(U.mmResp)).toContain(n);
    expect(await listed(U.soundResp)).not.toContain(n);
    expect(await listed(U.plain)).not.toContain(n);
  });
  it("las tablas no se leen directo", async () => {
    await mk(U.musicCollab, [sound]);
    for (const t of [
      "team_notes",
      "team_note_teams",
      "team_note_mentions",
      "team_note_replies",
      "team_note_state",
    ])
      await expect(
        as(db, U.admin, `select * from public.${t}`),
      ).rejects.toThrow();
  });
});

describe("nota vinculada a una reunión: solo confirmados", () => {
  it("pérdida y recuperación de la confirmación", async () => {
    await asSvc(
      `update public.meeting_revisions set published_at=now() where meeting_id='${meeting}'; update public.meetings set published_revision_id=(select id from public.meeting_revisions where meeting_id='${meeting}' limit 1) where id='${meeting}'`,
    );
    const n = await mk(U.musicCollab, [sound], { meeting });
    await asSvc(
      `update public.meetings set published_revision_id=null where id='${meeting}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(true); // confirmado
    expect(await canOpen(U.soundResp, n)).toBe(false); // no confirmado en la reunión
    expect(await canOpen(U.admin, n)).toBe(true);
    await asSvc(
      `update public.assignments set status='pending' where meeting_id='${meeting}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(false);
    expect(await listed(U.assigned)).not.toContain(n);
    await asSvc(
      `update public.assignments set status='confirmed' where meeting_id='${meeting}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(true);
  });
});

describe("nota con menciones", () => {
  it("solo la autora y los mencionados; Administración no", async () => {
    const n = await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    expect(await canOpen(U.assigned, n)).toBe(true);
    expect(await canOpen(U.musicCollab, n)).toBe(true);
    for (const u of [U.soundResp, U.admin, U.production, U.pastor, U.plain])
      expect(await canOpen(u, n)).toBe(false);
    expect(await listed(U.admin)).not.toContain(n);
    expect(await listed(U.soundResp)).not.toContain(n);
    await expect(reply(U.admin, n)).rejects.toThrow();
    await expect(reply(U.soundResp, n)).rejects.toThrow();
  });
  it("solo se menciona a personas de los equipos destinatarios", async () => {
    await expect(
      mk(U.musicCollab, [sound], { mentions: [U.mmCollab] }),
    ).rejects.toThrow();
    await expect(
      mk(U.musicCollab, [sound], { mentions: [U.plain] }),
    ).rejects.toThrow();
  });
  it("el mencionado que sale del equipo pierde el acceso y lo recupera al volver", async () => {
    const n = await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(false);
    await asSvc(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
    expect(await canOpen(U.assigned, n)).toBe(true);
  });
  it("lista de personas mencionables: solo de los equipos elegidos, y solo para quien envía", async () => {
    const r = (
      await as(
        db,
        U.musicCollab,
        `select public.team_note_candidates('${org}',${arr([sound])}) as r`,
      )
    ).rows[0].r as { userId: string }[];
    const ids = r.map((x) => x.userId);
    expect(ids).toContain(idOf(U.assigned));
    expect(ids).not.toContain(idOf(U.mmCollab));
    await expect(
      as(
        db,
        U.plain,
        `select public.team_note_candidates('${org}',${arr([sound])})`,
      ),
    ).rejects.toThrow();
  });
});

describe("respuestas", () => {
  it("varias, hasta 500 caracteres, solo quien puede leer; sin edición", async () => {
    const n = await mk(U.musicCollab, [sound]);
    expect((await reply(U.soundResp, n)).rows[0].id).toBeTruthy();
    expect((await reply(U.soundResp, n, "Otra")).rows[0].id).toBeTruthy();
    expect(
      (await reply(U.musicCollab, n, "x".repeat(500))).rows[0].id,
    ).toBeTruthy();
    await expect(reply(U.soundResp, n, "x".repeat(501))).rejects.toThrow();
    await expect(reply(U.soundResp, n, " ")).rejects.toThrow();
    await expect(reply(U.plain, n)).rejects.toThrow();
    await expect(reply(null, n)).rejects.toThrow();
    const o = (await open(U.musicCollab, n)).rows[0].n;
    expect(o.replies).toHaveLength(3);
    await expect(
      as(db, U.soundResp, `update public.team_note_replies set body='x'`),
    ).rejects.toThrow();
  });
});

describe("eliminación", () => {
  it("solo la autora, con sus respuestas", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await reply(U.soundResp, n);
    for (const u of [U.soundResp, U.admin, U.plain])
      await expect(
        as(db, u, `select public.delete_team_note('${n}')`),
      ).rejects.toThrow();
    await as(db, U.musicCollab, `select public.delete_team_note('${n}')`);
    expect(await canOpen(U.musicCollab, n)).toBe(false);
    expect(
      (
        await db.query<{ c: number }>(
          `select count(*)::int c from public.team_note_replies where note_id='${n}'`,
        )
      ).rows[0].c,
    ).toBe(0);
  });
});

describe("bandeja por persona", () => {
  it("leída/no leída y archivar no afectan a las demás personas", async () => {
    const n = await mk(U.musicCollab, [sound]);
    const state = async (u: number) =>
      (
        (await as(db, u, `select public.list_team_notes('${org}') as r`))
          .rows[0].r as { id: string; unread: boolean; archived: boolean }[]
      ).find((x) => x.id === n)!;
    expect((await state(U.soundResp)).unread).toBe(true);
    await open(U.soundResp, n); // abrir marca leída
    expect((await state(U.soundResp)).unread).toBe(false);
    expect((await state(U.assigned)).unread).toBe(true);
    await as(
      db,
      U.soundResp,
      `select public.set_team_note_state('${n}', null, true)`,
    );
    expect((await state(U.soundResp)).archived).toBe(true);
    expect((await state(U.assigned)).archived).toBe(false);
    await as(
      db,
      U.soundResp,
      `select public.set_team_note_state('${n}', false, false)`,
    );
    expect((await state(U.soundResp)).unread).toBe(true);
    await expect(
      as(db, U.plain, `select public.set_team_note_state('${n}', true, null)`),
    ).rejects.toThrow();
  });
});

describe("avisos sin contenido", () => {
  it("una nota general avisa a los lectores (no a Administración ni a la autora) sin el texto", async () => {
    await asSvc(`delete from public.assignment_notifications`);
    const n = await mk(U.musicCollab, [multimedia]);
    const mm = await notices(U.mmResp, "note_received");
    expect(mm).toHaveLength(1);
    expect(JSON.stringify(mm[0])).not.toContain(WITNESS);
    expect(mm[0].meeting_id).toBeNull();
    expect(await notices(U.admin, "note_received")).toHaveLength(0);
    expect(await notices(U.musicCollab, "note_received")).toHaveLength(0);
    expect(await notices(U.soundResp, "note_received")).toHaveLength(0);
    await reply(U.mmResp, n, WITNESS);
    const back = await notices(U.musicCollab, "note_reply");
    expect(back).toHaveLength(1);
    expect(JSON.stringify(back[0])).not.toContain(WITNESS);
  });
  it("una nota con menciones avisa solo a los mencionados", async () => {
    await asSvc(`delete from public.assignment_notifications`);
    await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    expect(await notices(U.assigned, "note_received")).toHaveLength(1);
    expect(await notices(U.soundResp, "note_received")).toHaveLength(0);
    expect(await notices(U.admin, "note_received")).toHaveLength(0);
  });
});

describe("reuniones vinculadas que el lector no puede ver", () => {
  it("no se vincula una reunión sin publicar a quien no la lee, ni se muestra el título", async () => {
    // «meeting» está sin publicar: musicCollab no la lee (no planifica).
    await expect(create(U.musicCollab, [sound], { meeting })).rejects.toThrow();
    // Administración sí la puede vincular? no envía; Programa/planificador: omitido.
    const n = await mk(U.musicCollab, [sound]);
    const o = (await open(U.assigned, n)).rows[0].n;
    expect(o.meetingTitle).toBeNull();
    expect(o.meetingId).toBeNull();
  });
  it("los avisos no llevan reunión", async () => {
    await asSvc(`delete from public.assignment_notifications`);
    await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    const r = await notices(U.assigned, "note_received");
    expect(r[0].meeting_id).toBeNull();
    expect(JSON.stringify(r[0])).not.toContain("Celebración");
  });
  it("topes de equipos y menciones", async () => {
    await expect(
      as(
        db,
        U.musicCollab,
        `select public.team_note_candidates('${org}', array_fill('${sound}'::uuid, array[7]))`,
      ),
    ).rejects.toThrow();
  });
  it("set_team_note_state y open sobre una nota ilegible fallan", async () => {
    const n = await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    await expect(open(U.admin, n)).rejects.toThrow();
    await expect(
      as(db, U.admin, `select public.set_team_note_state('${n}', true, null)`),
    ).rejects.toThrow();
  });
});

describe("otra organización", () => {
  it("no lee nada de esta", async () => {
    const n = await mk(U.musicCollab, [sound]);
    expect(await canOpen(U.foreignResp, n)).toBe(false);
    void otherOrg;
    void stream;
    void music;
  });
});
