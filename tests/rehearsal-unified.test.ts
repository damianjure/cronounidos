import { describe, expect, it } from "vitest";
import {
  rehearsalErrorCode,
  rehearsalLabel,
  rehearsalPageMessage,
  rehearsalTitle,
} from "../src/lib/rehearsal";

// Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»): «se abre
// en la pantalla de la reunión con la etiqueta «Reunión · <equipo>».
describe("la etiqueta del ensayo en la reunión", () => {
  it("nombra el ensayo y el equipo que lo posee", () => {
    expect(rehearsalLabel("Luces")).toBe("Reunión · Luces");
    expect(rehearsalTitle("Luces")).toBe("Reunión de Luces");
  });
});

describe("los mensajes de la sección de invitaciones", () => {
  it("solo muestra los códigos que la app produce", () => {
    expect(rehearsalPageMessage("invitacion")).toEqual({
      ok: true,
      text: "Invitación enviada.",
    });
    expect(rehearsalPageMessage("retirada")).toEqual({
      ok: true,
      text: "Equipo retirado.",
    });
    expect(rehearsalPageMessage("cancelada")?.ok).toBe(true);
  });

  it("un código inventado en la URL no se muestra", () => {
    expect(rehearsalPageMessage("texto-a-mano")).toBeNull();
    expect(rehearsalPageMessage("")).toBeNull();
    expect(rehearsalPageMessage(undefined)).toBeNull();
  });

  it("los errores de la base tienen código y texto propios", () => {
    expect(rehearsalErrorCode({ code: "42501", message: "Forbidden" })).toBe(
      "permiso",
    );
    expect(
      rehearsalErrorCode({ code: "CU510", message: "Already invited" }),
    ).toBe("repetida");
    expect(rehearsalErrorCode({ code: "CU012", message: "Not pending" })).toBe(
      "respondida",
    );
    expect(
      rehearsalErrorCode({ code: "CU514", message: "Only accepted" }),
    ).toBe("soloaceptada");
    expect(
      rehearsalErrorCode({ code: "CU002", message: "Meeting closed" }),
    ).toBe("cerrado");
    expect(rehearsalErrorCode({ message: "algo raro" })).toBe("error");
    expect(rehearsalErrorCode(null)).toBe("error");
    for (const code of [
      "permiso",
      "repetida",
      "respondida",
      "pendiente",
      "soloaceptada",
      "envivo",
      "cerrado",
      "error",
    ]) {
      expect(rehearsalPageMessage(code)?.ok).toBe(false);
    }
  });
});
