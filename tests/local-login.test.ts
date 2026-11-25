import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  admin: vi.fn(),
  server: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: m.admin }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: m.server }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

import { localLoginEnabled } from "@/lib/local-login";
import { GET } from "@/app/demo/entrar/route";

const local = {
  CRONO_LOCAL_LOGIN: "1",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NODE_ENV: "development",
} as NodeJS.ProcessEnv;

beforeEach(() => {
  vi.unstubAllEnvs();
  m.admin.mockReset();
  m.server.mockReset();
});

it("is on only for the local stack with the explicit flag", () => {
  expect(localLoginEnabled(local)).toBe(true);
  expect(
    localLoginEnabled({
      ...local,
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321/",
    }),
  ).toBe(true);
});

it.each([
  ["no flag", { CRONO_LOCAL_LOGIN: undefined }],
  ["flag not 1", { CRONO_LOCAL_LOGIN: "true" }],
  ["hosted url", { NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co" }],
  ["lookalike host", { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1.evil.io" }],
  ["other port", { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54322" }],
  ["no url", { NEXT_PUBLIC_SUPABASE_URL: undefined }],
  ["vercel", { VERCEL_ENV: "preview" }],
  ["vercel production", { VERCEL_ENV: "production" }],
  ["deployed build", { NODE_ENV: "production", VERCEL: "1" }],
])("is off when %s", (_name, override) => {
  expect(
    localLoginEnabled({ ...local, ...override } as NodeJS.ProcessEnv),
  ).toBe(false);
});

it("answers 404 and touches no client when it is off", async () => {
  vi.stubEnv("CRONO_LOCAL_LOGIN", "");
  await expect(GET()).rejects.toThrow("404");
  expect(m.admin).not.toHaveBeenCalled();
  expect(m.server).not.toHaveBeenCalled();
});
