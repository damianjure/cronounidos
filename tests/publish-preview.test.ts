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
});
