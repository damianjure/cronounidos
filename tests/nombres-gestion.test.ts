import { readFileSync } from "node:fs";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(interno)/personas/create-actions", () => ({
  createPerson: vi.fn(),
}));
vi.mock("@/app/(interno)/team-person-request-actions", () => ({
  requestTeamPerson: vi.fn(),
}));
import { PersonCreateForm } from "../src/components/directory/person-create-panel";
import { RespuestasHeader } from "../src/components/respuestas/respuestas-header";

// Plan «gestión de personas», tanda 7: one name per thing.
const read = (path: string) => readFileSync(path, "utf8");

describe("«Pastor» is the only name of that special role", () => {
  it("offers Pastor, not Consulta, when creating a person", () => {
    const html = renderToStaticMarkup(
      createElement(PersonCreateForm, {
        teams: [],
        roles: [],
        canContact: true,
        canAdmin: true,
        people: [],
        onDirty: () => {},
        onBusy: () => {},
        onCancel: () => {},
        onAnother: () => {},
      }),
    );
    expect(html).toContain('<option value="consulta">Pastor</option>');
  });
});

describe("messages point at the tab that exists", () => {
  it("sends a pending invitation to Invitaciones", () => {
    const source = read("src/app/(interno)/personas/create-actions.ts");
    expect(source).toContain("Falta invitarla: hacelo desde Invitaciones.");
    expect(source).toContain("Consultá Invitaciones.");
    expect(source).not.toContain("Accesos");
  });
  it("sends an access change to the person sheet", () => {
    const source = read("src/app/(interno)/administracion/inline-actions.ts");
    expect(source).toContain("Cambialos desde su ficha, en Acceso");
    expect(source).not.toContain("Accesos");
  });
});

describe("«Responder» answers, «Avisos» is the bell", () => {
  it("titles /respuestas «Responder»", () => {
    const html = renderToStaticMarkup(
      createElement(RespuestasHeader, { current: "confirmar", counts: {} }),
    );
    expect(html).toContain("<h1>Responder</h1>");
    expect(html).toContain('aria-label="Responder"');
    expect(html).not.toContain("Avisos");
    expect(read("src/app/(interno)/respuestas/page.tsx")).toContain(
      'title: "Responder"',
    );
  });
  it("names the bell and the links to its page «Avisos»", () => {
    for (const file of [
      "src/components/notice-bell.tsx",
      "src/components/notice-inbox.tsx",
      "src/app/(interno)/avisos/page.tsx",
      "src/app/mas/page.tsx",
      "src/lib/back-to.ts",
      "src/lib/invitation-offers.ts",
    ])
      expect(read(file), file).not.toMatch(
        /Notificaciones|tus notificaciones|las notificaciones|tenés notificaciones/,
      );
  });
  it("never sends to «Avisos» to answer", () => {
    for (const file of [
      "src/components/notice-inbox.tsx",
      "src/components/inicio/assignment-card.tsx",
      "src/app/(interno)/mi-servicio/page.tsx",
    ])
      expect(read(file), file).not.toMatch(/en Avisos/);
  });
});
