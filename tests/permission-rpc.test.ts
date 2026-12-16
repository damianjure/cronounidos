import { beforeEach, describe, expect, it, vi } from "vitest";

// Fuera del servidor, `cache` de React no memoriza: lo reemplazamos por uno
// que sí, con la misma regla (mismos argumentos por identidad = misma respuesta),
// para probar lo que agrega permissionRpc encima.
const memo = vi.hoisted(() => ({ store: new Map<string, unknown>() }));
vi.mock("server-only", () => ({}));
vi.mock("react", async (importOriginal) => {
  const ids = new WeakMap<object, number>();
  let next = 0;
  const id = (value: unknown) => {
    if (typeof value !== "object" || value === null)
      return JSON.stringify(value);
    if (!ids.has(value)) ids.set(value, ++next);
    return `#${ids.get(value)}`;
  };
  return {
    ...(await importOriginal<typeof import("react")>()),
    cache:
      <A extends unknown[], R>(fn: (...args: A) => R) =>
      (...args: A): R => {
        const key = args.map(id).join("|");
        if (!memo.store.has(key)) memo.store.set(key, fn(...args));
        return memo.store.get(key) as R;
      },
  };
});

import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";

function client(data: unknown = { ok: true }) {
  return { rpc: vi.fn(async () => ({ data, error: null })) };
}

beforeEach(() => memo.store.clear());

describe("permissionRpc", () => {
  it("la misma pregunta en el mismo pedido va una sola vez a la base", async () => {
    const c = client(true);
    const a = await permissionRpc(c, "has_permission", { p_permission: "x" });
    const b = await permissionRpc(c, "has_permission", { p_permission: "x" });
    expect(a).toEqual({ data: true, error: null });
    expect(b).toEqual(a);
    expect(c.rpc).toHaveBeenCalledTimes(1);
    expect(c.rpc).toHaveBeenCalledWith("has_permission", { p_permission: "x" });
  });

  it("otra pregunta, otros argumentos u otro cliente no se reusan", async () => {
    const c = client(true);
    const other = client(false);
    await permissionRpc(c, "has_permission", { p_permission: "x" });
    await permissionRpc(c, "has_permission", { p_permission: "y" });
    await permissionRpc(c, "can_edit_meetings", { p_permission: "x" });
    const fromOther = await permissionRpc(other, "has_permission", {
      p_permission: "x",
    });
    expect(c.rpc).toHaveBeenCalledTimes(3);
    expect(other.rpc).toHaveBeenCalledTimes(1);
    expect(fromOther.data).toBe(false);
  });

  it("cada llamador recibe su copia: tocar una respuesta no cambia la siguiente", async () => {
    const c = client({ teams: ["a"] });
    const first = await permissionRpc(c, "team_note_editor_teams", {});
    (first.data as { teams: string[] }).teams.push("intrusa");
    const second = await permissionRpc(c, "team_note_editor_teams", {});
    expect(second.data).toEqual({ teams: ["a"] });
  });

  it("permissionAsker comparte la memoria con permissionRpc", async () => {
    const c = client(true);
    await permissionAsker(c)("has_permission", { p_permission: "x" });
    await permissionRpc(c, "has_permission", { p_permission: "x" });
    expect(c.rpc).toHaveBeenCalledTimes(1);
  });
});
