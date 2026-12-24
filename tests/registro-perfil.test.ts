import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  profile: vi.fn(),
  form: vi.fn(),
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
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.profile }) }),
    }),
  }),
}));
vi.mock("@/lib/profile-photo", () => ({ avatarUrls: async () => new Map() }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/app/completar-perfil/actions", () => ({ completeProfile: vi.fn() }));
vi.mock("@/components/profile-form", () => ({
  ProfileForm: (props: Record<string, unknown>) => {
    m.form(props);
    return null;
  },
}));
vi.mock("@/components/team-choice", () => ({ TeamChoice: () => null }));
import CompleteProfile from "../src/app/completar-perfil/page";

const render = async () =>
  renderToStaticMarkup(
    await CompleteProfile({ searchParams: Promise.resolve({}) }),
  );
const as = (state: "pending" | "approved") =>
  m.access.mockResolvedValue({
    state,
    user: { id: "u", email: "lucia@ejemplo.org", app_metadata: {} },
  });

beforeEach(() => {
  vi.resetAllMocks();
  as("pending");
  m.profile.mockResolvedValue({
    data: { profile_completed_at: null, birth_date: null },
  });
});

it("first entry: «Paso 1 de 2», a single short line and no long explanation", async () => {
  const html = await render();
  expect(html).toContain("Paso 1 de 2");
  expect(html).toContain("Completá tus datos");
  expect(html).toContain("Admin los revisa. Podés cambiarlos después.");
  expect(html).not.toContain("Es un paso corto");
  expect(html).not.toContain("Guardar tus datos no habilita la cuenta");
});

it("without a membership it is one step: the form asks for access too", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  m.access.mockResolvedValue({
    state: "pending",
    membership: "none",
    user: { id: "u", email: "lucia@ejemplo.org", app_metadata: {} },
  });
  expect(await render()).not.toContain("Paso 1 de 2");
  expect(m.form.mock.calls[0][0].asksAccess).toBe(true);
  vi.unstubAllEnvs();
});

it("first entry without a saved birthday leaves the field out", async () => {
  await render();
  expect(m.form.mock.calls[0][0].omitBirthDate).toBe(true);
});

it("a saved birthday is never left out of the form (saving could blank it)", async () => {
  m.profile.mockResolvedValue({
    data: { profile_completed_at: null, birth_date: "1990-05-04" },
  });
  await render();
  expect(m.form.mock.calls[0][0].omitBirthDate).toBe(false);
});

it("editing the data again keeps every field, and has no «Paso 1 de 2»", async () => {
  m.profile.mockResolvedValue({
    data: { profile_completed_at: "2026-11-03", birth_date: null },
  });
  const html = await render();
  expect(html).not.toContain("Paso 1 de 2");
  expect(m.form.mock.calls[0][0].omitBirthDate).toBe(false);
});
