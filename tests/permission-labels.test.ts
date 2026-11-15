import { expect, it } from "vitest";
import { PERMISSION_OPTIONS, permissionLabel } from "@/lib/permission-labels";

it("ADM-14: cada permiso se muestra con su etiqueta, no con la clave cruda", () => {
  expect(permissionLabel("read_people")).toBe("Consultar personas");
  expect(permissionLabel("administer")).toBe("Administrar");
  expect(permissionLabel("algo_nuevo")).toBe("algo_nuevo");
  expect(new Set(PERMISSION_OPTIONS.map(([k]) => k)).size).toBe(
    PERMISSION_OPTIONS.length,
  );
});
