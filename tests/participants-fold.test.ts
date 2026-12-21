// «Participantes» fold of Personas: the rules of what each participant row says.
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
const board = (rows: object[], blocks?: object[]) =>
  ({
    rows,
    blocks: blocks ?? [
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
const fold = (rows: object[], blocks?: object[]) =>
  html(
    createElement(PersonasParticipants, {
      id: "m1",
      board: board(rows, blocks),
    }),
  );

describe("participant rows", () => {
  it("says the function once when it is the block's own name", async () => {
    const out = await fold([row()]);
    expect(out).not.toContain("Bienvenida · Bienvenida");
    const other = await fold([row({ blockKey: "b2", function: "Oración" })]);
    expect(other).toContain("Camila Acosta · Oración");
  });

  it("shows the history only when there is more than one answer", async () => {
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

  it("orders the rows like the program", async () => {
    const out = await fold(
      [row({ id: "r2", blockKey: "b2", personName: "Juan Pérez" }), row()],
      [
        { client_key: "b1", name: "Bienvenida", start: "10:30" },
        { client_key: "b2", name: "Oración pastoral", start: "11:00" },
      ],
    );
    expect(out.indexOf("Camila Acosta")).toBeLessThan(
      out.indexOf("Juan Pérez"),
    );
  });

  it("offers one change on an answered row and says who answered", async () => {
    const answerable = row({ canConfirm: true, canRemove: true });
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
    expect(out).toContain("Lo confirmó Martín · 8/12 09:00");
    expect(out).toMatch(/value="unavailable"[^>]*>Cambiar a «No puede»</);
    expect(out).not.toMatch(/value="confirmed"[^>]*>Confirmado</);
    const no = await fold([{ ...answerable, status: "unavailable" }]);
    expect(no).toMatch(/value="confirmed"[^>]*>Cambiar a «Confirmado»</);
  });
});
