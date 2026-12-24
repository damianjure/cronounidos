import { beforeEach, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ ctx: vi.fn(), profile: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.ctx }));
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
vi.mock("@/components/logout-form", () => ({ LogoutForm: () => null }));
vi.mock("@/lib/profile-photo", () => ({ avatarUrls: async () => new Map() }));
import Completar from "../src/app/completar-perfil/page";

/** The page renders a nested client component, so collect its props instead. */
const render = async () => {
  const tree = (await Completar({
    searchParams: Promise.resolve({}),
  })) as ReactNode;
  const found: string[] = [];
  const walk = (node: ReactNode) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!isValidElement(node)) return;
    const props = node.props as Record<string, unknown>;
    if (props.form === "clave" || props.withPassword !== undefined)
      found.push("clave");
    walk(props.children as ReactNode);
  };
  walk(tree);
  const { prelude } = await prerender(tree);
  return {
    html: (await new Response(prelude).text()).replaceAll("<!-- -->", ""),
    found,
  };
};

beforeEach(() => {
  vi.resetAllMocks();
  m.profile.mockResolvedValue({ data: { display_name: "Ana" }, error: null });
});
const user = { id: "u1", email: "ana@ejemplo.invalid", app_metadata: {} };

it("una cuenta pendiente puede cambiar la clave desde completar perfil", async () => {
  m.ctx.mockResolvedValue({ state: "pending", user });
  const { html, found } = await render();
  // Control positivo: sigue siendo la pantalla de completar datos.
  expect(html).toContain("Completá tus datos");
  expect(found).toContain("clave");
});

it("una cuenta ya aprobada sigue yendo a Mi cuenta", async () => {
  m.ctx.mockResolvedValue({ state: "approved", user });
  m.profile.mockResolvedValue({
    data: { display_name: "Ana", profile_completed_at: "2026-11-01T10:00:00Z" },
    error: null,
  });
  await expect(render()).rejects.toThrow("redirect:/cuenta");
});
