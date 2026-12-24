import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), profile: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.profile }) }),
    }),
  }),
}));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/components/profile-form", () => ({ ProfileForm: () => null }));
vi.mock("@/components/team-choice", () => ({ TeamChoice: () => null }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
import Profile, { dynamic } from "@/app/completar-perfil/page";
beforeEach(() => {
  m.profile.mockResolvedValue({
    data: { profile_completed_at: null, display_name: "Cuenta ficticia" },
  });
});
it.each(["email", "google"])(
  "does not tell approved %s accounts to wait for approval",
  async (provider) => {
    m.access.mockResolvedValue({
      state: "approved",
      user: { id: "u", app_metadata: { provider } },
    });
    const html = renderToStaticMarkup(
      await Profile({ searchParams: Promise.resolve({}) }),
    );
    expect(html).toContain("Tu cuenta ya está aprobada");
    expect(html).not.toContain("Admin la revisa aparte");
  },
);
it("still explains approval to a pending account, in one line", async () => {
  m.access.mockResolvedValue({ state: "pending", user: { id: "u" } });
  expect(
    renderToStaticMarkup(await Profile({ searchParams: Promise.resolve({}) })),
  ).toContain("Admin los revisa. Podés cambiarlos después.");
});
it("does not freeze account-specific copy at build time", () => {
  expect(dynamic).toBe("force-dynamic");
});
it("sends an approved person with a finished profile to «Mi cuenta»", async () => {
  m.profile.mockResolvedValue({
    data: { profile_completed_at: "2026-11-01", display_name: "Cuenta" },
  });
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "u", app_metadata: {} },
  });
  await expect(Profile({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "redirect:/cuenta",
  );
  await expect(
    Profile({ searchParams: Promise.resolve({ equipos: "ok" }) }),
  ).rejects.toThrow("redirect:/cuenta?equipos=ok");
});
it("keeps a pending person with a finished profile on «Tus datos»", async () => {
  m.profile.mockResolvedValue({
    data: { profile_completed_at: "2026-11-01", display_name: "Cuenta" },
  });
  m.access.mockResolvedValue({ state: "pending", user: { id: "u" } });
  expect(
    renderToStaticMarkup(await Profile({ searchParams: Promise.resolve({}) })),
  ).toContain("Tus datos");
});
