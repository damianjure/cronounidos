import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc }),
}));
vi.mock("@/app/completar-perfil/teams-action", () => ({
  requestTeams: vi.fn(),
}));
import { TeamChoice } from "@/components/team-choice";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const info = {
  orgId: "o",
  offered: [A],
  member: [C],
  requested: [],
  teams: [
    { id: A, name: "Música" },
    { id: B, name: "Media" },
    { id: C, name: "Video" },
  ],
};
beforeEach(() => m.rpc.mockReset());

it("says a choice is a request, not access", async () => {
  m.rpc.mockResolvedValue({ data: info, error: null });
  const html = renderToStaticMarkup(await TeamChoice({}));
  expect(html).toContain(
    "Marcá tus equipos. Admin o su Responsable te aceptan.",
  );
});
it("pre-checks what the inviter chose and locks teams the person already belongs to", async () => {
  m.rpc.mockResolvedValue({ data: info, error: null });
  const html = renderToStaticMarkup(await TeamChoice({}));
  expect(html).toMatch(new RegExp(`checked=""[^>]*value="${A}"`));
  expect(html).toContain("te lo propusieron");
  expect(html).toMatch(new RegExp(`disabled=""[^>]*value="${C}"`));
  expect(html).not.toMatch(new RegExp(`checked=""[^>]*value="${B}"`));
});
it("renders nothing without a live invitation", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  expect(renderToStaticMarkup(await TeamChoice({}))).toBe("");
});
it("announces the result: sent as status, failure as alert", async () => {
  m.rpc.mockResolvedValue({ data: info, error: null });
  expect(
    renderToStaticMarkup(await TeamChoice({ notice: "enviado" })),
  ).toContain('role="status">Pedido enviado<');
  expect(renderToStaticMarkup(await TeamChoice({ notice: "error" }))).toContain(
    'role="alert"',
  );
});
it("renders a modal that confirms requests and makes withdrawal explicit", async () => {
  m.rpc.mockResolvedValue({ data: info, error: null });
  const html = renderToStaticMarkup(await TeamChoice({}));
  expect(html).toContain('aria-modal="true"');
  expect(html).toContain("Confirmá tu pedido");
  expect(html).toContain("Retirar pedidos");
  expect(html).toContain(
    "Sin equipos marcados, se retiran tus pedidos pendientes.",
  );
  expect(html).toContain("Revisar pedido");
});
it("does not show the old generic success notice for a zero-row result", async () => {
  m.rpc.mockResolvedValue({ data: info, error: null });
  const html = renderToStaticMarkup(
    await TeamChoice({ notice: "sin-cambios" }),
  );
  expect(html).toContain("No se creó un pedido nuevo");
  expect(html).not.toContain("Listo: pedimos esos equipos");
});
