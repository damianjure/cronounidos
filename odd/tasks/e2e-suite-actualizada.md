# Actualizar la suite E2E autenticada a la UI vigente

La suite `tests/e2e-auth/` quedó desactualizada respecto de los cambios de UI de la rama (rediseño de «Más» del 25/11, alcances nuevos de reunión, equipo listo, contenido por rol). Corrida completa sobre base limpia: **124 pasan, 53 fallan**, y los fallos no son de la app: los specs esperan pantallas, textos o selectores que ya cambiaron. Una corrida limpia por archivo tardó 1-3 min; la suite completa, 26 min.

## Specs

- **S1** Ningún spec se arregla debilitando la aserción. Se actualiza la expectativa a la UI/contrato vigente; no se borra un caso salvo que la funcionalidad haya desaparecido por decisión registrada (ver T0).
- **S2** Si al abrir la pantalla el comportamiento parece un defecto de la app (no del spec), el trabajo se detiene y se reporta con evidencia: captura, selector, texto obtenido vs esperado. Este trabajo no arregla la app.
- **S3** Cada archivo se verifica corriendo **solo ese archivo**, con ambos proyectos (`desktop-auth` y `mobile-auth`), y queda verde antes de pasar al siguiente.
- **S4** No se toca nada fuera de `tests/e2e-auth/`. Está prohibido modificar `src/` para hacer pasar un spec.
- **S5** El entorno exige Docker por Colima y Chrome del sistema:
  `export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"`
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`
  Corrida de un archivo: `npm run test:e2e:auth:local -- tests/e2e-auth/<archivo>`
- **S6** La base local debe estar recién reseteada (`npx supabase db reset`, mismo `DOCKER_HOST`). Si un fallo parece depender de datos previos, se reporta antes de resetear de nuevo.

## Tareas

- **T0** Hecho por el orquestador: `access-denied-roles.spec.ts` perdió el caso «Producción» porque el rol se eliminó (migración 20261215090000). No reincorporar.
- **T1** Archivos con un solo caso en rojo: `home.spec.ts`, `contacts.spec.ts`, `confirm-delete.spec.ts`, `availability.spec.ts`, `consultation.spec.ts`, `feedback.spec.ts`, `historial.spec.ts`, `notices.spec.ts`, `live-control.spec.ts`, `live-stage.spec.ts`, `swaps.spec.ts`, `unified-person.spec.ts`, `ux-followup.spec.ts`, `v2-axe.spec.ts`.
  Pista del primer caso: `home.spec.ts` espera el correo de la cuenta en `/mas`, y desde el rediseño el correo vive en `/cuenta`.
- **T2** Archivos con varios casos: `ux-hardening.spec.ts` (2), `editor-queue.spec.ts` (3), `recorrido-roles.spec.ts` (4), `flows.spec.ts` (5).

## Log

- **L1** (28/11/2026) El propietario pidió actualizar la suite E2E completa antes de fusionar. Motivo: la suite quedó roja por cambios previos de UI y no por el trabajo en curso; se decidió arreglarla toda en vez de fusionar con rojos.
