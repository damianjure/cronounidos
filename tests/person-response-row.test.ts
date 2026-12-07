import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PersonResponseRow } from "@/components/confirmations/person-response-row";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: async () => {},
  saveAssignmentNote: async () => {},
  answerLiveReplacement: async () => {},
}));
import { groupByPerson } from "@/lib/confirmations/model";

const meetingId = "10000000-0000-4000-8000-000000000001";
const personId = "20000000-0000-4000-8000-000000000101";
const person = groupByPerson([
  {
    id: "30000000-0000-4000-8000-000000000301",
    status: "pending",
    respondedAt: null,
    personId,
    personName: "Persona 1",
    teamName: "Música",
    roleName: "Voz",
    activity: "Alabanza",
    history: [],
    canEditNote: false,
    note: null,
  },
] as never)[0];

const draw = (props: { open: boolean; saved?: boolean; volver?: "personas" }) =>
  renderToStaticMarkup(
    createElement(PersonResponseRow, {
      meetingId,
      person,
      showAll: false,
      saved: props.saved ?? false,
      open: props.open,
      volver: props.volver,
    }),
  );

describe("PersonResponseRow", () => {
  it("cerrada: nombre, puesto y estado en la fila; sin el atributo open", () => {
    const html = draw({ open: false });
    expect(html).toContain('class="team-accordion person-row"');
    expect(html).not.toContain('person-row" open');
    expect(html).toContain("Persona 1");
    expect(html).toContain("Voz, 1 actividad");
    expect(html).toContain("Pendiente");
    expect(html).toContain('id="respuesta-' + personId + '"');
  });

  it("abierta: lleva open y el aviso de guardado solo si se acaba de guardar", () => {
    expect(draw({ open: true })).toContain('person-row" open=""');
    expect(draw({ open: true })).not.toContain("Respuesta guardada");
    expect(draw({ open: true, saved: true })).toContain("Respuesta guardada");
  });

  it("sin volver conserva Confirmaciones; con volver las respuestas vuelven a Personas", () => {
    expect(draw({ open: true })).not.toContain('name="volver"');
    expect(draw({ open: true, volver: "personas" })).toContain(
      'name="volver" value="personas"',
    );
  });
});
