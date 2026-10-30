import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { NextRequest } from "next/server";
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));
import { createServerClient } from "@supabase/ssr";
import { proxy } from "@/proxy";
const user = "20000000-0000-4000-8000-000000000001";
const other = "20000000-0000-4000-8000-000000000002";
const at = "2029-10-01T15:00:00.000Z";
const binding = `${user}:${at}`;
const name = "crono-offline-identity-root";
const source = readFileSync("public/offline-reader.js", "utf8");
const api = () => {
  const self = {} as {
    CronoOfflineReader: {
      authorized(
        s: unknown,
        cookie: string,
        prefix: string,
        grant?: string,
      ): boolean;
    };
  };
  runInNewContext(source, { self });
  return self.CronoOfflineReader;
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("reader denies legacy/unbound copies, mismatched users and superseded snapshots", () => {
  const r = api();
  const s = { userId: user, syncedAt: at };
  expect(
    r.authorized(
      s,
      `${name}=${encodeURIComponent(binding)}`,
      "",
      `${binding}|`,
    ),
  ).toBe(true);
  for (const cookie of [
    "",
    `${name}=bad`,
    `${name}=${encodeURIComponent(`${other}:${at}`)}`,
    `${name}=${encodeURIComponent(`${user}:2029-10-02T15:00:00.000Z`)}`,
    `${name}=%E0%A4%A`,
  ])
    expect(r.authorized(s, cookie, "")).toBe(false);
  expect(r.authorized(null, `${name}=${encodeURIComponent(binding)}`, "")).toBe(
    false,
  );
});
it("reader keeps root and /crono grants separate and refuses ambiguous cookies", () => {
  const s = { userId: user, syncedAt: at };
  const cookie = `${name}=${encodeURIComponent(binding)}`;
  expect(api().authorized(s, cookie, "/crono")).toBe(false);
  expect(
    api().authorized(
      s,
      `crono-offline-identity-crono=${encodeURIComponent(binding)}`,
      "/crono",
      `${binding}|`,
    ),
  ).toBe(true);
  expect(api().authorized(s, `${cookie}; ${cookie}`, "")).toBe(false);
});
it.each([null, other])(
  "proxy revokes an offline binding when verified identity is %s",
  async (id) => {
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
    vi.mocked(createServerClient).mockReturnValue({
      auth: {
        getUser: async () => ({
          data: { user: id ? { id } : null },
          error: null,
        }),
      },
    } as never);
    const response = await proxy(
      new NextRequest("https://example.invalid/inicio", {
        headers: { cookie: `${name}=${encodeURIComponent(binding)}` },
      }),
    );
    expect(response.cookies.get(name)?.value).toBe("");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  },
);

it("an auth transition invalidates a grant even if a late response restores its old binding cookie", () => {
  const s = { userId: user, syncedAt: at };
  const cookie = `${name}=${encodeURIComponent(binding)}; ${name}-auth-epoch=new-session`;
  expect(api().authorized(s, cookie, "", `${binding}|old-session`)).toBe(false);
  expect(api().authorized(s, cookie, "", `${binding}|new-session`)).toBe(true);
  expect(
    api().authorized(
      s,
      `${cookie}; ${name}-auth-epoch=duplicate`,
      "",
      `${binding}|new-session`,
    ),
  ).toBe(false);
});
