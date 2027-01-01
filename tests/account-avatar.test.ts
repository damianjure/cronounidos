import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  effect: vi.fn(),
  setState: vi.fn(),
  state: null as { initials: string; url: string | null } | null,
  getSession: vi.fn(),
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
    auth: { getSession: m.getSession },
    from: () => ({ select: () => ({ eq: m.eq }) }),
    storage: { from: () => ({ createSignedUrl: m.sign }) },
  }),
}));

import { AccountAvatar } from "@/components/account-avatar";
import { forgetOwnAvatar, thenForgetOwnAvatar } from "@/lib/own-avatar";

const profile = {
  first_name: "Ana",
  last_name: "López",
  avatar_path: "test-user/avatar.png",
};

const signedIn = (id: string) =>
  m.getSession.mockResolvedValue({ data: { session: { user: { id } } } });

beforeEach(() => {
  vi.resetAllMocks();
  vi.useRealTimers();
  forgetOwnAvatar();
  m.state = null;
  signedIn("test-user");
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
  m.getSession.mockResolvedValue({ data: { session: null } });
  runEffect();
  await vi.waitFor(() => expect(m.getSession).toHaveBeenCalled());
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
  m.getSession.mockRejectedValue(new Error("offline"));
  runEffect();
  await vi.waitFor(() => expect(m.getSession).toHaveBeenCalled());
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

// Every navigation read the profile and signed the photo again: with a new
// link the phone also downloaded the photo again.
const shown = (times: number) =>
  vi.waitFor(() => expect(m.setState).toHaveBeenCalledTimes(times));
const signs = () => {
  let n = 0;
  m.sign.mockImplementation(async () => ({
    data: { signedUrl: `https://example.invalid/photo-${++n}` },
  }));
};

it("keeps the same photo link across navigations and copies of the avatar", async () => {
  signs();
  runEffect();
  runEffect();
  await shown(2);
  runEffect();
  await shown(3);
  expect(m.maybeSingle).toHaveBeenCalledTimes(1);
  expect(m.sign).toHaveBeenCalledTimes(1);
  expect(new Set(m.setState.mock.calls.map(([state]) => state.url)).size).toBe(
    1,
  );
});

it("never shows one account the photo of another", async () => {
  signs();
  runEffect();
  await shown(1);
  signedIn("other-user");
  m.maybeSingle.mockResolvedValue({
    data: { first_name: "Beto", last_name: "Ruiz", avatar_path: null },
  });
  runEffect();
  await shown(2);
  expect(m.eq).toHaveBeenLastCalledWith("user_id", "other-user");
  expect(m.setState).toHaveBeenLastCalledWith({ initials: "BR", url: null });
});

it("signing out forgets the photo", async () => {
  signs();
  runEffect();
  await shown(1);
  m.getSession.mockResolvedValue({ data: { session: null } });
  runEffect();
  await vi.waitFor(() => expect(m.getSession).toHaveBeenCalledTimes(2));
  await new Promise((done) => setTimeout(done));
  signedIn("test-user");
  runEffect();
  await shown(2);
  expect(m.sign).toHaveBeenCalledTimes(2);
});

it("signs again before the link expires", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  signs();
  runEffect();
  await shown(1);
  vi.setSystemTime(Date.now() + 49 * 60_000);
  runEffect();
  await shown(2);
  expect(m.sign).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 2 * 60_000);
  runEffect();
  await shown(3);
  expect(m.sign).toHaveBeenCalledTimes(2);
});

it("does not keep a failed answer: the next navigation tries again", async () => {
  m.sign.mockResolvedValueOnce({ data: null, error: { message: "timeout" } });
  runEffect();
  await shown(1);
  signs();
  runEffect();
  await shown(2);
  expect(m.setState.mock.calls[1][0].url).toBe(
    "https://example.invalid/photo-1",
  );
});

it("a saved profile is read again, even if an older read was on its way", async () => {
  let old!: (value: unknown) => void;
  m.sign.mockReturnValueOnce(new Promise((resolve) => (old = resolve)));
  runEffect();
  await vi.waitFor(() => expect(m.sign).toHaveBeenCalledTimes(1));
  forgetOwnAvatar();
  old({ data: { signedUrl: "https://example.invalid/old" } });
  await shown(1);
  signs();
  runEffect();
  await shown(2);
  expect(m.setState.mock.calls[1][0].url).toBe(
    "https://example.invalid/photo-1",
  );
});

it("saving the profile renews the photo, also when it ends in a redirect", async () => {
  signs();
  runEffect();
  await shown(1);
  await thenForgetOwnAvatar(async () => "saved")();
  runEffect();
  await shown(2);
  expect(m.sign).toHaveBeenCalledTimes(2);
  const redirected = thenForgetOwnAvatar(async () => {
    throw new Error("NEXT_REDIRECT");
  });
  await expect(redirected()).rejects.toThrow("NEXT_REDIRECT");
  runEffect();
  await shown(3);
  expect(m.sign).toHaveBeenCalledTimes(3);
});

it("the profile form saves through it", async () => {
  const { readFileSync } = await import("node:fs");
  expect(readFileSync("src/components/profile-form.tsx", "utf8")).toContain(
    "thenForgetOwnAvatar(completeProfile)",
  );
});
