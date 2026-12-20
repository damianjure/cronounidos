import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/notas/actions", () => ({ sendNote: vi.fn() }));
vi.mock("@/app/(interno)/pedidos/actions", () => ({ sendRequest: vi.fn() }));
vi.mock("@/components/draft-form", async () => {
  const React = await import("react");
  return {
    DraftForm: ({
      name,
      children,
    }: {
      name: string;
      children: React.ReactNode;
    }) => React.createElement("form", { "data-draft": name }, children),
  };
});
vi.mock("@/components/submit-button", () => ({
  SubmitButton: ({ children }: { children: React.ReactNode }) => children,
}));
import { BandejaNuevo } from "@/components/bandeja/nuevo";
import { approved, fakeClient } from "./bandeja-leer-fake";

const down = { error: { message: "denied" } };
async function render(rpcs: Parameters<typeof fakeClient>[1]) {
  const { client } = fakeClient({}, rpcs);
  return renderToStaticMarkup(await BandejaNuevo({ access: approved(client) }));
}
const button = (html: string, label: string) =>
  html.includes(`aria-haspopup="dialog">${label}</button>`);

describe("«+ Nuevo» sale de quién puede mandar hoy", () => {
  it("solo notas: «+ Nota», sin pedido", async () => {
    const html = await render({ pastor_recipients: down });
    expect(button(html, "+ Nota")).toBe(true);
    expect(html).not.toContain("+ Pedido");
    expect(html).not.toContain("+ Nuevo");
    expect(html).toContain('data-draft="notas"');
    expect(html).not.toContain('data-draft="pedidos"');
  });

  it("solo pedidos: «+ Pedido», sin nota", async () => {
    const html = await render({ team_note_candidates: down });
    expect(button(html, "+ Pedido")).toBe(true);
    expect(html).not.toContain("+ Nota");
    expect(html).not.toContain("+ Nuevo");
    expect(html).toContain('data-draft="pedidos"');
    expect(html).not.toContain('data-draft="notas"');
  });

  it("las dos: «+ Nuevo» con una hoja de dos filas que abre cada formulario", async () => {
    const html = await render({});
    expect(button(html, "+ Nuevo")).toBe(true);
    expect(html).not.toContain(">+ Nota<");
    expect(html).toContain('id="sheet-nuevo"');
    expect(html).toContain('data-open="sheet-nueva-nota"');
    expect(html).toContain('data-open="sheet-nuevo-pedido"');
    // Drafts keep their names, so the ones already saved survive.
    expect(html).toContain('data-draft="notas"');
    expect(html).toContain('data-draft="pedidos"');
  });

  it("ninguna, o una lectura que falló: sin botón y sin formularios", async () => {
    for (const rpcs of [
      { team_note_candidates: down, pastor_recipients: down },
    ]) {
      const html = await render(rpcs);
      expect(html).not.toContain("aria-haspopup");
      expect(html).not.toContain("<form");
    }
  });

  it("si falla la lectura de equipos, no ofrece una nota que no se puede mandar", async () => {
    const { client } = fakeClient({ teams: down }, { pastor_recipients: down });
    const html = renderToStaticMarkup(
      await BandejaNuevo({ access: approved(client) }),
    );
    expect(html).not.toContain("aria-haspopup");
  });
});
