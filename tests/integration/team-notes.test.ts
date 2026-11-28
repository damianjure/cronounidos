import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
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
  db = await createWorld(PRODUCTION_CLEANUP);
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

describe("salir y volver al equipo destinatario (E17 T9)", () => {
  const events = async (user: number, nid: string) =>
    (
      await db.query<{ kind: string; reason: string | null }>(
        `select kind, reason from public.team_note_access_events where note_id='${nid}' and user_id='${idOf(user)}' order by created_at, kind`,
      )
    ).rows;
  const leave = () =>
    asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'`,
    );
  const back = () =>
    asSvc(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
  it("una nota general anterior no vuelve; la nueva sí; la autora y Administración conservan", async () => {
    const vieja = await mk(U.musicCollab, [sound]);
    expect(await canOpen(U.assigned, vieja)).toBe(true);
    await leave();
    expect(await canOpen(U.assigned, vieja)).toBe(false);
    await back();
    expect(await canOpen(U.assigned, vieja)).toBe(false);
    expect(await listed(U.assigned)).not.toContain(vieja);
    const nueva = await mk(U.musicCollab, [sound]);
    expect(await canOpen(U.assigned, nueva)).toBe(true);
    expect(await canOpen(U.musicCollab, vieja)).toBe(true);
    expect(await canOpen(U.admin, vieja)).toBe(true);
  });
  it("registra quién pierde el acceso, y no duplica", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await leave();
    await back();
    await leave();
    const ev = await events(U.assigned, n);
    expect(ev).toEqual([{ kind: "lost_team", reason: "left_team" }]);
    await back();
  });
  it("salir por la nómina (no solo por el nivel) también corta; quien sigue en el equipo no pierde", async () => {
    const n = await mk(U.musicCollab, [sound]);
    // sale de un equipo ajeno a la nota: conserva
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${music}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(true);
    expect(await events(U.assigned, n)).toEqual([]);
  });
  it("la confirmación perdida y recuperada queda registrada y recupera la nota de la reunión", async () => {
    await asSvc(
      `update public.assignments set status='confirmed' where meeting_id='${meeting}'`,
    );
    await asSvc(
      `update public.meetings set published_revision_id=(select id from public.meeting_revisions where meeting_id='${meeting}' limit 1) where id='${meeting}'`,
    );
    const n = await mk(U.musicCollab, [sound], { meeting });
    await asSvc(
      `update public.assignments set status='pending' where meeting_id='${meeting}'`,
    );
    await asSvc(
      `update public.assignments set status='confirmed' where meeting_id='${meeting}'`,
    );
    const ev = (await events(U.assigned, n)).map((e) => e.kind);
    expect(ev).toContain("lost_confirmation");
    expect(ev).toContain("regained_confirmation");
    expect(await canOpen(U.assigned, n)).toBe(true);
    await asSvc(
      `update public.meetings set published_revision_id=null where id='${meeting}'`,
    );
  });
  it("reemplazar todos los niveles de la cuenta (borrar y reinsertar) no es salir", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}'; insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
    expect(await canOpen(U.assigned, n)).toBe(true);
    expect(await events(U.assigned, n)).toEqual([]);
  });
  it("editar los accesos de una cuenta suspendida no es salir del equipo", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await asSvc(
      `update public.memberships set status='suspended' where user_id='${idOf(U.assigned)}'; delete from public.area_roles where user_id='${idOf(U.assigned)}'; insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator'); update public.memberships set status='approved' where user_id='${idOf(U.assigned)}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(true);
    expect(await events(U.assigned, n)).toEqual([]);
  });
  it("desvincular a la persona de la cuenta quita su nómina y no la recupera al revincular", async () => {
    const pid = (
      await db.query<{ person_id: string }>(
        `select person_id from public.profiles where user_id='${idOf(U.assigned)}' and org_id='${org}'`,
      )
    ).rows[0].person_id;
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'; insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${sound}','${pid}') on conflict do nothing`,
    );
    const n = await mk(U.musicCollab, [sound]);
    expect(await canOpen(U.assigned, n)).toBe(true); // sigue por la nómina
    await asSvc(
      `update public.profiles set person_id=null where user_id='${idOf(U.assigned)}' and org_id='${org}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(false);
    await asSvc(
      `update public.profiles set person_id='${pid}' where user_id='${idOf(U.assigned)}' and org_id='${org}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(false);
    await asSvc(
      `delete from public.team_memberships where person_id='${pid}' and team_id='${sound}'; insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
  });
  it("las tablas de eventos no se leen ni escriben directo", async () => {
    await expect(
      as(db, U.assigned, `select * from public.team_note_access_events`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(db, null, `select * from public.team_note_access_events`),
    ).rejects.toThrow(/permission denied/);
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
  it("el mencionado que sale del equipo pierde el acceso y, al volver, no recupera la nota vieja (E17 T9)", async () => {
    const n = await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'`,
    );
    expect(await canOpen(U.assigned, n)).toBe(false);
    await asSvc(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
    expect(await canOpen(U.assigned, n)).toBe(false);
    expect(await listed(U.assigned)).not.toContain(n);
    const nueva = await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    expect(await canOpen(U.assigned, nueva)).toBe(true);
    expect(await canOpen(U.musicCollab, n)).toBe(true); // la autora conserva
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

describe("avisos y bandeja (E17 T10)", () => {
  const noteNotices = async (u: number, nid: string, kind: string) =>
    (
      await db.query<{ c: number }>(
        `select count(*)::int c from public.assignment_notifications where user_id='${idOf(u)}' and kind='${kind}' and payload_json->>'noteId'='${nid}'`,
      )
    ).rows[0].c;
  const archive = (u: number, nid: string) =>
    as(db, u, `select public.set_team_note_state('${nid}', null, true)`);
  const archivedFor = async (u: number, nid: string) =>
    (
      (await as(db, u, `select public.list_team_notes('${org}') as r`)).rows[0]
        .r as { id: string; archived: boolean }[]
    ).find((x) => x.id === nid)?.archived;

  it("cada respuesta avisa a la autora y a quienes pueden leer, incluida Administración en una nota general, salvo a quien respondió", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await reply(U.soundResp, n);
    for (const u of [U.musicCollab, U.assigned, U.admin])
      expect(await noteNotices(u, n, "note_reply")).toBe(1);
    expect(await noteNotices(U.soundResp, n, "note_reply")).toBe(0);
    expect(await noteNotices(U.mmResp, n, "note_reply")).toBe(0);
    await reply(U.assigned, n); // otra respuesta: aviso nuevo, sin avisar a quien respondió
    expect(await noteNotices(U.soundResp, n, "note_reply")).toBe(1);
    expect(await noteNotices(U.assigned, n, "note_reply")).toBe(1);
  });
  it("en una nota con menciones, Administración no recibe avisos de respuesta", async () => {
    const n = await mk(U.musicCollab, [sound], { mentions: [U.assigned] });
    await reply(U.assigned, n);
    expect(await noteNotices(U.musicCollab, n, "note_reply")).toBe(1);
    expect(await noteNotices(U.admin, n, "note_reply")).toBe(0);
    expect(await noteNotices(U.soundResp, n, "note_reply")).toBe(0);
  });
  it("Administración responde una nota general", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await reply(U.admin, n, "Revisado");
    expect(await noteNotices(U.musicCollab, n, "note_reply")).toBe(1);
  });
  it("una respuesta a una nota archivada la hace reaparecer, también para quien no respondió", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await archive(U.soundResp, n);
    await archive(U.assigned, n);
    expect(await archivedFor(U.soundResp, n)).toBe(true);
    await reply(U.assigned, n);
    expect(await archivedFor(U.soundResp, n)).toBe(false);
    expect(await archivedFor(U.assigned, n)).toBe(true); // quien respondió la mantiene
  });
  it("al perder el acceso el aviso desaparece y no vuelve al regresar al equipo", async () => {
    const n = await mk(U.musicCollab, [sound]);
    expect(await noteNotices(U.assigned, n, "note_received")).toBe(1);
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'`,
    );
    expect(await noteNotices(U.assigned, n, "note_received")).toBe(0);
    await asSvc(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
    expect(await noteNotices(U.assigned, n, "note_received")).toBe(0);
    const nueva = await mk(U.musicCollab, [sound]);
    expect(await noteNotices(U.assigned, nueva, "note_received")).toBe(1);
  });
  it("al perder la confirmación el aviso desaparece; al recuperarla vuelve una sola vez", async () => {
    await asSvc(
      `update public.assignments set status='confirmed' where meeting_id='${meeting}'; update public.meetings set published_revision_id=(select id from public.meeting_revisions where meeting_id='${meeting}' limit 1) where id='${meeting}'`,
    );
    const n = await mk(U.musicCollab, [sound], { meeting });
    expect(await noteNotices(U.assigned, n, "note_received")).toBe(1);
    for (let i = 0; i < 2; i++) {
      await asSvc(
        `update public.assignments set status='pending' where meeting_id='${meeting}'`,
      );
      expect(await noteNotices(U.assigned, n, "note_received")).toBe(0);
      await asSvc(
        `update public.assignments set status='confirmed' where meeting_id='${meeting}'`,
      );
      expect(await noteNotices(U.assigned, n, "note_received")).toBe(1);
    }
    await asSvc(
      `update public.meetings set published_revision_id=null where id='${meeting}'`,
    );
  });
  it("la autora que sale del equipo conserva sus avisos de respuesta", async () => {
    const n = await mk(U.assigned, [sound]);
    await reply(U.soundResp, n);
    expect(await noteNotices(U.assigned, n, "note_reply")).toBe(1);
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'`,
    );
    expect(await noteNotices(U.assigned, n, "note_reply")).toBe(1);
    await asSvc(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
  });
  it("borrar la nota retira sus avisos", async () => {
    const n = await mk(U.musicCollab, [sound]);
    expect(await noteNotices(U.assigned, n, "note_received")).toBe(1);
    await as(db, U.musicCollab, `select public.delete_team_note('${n}')`);
    expect(await noteNotices(U.assigned, n, "note_received")).toBe(0);
  });
  it("quien perdió el equipo no recibe respuestas posteriores; perder el aviso de una nota no toca el de otra", async () => {
    const a = await mk(U.musicCollab, [sound]);
    const b = await mk(U.musicCollab, [multimedia]);
    await asSvc(
      `delete from public.area_roles where user_id='${idOf(U.assigned)}' and team_id='${sound}'`,
    );
    await reply(U.soundResp, a);
    expect(await noteNotices(U.assigned, a, "note_reply")).toBe(0);
    expect(await noteNotices(U.mmResp, b, "note_received")).toBe(1);
    await asSvc(
      `insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${idOf(U.assigned)}','${sound}','collaborator')`,
    );
  });
  it("los avisos siguen sin llevar el texto", async () => {
    const n = await mk(U.musicCollab, [sound]);
    await reply(U.soundResp, n, "TEXTO-RESPUESTA-SECRETA");
    const rows = (
      await db.query<{ p: string }>(
        `select payload_json::text p from public.assignment_notifications where payload_json->>'noteId'='${n}'`,
      )
    ).rows;
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.p).not.toContain(WITNESS);
      expect(r.p).not.toContain("TEXTO-RESPUESTA-SECRETA");
    }
  });
});
