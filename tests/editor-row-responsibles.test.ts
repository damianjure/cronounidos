import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SortableBlock } from "@/components/editor/sortable-block";
import { blockSchema, type EditorBlock } from "@/lib/editor/model";

const uid = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const people = [
  { id: uid(1), name: "Ana Martínez" },
  { id: uid(2), name: "Luis Pérez" },
  { id: uid(3), name: "Carla Gómez Ruiz" },
  { id: uid(4), name: "Beto" },
];
const resp = (n: number) => ({
  assignmentId: null,
  personId: uid(n),
  teamId: null,
  roleId: null,
});
const block = (extra: Partial<EditorBlock> = {}): EditorBlock =>
  blockSchema.parse({
    id: null,
    clientKey: uid(100),
    blockTypeId: null,
    teamId: null,
    name: "Alabanza",
    durationSeconds: 1200,
    visibility: "public",
    notes: "",
    fieldSchema: [],
    customFields: {},
    songIds: [],
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [],
    subactivities: [],
    ...extra,
  });
const row = (b: EditorBlock, typeName?: string, list = people) =>
  renderToStaticMarkup(
    h(SortableBlock, {
      block: b,
      typeName,
      people: list,
      time: { label: "10:00", dayOffset: 0 },
      index: 0,
      count: 1,
      selected: false,
      busy: false,
      keyboardActive: false,
      keyboardTarget: false,
      onKeyboardToggle: () => {},
      onKeyboardMove: () => {},
      onKeyboardCancel: () => {},
      onSelect: () => {},
      onMove: () => {},
      onDuration: () => {},
      onFocusDuration: () => {},
      onBlurDuration: () => {},
    }),
  ).replaceAll("<!-- -->", "");
const names = (html: string) =>
  html.match(/<span class="block-people[^"]*"[^>]*>([^<]*)<\/span>/)?.[1];

it("one person: short name on the second line", () => {
  expect(names(row(block({ responsibles: [resp(1)] }), "Música"))).toBe(
    "Ana M.",
  );
});
it("three people: two names and +1", () => {
  const html = row(block({ responsibles: [resp(1), resp(2), resp(3)] }));
  expect(names(html)).toBe("Ana M., Luis P. +1");
});
it("single-word names stay whole", () => {
  expect(names(row(block({ responsibles: [resp(4)] })))).toBe("Beto");
});
it("a guest is marked as such", () => {
  const html = row(block({ guests: [{ name: "Pastor Invitado", role: "" }] }));
  expect(names(html)).toBe("Pastor Invitado (invitado)");
});
it("nobody assigned says so in words", () => {
  const html = row(block());
  expect(names(html)).toBe("Sin responsable");
  expect(html).toContain("block-people-empty");
});
it("free time has no people line, only «Sin actividad»", () => {
  const html = row(block({ kind: "free" }));
  expect(html).toContain("Sin actividad");
  expect(html).not.toContain("Sin responsable");
});
it("parallel activities and Interna are kept before the names", () => {
  const sub = {
    clientKey: uid(200),
    title: "Sonido",
    teamId: null,
    personId: null,
    offsetSeconds: 0,
    durationSeconds: 60,
    notes: "",
    fieldSchema: [],
    customFields: {},
  };
  const html = row(
    block({
      responsibles: [resp(1)],
      visibility: "internal",
      subactivities: [sub] as never,
    }),
  );
  expect(html).toContain("1 paralela");
  expect(html).toContain("Interna");
  expect(names(html)).toBe("Ana M.");
});
it("an unknown person does not break the row", () => {
  expect(names(row(block({ responsibles: [resp(1)] }), undefined, []))).toBe(
    "Persona sin nombre",
  );
});
it("the accessible description carries the full list even when it is cut visually", () => {
  const html = row(block({ responsibles: [resp(1), resp(2), resp(3)] }));
  expect(html).toContain('title="Ana Martínez, Luis Pérez, Carla Gómez Ruiz"');
  expect(html).toContain("visually-hidden");
  expect(html).toMatch(
    /visually-hidden[^>]*>[^<]*Ana Martínez, Luis Pérez, Carla Gómez Ruiz/,
  );
});
it("«Actividad principal» is gone, with or without people", () => {
  expect(row(block({ responsibles: [resp(1)] }))).not.toContain(
    "Actividad principal",
  );
  expect(row(block())).not.toContain("Actividad principal");
});
it("the «N personas» counter is replaced, resources are kept", () => {
  const html = row(block({ responsibles: [resp(1)], resourceIds: [uid(300)] }));
  expect(html).not.toContain("1 persona");
  expect(html).toContain("1 recurso");
});
