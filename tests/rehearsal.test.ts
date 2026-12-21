import { expect, it } from "vitest";
import {
  isForbidden,
  knownRehearsalMessage,
  privacyLine,
  programTimes,
  rehearsalError,
  statusLabel,
} from "@/lib/rehearsal";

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
  expect(rehearsalError({ code: "CU510", message: "Already invited" })).toMatch(
    /invitación vigente/,
  );
  expect(rehearsalError({ message: "boom: secret detail" })).toBe(
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
  );
});

it("CONF-9: solo repite mensajes que la propia app produce", () => {
  expect(knownRehearsalMessage("Invitación enviada.")).toBe(
    "Invitación enviada.",
  );
  expect(
    knownRehearsalMessage(rehearsalError({ message: "lo que sea" })),
  ).toBeTruthy();
  expect(
    knownRehearsalMessage("Llamá al 555-1234 para cobrar tu premio"),
  ).toBeNull();
  expect(knownRehearsalMessage(undefined)).toBeNull();
});

it("CONF-4: solo 'Forbidden' cuenta como sin permiso y el estado cerrado se dice", () => {
  expect(isForbidden({ code: "42501", message: "Forbidden" })).toBe(true);
  expect(
    isForbidden({ message: "canceling statement due to statement timeout" }),
  ).toBe(false);
  expect(isForbidden(undefined)).toBe(false);
  expect(statusLabel("draft")).toBe("Borrador");
  expect(statusLabel("published")).toBe("Publicado");
  expect(statusLabel("finished")).toBe("Finalizado");
  expect(statusLabel("cancelled")).toBe("Cancelado");
});
