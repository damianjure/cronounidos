import { expect, it } from "vitest";
import {
  afterLoginPath,
  hasAuthCookie,
  SESSION_NOTICE,
  signInUrl,
  sessionNotice,
} from "@/lib/session-expired";

// F1-19: una sesión vencida lleva a /ingresar con un aviso y, al volver a
// entrar, devuelve a la persona a donde estaba (solo rutas internas).
it("el texto es el decidido por el propietario", () => {
  expect(SESSION_NOTICE).toBe("Tu sesión venció. Ingresá de nuevo.");
  expect(sessionNotice("sesion")).toBe(SESSION_NOTICE);
  expect(sessionNotice(undefined)).toBeNull();
  expect(sessionNotice("otra-cosa")).toBeNull();
});

it("el redireccionador conserva la ruta y su consulta", () => {
  expect(signInUrl("/cronograma/abc?tab=2", true)).toBe(
    "/ingresar?aviso=sesion&volver=%2Fcronograma%2Fabc%3Ftab%3D2",
  );
  expect(signInUrl(null, true)).toBe("/ingresar?aviso=sesion");
});

it.each([
  "//evil.example/x",
  "https://evil.example",
  "/\\evil",
  "javascript:alert(1)",
  "cronograma",
  "/ingresar",
  "/ingresar?aviso=sesion",
  "/auth/callback",
  "",
])("no vuelve a una ruta insegura o circular: %s", (path) => {
  expect(signInUrl(path, true)).toBe("/ingresar?aviso=sesion");
  expect(afterLoginPath(path)).toBe("/inicio");
});

it("al entrar devuelve a la ruta guardada y, sin ella, a Inicio", () => {
  expect(afterLoginPath("/calendario?mes=12")).toBe("/calendario?mes=12");
  expect(afterLoginPath(null)).toBe("/inicio");
  expect(afterLoginPath(undefined)).toBe("/inicio");
  expect(afterLoginPath(new File([], "x") as unknown as string)).toBe(
    "/inicio",
  );
});

it("reconoce una cookie de sesión de Supabase con contenido", () => {
  expect(
    hasAuthCookie([{ name: "sb-abc-auth-token", value: "base64-xyz" }]),
  ).toBe(true);
  expect(
    hasAuthCookie([
      { name: "sb-abc-auth-token.0", value: "a" },
      { name: "sb-abc-auth-token.1", value: "b" },
    ]),
  ).toBe(true);
  expect(hasAuthCookie([{ name: "sb-abc-auth-token", value: "" }])).toBe(false);
  expect(hasAuthCookie([{ name: "otra", value: "x" }])).toBe(false);
  expect(hasAuthCookie([])).toBe(false);
});

it("sin sesión previa la ruta se conserva sin aviso", () => {
  expect(signInUrl("/personas?view=por-aprobar", false)).toBe(
    "/ingresar?volver=%2Fpersonas%3Fview%3Dpor-aprobar",
  );
});

// Verificación independiente del PR #367: `safePath` miraba el texto crudo, y
// `/temporal/../ingresar` pasaba aunque el navegador lo resuelve a `/ingresar`.
it.each([
  "/temporal/../ingresar",
  "/temporal/%2e%2e/auth/callback",
  "/temporal/%2E%2E/api/latido",
  "/./ingresar",
])(
  "rechaza un destino bloqueado después de resolver los puntos: %s",
  (path) => {
    expect(signInUrl(path, false)).toBe("/ingresar");
    expect(afterLoginPath(path)).toBe("/inicio");
  },
);

it("sigue aceptando una ruta con puntos que no sale de la aplicación", () => {
  expect(afterLoginPath("/personas/../calendario?month=2029-11")).toBe(
    "/personas/../calendario?month=2029-11",
  );
});
