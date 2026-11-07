import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  blockSchema,
  headerBlock,
  emptyBlock,
  plannedTimes,
  snapshotSchema,
  isHeaderBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { sectionRange } from "@/lib/agenda/model";

const metadata = {
  title: "Programa",
  date: "2026-11-07",
  startLocalTime: "09:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: null,
  seriesId: null,
};
const snapshot = (blocks: ReturnType<typeof emptyBlock>[]): EditorSnapshot => ({
  meetingId: crypto.randomUUID(),
  version: 1,
  revisionId: null,
  publishedRevisionId: null,
  metadata,
  blocks,
});

it("a header is named, has no time and nothing assigned", () => {
  const h = headerBlock("Bloque 3");
  expect(isHeaderBlock(h)).toBe(true);
  expect(h.durationSeconds).toBe(0);
  expect(blockSchema.parse(h).kind).toBe("header");
  expect(snapshotSchema.safeParse(snapshot([h])).success).toBe(true);
});

it("a header with time, guests or parts is rejected", () => {
  const h = headerBlock("Bloque 3");
  expect(
    snapshotSchema.safeParse(snapshot([{ ...h, durationSeconds: 60 }])).success,
  ).toBe(false);
  expect(
    snapshotSchema.safeParse(
      snapshot([{ ...h, guests: [{ name: "Ana", role: "" }] }]),
    ).success,
  ).toBe(false);
});

it("a header does not move the times of the rows around it", () => {
  const a = { ...emptyBlock("A"), durationSeconds: 1800 };
  const b = { ...emptyBlock("B"), durationSeconds: 1800 };
  const without = plannedTimes(metadata, [a, b]).map((t) => t.label);
  const withHeader = plannedTimes(metadata, [a, headerBlock("Sección"), b]).map(
    (t) => t.label,
  );
  expect([withHeader[0], withHeader[2]]).toEqual(without);
});

it("the section range runs from its first row to its last row", () => {
  const rows = [
    { header: true, start: "09:30" },
    { start: "09:30", end: "10:15" },
    { start: "10:15", end: "11:00" },
    { header: true, start: "11:00" },
    { start: "11:00", end: "11:30" },
  ];
  expect(sectionRange(rows, 0)).toBe("09:30–11:00");
  expect(sectionRange(rows, 3)).toBe("11:00–11:30");
  expect(sectionRange([{ header: true, start: "09:00" }], 0)).toBe("");
});

it("the migration is additive and keeps headers out of live, public and timing", () => {
  const sql = readFileSync(
    "supabase/migrations/20261107090000_section_headers.sql",
    "utf8",
  );
  expect(sql).toContain("check (kind in ('activity', 'free', 'header'))");
  expect(sql).toMatch(/b\.kind<>'header'\)/); // live snapshot
  expect(sql).toMatch(/kind<>'header' order by/); // public agenda + first live block
  expect(sql).toContain("b.kind <> 'header'"); // timing report
  expect(sql).not.toMatch(/drop (table|column)/i);
});
