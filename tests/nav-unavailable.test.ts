import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// COMP-11. Sin entorno DOM: el contrato se fija sobre el código fuente.
const hook = readFileSync("src/components/use-nav-context.ts", "utf8");
const shell = readFileSync("src/components/shell.tsx", "utf8");

it("COMP-11: con sesión y consultas caídas el estado es «unavailable», sin sesión sigue «loading»", () => {
  expect(hook).toMatch(/signedIn = true;/);
  expect(hook).toMatch(/access: signedIn \? "unavailable" : "loading"/);
});

it("COMP-11: «Ingresar» solo aparece para anonymous y loading, nunca para unavailable", () => {
  const button = shell.slice(
    shell.indexOf("{guest ? ("),
    shell.indexOf('href="/ingresar"'),
  );
  expect(button).toContain('navigation.access === "anonymous"');
  expect(button).toContain('navigation.access === "loading"');
  expect(button).not.toContain("unavailable");
  // Pero el encabezado sigue siendo el de invitado (sin menú interno).
  expect(shell).toMatch(/navigation\.access === "unavailable";/);
});
