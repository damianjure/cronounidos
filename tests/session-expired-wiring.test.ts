import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// F1-19: sin jsdom, el cableado se vigila sobre el fuente.
const src = (p: string) => readFileSync(p, "utf8");

it("requireAccess manda a /ingresar?aviso=sesion solo si el proxy marcó la sesión como vencida", () => {
  const auth = src("src/lib/auth.ts");
  expect(auth).toMatch(/EXPIRED_HEADER/);
  expect(auth).toMatch(/sessionExpiredUrl\(/);
  expect(auth).toMatch(/let target = "\/ingresar"/); // quien nunca ingresó, sin aviso
});

it("/ingresar muestra el aviso y lo lleva al formulario para volver", () => {
  const page = src("src/app/ingresar/page.tsx");
  expect(page).toMatch(/sessionNotice\(params\.aviso\)/);
  expect(page).toMatch(/returnTo=\{/);
});

it("el ingreso con correo y el de Google vuelven a donde estaba", () => {
  const actions = src("src/app/auth/actions.ts");
  expect(actions).toMatch(
    /redirect\(afterLoginPath\(form\.get\("volver"\)\)\)/,
  );
  expect(actions).toMatch(/RETURN_COOKIE/);
  const callback = src("src/app/auth/callback/route.ts");
  expect(callback).toMatch(/RETURN_COOKIE/);
  expect(callback).toMatch(/afterLoginPath\(/);
  const form = src("src/components/auth-form.tsx");
  expect(form).toMatch(/name="volver"/);
});
