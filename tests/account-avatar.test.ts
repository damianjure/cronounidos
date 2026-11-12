import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  effect: vi.fn(),
  setState: vi.fn(),
  state: null as { initials: string; url: string | null } | null,
  getUser: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: m.effect,
  useState: () => [m.state, m.setState],
}));
vi.mock("@/lib/supabase/browser-lazy", () => ({
  loadBrowserClient: async () => ({
    auth: { getUser: m.getUser },
    from: () => ({ select: () => ({ eq: m.eq }) }),
    storage: { from: () => ({ createSignedUrl: m.sign }) },
  }),
}));

import { AccountAvatar } from "@/components/account-avatar";

const profile = {
  first_name: "Ana",
  last_name: "López",
  avatar_path: "test-user/avatar.png",
};

beforeEach(() => {
  vi.resetAllMocks();
  m.state = null;
  m.getUser.mockResolvedValue({ data: { user: { id: "test-user" } } });
  m.eq.mockReturnValue({ maybeSingle: m.maybeSingle });
  m.maybeSingle.mockResolvedValue({ data: profile });
});

function runEffect(): () => void {
  AccountAvatar({ path: "/inicio" });
  return m.effect.mock.calls[0][0]();
}

it("loads only the signed-in user's profile and signs the stored photo", async () => {
  const url = "https://example.invalid/signed-photo";
  m.sign.mockResolvedValue({ data: { signedUrl: url } });
  runEffect();
  await vi.waitFor(() =>
    expect(m.setState).toHaveBeenCalledWith({ initials: "AL", url }),
  );
  expect(m.eq).toHaveBeenCalledWith("user_id", "test-user");
  expect(m.sign).toHaveBeenCalledWith("test-user/avatar.png", 3600);
  m.state = { initials: "AL", url };
  expect(renderToStaticMarkup(AccountAvatar({ path: "/inicio" }))).toContain(
    `src="${url}"`,
  );
});

it("uses initials without asking Storage when there is no photo", async () => {
  m.maybeSingle.mockResolvedValue({ data: { ...profile, avatar_path: null } });
  runEffect();
  await vi.waitFor(() =>
    expect(m.setState).toHaveBeenCalledWith({ initials: "AL", url: null }),
  );
  expect(m.sign).not.toHaveBeenCalled();
  m.state = { initials: "AL", url: null };
  const html = renderToStaticMarkup(AccountAvatar({ path: "/inicio" }));
  // Las iniciales se dibujan por CSS (data-initials) para que el nombre accesible
  // no repita un texto aria-hidden (WCAG 2.5.3).
  expect(html).toContain('data-initials="AL"');
  expect(html).not.toContain("<img");
});

it("uses initials when Storage rejects the signature request", async () => {
  m.sign.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  runEffect();
  await vi.waitFor(() =>
    expect(m.setState).toHaveBeenCalledWith({ initials: "AL", url: null }),
  );
});

it("does not query a profile without an authenticated user", async () => {
  m.getUser.mockResolvedValue({ data: { user: null } });
  runEffect();
  await vi.waitFor(() => expect(m.getUser).toHaveBeenCalled());
  expect(m.eq).not.toHaveBeenCalled();
  expect(m.sign).not.toHaveBeenCalled();
});

it("does not display a signature that resolves after leaving the page", async () => {
  let resolve!: (value: unknown) => void;
  m.sign.mockReturnValue(new Promise((r) => (resolve = r)));
  const cleanup = runEffect();
  await vi.waitFor(() => expect(m.sign).toHaveBeenCalled());
  cleanup();
  resolve({ data: { signedUrl: "https://example.invalid/stale-photo" } });
  await Promise.resolve();
  expect(m.setState).not.toHaveBeenCalled();
});

// V2 E13 · S10: the account icon flipped between initials and the generic
// icon on every navigation. It must keep what it already showed.
it("keeps the last avatar when a refresh fails instead of falling back to the generic icon", async () => {
  m.getUser.mockRejectedValue(new Error("offline"));
  runEffect();
  await vi.waitFor(() => expect(m.getUser).toHaveBeenCalled());
  await Promise.resolve();
  await Promise.resolve();
  expect(m.setState).not.toHaveBeenCalledWith(null);
});

it("the shell keeps one avatar across navigations instead of remounting it per path", async () => {
  const { readFileSync } = await import("node:fs");
  const shell = readFileSync("src/components/shell.tsx", "utf8");
  expect(shell).toMatch(/<AccountAvatar\s+path=\{path\}\s*\/>/);
  expect(shell).not.toMatch(/<AccountAvatar[^>]*key=/);
});
