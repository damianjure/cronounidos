import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { actor, createSeededDb, ids } from "./support/e20-db";

// Owner, 31/12/2026: what the public agenda shows is chosen once, when
// publishing, with a template of the church.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
const ADMIN = 1,
  PROGRAM = 2,
  EDITOR = 3,
  MEMBER = 4,
  FOREIGN = 7;
const json = (value: unknown) =>
  `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;
const metadata = {
  title: "Domingo ficticio",
  date: "2099-03-04",
  startLocalTime: "10:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: null,
  seriesId: null,
};
const block = (name: string, over = {}) => ({
  ...emptyBlock(name),
  durationSeconds: 600,
  ...over,
});
async function publish(meeting: string, blocks: unknown[], more = {}) {
  const { rows } = await db.query<{ version: number }>(
    `select version from public.meetings where id='${meeting}'`,
  );
  const r = await as(
    ADMIN,
    `select public.publish_editor_snapshot('${meeting}',${rows[0].version},${json({ ...metadata, ...more })},${json(blocks)}) s`,
  );
  return r.rows[0].s as Record<string, never>;
}
const agenda = async (meeting: string) =>
  (
    await as(
      null,
      `select activity, to_char(starts_at at time zone timezone,'HH24:MI') at, duration_seconds, sort_order from public.public_agenda('${meeting}')`,
    )
  ).rows;
const card = async (meeting: string) =>
  (
    await as(
      null,
      `select to_char(starts_at at time zone timezone,'HH24:MI') at from public.public_meeting_card('${meeting}')`,
    )
  ).rows;

beforeAll(async () => {
  db = await createSeededDb();
  ({ as } = actor(db));
});
afterAll(async () => await db.close());

it("without names or lines of its own, the agenda and the program read as before", async () => {
  const saved = await publish(ids.meeting, [
    block("Previa", { visibility: "internal" }),
    block("Bienvenida"),
  ]);
  expect(await agenda(ids.meeting)).toEqual([
    {
      activity: "Bienvenida",
      at: "10:10",
      duration_seconds: 600,
      sort_order: 1,
    },
  ]);
  expect(await card(ids.meeting)).toEqual([{ at: "10:10" }]);
  expect(saved.metadata).not.toHaveProperty("publicLines");
  expect(saved.blocks[0]).not.toHaveProperty("publicName");
});

it("shows the written name and the lines at their time, and the program keeps its own", async () => {
  const saved = await publish(
    ids.meeting,
    [
      block("Prédica", { publicName: "  Mensaje " }),
      block("Ofrenda", { visibility: "internal", publicName: "Secreto" }),
    ],
    { publicLines: [{ text: " Café ", offsetMinutes: 5, extra: "x" }] },
  );
  expect(await agenda(ids.meeting)).toEqual([
    { activity: "Mensaje", at: "10:00", duration_seconds: 600, sort_order: 0 },
    { activity: "Café", at: "10:05", duration_seconds: 0, sort_order: -1 },
  ]);
  const snapshot = snapshotSchema.parse(saved);
  expect(snapshot.blocks[0]).toMatchObject({
    name: "Prédica",
    publicName: "Mensaje",
  });
  expect(snapshot.metadata.publicLines).toEqual([
    { text: "Café", offsetMinutes: 5 },
  ]);
});

it("out of the agenda there is no public link at all; with only a line there is", async () => {
  const hidden = [block("Prédica", { visibility: "internal" })];
  await publish(ids.meeting, hidden);
  expect(await agenda(ids.meeting)).toEqual([]);
  expect(await card(ids.meeting)).toEqual([]);
  await publish(ids.meeting, hidden, {
    publicLines: [{ text: "Puertas abiertas", offsetMinutes: 30 }],
  });
  expect(await card(ids.meeting)).toEqual([{ at: "10:30" }]);
  await publish(ids.meeting, [block("Prédica")], {
    publicLines: [{ text: "Puertas abiertas", offsetMinutes: -30 }],
  });
  expect((await agenda(ids.meeting)).map((r) => [r.activity, r.at])).toEqual([
    ["Puertas abiertas", "09:30"],
    ["Prédica", "10:00"],
  ]);
});

it("a saved draft does not change what the anonymous reader sees", async () => {
  await publish(ids.meeting2, [block("Publicada")]);
  const { rows } = await db.query<{ version: number }>(
    `select version from public.meetings where id='${ids.meeting2}'`,
  );
  await as(
    ADMIN,
    `select public.save_editor_snapshot('${ids.meeting2}',${rows[0].version},${json({ ...metadata, publicLines: [{ text: "Borrador", offsetMinutes: 0 }] })},${json([block("Publicada", { publicName: "Otro" })])})`,
  );
  expect((await agenda(ids.meeting2)).map((r) => r.activity)).toEqual([
    "Publicada",
  ]);
});

it("refuses lines or names that are not valid", async () => {
  for (const publicLines of [
    [{ text: "", offsetMinutes: 0 }],
    [{ text: "a", offsetMinutes: -361 }],
    [{ text: "a", offsetMinutes: "-" }],
    [{ text: "a", offsetMinutes: 1441 }],
    Array.from({ length: 11 }, () => ({ text: "a", offsetMinutes: 0 })),
    "x",
  ])
    await expect(
      publish(ids.meeting, [block("A")], { publicLines }),
    ).rejects.toThrow(/Invalid public lines/);
  await expect(
    publish(ids.meeting, [block("A", { publicName: "x".repeat(201) })]),
  ).rejects.toThrow(/Invalid block/);
});

const template = {
  on: true,
  items: [{ name: " Prédica ", publicName: "Mensaje", show: true, otro: 1 }],
  lines: [],
};
const save = (who: number | null, value: unknown = template) =>
  as(
    who,
    `select public.save_public_agenda_template('${ids.org}',${json(value)})`,
  );
const read = async (who: number | null) =>
  (await as(who, `select public.public_agenda_template('${ids.org}') t`))
    .rows[0].t;

it("the template is of whoever publishes or administers, and of nobody else", async () => {
  expect(await read(PROGRAM)).toBeNull();
  await save(PROGRAM);
  const clean = {
    on: true,
    items: [{ name: "Prédica", publicName: "Mensaje", show: true }],
    lines: [],
  };
  expect(await read(ADMIN)).toEqual(clean);
  await save(ADMIN, { ...template, on: false });
  expect(await read(PROGRAM)).toEqual({ ...clean, on: false });
  for (const who of [EDITOR, MEMBER, FOREIGN, null]) {
    await expect(save(who)).rejects.toThrow();
    await expect(read(who)).rejects.toThrow();
  }
  for (const who of [ADMIN, null])
    await expect(
      as(who, "select * from private.public_agenda_templates"),
    ).rejects.toThrow(/permission denied/);
});

it("refuses a template that is not valid and keeps the one it had", async () => {
  const before = await read(ADMIN);
  for (const bad of [
    null,
    { on: "sí", items: [], lines: [] },
    { on: true, items: [{ name: "", show: true }], lines: [] },
    { on: true, items: [{ name: "A", show: 1 }], lines: [] },
    { on: true, items: [], lines: [{ text: "", offsetMinutes: 0 }] },
  ])
    await expect(save(ADMIN, bad)).rejects.toThrow(/Invalid/);
  expect(await read(ADMIN)).toEqual(before);
});
