import { beforeEach, describe, expect, it, vi } from "vitest";
import { readableError } from "../src/lib/editor/model";
import { publishAction } from "../src/lib/editor/presentation";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
import { canPublish } from "../src/lib/editor/server";

describe("publish error", () => {
  it("explains that the draft was kept and who can publish, without SQL details", () => {
    const text = readableError({
      code: "CU301",
      message: "Publish permission required",
    });
    expect(text).toContain("permiso para publicar");
    expect(text).toContain("Pedile a quien publica");
    expect(text).not.toContain("Publish permission required");
  });
  it("keeps the previous messages", () => {
    expect(readableError({ code: "42501", message: "Forbidden" })).toContain(
      "No tenés permisos suficientes",
    );
    expect(
      readableError({ code: "CU001", message: "Version conflict" }),
    ).toContain("Recargá");
  });
});

describe("publishAction", () => {
  it("is enabled for who can publish when there are blocks", () => {
    expect(
      publishAction({ canPublish: true, busy: false, blockCount: 2 }),
    ).toEqual({ disabled: false, note: null });
  });
  it("keeps the previous disabled rules: busy or no blocks", () => {
    expect(
      publishAction({ canPublish: true, busy: true, blockCount: 2 }).disabled,
    ).toBe(true);
    expect(
      publishAction({ canPublish: true, busy: false, blockCount: 0 }).disabled,
    ).toBe(true);
  });
  it("disables publishing and says why when the session cannot publish", () => {
    const action = publishAction({
      canPublish: false,
      busy: false,
      blockCount: 3,
    });
    expect(action.disabled).toBe(true);
    expect(action.note).toContain("No tenés permiso para publicar");
    expect(action.note).toContain("borrador");
  });
});

describe("canPublish", () => {
  const session = (data: unknown, error: unknown = null) => {
    const rpc = vi.fn(async (name: string) =>
      name === "can_edit_meetings"
        ? { data: true, error: null }
        : { data, error },
    );
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc },
    });
    return rpc;
  };
  beforeEach(() => vi.resetAllMocks());

  it("asks the database for the organization", async () => {
    const rpc = session(true);
    expect(await canPublish()).toBe(true);
    expect(rpc).toHaveBeenCalledWith("can_publish_meetings", { p_org: "org" });
  });
  it("is false when the database says so", async () => {
    session(false);
    expect(await canPublish()).toBe(false);
  });
  it("fails closed when the lookup fails and logs only the error code, never SQL details", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    session(null, {
      code: "42883",
      message: "function private_detail missing",
    });
    expect(await canPublish()).toBe(false);
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).toContain("42883");
    expect(logged).not.toContain("private_detail");
    spy.mockRestore();
  });
  it("fails closed when the lookup itself throws", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const rpc = vi.fn(async (name: string) => {
      if (name === "can_edit_meetings") return { data: true, error: null };
      throw new Error("network down");
    });
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc },
    });
    expect(await canPublish()).toBe(false);
    spy.mockRestore();
  });
  it("still refuses a session that cannot edit, instead of hiding it", async () => {
    const rpc = vi.fn(async () => ({ data: false, error: null }));
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc },
    });
    await expect(canPublish()).rejects.toThrow();
  });
});
