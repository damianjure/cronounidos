import { beforeEach, expect, it, vi } from "vitest";

// Inicio starts reading while Auth is still answering. What must hold: nothing
// is handed over before Auth says yes, and only for the account Auth names.
const m = vi.hoisted(() => ({
  verdict: "unchecked" as string | null,
  token: "" as string | null,
  getUser: vi.fn(),
  getClaims: vi.fn(),
  reads: [] as string[],
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) =>
      name === "x-crono-session"
        ? m.verdict
        : name === "x-crono-path"
          ? "/inicio"
          : null,
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    auth: {
      getUser: m.getUser,
      getClaims: m.getClaims,
      getSession: async () => ({
        data: { session: m.token ? { access_token: m.token } : null },
      }),
    },
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: (column: string, value: string) => {
          if (column === "user_id") m.reads.push(`${table}:${value}`);
          return query;
        },
        order: async () => ({
          data: [{ org_id: "org-a", status: "approved" }],
          error: null,
        }),
        maybeSingle: async () => ({
          data: { approved_at: "2026-10-14" },
          error: null,
        }),
      };
      return query;
    },
  }),
}));
import { accessContext, requireAccess } from "@/lib/auth";
import { earlySession } from "@/lib/early-session";
import { asksWhileReading, checkFirst } from "@/lib/session-expired";

const tokenFor = (sub: string) =>
  `h.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.s`;
const answer = (id: string | null, error: object | null = null) => ({
  data: { user: id ? { id, email: "ficticio@example.invalid" } : null },
  error,
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  m.verdict = "unchecked";
  m.token = tokenFor("u1");
  m.reads = [];
});

it("reads while Auth answers, and lets nobody in until it does", async () => {
  let say!: (value: unknown) => void;
  m.getUser.mockReturnValue(new Promise((ok) => (say = ok)));
  let access: unknown;
  const pending = accessContext().then((value) => (access = value));
  await new Promise((ok) => setTimeout(ok, 20));
  expect(m.reads).toEqual(["memberships:u1", "profiles:u1"]);
  expect(access).toBeUndefined();
  say(answer("u1"));
  await pending;
  expect(access).toMatchObject({ state: "approved", orgId: "org-a" });
  // Auth judged that very token, and nothing was read twice.
  expect(m.getUser).toHaveBeenCalledExactlyOnceWith(m.token);
  expect(m.reads).toHaveLength(2);
});

// The same address each case had when the proxy asked Auth first.
it.each([
  ["closed elsewhere", "AuthSessionMissingError", "/ingresar?volver=%2Finicio"],
  [
    "refused by Auth",
    "AuthApiError",
    "/ingresar?aviso=sesion&volver=%2Finicio",
  ],
])("a session %s goes to sign in", async (_, name, target) => {
  m.getUser.mockResolvedValue(answer(null, { name, status: 403 }));
  await expect(requireAccess()).rejects.toThrow(
    new Error(`redirect:${target}`),
  );
});

it("with Auth down nobody enters with what was already read", async () => {
  m.getUser.mockResolvedValue(
    answer(null, { name: "AuthRetryableFetchError", status: 0 }),
  );
  await expect(accessContext()).rejects.toThrow(
    "No se pudo verificar la sesión.",
  );
  // The proxy answers for it, as on every other screen.
  await expect(requireAccess()).rejects.toThrow(
    new Error("redirect:/inicio?comprobar=1"),
  );
});
it("the second try is checked first, whatever else the address says", () => {
  expect(asksWhileReading("GET", "/inicio?pendientes=1")).toBe(true);
  expect(checkFirst("/inicio?pendientes=1")).toBe(
    "/inicio?pendientes=1&comprobar=1",
  );
  expect(asksWhileReading("GET", checkFirst("/inicio?pendientes=1"))).toBe(
    false,
  );
});

it("what was read for another account is thrown away", async () => {
  m.token = tokenFor("somebody-else");
  m.getUser.mockResolvedValue(answer("u1"));
  expect(await accessContext()).toMatchObject({ user: { id: "u1" } });
  expect(m.reads.slice(-2)).toEqual(["memberships:u1", "profiles:u1"]);
});

it.each(["valid", "none", null, "anything"])(
  "with the verdict %s there is no early session",
  async (verdict) => {
    m.verdict = verdict;
    expect(await earlySession()).toBeNull();
  },
);

it("a token that names nobody starts nothing and gets the full check", async () => {
  m.token = "a.b.c";
  m.getUser.mockResolvedValue(answer(null));
  expect(await earlySession()).toBeNull();
  expect(await accessContext()).toEqual({ state: "anonymous" });
  expect(m.reads).toEqual([]);
});
