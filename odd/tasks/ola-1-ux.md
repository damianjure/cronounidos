# Ola 1 UX — mejoras rápidas de usabilidad

Objetivo: aplicar la Ola 1 del plan de mejoras aprobado, una mejora por vez y con tests.
Rama: `codex/ui-audit-second-pass` (commits locales por tarea; push/PR decide el propietario). Runner: Vitest (`npm test`) + Playwright (`npx playwright test`, Chrome del sistema).

## Specs

- **S1 — Fechas y horas (plan ítem 7):** "Fechas y horas sin un formato central: hay 24 formateos de fecha en 17 archivos, y por eso el modo vivo quedó en 12 h. Propongo un helper único (`formatTime`, `formatDate`) en 24 h y español." Alcance verificado: `es-AR` sin `hourCycle` produce "10:05 a. m." en modo vivo, agenda pública, solapamientos de puestos, historial de confirmaciones y feedback; fechas ISO crudas en confirmaciones, catálogos y feedback admin. Valores de formulario, `dateTime` y URLs siguen en ISO.
- **S2 — Modo en vivo (plan ítem 3):** "Mantener la pantalla encendida con Wake Lock, usar 24 h, mostrar desvíos tipo "+3 min" y agregar una vista de pantalla completa con "Ahora / Sigue" en grande". Contexto citado: "No hay Wake Lock: el celular se bloquea en plena reunión. El reloj usa formato de 12 h ("2:06:27 a. m.") mientras el resto de la app usa 24 h. Los desvíos se ven como "−127:54:06"".
- **S3 — Diálogos de confirmación (plan ítem 4):** "Usar el diálogo de Radix, que ya está instalado, con botones que digan la acción: "Descartar cambios / Seguir editando" o "Cancelar reunión / Volver"". Contexto: "Hay 7 `window.confirm` con botones genéricos Aceptar/Cancelar." Supuesto: las 3 confirmaciones que interceptan navegación de forma sincrónica (volver del panel, cerrar alta con cambios, salir con cambios) conservan el diálogo nativo, porque el navegador exige una respuesta sincrónica; se documenta la excepción.
- **S4 — Avisos temporales y deshacer (plan ítems 9–10):** "Usaría toasts para los éxitos ("Guardado") y dejaría los errores en línea, junto al campo." y "al borrar una actividad o reordenar, mostrar un toast con "Deshacer". Es menos fricción que un "¿Estás seguro?"."
- **S5 — Inicio (plan ítem 6):** "Mover ambas cosas a Mi cuenta. Inicio debería mostrar "Tus próximas asignaciones", con la posibilidad de confirmar desde ahí mismo". Contexto: "Cerrar sesión" es la segunda acción de Inicio y el email aparece al pie. Supuesto: no existe página "Mi cuenta"; "Cerrar sesión" y el correo pasan a una sección "Tu cuenta" al final de Inicio y a la página Más. Las asignaciones usan la RPC existente `confirmation_meetings`, sin migraciones.

## Tasks

| ID | Specs | Ruta | Estado | Evidencia / commit |
|----|-------|------|--------|--------------------|
| T1 | S1 | inline (sin trigger de writer) | hecho | RED 3/5 → GREEN 5/5 `date-label.test.ts`; unit 418/47; `96e6e67` |
| T2 | S2 | inline | hecho | RED 2/6 → GREEN 6/6 `live.test.ts`; E2E auth `live-stage.spec.ts` + suite 49/1 omitido; `11cc2ba` |
| T3 | S3 | inline | hecho | RED E2E `confirm-dialog.spec.ts` 2/2 fallan → GREEN; foco al opener corregido; base 80, auth 49/1 omitido, `/crono` 8/8; `f71aba0` |
| T4 | S4 | inline | hecho | RED E2E `toast-undo.spec.ts` 5/5 fallan → GREEN; base 85, auth 49/1 omitido, `/crono` 8/8; `8bbf01c` |
| T5 | S5 | inline | hecho | RED 4/8 → GREEN 8/8 `home-actions.test.ts`; E2E auth `home.spec.ts`; base 85, auth 51/1 omitido, `/crono` 8/8; `ab49ad2` |

## Log

- **L1 (22/10/2026, propietario):** "Arrancá con la Ola 1 del plan, de a una mejora por vez y con tests."
- **L2:** Orden elegido T1→T5: T1 primero porque T2 depende del formato 24 h. Pronóstico ≈600 líneas en 5 commits; sin migraciones ni cambios de RLS.
- **L3 (T1):** `es-AR` sin `hourCycle` daba 12 h también en la **agenda pública**, no solo en vivo. Helpers `timeLabel`/`dateTimeLabel` junto a `dateLabel`.
- **L4 (T3):** Radix devuelve el foco a su `Trigger`; con apertura imperativa el foco quedaba en `body`. Se guarda el elemento que abrió el diálogo. Excepción documentada: 3 guardas sincrónicas de navegación conservan `window.confirm`.
- **L5 (T4):** un toast de éxito previo puede seguir visible durante un guardado nuevo. Se usa un único toast `editor-save` que pasa de "Guardando…" al resultado y se descarta si falla. El helper `finishMobileEdit` ahora espera la hoja de consulta que reabre el guardado, y un test de flows espera la respuesta real del server action.
- **L6 (T5):** confirmar desde Inicio requeriría distinguir asignaciones propias de gestionadas (contrato nuevo). Inicio lista reuniones de `confirmation_meetings` (≥ hoy, máx. 3) con "Responder" hacia Confirmaciones; sin migraciones.
- **L7 (cierre):** Ola 1 completa en 5 commits. Verificación final: unit 424/47, lint/tipos/build, E2E base 85 (15 no aplicables), autenticada 51/1 omitido, `/crono` 8/8, sin retries. Sin push, Preview ni Production. Pendiente: QA física de Wake Lock y vista escenario en iOS/Android.
