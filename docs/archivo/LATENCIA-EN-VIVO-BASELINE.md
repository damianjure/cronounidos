# Latencia del modo en vivo — línea base local

**Fecha:** 23/10/2026. **Alcance:** V2-0 del [Roadmap v2](../ROADMAP-V2.md). Medición **local**: Next.js en producción y Supabase local en una sola máquina, sin red real, sin Wi-Fi y sin dispositivos físicos. Es un piso, no una garantía para el templo.

## Qué se midió

Desde que el operador presiona «Finalizar y avanzar» hasta que cada pantalla muestra la actividad siguiente. Ocho pantallas abiertas a la vez, diez avances. Todos los navegadores comparten reloj, así que los tiempos son comparables.

## Resultados (milisegundos)

| Tramo | n | mín | p50 | p95 | máx |
|---|---|---|---|---|---|
| Operador (acción del servidor) | 10 | 88 | 124 | 164 | 164 |
| Cambio en base → evento Realtime | 10 | 115 | 549 | 631 | 631 |
| **Botón → pantalla de cada espectador** | 80 | 190 | **1863** | **3020** | 3101 |
| Evento Realtime → pantalla del espectador | 80 | 39 | 1341 | 2438 | 2538 |

## Lectura

- La espera aleatoria de hasta 2,5 s (`REALTIME_JITTER_MS` en `live-console.tsx`) explica casi todo el tramo evento → pantalla: mediana 1,3 s y p95 2,4 s, lo que coincide con una distribución uniforme de 0 a 2,5 s más una relectura de unos 90 ms.
- El motivo del jitter es repartir lecturas cuando muchos dispositivos comparten una IP. En este ensayo con ocho pantallas ese reparto no hizo falta.
- El tramo base → evento (mediana 549 ms) puede deberse al Realtime local. **No está verificado** que Supabase en la nube se comporte igual.

## Qué no se midió

- Wi-Fi real, teléfonos reales, ni más de ocho pantallas.
- Caída y recuperación de la conexión.
- Mensajes del operador a escenario (solo se midió el avance de actividad).
- Todas las pantallas usaron una misma cuenta, no cuentas distintas.

## Cómo repetirla

```bash
E2E_PLAYWRIGHT_CONFIG=playwright.latency.config.ts LATENCY_VIEWERS=8 LATENCY_ROUNDS=10 LATENCY_OUT=/tmp/latencia.json npm run test:e2e:auth:local
```

Requiere el stack local de Supabase iniciado. El script es `tests/latency/live-latency.spec.ts`.

## Decisión pendiente

No se cambió ningún valor. Acordar un objetivo con el propietario antes de tocar el jitter, y confirmar en una prueba con teléfonos en el Wi-Fi real. No anunciar «instantáneo» antes de ese piloto.
