import { describe, expect, it } from "vitest";
import { describePublish } from "@/lib/editor/publish-preview";

const base = {
  recipients: 9,
  positions: { unassigned: 0, pending: 0, criticalUnassigned: 0 },
};
describe("ventana de publicación", () => {
  it("dice a cuántas personas se avisa, en singular y plural", () => {
    expect(describePublish(base)).toContain("Se avisará a 9 personas");
    expect(describePublish({ ...base, recipients: 1 })).toContain(
      "Se avisará a 1 persona.",
    );
    expect(describePublish({ ...base, recipients: 0 })).toContain(
      "No se avisará a nadie",
    );
  });
  it("nombra los pendientes conocidos y aclara que no bloquean", () => {
    const text = describePublish({
      ...base,
      positions: { unassigned: 2, pending: 1, criticalUnassigned: 1 },
    });
    expect(text).toContain("1 puesto crítico sin asignar");
    expect(text).toContain("1 puesto sin asignar");
    expect(text).toContain("1 por confirmar");
    expect(text).toContain("Podés publicar igual");
  });
  it("sin pendientes no los menciona", () => {
    expect(describePublish(base)).not.toContain("Pendientes");
  });
  it("sin destinatarios explica la causa cuando hay asignados sin cuenta", () => {
    const text = describePublish({
      ...base,
      recipients: 0,
      assignedWithoutAccount: 6,
    });
    expect(text).toContain("No se avisará a nadie");
    expect(text).toContain("6 personas asignadas no tienen cuenta");
  });
  it("con destinatarios aclara a quién no llega el aviso", () => {
    const text = describePublish({
      ...base,
      recipients: 3,
      assignedWithoutAccount: 1,
    });
    expect(text).toContain("Se avisará a 3 personas");
    expect(text).toContain("1 persona asignada no tiene cuenta");
  });
  it("sin asignados sin cuenta no lo menciona", () => {
    expect(
      describePublish({ ...base, assignedWithoutAccount: 0 }),
    ).not.toContain("no tiene");
    expect(describePublish(base)).not.toContain("sin cuenta");
  });
  it("dice que la reunión aparece en la agenda pública solo si es cierto", () => {
    expect(describePublish({ ...base, onPublicAgenda: true })).toContain(
      "La reunión va a aparecer en la agenda pública.",
    );
    expect(describePublish({ ...base, onPublicAgenda: false })).not.toContain(
      "agenda pública.",
    );
    expect(describePublish(base)).not.toContain("va a aparecer");
  });
});

describe("publicar con fecha nueva", () => {
  it("dice de qué día a qué día pasa y que hay que confirmar de nuevo", () => {
    const text = describePublish(
      { ...base, positions: { ...base.positions, unassigned: 2 } },
      { from: "2026-12-20", to: "2026-12-26" },
    );
    expect(text).toContain("tienen que confirmar de nuevo");
    expect(text).toContain("Quedan 2 puestos sin asignar.");
    expect(text).not.toContain("por confirmar");
  });
});

describe("solapamientos en la ventana de publicación", () => {
  it("los cuenta entre los pendientes, en singular y plural", () => {
    expect(describePublish({ ...base, overlaps: 1 })).toContain(
      "Pendientes: 1 solapamiento por revisar. Podés publicar igual.",
    );
    expect(describePublish({ ...base, overlaps: 2 })).toContain(
      "2 solapamientos por revisar",
    );
    expect(describePublish({ ...base, overlaps: 0 })).not.toContain(
      "solapamiento",
    );
  });
  it("también al cambiar de fecha", () => {
    expect(
      describePublish(
        { ...base, overlaps: 1 },
        { from: "2026-12-20", to: "2026-12-27" },
      ),
    ).toContain("Hay 1 solapamiento por revisar.");
  });
});
