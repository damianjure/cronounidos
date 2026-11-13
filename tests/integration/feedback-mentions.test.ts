import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// V2 E20 T2 (S2): menciones en el feedback privado. Sin mención solo lo leen la
// autora y Administración; `@Responsable` suma al Responsable de ese equipo;
// `@Equipo` suma a quienes de ese equipo trabajaron en esa reunión. El histórico
// sobrevive a la salida del equipo (L265). Los avisos no llevan el texto.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
const req = (n: number) => id(900 + n);
const SECRET = "Texto privado ficticio del envío";
beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as, outcome } = actor(db));
  await db.exec(`
insert into public.area_roles(org_id,user_id,team_id,level) values('${ids.org}','${id(5)}','${ids.sonido}','responsible'),('${ids.org}','${id(9)}','${ids.alabanza}','responsible');
insert into private.live_participants(id,meeting_id,person_id,user_id) values
('${id(800)}','${ids.meeting}','${ids.ana}','${id(4)}'),('${id(801)}','${ids.meeting}','${ids.beto}','${id(6)}'),('${id(802)}','${ids.meeting}','${ids.cris}','${id(10)}');
insert into private.feedback_requests(id,participant_id,meeting_id,org_id,person_id,user_id,due_at) values
('${req(1)}','${id(801)}','${ids.meeting}','${ids.org}','${ids.beto}','${id(6)}',now()-interval '1 hour');
`);
  // Cris estaba en el equipo pero se retiró antes: no trabajó.
  await db.exec(`delete from private.live_participants where id='${id(802)}'`);
});
afterAll(async () => await db.close());

const submit = (mentions: unknown[], n = 6, r = req(1)) =>
  outcome(
    n,
    `select public.submit_meeting_feedback('${r}','problem','${SECRET}','${JSON.stringify(mentions)}'::jsonb)`,
  );
const mine = async (n: number | null) =>
  (await as(n, `select public.my_mentioned_feedback('${ids.org}') r`)).rows[0]
    .r as { comment: string; meetingId: string }[];
const canRead = async (n: number) =>
  (await mine(n).catch(() => [])).some((x) => x.comment === SECRET);

describe("menciones del feedback", () => {
  it("la firma anterior sigue igual: sin mención solo autora y Administración", async () => {
    expect(
      await outcome(
        6,
        `select public.submit_meeting_feedback('${req(1)}','problem','${SECRET}')`,
      ),
    ).toBe("ALLOWED");
    for (const n of [2, 3, 4, 5, 8, 9, 10])
      expect(await canRead(n)).toBe(false);
    const admin = await as(
      1,
      `select public.admin_meeting_feedback('${ids.org}','${ids.meeting}') r`,
    );
    expect(JSON.stringify(admin.rows[0])).toContain(SECRET);
  });
  it("@Equipo: lo leen quienes trabajaron en esa reunión, no todo el equipo", async () => {
    await db.exec(
      `delete from private.meeting_feedback;update private.feedback_requests set submitted_at=null`,
    );
    expect(await submit([{ kind: "team", id: ids.sonido }])).toBe("ALLOWED");
    expect(await canRead(4)).toBe(true); // Ana trabajó
    expect(await canRead(10)).toBe(false); // Cris es del equipo y no trabajó
    expect(await canRead(5)).toBe(false); // el Responsable no mencionado y que no trabajó
    expect(await canRead(9)).toBe(false);
    expect(await canRead(8)).toBe(false);
    expect(await canRead(7)).toBe(false);
    expect(
      await outcome(null, `select public.my_mentioned_feedback('${ids.org}')`),
    ).toMatch(/Forbidden|permission denied/);
  });
  it("@Responsable: lo lee el Responsable de ese equipo y nadie más del equipo", async () => {
    await db.exec(
      `delete from private.feedback_readers;delete from private.meeting_feedback;update private.feedback_requests set submitted_at=null;delete from public.assignment_notifications`,
    );
    expect(await submit([{ kind: "responsible", id: ids.sonido }])).toBe(
      "ALLOWED",
    );
    expect(await canRead(5)).toBe(true);
    expect(await canRead(4)).toBe(false);
    expect(await canRead(9)).toBe(false);
  });
  it("avisa a los destinatarios sin el texto y sin duplicar", async () => {
    await db.exec(
      `delete from private.feedback_readers;delete from private.meeting_feedback;update private.feedback_requests set submitted_at=null;delete from public.assignment_notifications`,
    );
    expect(
      await submit([
        { kind: "responsible", id: ids.sonido },
        { kind: "team", id: ids.sonido },
      ]),
    ).toBe("ALLOWED");
    const n = await db.query<{ user_id: string; payload_json: unknown }>(
      `select user_id,payload_json from public.assignment_notifications where kind='feedback_mention'`,
    );
    const users = n.rows.map((r) => r.user_id);
    expect(users.sort()).toEqual([id(4), id(5)].sort()); // una vez por persona
    expect(JSON.stringify(n.rows)).not.toContain("privado");
  });
  it("el histórico sobrevive a la salida del equipo (L265)", async () => {
    await db.exec(
      `delete from public.team_memberships where person_id='${ids.ana}' and team_id='${ids.sonido}'`,
    );
    expect(await canRead(4)).toBe(true);
  });
  it("no se menciona a quien no existe ni se mezclan organizaciones", async () => {
    await db.exec(
      `delete from private.feedback_readers;delete from private.meeting_feedback;update private.feedback_requests set submitted_at=null`,
    );
    expect(await submit([{ kind: "team", id: id(999) }])).toMatch(/Invalid/);
    expect(await submit([{ kind: "algo", id: ids.sonido }])).toMatch(/Invalid/);
  });
  it("solo la autora envía su respuesta", async () => {
    expect(await submit([], 4)).toMatch(/Forbidden/);
  });
  it("ofrece a quien escribe los equipos que puede mencionar, solo a integrantes", async () => {
    const r = await as(
      6,
      `select public.feedback_mention_options('${ids.org}') r`,
    );
    const names = (r.rows[0].r as { id: string; name: string }[]).map(
      (t) => t.name,
    );
    expect(names).toEqual(
      expect.arrayContaining(["Sonido", "Alabanza", "Multimedia"]),
    );
    expect(
      await outcome(7, `select public.feedback_mention_options('${ids.org}')`),
    ).toMatch(/Forbidden/);
    expect(
      await outcome(
        null,
        `select public.feedback_mention_options('${ids.org}')`,
      ),
    ).toMatch(/Forbidden|permission denied/);
  });
});

describe("R-20: equipos que se pueden mencionar en esa reunión", () => {
  beforeAll(async () => {
    // An earlier case removed Ana from Sonido; she is back for this one.
    await db.exec(
      `insert into public.team_memberships(org_id,team_id,person_id) values('${ids.org}','${ids.sonido}','${ids.ana}') on conflict do nothing`,
    );
  });
  const options = async (n: number, r = req(1)) =>
    (
      (await as(n, `select public.feedback_request_mention_options('${r}') r`))
        .rows[0] as { r: { id: string; name: string }[] }
    ).r;
  it("ofrece solo los equipos que trabajaron en la reunión de la solicitud", async () => {
    const names = (await options(6)).map((t) => t.name);
    expect(names).toEqual(["Alabanza", "Sonido"]);
    expect(names).not.toContain("Multimedia");
  });
  it("solo la persona dueña de la solicitud la consulta", async () => {
    expect(
      await outcome(
        4,
        `select public.feedback_request_mention_options('${req(1)}')`,
      ),
    ).toMatch(/Forbidden/);
  });
  it("la lista de toda la organización sigue igual", async () => {
    const all = (
      (await as(6, `select public.feedback_mention_options('${ids.org}') r`))
        .rows[0] as { r: { name: string }[] }
    ).r;
    expect(all.map((t) => t.name)).toEqual(
      expect.arrayContaining(["Alabanza", "Multimedia", "Sonido"]),
    );
  });
});
