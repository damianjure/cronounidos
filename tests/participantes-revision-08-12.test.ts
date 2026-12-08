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
    expect(other).toContain("Camila Acosta · Oración");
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

// Owner, 08/12/2026: «que venga plegada por defecto nota», the block or
// function «mucho más destacado», then «la variante 2» of the wireframe: each
// participant is a row that opens, the state beside the person, and symbols
// instead of words «cuando el ancho no dé».
describe("Participant row (variant 2)", () => {
  const answerable = row({ canConfirm: true, canRemove: true });
  const timed = (rows: object[]) =>
    html(
      createElement(PersonasParticipants, {
        id: "m1",
        board: {
          ...(board(rows) as object),
          blocks: [
            { client_key: "b1", name: "Bienvenida", start: "10:30" },
            { client_key: "b2", name: "Oración pastoral", start: "11:00" },
          ],
        } as never,
      }),
    );

  it("is a closed row whose summary leads with the time and the block", async () => {
    const out = await timed([row()]);
    expect(out).toContain(
      '<details class="participant-row" aria-label="Camila Acosta">',
    );
    expect(out).not.toMatch(/<details class="participant-row"[^>]* open/);
    expect(out).toMatch(
      /<summary><span class="participant-when"><time>10:30<\/time> <strong class="participant-role">Bienvenida<\/strong><\/span>/,
    );
  });

  it("puts the state beside the person, with the function after the name", async () => {
    const out = await timed([row({ blockKey: "b2", function: "Oración" })]);
    expect(out).toMatch(
      /<span class="participant-who"><span>Camila Acosta · Oración<\/span><span class="pill" data-state="pending">/,
    );
  });

  it("keeps a symbol for each state, so a narrow row can show only the symbol", async () => {
    const out = await fold([
      row(),
      row({ id: "r2", status: "confirmed" }),
      row({ id: "r3", status: "unavailable" }),
    ]);
    for (const [state, icon, text] of [
      ["pending", "⚠︎", "Pendiente"],
      ["confirmed", "✓", "Confirmado"],
      ["unavailable", "✕", "No puede"],
    ])
      expect(out).toContain(
        `<span class="pill" data-state="${state}"><span class="pill-icon" aria-hidden="true">${icon}</span><span class="pill-text">${text}</span></span>`,
      );
  });

  it("swaps the words for the symbols only when the row is narrow", () => {
    expect(css).toContain(".participant-row { container-type: inline-size; }");
    expect(css).toMatch(
      /@container \(max-width: 15rem\) \{\s*\.participant-row \.pill-text \{[^}]*clip-path: inset\(50%\);/,
    );
  });

  it("stacks the two answers when the row is narrow, so nothing is cut", () => {
    expect(css).toMatch(
      /@container \(max-width: 15rem\) \{[^@]*\.participant-answer \{ grid-template-columns: 1fr; \}/,
    );
  });

  it("orders the rows like the program", async () => {
    const out = await timed([
      row({ id: "r2", blockKey: "b2", personName: "Juan Pérez" }),
      row(),
    ]);
    expect(out.indexOf("Camila Acosta")).toBeLessThan(
      out.indexOf("Juan Pérez"),
    );
  });

  it("answers a pending row with two outline buttons", async () => {
    const out = await fold([answerable]);
    expect(out).toContain("Responder por Camila");
    expect(out).toMatch(/<form id="participant-r1"/);
    expect(out).toMatch(
      /button-outline"[^>]*value="confirmed" name="status">Confirmó</,
    );
    expect(out).toMatch(
      /button-outline"[^>]*value="unavailable" name="status">No puede</,
    );
    // The only primary of the fold stays «Agregar persona».
    expect(out.split("Agregar al bloque")[0]).not.toContain("button-primary");
  });

  it("offers one change on an answered row and says who answered", async () => {
    const out = await fold([
      {
        ...answerable,
        status: "confirmed",
        confirmedBy: "Martín",
        history: [
          { event: "created", status: "pending", note: null, at },
          { event: "responded", status: "confirmed", note: null, at },
        ],
      },
    ]);
    expect(out).toContain("Confirmó Martín · 8/12 09:00");
    expect(out).toMatch(/value="unavailable"[^>]*>Cambiar a «No puede»</);
    expect(out).not.toContain(">Confirmó<");
    const no = await fold([{ ...answerable, status: "unavailable" }]);
    expect(no).toMatch(/value="confirmed"[^>]*>Cambiar a «Confirmado»</);
  });

  it("folds the note beside «Quitar» and still sends it with the answer", async () => {
    const out = await fold([answerable]);
    expect(out).toMatch(
      /<div class="participant-foot"><details class="participant-note"><summary>Nota<\/summary>/,
    );
    expect(out).not.toMatch(/<details class="participant-note" open/);
    expect(out).toMatch(/<input form="participant-r1"[^>]*name="note"/);
    expect(out).toMatch(
      /<\/details><form[^>]*><input type="hidden"[\s\S]*?>Quitar<\/button>/,
    );
    expect(out).not.toContain('class="overflow-menu"');
  });

  it("opens the note when it already has one", async () => {
    const out = await fold([{ ...answerable, note: "Llega tarde" }]);
    expect(out).toMatch(/<details class="participant-note" open="">/);
  });

  it("draws the block at 16/700 in the text color", () => {
    expect(css).toContain(
      ".participant-row .participant-role { font-size: var(--text-md); font-weight: var(--weight-bold); color: var(--text); }",
    );
  });
});

describe("team name pill does not restyle the picker pills", () => {
  it("keeps one .team-pill rule (the picker) and a separate .team-tone-pill", () => {
    expect(css.match(/^\.team-pill \{/gm)).toHaveLength(1);
    expect(css).toMatch(/^\.team-tone-pill \{/m);
  });
});
