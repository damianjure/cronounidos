import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
import { syncMyAccount } from "../src/app/(interno)/inicio/actions";

const answers = (
  claim: { data: unknown; error: unknown },
  ensured: { data: unknown; error: unknown },
) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "claim_my_invitation" ? claim : ensured,
  );
const none = { data: { approved: false, reason: "none" }, error: null };
const already = {
  data: { linked: true, reason: "already_linked" },
  error: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    profileComplete: true,
    client: { rpc: m.rpc },
  });
});

it("claims the invitation and ensures the person, each exactly once", async () => {
  answers(none, already);
  expect(await syncMyAccount()).toEqual({ changed: false });
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "claim_my_invitation",
    "ensure_my_person",
  ]);
  // Nothing changed: the open page is left alone.
  expect(m.revalidate).not.toHaveBeenCalled();
});

it("an invitation for an account already signed in refreshes Inicio", async () => {
  answers(
    { data: { approved: true, orgId: "org", merged: true }, error: null },
    already,
  );
  expect(await syncMyAccount()).toEqual({ changed: true });
  expect(m.revalidate).toHaveBeenCalledWith("/inicio");
});

it("a person created just now refreshes Inicio («Primeros pasos»)", async () => {
  answers(none, {
    data: { linked: true, reason: "created", personId: "p" },
    error: null,
  });
  expect(await syncMyAccount()).toEqual({ changed: true });
  expect(m.revalidate).toHaveBeenCalledWith("/inicio");
});

it("logs a failed claim (the code only) and still ensures the person", async () => {
  answers(
    { data: null, error: { message: "secret detail", code: "XX000" } },
    already,
  );
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await syncMyAccount()).toEqual({ changed: false });
  const logged = warn.mock.calls.map(([line]) => String(line)).join("\n");
  expect(logged).toContain("claim_my_invitation_failed");
  expect(logged).toContain("XX000");
  expect(logged).not.toContain("secret detail");
  expect(m.rpc).toHaveBeenCalledWith("ensure_my_person");
  warn.mockRestore();
});

it("a thrown call never escapes", async () => {
  m.rpc.mockRejectedValue(new Error("network"));
  expect(await syncMyAccount()).toEqual({ changed: false });
  m.access.mockRejectedValue(new Error("session"));
  expect(await syncMyAccount()).toEqual({ changed: false });
});

it("writes nothing for an account that cannot open Inicio", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  expect(await syncMyAccount()).toEqual({ changed: false });
  m.access.mockResolvedValue({
    state: "approved",
    profileComplete: false,
    client: { rpc: m.rpc },
  });
  expect(await syncMyAccount()).toEqual({ changed: false });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("Inicio runs it once per visit, after mount, never while rendering", () => {
  const page = readFileSync("src/app/(interno)/inicio/page.tsx", "utf8");
  expect(page).not.toMatch(/rpc\("(claim_my_invitation|ensure_my_person)"/);
  // Both views of the page (Inicio and «Pendientes») mount it.
  expect(page.match(/<AccountSync \/>/g)).toHaveLength(2);
  const sync = readFileSync("src/components/inicio/account-sync.tsx", "utf8");
  expect(sync).toMatch(/^"use client";/);
  expect(sync).toMatch(/useEffect\(/);
  expect(sync).toMatch(/sent\.current = true;\s*syncMyAccount\(\)/);
});
