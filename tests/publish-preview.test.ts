import { describe, expect, it } from "vitest";
import { describePublish } from "@/lib/editor/publish-preview";

const base = {
  recipients: 9,
  positions: { unassigned: 0, pending: 0, criticalUnassigned: 0 },
};
describe("ventana de publicación", () => {
  it("dice a cuántas personas se avisa, en singular y plural", () => {
    expect(describePublish(base).facts).toEqual(["Se avisará a 9 personas."]);
    expect(describePublish({ ...base, recipients: 1 }).facts).toEqual([
      "Se avisará a 1 persona.",
    ]);
    expect(describePublish({ ...base, recipients: 0 }).facts).toEqual([
      "No se avisará a nadie.",
    ]);
  });
  it("junta lo que hay que mirar en una lista aparte, lo más grave primero", () => {
    expect(
      describePublish({
        ...base,
        overlaps: 1,
        positions: { unassigned: 2, pending: 1, criticalUnassigned: 1 },
      }).review,
    ).toEqual([
      "1 solapamiento de horario",
      "1 puesto crítico sin asignar",
      "1 puesto sin asignar",
      "1 por confirmar",
    ]);
    expect(describePublish({ ...base, overlaps: 2 }).review).toEqual([
      "2 solapamientos de horario",
    ]);
  });
  it("sin pendientes no hay lista", () => {
    expect(describePublish({ ...base, overlaps: 0 }).review).toEqual([]);
    expect(describePublish(base).review).toEqual([]);
  });
  it("sin destinatarios explica la causa cuando hay asignados sin cuenta", () => {
    expect(
      describePublish({ ...base, recipients: 0, assignedWithoutAccount: 6 })
        .facts,
    ).toEqual(["No se avisará a nadie: 6 asignados no tienen cuenta."]);
  });
  it("con destinatarios aclara a quién no llega el aviso", () => {
    expect(
      describePublish({ ...base, recipients: 3, assignedWithoutAccount: 1 })
        .facts,
    ).toEqual([
      "Se avisará a 3 personas.",
      "1 asignado no tiene cuenta y no recibe aviso.",
    ]);
  });
  it("dice que la reunión aparece en la agenda pública solo si es cierto", () => {
    expect(describePublish({ ...base, onPublicAgenda: true }).facts).toContain(
      "Va a aparecer en la agenda pública.",
    );
    for (const p of [base, { ...base, onPublicAgenda: false }])
      expect(describePublish(p).facts.join(" ")).not.toContain("agenda");
  });
  it("cada línea entra en 100 caracteres", () => {
    const { review, facts } = describePublish(
      {
        recipients: 0,
        assignedWithoutAccount: 25,
        onPublicAgenda: true,
        overlaps: 12,
        positions: { unassigned: 30, pending: 20, criticalUnassigned: 15 },
      },
      { from: "2026-09-27", to: "2026-09-30" },
    );
    for (const line of [...review, ...facts])
      expect(line.length).toBeLessThanOrEqual(100);
  });
});

describe("publicar con fecha nueva", () => {
  it("dice de qué día a qué día pasa y que hay que confirmar de nuevo", () => {
    const text = describePublish(
      {
        ...base,
        overlaps: 1,
        positions: { unassigned: 2, pending: 3, criticalUnassigned: 0 },
      },
      { from: "2026-12-20", to: "2026-12-26" },
    );
    expect(text.facts.slice(0, 2)).toEqual([
      "Pasa del 20 de diciembre de 2026 al 26 de diciembre de 2026.",
      "Quienes confirmaron confirman de nuevo.",
    ]);
    // Everyone answers again, so «por confirmar» would be noise.
    expect(text.review).toEqual([
      "1 solapamiento de horario",
      "2 puestos sin asignar",
    ]);
  });
});
