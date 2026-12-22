import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  profile: vi.fn(),
  claim: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    rpc: m.claim,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.profile }) }),
    }),
  }),
}));
vi.mock("@/app/auth/actions", () => ({
  requestAccess: vi.fn(),
  signOut: vi.fn(),
}));
import Pending from "../src/app/pendiente/page";

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Pending({ searchParams: Promise.resolve(params) }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  m.access.mockResolvedValue({ state: "pending", user: { id: "u" } });
  m.profile.mockResolvedValue({ data: { profile_completed_at: "2026-11-03" } });
  m.claim.mockResolvedValue({ data: { approved: false, reason: "none" } });
});

it("sends an account that has not completed its data to the profile form first", async () => {
  m.profile.mockResolvedValue({ data: { profile_completed_at: null } });
  await expect(render()).rejects.toThrow("redirect:/completar-perfil");
});

it("does not block when completion is unknown (read failed or migration pending)", async () => {
  m.profile.mockResolvedValue({ data: null });
  await expect(render()).resolves.toContain(
    "Tu cuenta todavía no tiene acceso",
  );
});

it("confirms the saved data after the form", async () => {
  expect(await render({ perfil: "1" })).toContain("Datos guardados");
});

it("shows the handoff copy and actions with no organization field", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  const html = await render();
  // 22/12/2026: nothing was asked yet, so the title says what is missing
  // instead of «Estamos revisando tu cuenta».
  expect(html).toContain("<h1>Falta pedir acceso</h1>");
  expect(html).not.toContain("Estamos revisando tu cuenta");
  expect(html).toContain(
    "Admin tiene que aprobar tu cuenta. Pedí acceso y, cuando lo haga, ya podés entrar.",
  );
  expect(html).toContain("Solicitar acceso");
  expect(html).toContain('href="/">Ver agenda pública</a>');
  expect(html).toContain("Cerrar sesión");
  expect(html).not.toContain("Identificador de la organización");
  expect(html).not.toContain('name="slug"');
  expect(html).not.toContain("unidos-demo");
  expect(html).not.toContain('role="alert"');
});

it.each(["", "BAD"])(
  "without a valid organization (%j) it explains and offers no request",
  async (slug) => {
    vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", slug);
    const html = await render();
    expect(html).toContain(
      "Todavía no podemos enviar tu solicitud. Escribile a tu líder y puede invitarte.",
    );
    expect(html).not.toContain("Solicitar acceso");
    expect(html).toContain("Ver agenda pública");
    expect(html).toContain("Cerrar sesión");
  },
);

it("sends approved and anonymous sessions elsewhere", async () => {
  m.access.mockResolvedValue({ state: "approved" });
  await expect(render()).rejects.toThrow("redirect:/inicio");
  m.access.mockResolvedValue({ state: "anonymous" });
  await expect(render()).rejects.toThrow("redirect:/ingresar");
});

it("shows the saved data and a way to edit it", async () => {
  m.profile.mockResolvedValue({
    data: {
      profile_completed_at: "2026-11-03",
      display_name: "Ana Pérez",
      first_name: "Ana",
      last_name: "Pérez",
      phone: "+54 11 5555 0100",
      avatar_path: null,
    },
  });
  const html = await render();
  expect(html).toContain("Ana Pérez");
  expect(html).toContain("+54 11 5555 0100");
  expect(html).toContain("AP");
  expect(html).toContain('href="/completar-perfil"');
});

it("tells the person when Google's photo could not be copied", async () => {
  expect(await render({ perfil: "1", foto: "error" })).toContain(
    "No pudimos traer tu foto",
  );
});

it("an invited account with a verified email is enabled right away: straight to the app", async () => {
  m.claim.mockResolvedValue({ data: { approved: true, orgId: "org" } });
  await expect(render()).rejects.toThrow("redirect:/inicio");
  expect(m.claim).toHaveBeenCalledWith("claim_my_invitation");
});
it.each([
  ["not invited", { data: { approved: false, reason: "none" } }],
  [
    "needs an administrator",
    { data: { approved: false, reason: "needs_admin" } },
  ],
  [
    "the call fails (or the database does not have it yet)",
    { data: null, error: { message: "x" } },
  ],
])("%s: the page works as before", async (_n, result) => {
  m.claim.mockResolvedValue(result);
  await expect(render()).resolves.toContain(
    "Tu cuenta todavía no tiene acceso",
  );
});
it("the invitation is checked before asking for the profile data", async () => {
  m.profile.mockResolvedValue({ data: { profile_completed_at: null } });
  m.claim.mockResolvedValue({ data: { approved: true } });
  await expect(render()).rejects.toThrow("redirect:/inicio");
});

it.each([
  ["expired", "Esta invitación venció. Pedí una nueva a quien te invitó"],
  ["needs_admin", "Esta invitación necesita a Admin"],
])("explains invitation reason %s", async (reason, copy) => {
  m.claim.mockResolvedValue({ data: { approved: false, reason } });
  expect(await render()).toContain(copy);
});
// Approving an account sends no email today (only the feedback email exists),
// so the screen must not promise one. See PENDIENTES, «Registro».
it("marks a submitted request in one message, without a dead button or an email promise", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  const html = await render({ solicitado: "1" });
  expect(html).toContain("<h1>Estamos revisando tu cuenta</h1>");
  expect(html).toContain(
    "Admin tiene que aprobarla. Cuando lo haga, ya podés entrar.",
  );
  expect(html).not.toContain("Solicitud registrada");
  expect(html).not.toContain("Solicitud enviada");
  expect(html).not.toMatch(/<button[^>]*disabled/);
  expect(html).not.toContain("Solicitar acceso");
  expect(html).not.toMatch(/avisamos por correo/i);
});
