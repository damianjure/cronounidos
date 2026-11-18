import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// V2 E20 T1 (S1): «Enviar una observación». Quien no edita el programa envía una
// observación sobre la reunión o un bloque a Programa y Administración. Sin ida y
// vuelta, no modifica el borrador, separada del feedback privado y de los mensajes.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as, outcome } = actor(db));
});
afterAll(async () => await db.close());

const send = (
  n: number | null,
  body: string,
  block: string | null = null,
  m = ids.meeting,
) =>
  outcome(
    n,
    `select public.send_meeting_observation('${m}',${block ? `'${block}'` : "null"},'${body}')`,
  );
const list = async (n: number | null, m = ids.meeting) =>
  (await as(n, `select public.list_meeting_observations('${m}') r`)).rows[0]
    .r as { body: string; blockKey: string | null; author: string }[];

describe("observación de la reunión", () => {
  it("la envía quien participa de la reunión, también Programa y Admin", async () => {
    expect(await send(4, "El proyector del fondo se ve oscuro")).toBe(
      "ALLOWED",
    );
    // Recorrido 18/11/2026: quien edita el programa también puede enviarla.
    expect(await send(2, "Programa avisa desde la sala")).toBe("ALLOWED");
    expect(await send(3, "Integrante de Programa")).toBe("ALLOWED");
    expect(await send(1, "Admin avisa desde la sala")).toBe("ALLOWED");
  });
  it("sigue sin poder enviarla quien no tiene relación con la reunión", async () => {
    expect(await send(5, "Responsable de Sonido, sin lectura")).toMatch(
      /Forbidden/,
    );
    expect(await send(8, "Integrante ajeno")).toMatch(/Forbidden/);
  });
  it("enviar no abre lecturas: quien envía sin ser Programa ni Admin no ve lo recibido", async () => {
    expect(
      await outcome(
        4,
        `select public.list_meeting_observations('${ids.meeting}')`,
      ),
    ).toMatch(/Forbidden/);
  });
  it("quien envía desde Programa o Admin no se avisa a sí misma, y la otra parte sí", async () => {
    const count = async (user: number) =>
      (
        await db.query<{ c: number }>(
          `select count(*)::int c from public.assignment_notifications where kind='meeting_observation' and meeting_id='${ids.meeting2}' and user_id='${id(user)}'`,
        )
      ).rows[0].c;
    expect(await send(1, "Admin, reunión 2", null, ids.meeting2)).toBe(
      "ALLOWED",
    );
    expect(await count(1)).toBe(0);
    expect(await count(2)).toBe(1);
    expect(await send(2, "Programa, reunión 2", null, ids.meeting2)).toBe(
      "ALLOWED",
    );
    expect(await count(2)).toBe(1);
    expect(await count(1)).toBe(1);
  });
  it("el aviso va a Programa y Admin, no a quien la envía, y sin el texto", async () => {
    const n = await db.query<{ user_id: string }>(
      `select user_id from public.assignment_notifications where kind='meeting_observation' and meeting_id='${ids.meeting}'`,
    );
    const users = new Set(n.rows.map((r) => r.user_id));
    expect(users.has(id(1))).toBe(true);
    expect(users.has(id(2))).toBe(true);
  });
  it("un Integrante ajeno, otra organización y anon no pueden enviar", async () => {
    expect(await send(8, "no")).toMatch(/Forbidden/);
    expect(await send(7, "no")).toMatch(/Forbidden/);
    expect(await send(null, "no")).toMatch(/Forbidden|permission denied/);
  });
  it("la leen Programa y Administración; un Integrante ajeno y el resto no", async () => {
    const seen = await list(2);
    expect(seen.map((o) => o.body)).toContain(
      "El proyector del fondo se ve oscuro",
    );
    expect((await list(1)).length).toBe(seen.length);
    expect(
      await outcome(
        8,
        `select public.list_meeting_observations('${ids.meeting}')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await outcome(
        5,
        `select public.list_meeting_observations('${ids.meeting}')`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await outcome(
        null,
        `select public.list_meeting_observations('${ids.meeting}')`,
      ),
    ).toMatch(/Forbidden|permission denied/);
  });
  it("puede referirse a un bloque, avisa sin texto y no modifica la reunión", async () => {
    const before = (
      await as(
        1,
        `select version from public.meetings where id='${ids.meeting}'`,
      )
    ).rows[0];
    expect(await send(4, "Falta el micrófono", "blk-1")).toBe("ALLOWED");
    expect((await list(2)).some((o) => o.blockKey === "blk-1")).toBe(true);
    const after = (
      await as(
        1,
        `select version from public.meetings where id='${ids.meeting}'`,
      )
    ).rows[0];
    expect(after).toEqual(before);
    const n = await db.query<{
      payload_json: Record<string, unknown>;
      user_id: string;
    }>(
      `select user_id,payload_json from public.assignment_notifications where kind='meeting_observation' and meeting_id='${ids.meeting}'`,
    );
    const users = new Set(n.rows.map((r) => r.user_id));
    expect(users.has(id(1))).toBe(true);
    expect(users.has(id(2))).toBe(true);
    expect(users.has(id(4))).toBe(false);
    expect(JSON.stringify(n.rows)).not.toContain("micrófono");
  });
  it("valida el texto y no hay respuestas", async () => {
    expect(await send(4, "")).toMatch(/Invalid/);
    expect(await send(4, "x".repeat(501))).toMatch(/Invalid/);
    expect(
      await outcome(
        2,
        `select public.reply_meeting_observation('${ids.meeting}','x')`,
      ),
    ).toMatch(/does not exist/);
  });
  it("no se mezcla con el feedback privado", async () => {
    const r = await db.query(
      `select count(*)::int c from private.meeting_feedback`,
    );
    expect((r.rows[0] as { c: number }).c).toBe(0);
  });
});
