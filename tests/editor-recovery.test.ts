import { describe, expect, it } from "vitest";
import { saveWithRecovery } from "../src/lib/editor/recovery";
import { optimisticSave } from "../src/lib/editor/transaction";
import { emptyBlock, type EditorSnapshot } from "../src/lib/editor/model";

const base: EditorSnapshot = {
  meetingId: "11111111-1111-4111-8111-111111111111",
  version: 3,
  revisionId: null,
  publishedRevisionId: null,
  metadata: {
    title: "Reunión ficticia",
    date: "2029-11-04",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  },
  blocks: [emptyBlock("A")],
};
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const read = (s: EditorSnapshot) => () =>
  Promise.resolve({ ok: true as const, snapshot: s });

describe("a lost response is checked against the real state before it is reported", () => {
  it("save: the write landed, so it is a success with the persisted version", async () => {
    const persisted = { ...base, version: 4 };
    const out = await saveWithRecovery({
      send: lost,
      read: read(persisted),
      sent: base,
      publish: false,
    });
    expect(out).toEqual(persisted);
  });
  it("save: version + 1 with someone else's content is NOT reported as mine (EDIT-8)", async () => {
    const theirs = {
      ...base,
      version: 4,
      metadata: { ...base.metadata, title: "Otro título" },
    };
    await expect(
      saveWithRecovery({
        send: lost,
        read: read(theirs),
        sent: base,
        publish: false,
      }),
    ).rejects.toThrow("Otra persona modificó la reunión");
  });
  it("save: stored row ids and key order do not hide a landed write", async () => {
    const stored = {
      ...base,
      version: 4,
      blocks: base.blocks.map((b) => ({
        ...Object.fromEntries(Object.entries(b).reverse()),
        id: "22222222-2222-4222-8222-222222222222",
      })),
    } as EditorSnapshot;
    expect(
      await saveWithRecovery({
        send: lost,
        read: read(stored),
        sent: base,
        publish: false,
      }),
    ).toEqual(stored);
  });
  it("publish: landed when a new published revision exists", async () => {
    const persisted = { ...base, version: 4, publishedRevisionId: "rev-1" };
    expect(
      await saveWithRecovery({
        send: lost,
        read: read(persisted),
        sent: base,
        publish: true,
      }),
    ).toEqual(persisted);
  });
  it("publish: version moved but nothing was published is not a success", async () => {
    await expect(
      saveWithRecovery({
        send: lost,
        read: read({ ...base, version: 4 }),
        sent: base,
        publish: true,
      }),
    ).rejects.toThrow(/no se publicó/i);
  });
  it("did not land: says so in Spanish, with a retry hint, blaming nobody", async () => {
    const err = await saveWithRecovery({
      send: lost,
      read: read(base),
      sent: base,
      publish: false,
    }).catch((e: Error) => e.message);
    expect(err).toMatch(/conexión/);
    expect(err).toMatch(/no se guardó/i);
    expect(err).not.toMatch(/otra persona|Failed to fetch/);
  });
  it("someone else really moved the version: then it says so", async () => {
    await expect(
      saveWithRecovery({
        send: lost,
        read: read({ ...base, version: 9 }),
        sent: base,
        publish: false,
      }),
    ).rejects.toThrow(/Otra persona/);
  });
  it("cannot read the state either: admits it does not know, no accusation", async () => {
    const err = await saveWithRecovery({
      send: lost,
      read: lost,
      sent: base,
      publish: true,
    }).catch((e: Error) => e.message);
    expect(err).toMatch(/no sabemos|no pudimos confirmar/i);
    expect(err).not.toMatch(/otra persona|Failed to fetch/);
  });
  it("a normal server answer passes through untouched", async () => {
    const ok = { ...base, version: 4 };
    expect(
      await saveWithRecovery({
        send: () => Promise.resolve({ ok: true as const, snapshot: ok }),
        read: lost,
        sent: base,
        publish: false,
      }),
    ).toEqual(ok);
    await expect(
      saveWithRecovery({
        send: () =>
          Promise.resolve({
            ok: false as const,
            message: "Otra persona modificó la reunión.",
          }),
        read: lost,
        sent: base,
        publish: false,
      }),
    ).rejects.toThrow("Otra persona modificó la reunión.");
  });
});

it("a raw network error never reaches the screen in English", async () => {
  const out = await optimisticSave(base, base, lost, () => {});
  expect(out.ok).toBe(false);
  expect(out.ok === false && out.error).toMatch(/conexión/);
  expect(out.ok === false && out.error).not.toContain("Failed to fetch");
});

// DESIGN.md «Cómo compactar un texto largo»: what stays on screen fits in 100,
// and does not repeat the «Recargar para comprobar» button under it.
it("an unconfirmed save says it in one short line", async () => {
  const lost = async (): Promise<never> => {
    throw new TypeError("Failed to fetch");
  };
  const err = await saveWithRecovery({
    send: lost,
    read: lost,
    sent: { version: 1 } as never,
    publish: false,
  }).catch((e: Error) => e.message);
  expect(err).toBe("Sin conexión. No sabemos si se guardó.");
});
