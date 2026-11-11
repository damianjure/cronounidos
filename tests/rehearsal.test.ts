import { expect, it } from "vitest";
import { privacyLine, programTimes, rehearsalError } from "@/lib/rehearsal";

it("dice en texto quién ve el ensayo", () => {
  expect(privacyLine("Música")).toBe(
    "Privado: lo ven Música y los equipos que acepten",
  );
});
it("calcula el horario de cada actividad y el cierre", () => {
  expect(programTimes("20:00:00", [1800, 5400])).toEqual({
    starts: ["20:00", "20:30"],
    end: "22:00",
  });
  expect(programTimes("23:30", [3600]).end).toBe("00:30");
  expect(programTimes("20:00", [])).toEqual({ starts: [], end: "20:00" });
});
it("traduce los errores de la base y no filtra mensajes crudos", () => {
  expect(rehearsalError("Already invited")).toMatch(/invitación vigente/);
  expect(rehearsalError("boom: secret detail")).toBe(
    "No se pudo guardar. Intentá de nuevo.",
  );
});
