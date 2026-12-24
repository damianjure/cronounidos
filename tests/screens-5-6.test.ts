import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  editor: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  enforceProfileGate: vi.fn(),
}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/lib/editor/server", () => ({
  editorContext: m.editor,
  EditorPermissionDeniedError: class extends Error {},
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("redirect");
  }),
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
}));
vi.mock("@/app/(interno)/cronograma/catalogos/actions", () => ({
  applyTemplateSelected: vi.fn(),
  deleteBlockType: vi.fn(),
  deleteTemplate: vi.fn(),
  renameTemplate: vi.fn(),
  replaceTemplateDefinition: vi.fn(),
  saveBlockType: vi.fn(),
  saveTemplate: vi.fn(),
  createTemplate: vi.fn(),
  saveBlockTemplate: vi.fn(),
  deleteBlockTemplate: vi.fn(),
  saveMeetingType: vi.fn(),
  deleteMeetingType: vi.fn(),
  saveMeetingBase: vi.fn(),
  setMeetingBaseArchived: vi.fn(),
  renameSeries: vi.fn(),
  setSeriesArchived: vi.fn(),
}));
vi.mock("@/components/logout-form", () => ({ LogoutForm: () => null }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import More from "../src/app/mas/page";
import NotFound from "../src/app/not-found";
import { NewMeetingForm } from "@/components/editor/new-meeting-form";

const text = async (el: Promise<React.ReactElement> | React.ReactElement) => {
  const { prelude } = await prerender(await el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => vi.resetAllMocks());

it("«Más» groups its links under short headings, «Cuenta» last", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "qa@cronounidos.invalid" },
    client: {},
  });
  m.nav.mockResolvedValue({
    admin: false,
    special: null,
    areas: [{ teamId: "t", name: "Media", level: "collaborator" }],
  });
  const member = await text(More());
  // Parte 2, pantalla 4: «Más» ya no muestra el correo.
  expect(member).not.toContain("qa@cronounidos.invalid");
  // An Integrante reaches Personas y equipos (read-only) from «Más»; Respuestas
  // is in the bottom bar, so «Más» no longer lists it.
  expect(member).toContain('href="/personas"');
  expect(member).not.toContain('href="/confirmaciones"');
  m.nav.mockResolvedValue(null);
  const html = await text(More());
  const heading = (t: string) => html.indexOf(`>${t}</h2>`);
  // «Entre equipos» (Notas y Pedidos) went away: «Bandeja» is one entry.
  expect(heading("Biblioteca")).toBeGreaterThan(-1);
  expect(html).not.toContain(">Entre equipos</h2>");
  // Without Avisos in it, «Cuenta» only exists for who has Administración.
  expect(heading("Cuenta")).toBe(-1);
  m.nav.mockResolvedValue({ admin: true, special: null, areas: [] });
  const adminHtml = await text(More());
  const account = adminHtml.indexOf(">Cuenta</h2>");
  expect(account).toBeGreaterThan(adminHtml.indexOf(">Biblioteca</h2>"));
  for (const label of ["Recursos", "Personas"]) {
    const at = adminHtml.indexOf(label);
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(account);
  }
  // Canciones/repertorio/contenidos son pestañas de Recursos (etapa 7): dejan
  // de ser entradas del menú.
  for (const gone of ['href="/canciones"', 'href="/contenidos"']) {
    expect(html).not.toContain(gone);
  }
  // Nothing is left outside a group before «Tu cuenta».
  expect(html.indexOf('aria-label="Más opciones"')).toBe(-1);
});

it("the 404 points to the link and to administration", () => {
  const html = renderToStaticMarkup(h(NotFound));
  expect(html).toContain("No encontramos esta página");
  for (const reason of ["Revisá el enlace", "pedile acceso a Admin."])
    expect(html).toContain(reason);
  // 22/12/2026: a member lands on Inicio, a guest on the public agenda.
  expect(html).toContain('href="/?ir=inicio"');
});

// V2 E13 · S6: no mute selectors, no timezone control (acta L1768).
const renderNew = (props: Record<string, unknown>) =>
  renderToStaticMarkup(h(NewMeetingForm, props as never));
it("Nueva reunión hides Tipo, Plantilla and Serie when they have nothing to choose", () => {
  const html = renderNew({ types: [], series: [], templates: [] });
  for (const label of ["Tipo", "Plantilla", "Serie"])
    expect(html).not.toContain(`aria-label="${label}"`);
  expect(html).not.toContain("Sin tipo");
  expect(html).not.toContain("Sin plantilla");
  expect(html).not.toContain("Sin serie");
  expect(html).toContain('aria-label="Título"');
});
it("Nueva reunión says where templates are made, without a catalog link", () => {
  const html = renderNew({
    types: [],
    series: [],
    templates: [],
    // With a habitual meeting, the only catalog link left would be for templates.
    bases: [{ id: "b", name: "Culto", weekdays: [0], startLocalTime: "10:00" }],
  });
  expect(html).toContain("o desde el editor.");
  expect(html).not.toContain('href="/cronograma/catalogos"');
});
it("Nueva reunión has no timezone control but still sends Buenos Aires", () => {
  const html = renderNew({
    types: [{ id: "t", name: "Dominical" }],
    series: [{ id: "s", name: "Serie" }],
    templates: [{ id: "p", name: "Base" }],
  });
  expect(html).not.toContain("Zona horaria");
  expect(html).not.toContain("Hora de Buenos Aires");
  expect(html).toMatch(
    /<input[^>]*type="hidden"[^>]*name="timezone"[^>]*value="America\/Argentina\/Buenos_Aires"|<input[^>]*name="timezone"[^>]*type="hidden"[^>]*value="America\/Argentina\/Buenos_Aires"/,
  );
  // Choices that exist are still offered; the series is typed by name (E19 T7).
  for (const label of ["Tipo", "Plantilla", "Nombre de la serie"])
    expect(html).toContain(`aria-label="${label}"`);
});

it("Nueva reunión keeps Tipo, Plantilla and Serie under «Más opciones», after the title", () => {
  const html = renderToStaticMarkup(
    h(NewMeetingForm, {
      types: [{ id: "t", name: "Dominical" }],
      series: [{ id: "s", name: "Serie" }],
      templates: [{ id: "p", name: "Base" }],
    } as never),
  );
  const at = (s: string) => html.indexOf(s);
  expect(at('aria-label="Tipo"')).toBeGreaterThan(-1);
  expect(at('aria-label="Título"')).toBeLessThan(at("Más opciones"));
  expect(at("Más opciones")).toBeLessThan(at('aria-label="Tipo"'));
  expect(at('aria-label="Tipo"')).toBeLessThan(at('aria-label="Plantilla"'));
  // E19 T7: the «Serie» select became a free «Nombre de la serie» input.
  expect(at('aria-label="Plantilla"')).toBeLessThan(
    at('aria-label="Nombre de la serie"'),
  );
});

it("COMP-6: el menú ⋯ es un menú que cierra con Escape y al tocar fuera (data-menu)", async () => {
  const { readFileSync } = await import("node:fs");
  const source = readFileSync("src/components/overflow-menu.tsx", "utf8");
  expect(source).toContain("<details");
  expect(source).toContain("overflow-menu");
  expect(source).toContain("data-menu");
});
