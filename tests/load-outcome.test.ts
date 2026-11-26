import { redirect } from "next/navigation";
import { expect, it, vi } from "vitest";
import { loadOutcome, withLoadPermission } from "@/lib/load-outcome";

it("exige una lectura exitosa antes de comprobar permiso", async () => {
  const allowed = vi.fn(() => false);
  const absent = await loadOutcome(async () => null);
  expect(withLoadPermission(absent, allowed)).toEqual({ kind: "not-found" });
  const failed = await loadOutcome(async () => {
    throw new Error("Forbidden");
  });
  expect(withLoadPermission(failed, allowed)).toEqual({ kind: "failure" });
  expect(allowed).not.toHaveBeenCalled();
});

it("solo un rechazo explícito sobre datos cargados produce acceso denegado", async () => {
  const data = { title: "Reunión ficticia" };
  const loaded = await loadOutcome(async () => data);
  expect(withLoadPermission(loaded, () => false)).toEqual({
    kind: "forbidden",
  });
  expect(withLoadPermission(loaded, () => true)).toEqual({
    kind: "loaded",
    data,
  });
});

it("preserva la redirección de sesión", async () => {
  await expect(
    loadOutcome(async () => redirect("/ingresar")),
  ).rejects.toMatchObject({
    digest: expect.stringContaining("NEXT_REDIRECT"),
  });
});
