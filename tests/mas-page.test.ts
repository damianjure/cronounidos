import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  context: vi.fn(),
  gate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  enforceProfileGate: m.gate,
}));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.context }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import More from "../src/app/mas/page";

const render = async () => renderToStaticMarkup(await More());
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "a@x" },
    client: {},
  });
});

// V2 E13 · S10: «Administración» was both the group title and its only link.
it("does not repeat «Administración» as the title of its own link", async () => {
  m.context.mockResolvedValue({
    admin: true,
    special: null,
    programLevel: null,
    areas: [],
  });
  const html = await render();
  expect(html).not.toContain(
    '<h2 class="more-group-title">Administración</h2>',
  );
  expect(html.match(/>Administración</g)).toHaveLength(1);
});
it("names the account group «Inicio» and not «Mi espacio»", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
  });
  const html = await render();
  expect(html).not.toContain("Mi espacio");
});
it("una persona sin sesión va a Ingresar, no a la agenda pública (AUTH-12)", async () => {
  const { redirect } = await import("next/navigation");
  m.access.mockResolvedValue({ state: "anonymous" });
  await render().catch(() => undefined);
  expect(redirect).toHaveBeenCalledWith("/ingresar");
});

// Step 12: «Más» follows the shared groups, with one «Mi cuenta». «Avisos» left
// with the bell: they live in the Bandeja now (Simplificar por rol, B3).
it("lists «Mi cuenta» in the Cuenta group, without «Avisos» or the old account links", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
  });
  const html = await render();
  expect(html).toContain('href="/cuenta"');
  expect(html).not.toContain('href="/avisos"');
  expect(html).not.toContain("Tu cuenta");
  expect(html).not.toContain("Agenda pública");
  expect(html).not.toContain('href="/completar-perfil"');
  expect(html).not.toContain('href="/configuracion"');
});
it("«Recursos» junta la biblioteca y deja de repartirla en cuatro entradas", async () => {
  m.context.mockResolvedValue({
    admin: true,
    special: "admin",
    programLevel: null,
    areas: [],
  });
  const html = await render();
  expect(html).toContain("Recursos");
  const biblioteca = html.indexOf('aria-label="Biblioteca"');
  const recursos = html.indexOf(">Recursos<");
  expect(biblioteca).toBeGreaterThan(-1);
  expect(recursos).toBeGreaterThan(biblioteca);
  // Las cuatro entradas viejas ya no son entradas del menú (7.1).
  expect(html).not.toContain("Música por reunión");
  expect(html).not.toContain("Repertorio y material");
  expect(html).not.toContain('href="/canciones"');
  expect(html).not.toContain('href="/repertorio"');
  expect(html).not.toContain('href="/cronograma/contenidos"');
});
it("shows Reuniones (Calendario and Lista) in Más on a meeting day, without Próxima", async () => {
  m.context.mockResolvedValue({
    admin: true,
    special: "admin",
    programLevel: null,
    areas: [],
    live: { meetingId: "live" },
    next: { meetingId: "upcoming", published: false },
  });
  const html = await render();
  // DECISIONS 10/12/2026: Calendario is a view of «Reuniones», not an entry.
  expect(html).toContain(">Reuniones<");
  expect(html).not.toContain('href="/calendario"');
  expect(html).toContain('href="/cronograma"');
  expect(html).not.toContain('href="/en-vivo/live"');
  expect(html).not.toContain('href="/cronograma/upcoming"');
  expect(html).not.toContain(">Próxima<");
});

it("links to Mi servicio in Más without replacing the Responsable's Equipo", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [{ teamId: "t", name: "Sonido", level: "responsible" }],
  });
  const html = await render();
  expect(html).toContain('href="/mi-servicio"');
  expect(html).toContain(">Mi servicio<");
  expect(html).not.toContain('href="/mi-area"');
  expect(html).not.toContain('href="/mi-area/equipo"');
});

it("offers each role only its own destinations; the menu never widens access", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [{ teamId: "t", name: "Sonido", level: "collaborator" }],
  });
  const html = await render();
  expect(html).not.toContain('href="/administracion');
  expect(html).not.toContain('href="/cronograma/contenidos"');
  expect(html).not.toContain('href="/cobertura"');
});

// Verificación independiente del PR #367: «Más» no pasaba por la puerta de
// «Completá tus datos» porque no usa `requireAccess`.
it("applies the profile gate to an approved account", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
  });
  await render();
  expect(m.gate).toHaveBeenCalledTimes(1);
  expect(m.gate).toHaveBeenCalledWith(
    expect.objectContaining({ state: "approved" }),
  );
});

it("«Escribinos por WhatsApp» shows only with a valid number configured", async () => {
  m.context.mockResolvedValue({
    admin: false,
    special: null,
    programLevel: null,
    areas: [],
  });
  for (const number of ["", "abc", "12"]) {
    vi.stubEnv("SUPPORT_WHATSAPP", number);
    expect(await render()).not.toContain("WhatsApp");
  }
  vi.stubEnv("SUPPORT_WHATSAPP", "+54 9 11 0000-0000");
  const html = await render();
  expect(html).toContain("Escribinos por WhatsApp");
  const link = new URL(html.match(/href="(https:\/\/wa\.me\/[^"]+)"/)![1]);
  expect(link.origin + link.pathname).toBe("https://wa.me/5491100000000");
  // The chat opens with the two questions written and nothing about the person.
  expect([...link.searchParams.keys()]).toEqual(["text"]);
  expect(link.searchParams.get("text")).toBe(
    "Hola, estoy probando Crono US.\nQuería hacer: \nPasó esto, o cambiaría: \n(Si tenés capturas, mandalas después de este mensaje)",
  );
  vi.unstubAllEnvs();
});

it("«Equipo» goes with the people, not with the meetings", async () => {
  m.context.mockResolvedValue({
    admin: true,
    special: null,
    programLevel: null,
    areas: [],
  });
  const html = await render();
  const people = html.indexOf('aria-label="Personas"');
  expect(people).toBeGreaterThan(-1);
  expect(html.indexOf('href="/mi-area"')).toBeGreaterThan(people);
});
