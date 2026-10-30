import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ read: vi.fn(), exec: vi.fn() }));
vi.mock("node:fs", () => ({ readFileSync: m.read }));
vi.mock("node:child_process", () => ({ execFileSync: m.exec }));
import { world } from "./real-local/support.mjs";
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AUDIT_STACK_DIR", "/tmp/fictitious-audit-stack");
  m.read.mockReturnValue('project_id = "crono-audit-test"');
  m.exec.mockReturnValueOnce(
    JSON.stringify({
      API_URL: "http://127.0.0.1:54321",
      DB_URL: "postgresql://postgres:local-only@127.0.0.1:54322/postgres",
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
it("refuses a non-audit project before executing tools", async () => {
  m.read.mockReturnValue('project_id = "cronounidos"');
  await expect(world()).rejects.toThrow("stack descartable");
  expect(m.exec).not.toHaveBeenCalled();
});
it("refuses a remote API before any SQL or Auth mutation", async () => {
  m.exec
    .mockReset()
    .mockReturnValue(
      JSON.stringify({ API_URL: "https://example.supabase.co" }),
    );
  await expect(world()).rejects.toThrow();
  expect(m.exec).toHaveBeenCalledTimes(1);
});
it("does not consume old queue jobs or inherit libpq overrides", async () => {
  vi.stubEnv("PGSERVICE", "must-not-inherit");
  m.exec.mockReturnValue("1");
  await expect(world()).rejects.toThrow("cola local debe estar limpia");
  const options = m.exec.mock.calls[1][2];
  expect(options.env.PGSERVICE).toBeUndefined();
  expect(m.exec.mock.calls[1][1]).not.toContain("local-only");
});
it("does not expose CLI output on status failure", async () => {
  m.exec.mockReset().mockImplementation(() => {
    throw new Error("private-CLI-output-must-not-escape");
  });
  await expect(world()).rejects.toThrow("salida del CLI omitida");
});
