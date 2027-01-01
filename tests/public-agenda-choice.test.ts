import { expect, it } from "vitest";
import {
  agendaSummary,
  lineOffset,
  lineTime,
  rememberedTemplate,
  startingChoice,
  templateChoice,
  withAgendaChoice,
  type AgendaTemplate,
} from "@/lib/editor/public-agenda";
import {
  emptyBlock,
  type EditorBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";

const block = (name: string, over: Partial<EditorBlock> = {}): EditorBlock => ({
  ...emptyBlock(name),
  ...over,
});
const template: AgendaTemplate = {
  on: true,
  items: [
    { name: "Prédica", publicName: "Mensaje", show: true },
    { name: "Ofrenda", publicName: "", show: false },
  ],
  lines: [{ text: "Café para todos", offsetMinutes: 90 }],
};
const shown = (choice: ReturnType<typeof startingChoice>) =>
  choice.rows.filter((r) => r.show).map((r) => r.publicName || r.name);

it("the template chooses, and an activity it does not know stays hidden", () => {
  const blocks = [
    block("  prédica "),
    block("Ofrenda"),
    block("Reunión de equipo"),
    block("Sección", { kind: "header" }),
  ];
  const choice = startingChoice(blocks, [], template, null);
  expect(choice.on).toBe(true);
  expect(shown(choice)).toEqual(["Mensaje"]);
  expect(choice.rows).toHaveLength(3);
  expect(choice.lines).toEqual(template.lines);
  expect(startingChoice(blocks, [], { ...template, on: false }, null).on).toBe(
    false,
  );
});

it("without a template each activity starts as it was", () => {
  const blocks = [block("A"), block("B", { visibility: "internal" })];
  const choice = startingChoice(blocks, [], null, null);
  expect(shown(choice)).toEqual(["A"]);
  expect(choice.on).toBe(true);
  expect(startingChoice([blocks[1]], [], null, null).on).toBe(false);
});

it("publishing again keeps what was published; only what is new follows the template", () => {
  const kept = block("Ofrenda", { publicName: "Momento de dar" });
  const hidden = block("Prédica", { visibility: "internal" });
  const added = block("Anuncio nuevo");
  const choice = startingChoice(
    [kept, hidden, added],
    [],
    template,
    new Set([kept.clientKey, hidden.clientKey]),
  );
  expect(choice.on).toBe(true);
  expect(shown(choice)).toEqual(["Momento de dar"]);
  // The template's lines are not added to a meeting already published.
  expect(choice.lines).toEqual([]);
});

it("a meeting published out of the agenda stays out, with the template ready if it is turned on", () => {
  const was = block("Prédica", { visibility: "internal" });
  const added = block("Otra");
  const choice = startingChoice(
    [was, added],
    [],
    template,
    new Set([was.clientKey]),
  );
  expect(choice.on).toBe(false);
  expect(shown(choice)).toEqual(["Mensaje"]);
});

it("writes the choice on the program, and out of the agenda nothing is public", () => {
  const blocks = [
    block("Prédica"),
    block("Ofrenda"),
    block("T", { kind: "header" }),
  ];
  const snapshot = {
    metadata: { title: "X" },
    blocks,
  } as unknown as EditorSnapshot;
  const choice = startingChoice(blocks, [], template, null);
  const sent = withAgendaChoice(snapshot, {
    ...choice,
    lines: [...choice.lines, { text: "  ", offsetMinutes: 0 }],
  });
  expect(sent.blocks.map((b) => [b.visibility, b.publicName])).toEqual([
    ["public", "Mensaje"],
    ["internal", undefined],
    ["public", undefined],
  ]);
  expect(sent.metadata.publicLines).toEqual(template.lines);
  const off = withAgendaChoice(snapshot, { ...choice, on: false });
  expect(off.blocks.slice(0, 2).map((b) => b.visibility)).toEqual([
    "internal",
    "internal",
  ]);
  expect(off.metadata.publicLines).toBeUndefined();
});

it("remembers this choice and keeps what it knew of other activities", () => {
  const choice = startingChoice([block("Bienvenida")], [], null, null);
  const next = rememberedTemplate(template, choice);
  expect(next.items.map((i) => [i.name, i.show])).toEqual([
    ["Bienvenida", true],
    ["Prédica", true],
    ["Ofrenda", false],
  ]);
  expect(next.lines).toEqual([]);
});

it("says how much is seen, and turns a time into minutes from the start", () => {
  const choice = startingChoice(
    [block("Prédica"), block("Ofrenda")],
    [],
    template,
    null,
  );
  expect(agendaSummary(choice)).toBe(
    "Se ve 1 de 2 actividades y 1 renglón tuyo",
  );
  expect(agendaSummary({ ...choice, rows: [], lines: [] })).toBe(
    "No se ve ninguna actividad",
  );
  expect(lineTime("11:00", 90)).toBe("12:30");
  expect(lineOffset("11:00", "12:30")).toBe(90);
  expect(lineOffset("23:30", "00:15")).toBe(45);
  // Before the start it is that same day, never the next one.
  expect(lineOffset("11:00", "10:30")).toBe(-30);
  expect(lineTime("11:00", -30)).toBe("10:30");
  expect(lineOffset("00:10", "23:50")).toBe(-20);
  expect(lineTime("00:10", -20)).toBe("23:50");
  expect(lineOffset("11:00", "22:00")).toBe(660);
  for (const time of ["05:00", "05:01", "04:59", "00:00", "23:59"])
    expect(lineTime("11:00", lineOffset("11:00", time))).toBe(time);
});

it("the settings list what the template knows, then the other activities, hidden", () => {
  const activities = [
    { name: "prédica", show: true },
    { name: "Anuncios", show: true },
  ];
  const choice = templateChoice(template, activities);
  expect(choice.rows.map((r) => [r.name, r.show])).toEqual([
    ["Prédica", true],
    ["Ofrenda", false],
    ["Anuncios", false],
  ]);
  expect(templateChoice(null, activities).rows.every((r) => r.show)).toBe(true);
});

it("of two activities with one name, the hidden one decides for the next meetings", () => {
  const row = (clientKey: string, show: boolean) => ({
    clientKey,
    name: "Aviso",
    free: false,
    show,
    publicName: "",
  });
  for (const rows of [
    [row("a", true), row("b", false)],
    [row("a", false), row("b", true)],
  ])
    expect(
      rememberedTemplate(null, { on: true, rows, lines: [] }).items,
    ).toEqual([{ name: "Aviso", publicName: "", show: false }]);
});
