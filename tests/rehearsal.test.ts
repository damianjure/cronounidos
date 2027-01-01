import { expect, it } from "vitest";
import { programTimes, statusLabel } from "@/lib/rehearsal";

it("calcula el horario de cada actividad y el cierre", () => {
  expect(programTimes("20:00:00", [1800, 5400])).toEqual({
    starts: ["20:00", "20:30"],
    end: "22:00",
  });
  expect(programTimes("23:30", [3600]).end).toBe("00:30");
  expect(programTimes("20:00", [])).toEqual({ starts: [], end: "20:00" });
});
it("el estado del ensayo se dice en palabras", () => {
  expect(statusLabel("draft")).toBe("Borrador");
  expect(statusLabel("published")).toBe("Publicado");
  expect(statusLabel("finished")).toBe("Finalizado");
  expect(statusLabel("cancelled")).toBe("Cancelado");
});
