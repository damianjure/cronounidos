import { beforeEach, describe, expect, it, vi } from "vitest";
import { readableError } from "../src/lib/editor/model";
import { publishAction } from "../src/lib/editor/presentation";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
import { canPublish } from "../src/lib/editor/server";

describe("publish error", () => {
  it("explains that the draft was kept and who can publish, without SQL details", () => {
    const text = readableError({ message: "Publish permission required" });
    expect(text).toContain("permiso para publicar");
    expect(text).toContain("borrador");
    expect(text).not.toContain("Publish permission required");
  });
  it("keeps the previous messages", () => {
    expect(readableError({ message: "Forbidden" })).toContain(
      "No tenés permisos suficientes",
    );
    expect(readableError({ message: "Version conflict" })).toContain("Recargá");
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
  it("fails closed with a readable error when the lookup fails", async () => {
    session(null, { message: "offline" });
    await expect(canPublish()).rejects.toThrow(
      "No se pudieron verificar los permisos.",
    );
  });
});
