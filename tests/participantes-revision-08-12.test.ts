// Meeting screen review 08/12/2026 (owner: «ok» to the eight points) on the
// «Participantes» fold of Personas.
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/participant-actions", () => ({
  addParticipant: vi.fn(),
  confirmParticipant: vi.fn(),
  createGroup: vi.fn(),
  removeParticipant: vi.fn(),
}));
import { PersonasParticipants } from "@/components/meeting/personas-participants";
import { ParticipantTarget } from "@/components/participant-target";
import { PillPicker } from "@/components/pick/pill-picker";

const at = "2026-12-08T12:00:00Z";
const row = (extra: object = {}) => ({
  id: "r1",
  kind: "person",
  personName: "Camila Acosta",
  label: "Camila Acosta",
  blockKey: "b1",
  function: "Bienvenida",
  status: "pending",
  note: null,
  referentName: null,
  confirmedBy: null,
  hasAccount: true,
  canConfirm: false,
  canRemove: false,
  version: 1,
  history: [{ event: "created", status: "pending", note: null, at }],
  ...extra,
});
const board = (rows: object[]) =>
  ({
    rows,
    blocks: [
      { client_key: "b1", name: "Bienvenida" },
      { client_key: "b2", name: "Oración pastoral" },
    ],
    groups: [],
    people: [{ id: "p1", first_name: "Camila", last_name: "Acosta" }],
  }) as never;
const html = async (el: ReturnType<typeof createElement>) => {
  const { prelude } = await prerender(el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const fold = (rows: object[]) =>
  html(createElement(PersonasParticipants, { id: "m1", board: board(rows) }));
const css = readFileSync("src/app/globals.css", "utf8");

describe("Participantes fold", () => {
  it("1 · the person search has one visible label (the search one is for screen readers)", async () => {
    const out = await html(
      createElement(PillPicker, {
        mode: "single",
        options: [{ id: "p1", name: "Ana" }],
        value: [],
        onChange: () => {},
        legend: "Persona",
        searchLabel: "Buscar a la persona",
      }),
    );
    expect(out).toMatch(
      /<label class="sr-only" for="[^"]+">Buscar a la persona<\/label>/,
    );
  });

  it("2 · «Crear grupo» is an outline button, so the fold has one primary", async () => {
    const out = await fold([]);
    expect(out).toMatch(/button-outline[^>]*>Crear grupo</);
  });

  it("3 · says the function once when it is the block's own name", async () => {
    const out = await fold([row()]);
    expect(out).not.toContain("Bienvenida · Bienvenida");
    const other = await fold([row({ blockKey: "b2", function: "Oración" })]);
    expect(other).toContain("Oración pastoral · Oración");
  });

  it("4 · shows the history only when there is more than one answer", async () => {
    expect(await fold([row()])).not.toContain("Historial de respuestas");
    const two = await fold([
      row({
        history: [
          { event: "created", status: "pending", note: null, at },
          { event: "answered", status: "confirmed", note: null, at },
        ],
      }),
    ]);
    expect(two).toContain("Historial de respuestas");
  });

  it("5 · asks the availability reason in plain words", async () => {
    const out = await html(
      createElement(ParticipantTarget, { people: [], groups: [] }),
    );
    expect(out).not.toContain("Motivo de excepción de disponibilidad");
    expect(out).toContain(
      "Si marcó que no podía, ¿por qué participa igual? (opcional)",
    );
  });

  it("6 · the add button names what is being added", async () => {
    const out = await html(
      createElement(ParticipantTarget, { people: [], groups: [] }),
    );
    expect(out).toContain(">Agregar persona</button>");
    expect(await fold([])).not.toContain("Agregar participante o grupo");
  });

  it("7 · the coverage help no longer repeats the count in its title", async () => {
    const out = await fold([row()]);
    expect(out).toContain("<summary>Cómo cuentan en la cobertura</summary>");
  });

  it("8 · the empty title of the fold is 800 like every empty state", () => {
    expect(css).toContain(
      ".vista-personas-reunion .empty-state > h2 { font-weight: var(--weight-heavy); }",
    );
  });
});

describe("team name pill does not restyle the picker pills", () => {
  it("keeps one .team-pill rule (the picker) and a separate .team-tone-pill", () => {
    expect(css.match(/^\.team-pill \{/gm)).toHaveLength(1);
    expect(css).toMatch(/^\.team-tone-pill \{/m);
  });
});
