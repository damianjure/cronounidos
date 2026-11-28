import { expect, it } from "vitest";
import {
  REALTIME_RETRY_BASE_MS,
  REALTIME_RETRY_MAX_ATTEMPTS,
  REALTIME_RETRY_MAX_MS,
  realtimeRetryDelayMs,
} from "@/components/live/realtime-retry";

/**
 * T2 de `odd/tasks/vivo-realtime.md` (S2, S3): el join del canal falla de forma
 * intermitente y la consola quedaba en sondeo hasta recargar. El reintento tiene
 * techo de espera y de intentos para que un rechazo de autorización no se
 * convierta en un bucle de reconexión.
 */
it("la espera crece en cada intento y nunca pasa el techo", () => {
  const delays: number[] = [];
  for (let attempt = 0; attempt < REALTIME_RETRY_MAX_ATTEMPTS; attempt += 1) {
    const delay = realtimeRetryDelayMs(attempt);
    expect(typeof delay).toBe("number");
    delays.push(delay as number);
  }
  for (let i = 1; i < delays.length; i += 1)
    expect(delays[i]).toBeGreaterThan(delays[i - 1]);
  // El último intento ya pide más que el techo: prueba que se recorta.
  expect(
    REALTIME_RETRY_BASE_MS * 2 ** (REALTIME_RETRY_MAX_ATTEMPTS - 1),
  ).toBeGreaterThan(REALTIME_RETRY_MAX_MS);
  expect(Math.max(...delays)).toBe(REALTIME_RETRY_MAX_MS);
  expect(Math.max(...delays)).toBeLessThanOrEqual(REALTIME_RETRY_MAX_MS);
});

it("respeta el máximo de intentos y devuelve «darse por vencido»", () => {
  expect(realtimeRetryDelayMs(REALTIME_RETRY_MAX_ATTEMPTS)).toBeNull();
  expect(realtimeRetryDelayMs(REALTIME_RETRY_MAX_ATTEMPTS + 1)).toBeNull();
  expect(realtimeRetryDelayMs(100)).toBeNull();
});

it("el intento 0 es el primer reintento", () => {
  expect(realtimeRetryDelayMs(0)).toBe(REALTIME_RETRY_BASE_MS);
  expect(realtimeRetryDelayMs(0)).toBeGreaterThan(0);
});
