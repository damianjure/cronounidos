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
import { BandejaHeader } from "../src/components/bandeja/bandeja-header";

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
    expect(source).toContain("miralo en Invitaciones.");
    expect(source).not.toContain("Accesos");
  });
  it("sends an access change to the person sheet", () => {
    const source = read("src/app/(interno)/administracion/inline-actions.ts");
    expect(source).toContain("Cambialos desde su ficha, en Acceso");
    expect(source).not.toContain("Accesos");
  });
});

describe("«Bandeja» is the one name; «Responder» is its tab that answers", () => {
  it("titles /bandeja «Bandeja» with «Responder» as its first tab", () => {
    const html = renderToStaticMarkup(
      createElement(BandejaHeader, { current: "responder", counts: {} }),
    );
    expect(html).toContain("<h1>Bandeja</h1>");
    expect(html).toContain('aria-label="Bandeja"');
    expect(html).toContain("Responder");
    expect(html).not.toContain("Avisos");
    expect(read("src/app/(interno)/bandeja/page.tsx")).toContain(
      'title: "Bandeja"',
    );
  });
  it("names the badge and the links to the Bandeja, never «Notificaciones»", () => {
    for (const file of [
      "src/components/bandeja/count-badge.tsx",
      "src/components/bandeja/notice-row.tsx",
      "src/components/bandeja/leer.tsx",
      "src/app/(interno)/bandeja/page.tsx",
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
      "src/components/bandeja/notice-row.tsx",
      "src/components/bandeja/responder.tsx",
      "src/components/inicio/assignment-card.tsx",
      "src/app/(interno)/mi-servicio/page.tsx",
    ])
      expect(read(file), file).not.toMatch(/en Avisos/);
  });
});
