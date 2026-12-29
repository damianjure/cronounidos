import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { DetailPanel } from "@/components/editor/detail-panel";

const sub = (offsetSeconds: number, durationSeconds: number) => ({
  clientKey: crypto.randomUUID(),
  title: "Ofrenda",
  teamId: null,
  personId: null,
  offsetSeconds,
  durationSeconds,
  notes: "",
  fieldSchema: [],
  customFields: {},
});

const messageFor = (offset: number, duration: number) => {
  const block = {
    ...emptyBlock("Alabanza"),
    durationSeconds: 60,
    subactivities: [sub(offset, duration)],
  };
  const result = snapshotSchema.safeParse({
    meetingId: crypto.randomUUID(),
    version: 1,
    revisionId: null,
    publishedRevisionId: null,
    metadata: {
      title: "Prueba ficticia",
      date: "2026-10-18",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    },
    blocks: [block],
  });
  return result.success ? null : result.error.issues[0].message;
};

describe("F05: the duration warning names the sub-activity", () => {
  it("too long for its start: says the interval and the longest duration", () => {
    expect(messageFor(30, 60)).toBe(
      "«Ofrenda» va de 30 s a 1 min 30 s y «Alabanza» dura 1 min: poné «Dura» en 30 s o menos.",
    );
  });
  it("starts after the block ends: says the latest start", () => {
    expect(messageFor(70, 20)).toBe(
      "«Ofrenda» va de 1 min 10 s a 1 min 30 s y «Alabanza» dura 1 min: poné «Empieza a los» en 40 s o menos.",
    );
  });
  it("neither field alone fixes it: says both", () => {
    expect(messageFor(70, 80)).toBe(
      "«Ofrenda» va de 1 min 10 s a 2 min 30 s y «Alabanza» dura 1 min: poné «Empieza a los» en 0 min y «Dura» en 1 min o menos.",
    );
  });
  it("fits exactly: no warning", () => {
    expect(messageFor(30, 30)).toBeNull();
  });
});

it("simultaneous activities are in minutes, and one that is not whole is written out", () => {
  const block = { ...emptyBlock("Alabanza"), subactivities: [sub(90, 300)] };
  const html = renderToStaticMarkup(
    h(DetailPanel, {
      active: block,
      activeFree: false,
      activeHeader: false,
      activeLean: false,
      busy: false,
      catalog: {
        teams: [],
        people: [],
        roles: [],
        songs: [],
        announcements: [],
        messages: [],
        resources: [],
        blockTypes: [],
        meetingTypes: [],
        series: [],
      },
      detailTab: "contenido",
      snapshot: { metadata: { date: "2027-01-01" }, blocks: [block] },
      unavailable: [],
      converting: null,
      edit: vi.fn(),
    } as unknown as Parameters<typeof DetailPanel>[0]),
  );
  expect(html).toContain("Empieza a los (minutos)");
  expect(html).toContain("Dura (minutos)");
  expect(html).not.toContain("segundos");
  expect(html).toContain('value="1.5"');
  expect(html).toContain(">1 min 30 s<");
  // The five whole minutes need no second reading.
  expect(html).toContain('value="5"');
  expect(html).not.toContain(">5 min<");
  expect(html).toContain("No aparecen en En vivo.");
});
