import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(
  resolve(process.cwd(), "src/components/live/live-message-composer.tsx"),
  "utf8",
);

it("el compositor no repite el título «Enviar mensaje» dentro de la ventana", () => {
  expect(src).not.toContain("<summary>");
  expect(src).not.toContain("<details");
});

it("«Mensaje enviado.» se anuncia junto al botón de envío, antes de «En escenario»", () => {
  const button = src.indexOf("{label}");
  const status = src.indexOf('role="status"');
  const stage = src.indexOf("En escenario ahora");
  expect(status).toBeGreaterThan(button);
  expect(status).toBeLessThan(stage);
  expect(src).toContain('aria-live="polite"');
});

it("el texto no promete que el mensaje queda en Notificaciones", () => {
  expect(src).not.toContain("queda en Notificaciones");
});

it("la ventana ya es la tarjeta: el compositor no dibuja otra adentro", () => {
  expect(src).not.toMatch(/className="[^"]*\bpanel\b/);
});
