import { describe, expect, it } from "vitest";
import { withCode } from "./helpers/db-error-variants";
import { errorText, rpcErrorCode } from "@/lib/music/errors";

describe("errores de repertorio y pedidos", () => {
  it.each([
    ["Live started", "vivo"],
    ["Already answered", "respondido"],
    ["Forbidden", "permiso"],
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
    expect(rpcErrorCode(msg === undefined ? undefined : withCode(msg))).toBe(
      code,
    );
    expect(errorText[code]).toBeTruthy();
  });
  it("el «permission denied» nativo de Postgres llega con su código 42501", () => {
    expect(
      rpcErrorCode({
        code: "42501",
        message: "permission denied for function",
      }),
    ).toBe("permiso");
  });
});
