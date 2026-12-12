import { describe, expect, it } from "vitest";
import { errorText, rpcErrorCode } from "@/lib/music/errors";

describe("errores de repertorio y pedidos", () => {
  it.each([
    ["Live started", "vivo"],
    ["Already answered", "respondido"],
    ["Forbidden", "permiso"],
    ["permission denied for function", "permiso"],
    ["Invalid playlist", "playlist"],
    ["Invalid link", "enlace"],
    ["Empty repertoire", "vacio"],
    ["Lyrics changed since", "cambio-posterior"],
    ["Chords changed since", "cambio-posterior"],
    ["Repertoire changed since", "cambio-posterior"],
    ["Nothing to undo", "nada"],
    ["algo raro", "datos"],
    [undefined, "datos"],
  ])("%s → %s", (msg, code) => {
    expect(rpcErrorCode(msg)).toBe(code);
    expect(errorText[code]).toBeTruthy();
  });
});
