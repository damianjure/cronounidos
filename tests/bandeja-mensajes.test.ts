import { describe, expect, it } from "vitest";
import { responderMessages } from "@/lib/bandeja-mensajes";

const one = [{ meetingId: "m1", own: [1] }];
const several = [{ meetingId: "m2", own: [1, 2] }];
const say = (query: Record<string, unknown>, meetings = [...one, ...several]) =>
  responderMessages(query, meetings);

describe("what «Responder» says after an answer", () => {
  it("says nothing without ok or error", () => {
    expect(say({})).toEqual({ ok: undefined, error: undefined });
  });
  it("saves in singular with one post and in plural with several", () => {
    expect(say({ ok: "1", meeting: "m1" }).ok).toBe("Respuesta guardada.");
    expect(say({ ok: "1", meeting: "m2" }).ok).toBe("Respuestas guardadas.");
    expect(say({ ok: "1" }).ok).toBe("Respuestas guardadas.");
  });
  it.each([
    ["respuesta", "Respuesta guardada."],
    ["respondido", "Respuesta enviada."],
    ["nota", "Nota guardada."],
    ["feedback", "Feedback enviado. Lo leen Admin y vos."],
    ["feedback-avisado", "Feedback enviado."],
    ["cambio", "Pedido enviado. Te avisamos cuando Coordinación lo resuelva."],
    ["aprobado", "Cambio aprobado. Ambas personas reciben su aviso."],
    ["rechazado", "Pedido rechazado. Quien lo pidió recibe un aviso."],
    ["cancelado", "Cancelaste el pedido de cambio."],
    ["otro", "Listo."],
  ])("ok=%s", (code, text) => {
    expect(say({ ok: code }).ok).toBe(text);
  });
  it.each([
    ["conflicto", "Alguien cambió esta respuesta recién."],
    ["motivo", "El motivo puede tener hasta 300 caracteres."],
    [
      "datos",
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    ],
    [
      "guardar",
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    ],
    ["asignada", "Ya te asignaron en esa fecha."],
    ["noconsultada", "Esa fecha ya no está en tus consultas."],
    ["permiso", "No tenés permiso para responder esa consulta."],
    ["vigente", "Esa asignación ya no está vigente."],
    ["cambio-pendiente", "Ya hay un pedido de cambio esperando"],
    ["resuelto", "Ese pedido de cambio ya fue resuelto"],
    ["disponibilidad", "Esa persona no puede ese día."],
    ["feedback-datos", "Elegí una categoría"],
    ["feedback-guardar", "No se pudo enviar."],
  ])("error=%s", (code, text) => {
    expect(say({ error: code }).error).toContain(text);
  });
  it("an unknown error is the generic one, never empty", () => {
    expect(say({ error: "raro" }).error).toBe(
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    );
  });
  it("a repeated key says nothing instead of failing", () => {
    expect(say({ ok: ["1", "nota"], error: ["datos"] })).toEqual({
      ok: undefined,
      error: undefined,
    });
  });
});

describe("a swap decided by whoever may not", () => {
  it("says the team's Responsable decides it", () => {
    expect(say({ error: "decide" }).error).toBe(
      "Este cambio lo decide el responsable del equipo.",
    );
  });
});
