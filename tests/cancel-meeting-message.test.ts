import { describe, expect, it } from "vitest";
import {
  cancelErrorMessage,
  cancelMeetingFacts,
} from "@/lib/editor/cancel-message";

describe("why a cancellation was refused", () => {
  it("a meeting that already started live says so, without blaming permissions", () => {
    const text = cancelErrorMessage({
      code: "CU306",
      message: "Live revision frozen",
    });
    expect(text).toMatch(/ya empezó en vivo/i);
    expect(text).not.toMatch(/permisos/i);
  });
  it("a closed or cancelled meeting keeps its message", () => {
    expect(
      cancelErrorMessage({ code: "CU002", message: "Meeting closed" }),
    ).toMatch(/ya estaba cerrada o cancelada/i);
  });
  it("anything else keeps the generic hint", () => {
    expect(cancelErrorMessage({ code: "42501", message: "Forbidden" })).toMatch(
      /permisos/i,
    );
  });
});

// Who hears it is what the database does: tests/integration/team-notices.test.ts
// («is silent for a draft, a past meeting…») and cancel-one-notice.test.ts.
describe("what cancelling says before doing it", () => {
  const final = "No se puede deshacer; queda en el historial.";
  it("a published meeting names who hears it", () => {
    expect(cancelMeetingFacts({ published: true, past: false })).toEqual([
      "Se avisa a quienes confirmaron o están pendientes y a los Responsables de equipo.",
      "Quien no tiene cuenta no recibe aviso.",
      "Quien tenga el enlace público va a ver que se canceló.",
      final,
    ]);
  });
  it("once its day passed the Responsables are not told, so it does not say it", () => {
    const facts = cancelMeetingFacts({ published: true, past: true });
    expect(facts[0]).toBe("Se avisa a quienes confirmaron o están pendientes.");
    expect(facts.join(" ")).not.toContain("Responsables");
  });
  it("a parallel program has no public link to speak of", () => {
    const facts = cancelMeetingFacts({
      published: true,
      past: false,
      publicLink: false,
    });
    expect(facts.join(" ")).not.toContain("enlace público");
    expect(facts).toHaveLength(3);
  });
  it("a draft tells nobody and has no public link", () => {
    expect(cancelMeetingFacts({ published: false, past: false })).toEqual([
      "No se avisa a nadie: todavía no se publicó.",
      final,
    ]);
  });
});
