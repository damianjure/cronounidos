# V2 etapa 15 — Vivo completo
Objetivo: que el vivo cubra lo que pasa un domingo real. Rama `feat/v2-e15-vivo-completo` desde `integ/v2-e12-e13`. Entrega: commits por unidad, sin push. Runner: `npx vitest run` (PGlite) y `npm run test:concurrency`. El plan completo y las tareas T1 a T12 con sus archivos están en `docs/V2-PLAN-ETAPAS-12-21.md` §6; este documento lleva el avance.

## Specs
Fuente: `docs/V2-PLAN-ETAPAS-12-21.md` §6, S1 a S10 (citas literales del acta ahí; no se resumen acá).
- S1 Suplente: al perder la señal el titular (30 s) se le **ofrece** el control al suplente y lo acepta con un toque; ventana exclusiva hasta 60 s desde la última señal; vencida, lo puede tomar cualquier persona autorizada. (P1, confirmada 12/11/2026.)
- S2 Interrumpir · S3 Reanudar · S4 Interrupción frente a cierre · S5 Cierre completo · S6 Cambios durante el vivo · S7 Facultad de vivo del Integrante de Programa · S8 Cesión con aceptación (P15) · S9 Pérdida de confirmación · S10 Restricciones (no redefinir quién toma el control fuera de S7–S9; migraciones aditivas).

## Tasks
- T1 S1 · inline · `rls-reviewer` · HECHO (sin commit del propio documento): `20261121090000_live_substitute_offer.sql`; sin columnas nuevas, la ventana se calcula con el mismo reloj del servidor. Pruebas en `tests/integration/live-relay.test.ts` (3 nuevas), `tests/live-relay.test.ts` (1 nueva). Consola: «Aceptar el control» para el suplente y cuenta regresiva para los demás.
- T2 S5 · HECHO: `20261121095000` y `20261121100000` (sin tocar `transition_live`, que ya cerraba la actividad en curso a la hora del cierre); marca «terminó por el cierre», quién cerró en el informe de tiempos, aviso `meeting_closed` a las personas asignadas, y la confirmación de cierre nombra la actividad en curso. Falta (S5): aviso inmediato al controlador cuando cierra Administración: hoy Administración debe tomar el control antes de cerrar (decisión de la etapa 10), así que el controlador ya fue avisado al perderlo; no se agregó otro aviso. «Cambios sin aplicar» en la confirmación llega con T6.
- T3 S2 · hecha (base y servidor; migraciones 20261121105000 y 20261121110000; rls-reviewer sin graves; UI en T4). Notas: answer/cancel no comprueban estado running (baja); lectura de get_live_interruption abierta a lectores de agenda.
- T4 S2 · hecha: consola (pedir en «Más acciones» o aparte si no se controla, «Interrupción pendiente», pregunta al controlador, confirmar/cancelar, «Jornada interrumpida») y «Jornada interrumpida» en Cronograma. Inicio no: usa el resumen público y no se abre ese dato (queda anotado). Pruebas: tests/live-interruption-console.test.ts. Sin E2E de navegador todavía (T11).
- T5 S3, S4 · hecha: `20261121115000` y `20261121120000` (`get_live_resume_options`, `resume_live`, `close_interrupted_live`; el trigger de cierre acepta «interrumpida»). Continuar corre el inicio real de la actividad por la pausa (el original queda en `first_started_at`); el restante solo se puede ampliar hasta la duración planificada (acortarlo falsearía el inicio real). Pasar a otra termina la interrumpida cuando se interrumpió. Feedback: solo desde `finished`, reanudar no arranca el reloj. Consola: panel «Reanudar la jornada» y «Cerrar jornada». Avisos `live_interrupted` y `live_resumed` con texto. `rls-reviewer`: un medio (parte iniciada tarde) corregido con prueba. No se usó la tabla `live_block_segments` del plan: alcanzó con una columna.
- T6 S6 · pendiente (alto riesgo)
- T7 S6 · pendiente
- T8 S7 · pendiente (alto riesgo)
- T9 S8 · pendiente (decidido 13/11/2026: la cesión sin respuesta vence a los 2 min y quien cedió conserva el control; alguien habilitado puede tomarlo igual)
- T10 S9 · pendiente
- T11 carreras reales · pendiente
- T12 docs · pendiente

## Log
- L1 (2026-11-13) Pedido del propietario: «Sigamos con el siguiente pendiente» (el 2 de las tres propuestas: E15 · Vivo completo).
- L2 T1: el plan decía `offered_at`/`accepted_at` en `private.live_substitute`; no hacen falta: la oferta se deriva de los segundos sin señal (30 a 59) y de que haya suplente. Límite conocido: `take_live_control` directo no se toca (S10) y no aplica la ventana; la consola usa `claim_live_control`, que sí.
- L3 T1: pruebas escritas después de la migración (no se vio ROJO primero); cubren ventana, vencimiento, quién acepta y regresión sin suplente.
- L4 T1 revisión `rls-reviewer`: sin bloqueantes; corregido que la oferta exige el vivo en curso y el helper volátil. Queda anotado (S10): `take_live_control` directo salta la ventana; es de UX, no un límite de seguridad.

- L5 T2 `rls-reviewer`: sin bloqueantes. Corregido: una sola fila de aviso por persona con desempate, lista blanca de claves en el payload del aviso. `timing_report` se copió de la definición vigente en la base local (la que ya filtra ensayos), no del archivo de la etapa 8; sin regresión. Pruebas: `live-relay.test.ts` (2 nuevas), `timing.test.ts`, `notifications.test.ts`. Sin cubrir: avisos en ensayos y reuniones hijas.
