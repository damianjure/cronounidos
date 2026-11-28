import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  createWorld,
  foreignMeeting,
  meeting,
  music,
  multimedia,
  sound,
  org,
} from "../helpers/music-fixture";

// U7 — minimal requests. Senders: area Responsables, Producción (and Admin) and
// the pastor (special role Consulta). Recipient: an area or the pastor. The
// first answer closes the request. No chat, forwarding or attachments.
let db: Db;
const send = (
  u: number | null,
  to: { team?: string; user?: string },
  body = "Necesitamos la letra",
  m = meeting,
) =>
  as(
    db,
    u,
    `select public.create_request('${m}',${to.team ? `'${to.team}'` : "null"},${to.user ? `'${to.user}'` : "null"},'${body}') as id`,
  );
const answer = (u: number | null, rid: string, text = "Listo") =>
  as(db, u, `select public.answer_request('${rid}','${text}')`);
const list = async (u: number | null) =>
  (await as(db, u, `select public.list_requests() as r`)).rows[0].r as {
    id: string;
    state: string;
    answer: string | null;
    canAnswer: boolean;
  }[];
const notices = async (u: number, kind: string) =>
  (
    await as(
      db,
      u,
      `select payload_json from public.assignment_notifications where kind='${kind}'`,
    )
  ).rows.map((r) => r.payload_json);
const pastorId = "96000000-0000-4000-8000-000000000009";

beforeAll(async () => {
  db = await createWorld(PRODUCTION_CLEANUP);
});
afterAll(async () => await db.close());

describe("who sends", () => {
  it("lets area Responsables, Producción, Admin and the pastor", async () => {
    for (const u of [U.musicResp, U.soundResp, U.production, U.admin, U.pastor])
      expect((await send(u, { team: multimedia })).rows[0].id).toBeTruthy();
  });
  it("refuses Colabora, Solo ve, plain members, foreign and anon", async () => {
    for (const u of [
      U.mmCollab,
      U.musicCollab,
      U.musicViewer,
      U.assigned,
      U.plain,
      U.foreignResp,
      null,
    ])
      await expect(send(u, { team: multimedia })).rejects.toThrow();
  });
  it("validates recipient, text and meeting", async () => {
    await expect(send(U.musicResp, {})).rejects.toThrow(/Invalid recipient/);
    await expect(
      send(U.musicResp, { team: multimedia, user: pastorId }),
    ).rejects.toThrow(/Invalid recipient/);
    await expect(
      send(U.musicResp, { user: "96000000-0000-4000-8000-000000000004" }),
    ).rejects.toThrow(/Invalid recipient/);
    await expect(send(U.musicResp, { team: multimedia }, "  ")).rejects.toThrow(
      /Invalid text/,
    );
    await expect(
      send(U.musicResp, { team: multimedia }, "x".repeat(1001)),
    ).rejects.toThrow(/Invalid text/);
    await expect(
      send(U.musicResp, { team: multimedia }, "hola", foreignMeeting),
    ).rejects.toThrow(/Forbidden/);
  });
  it("can ask the pastor, who is the recipient by account", async () => {
    expect(
      (await send(U.mmResp, { user: pastorId }, "¿Qué versículos?")).rows[0].id,
    ).toBeTruthy();
  });
});

describe("pastor recipients", () => {
  it("are listed to senders only", async () => {
    const r = await as(
      db,
      U.mmResp,
      `select user_id from public.pastor_recipients('${org}')`,
    );
    expect(r.rows.map((x) => x.user_id)).toEqual([pastorId]);
    for (const u of [U.mmCollab, U.plain, U.musicViewer, null])
      await expect(
        as(db, u, `select * from public.pastor_recipients('${org}')`),
      ).rejects.toThrow();
  });
});

describe("who reads", () => {
  it("shows the sender, the recipient area leads/collaborators and Producción/Admin, and nobody else", async () => {
    await send(U.soundResp, { team: music }, "Pedido para Música");
    const sees = async (u: number | null, needle: string) =>
      (await list(u).catch(() => [])).some((r) =>
        JSON.stringify(r).includes(needle),
      );
    expect(await sees(U.soundResp, "Pedido para Música")).toBe(true);
    expect(await sees(U.musicResp, "Pedido para Música")).toBe(true);
    expect(await sees(U.musicCollab, "Pedido para Música")).toBe(true);
    expect(await sees(U.production, "Pedido para Música")).toBe(true);
    expect(await sees(U.admin, "Pedido para Música")).toBe(true);
    for (const u of [
      U.musicViewer,
      U.mmResp,
      U.mmCollab,
      U.pastor,
      U.plain,
      U.streamCollab,
      U.foreignResp,
      null,
    ])
      expect(await sees(u, "Pedido para Música")).toBe(false);
  });
  it("keeps requests to the pastor private to sender, pastor and Producción", async () => {
    const sees = async (u: number | null) =>
      (await list(u).catch(() => [])).some((r) =>
        JSON.stringify(r).includes("Qué versículos"),
      );
    expect(await sees(U.mmResp)).toBe(true);
    expect(await sees(U.pastor)).toBe(true);
    expect(await sees(U.production)).toBe(true);
    for (const u of [U.soundResp, U.musicResp, U.plain, null])
      expect(await sees(u)).toBe(false);
  });
  it("blocks reading the table directly", async () => {
    for (const u of [U.admin, U.production, U.mmResp, null])
      await expect(
        as(db, u, `select * from public.meeting_requests`),
      ).rejects.toThrow();
  });
});

describe("answering", () => {
  it("is limited to the recipient area (Responsable, Colabora) or the pastor, and the first answer closes it", async () => {
    const id = (
      await send(U.production, { team: sound }, "¿Hay micrófono de diadema?")
    ).rows[0].id as string;
    for (const u of [U.musicResp, U.mmResp, U.plain, U.pastor, null])
      await answer(u, id).then(
        () => {
          throw new Error(`user ${u} answered`);
        },
        () => undefined,
      );
    await answer(U.assigned, id, "Sí, hay dos"); // Colabora of the recipient area
    await expect(answer(U.soundResp, id, "Otra")).rejects.toThrow(
      /Already answered/,
    );
    await expect(answer(U.admin, id, "Otra")).rejects.toThrow(
      /Already answered/,
    );
    const mine = (await list(U.production)).find((r) => r.id === id)!;
    expect(mine.state).toBe("answered");
    expect(mine.answer).toBe("Sí, hay dos");
  });
  it("lets the pastor answer with the verses and only the typed text is stored", async () => {
    const id = (
      await send(U.mmResp, { user: pastorId }, "Versículos del domingo")
    ).rows[0].id as string;
    await expect(answer(U.mmResp, id, "yo")).rejects.toThrow();
    await answer(U.pastor, id, "Juan 3:16 y Salmo 23");
    const r = (await list(U.mmResp)).find((x) => x.id === id)!;
    expect(r).toMatchObject({
      state: "answered",
      answer: "Juan 3:16 y Salmo 23",
    });
    expect(Object.keys(r).sort()).not.toContain("outline");
  });
  it("tells the sender and the recipients in the bell, and nothing to unrelated people", async () => {
    expect(
      (await notices(U.mmResp, "request_received")).length,
    ).toBeGreaterThan(0);
    expect(
      (await notices(U.mmCollab, "request_received")).length,
    ).toBeGreaterThan(0);
    expect(
      (await notices(U.pastor, "request_received")).length,
    ).toBeGreaterThan(0);
    expect(
      (await notices(U.mmResp, "request_answered")).length,
    ).toBeGreaterThan(0);
    expect(await notices(U.plain, "request_received")).toHaveLength(0);
    expect(await notices(U.musicViewer, "request_received")).toHaveLength(0);
  });
  it("has no forwarding: only answer, no recipient change", async () => {
    const fns = (
      await db.query<{ proname: string }>(
        `select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname in ('create_request','answer_request','list_requests','forward_request','update_request','delete_request','reassign_request','reply_request')`,
      )
    ).rows
      .map((r) => r.proname)
      .sort();
    expect(fns).toEqual(["answer_request", "create_request", "list_requests"]);
  });
  it("cannot be created on a finished meeting", async () => {
    await db.exec(
      `update public.meetings set status='cancelled' where id='${meeting}'`,
    );
    await expect(send(U.musicResp, { team: multimedia })).rejects.toThrow(
      /Forbidden|Closed/,
    );
    await db.exec(
      `update public.meetings set status='draft' where id='${meeting}'`,
    );
    expect(org).toBeTruthy();
  });
});
