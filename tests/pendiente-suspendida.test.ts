import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  profile: vi.fn(),
  claim: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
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
  requestAccountReview: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/components/profile-form", () => ({ ProfileForm: () => null }));
vi.mock("@/components/team-choice", () => ({ TeamChoice: () => null }));
import Pending from "../src/app/pendiente/page";
import CompleteProfile from "../src/app/completar-perfil/page";

const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Pending({ searchParams: Promise.resolve(params) }),
  );
const pendingAs = (
  membership?: "none" | "pending" | "suspended" | "rejected",
) =>
  m.access.mockResolvedValue({
    state: "pending",
    user: { id: "u" },
    ...(membership ? { membership } : {}),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  pendingAs();
  m.profile.mockResolvedValue({ data: { profile_completed_at: "2026-11-03" } });
  m.claim.mockResolvedValue({ data: { approved: false, reason: "none" } });
});

it("a suspended account sees its own screen: it can ask for a review, never for access", async () => {
  pendingAs("suspended");
  const html = await render();
  expect(html).toContain("Tu cuenta está suspendida");
  expect(html).toContain(
    "No podés entrar por ahora. Admin suspendió el acceso. Hablá con tu responsable de equipo o con Admin.",
  );
  expect(html).not.toContain("Solicitar acceso");
  // The only action: ask Admin to look at the case (it never reactivates).
  expect(html).toContain("Pedir que revisen mi caso");
  expect(html).not.toContain("Solicitud registrada");
  expect(html).not.toContain("Solicitud enviada");
  expect(html).not.toContain("Estamos revisando tu cuenta");
  // It can leave, and is offered no list of meetings.
  expect(html).not.toContain("agenda");
  expect(html).toContain("Cerrar sesión");
});

it("an account Admin refused reads that it was not approved, never «suspendida»", async () => {
  pendingAs("rejected");
  const html = await render();
  expect(html).toContain("<h1>No aprobaron tu cuenta</h1>");
  expect(html).toContain(
    "Admin revisó tu pedido y no lo aprobó. Nunca llegaste a tener acceso. Si creés que es un error, pedí que lo revisen.",
  );
  expect(html).not.toMatch(/suspend/i);
  // The same two actions, and none that asks for access again.
  expect(html).toContain("Pedir que revisen mi caso");
  expect(html).toContain("Cerrar sesión");
  expect(html).not.toContain("Solicitar acceso");
  expect(m.claim).not.toHaveBeenCalled();
});

it("a refused account that asked for a review is told so, without promising it «again»", async () => {
  pendingAs("rejected");
  const html = await render({ revision: "enviada" });
  expect(html).toContain(
    "Listo: Admin va a ver tu pedido. Si la aprueba, vas a poder entrar.",
  );
  expect(html).not.toContain("de nuevo");
});

it("a suspended account never claims an invitation nor is sent to the profile form", async () => {
  pendingAs("suspended");
  m.profile.mockResolvedValue({ data: { profile_completed_at: null } });
  m.claim.mockResolvedValue({ data: { approved: true } });
  await expect(render()).resolves.toContain("Tu cuenta está suspendida");
  expect(m.claim).not.toHaveBeenCalled();
});

it("a stale «solicitado» mark never says a suspended account was registered", async () => {
  pendingAs("suspended");
  const html = await render({ solicitado: "1" });
  expect(html).toContain("Tu cuenta está suspendida");
  expect(html).not.toContain("Solicitud registrada");
});

it("an already pending membership says it once, with no second request and no dead button", async () => {
  pendingAs("pending");
  const html = await render();
  expect(html).toContain(
    "Admin tiene que aprobarla. Cuando lo haga, ya podés entrar.",
  );
  expect(html).not.toContain("Solicitud enviada");
  expect(html.match(/<form/g)).toHaveLength(1); // only «Cerrar sesión»
  expect(html).not.toContain("Solicitar acceso");
  expect(html).not.toContain("Solicitud registrada");
  expect(html).toContain("Estamos revisando tu cuenta");
});

it.each([["none"], [undefined]] as const)(
  "without a membership (%s) the page offers «Solicitar acceso» as before",
  async (membership) => {
    pendingAs(membership);
    const html = await render();
    expect(html).toContain("Solicitar acceso");
    expect(html).not.toContain("Solicitud enviada");
    expect(html).not.toContain("suspendida");
  },
);

it("the profile form no longer links to a password page that bounces", async () => {
  m.profile.mockResolvedValue({
    data: { profile_completed_at: "2026-11-01", display_name: "Cuenta" },
  });
  const html = renderToStaticMarkup(
    await CompleteProfile({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("Tus datos");
  expect(html).not.toContain("/cambiar-clave");
  expect(html).not.toContain("Cambiar o agregar contraseña");
});

it.each([
  ["enviada", "Listo: Admin va a ver tu pedido."],
  ["ya", "Ya avisamos a Admin hoy."],
])(
  "a suspended account that asked for a review (%s) is told so",
  async (revision, text) => {
    pendingAs("suspended");
    const html = await render({ revision });
    expect(html).toContain(text);
    expect(html).not.toContain("Solicitud registrada");
  },
);
it("a failed review request says so and never says it was sent", async () => {
  pendingAs("suspended");
  const html = await render({ error: "revision" });
  expect(html).toContain("No se pudo enviar el pedido.");
  expect(html).not.toContain("Listo: Admin va a ver tu pedido.");
});
