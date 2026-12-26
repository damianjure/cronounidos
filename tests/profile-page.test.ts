import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  profile: vi.fn(),
  record: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: table === "people" ? m.record : m.profile,
        }),
      }),
    }),
  }),
}));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/components/profile-form", () => ({
  ProfileForm: ({
    prefill,
  }: {
    prefill: { values: { firstName: string; lastName: string } };
  }) => `[${prefill.values.firstName}|${prefill.values.lastName}]`,
}));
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
// A person who came in through «Enlace para esta persona» already has a record
// with their name: the form offers it instead of asking again.
it("prefills the name of the linked record", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "u", app_metadata: {} },
  });
  m.profile.mockResolvedValue({
    data: {
      profile_completed_at: null,
      display_name: "Nueva cuenta",
      person_id: "p",
    },
  });
  m.record.mockResolvedValue({
    data: { first_name: "Juan", last_name: "Ficticio" },
  });
  expect(
    renderToStaticMarkup(await Profile({ searchParams: Promise.resolve({}) })),
  ).toContain("[Juan|Ficticio]");
});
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
