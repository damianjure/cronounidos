// The database answers «suspended» for an account that was refused and for one
// that was suspended: the page tells them apart with the membership.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), membership: "rejected" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/lib/auth", () => ({
  accessContext: async () => ({ state: "pending", membership: m.membership }),
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc }),
}));
vi.mock("@/app/unirse/actions", () => ({
  dismissLink: vi.fn(),
  joinAsPerson: vi.fn(),
  joinTeam: vi.fn(),
  rememberLink: vi.fn(),
}));
import Join from "@/app/unirse/page";

const token = "c".repeat(64);
const page = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Join({ searchParams: Promise.resolve({ t: token, ...params }) }),
  );
const REFUSED = "No aprobaron tu cuenta. Hablá con Admin.";
const SUSPENDED = "Tu cuenta está suspendida. Hablá con Admin.";
beforeEach(() => {
  m.rpc.mockReset();
  m.rpc.mockResolvedValue({ data: { state: "suspended" }, error: null });
});

it.each([
  ["rejected", REFUSED, SUSPENDED],
  ["suspended", SUSPENDED, REFUSED],
])(
  "a %s account that opens the link reads its own reason",
  async (membership, shown, other) => {
    m.membership = membership;
    const html = await page();
    expect(m.rpc).toHaveBeenCalledWith("peek_member_link", { p_token: token });
    expect(html).toContain(shown);
    expect(html).not.toContain(other);
    expect(html).not.toContain("Unirme al equipo");
  },
);

it("the reason that comes back from trying to join is told the same way", async () => {
  m.membership = "rejected";
  m.rpc.mockResolvedValue({
    data: { state: "pending", team: "Sonido", level: "collaborator" },
    error: null,
  });
  const html = await page({ r: "suspended" });
  expect(html).toMatch(/role="alert"[^>]*>No aprobaron tu cuenta/);
  expect(html).not.toContain("suspendida");
});
