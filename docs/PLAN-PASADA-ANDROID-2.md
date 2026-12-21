# Plan: pasada en el celular Android (versión eficiente)

> **Estado al 21/12/2026: sesiones reemplazadas, entorno vigente.** Las sesiones F0–F9 (§5) las reemplazó [PLAN-REVISION-FINAL.md](PLAN-REVISION-FINAL.md), corrido entero el 09/12/2026 (B0–B11); no se vuelven a correr. Siguen en uso el entorno y las cuentas (§1–§3, §6), que usa `scripts/pasada-adb.sh` con `scripts/fixtures/pasada-android.mjs`, y la receta de pg_cron de §2. Abierto: lo de §8, que ya está anotado en [PENDIENTES.md](PENDIENTES.md) (no se vuelve a anotar acá).

## Contexto
La obra de agrupación y navegación ya está en `main` y desplegada. Falta verificar en un teléfono real que todo se vea y funcione: pantallas, modales, avisos, confirmaciones y rechazos, roles, equipos, contenido y música. Este plan **reemplaza** el de `docs/PLAN-PASADA-ANDROID.md` (13 etapas por tema → 1 bloque automático + 8 sesiones en el teléfono, con una checklist de superficies que solo se cierra con evidencia). Diseñado con Opus 5.5 a partir de un relevamiento del código.

## 1. Entorno
- **Base: Supabase local (Colima) + fixtures** (`scripts/fixtures/pasada-android.mjs`). Aislada, reiniciable, deja usar `cron.alter_job` sin riesgo, correos en Inbucket. Descartadas: rama de Supabase (plan Pro, sin correo real) y prod (tiene tus datos «PRUEBA…»).
- **Conexión:** cable USB + `adb reverse` de `3000` (app), `54321` (API + Realtime) y `54324` (Inbucket). Build de producción local bajo `/crono` (`NEXT_PUBLIC_BASE_PATH=/crono`, `next build && next start`) para probar service worker, CSP y velocidad reales.
- **Control:** Playwright `_android` (plan B: CDP por `adb forward`). Del MCP REA: `capture_adb_screen` (teclado, barra del sistema, apps nativas) y `read_adb_logcat`.
- **Solo en local, revertido al cierre:** redirecciones de Auth a `localhost:3000/crono/*`, límites de Auth más altos. Antes de cada sesión: comparar hora del teléfono, Mac y Colima contra Buenos Aires.

## 2. pg_cron: llamar a la función, no esperar al reloj (solo base local, sin migración)
Cada job de pg_cron solo ejecuta una función SQL (`select private.send_assignment_reminders()`, `private.dispatch_task_reminders()`, `private.expire_operational_notices()`); se llaman a mano. Las funciones dependen de `current_date` y `now()`, no de la hora del día (`send_assignment_reminders` pide `scheduled_start >= now() + 24 h`, y el fixture lo respeta).
1. Leer el comando real de cada job en `cron.job` y confirmar que coincide con la función que se llama a mano.
2. El fixture genera, con fechas relativas en ART al empezar F2: reunión a 7 días con una asignación «Aún no lo sé» + nota; reunión a 2 días con «Aún no lo sé» (dispara también `planner_unsure_pending` a Responsables de Música y Programa); reunión de mañana con asignación pendiente; tarea que vence mañana (aviso «víspera» a las 17:00 ART; la fecha de vencimiento es un día, no una hora) y otra vencida ayer; aviso cerrado hace >48 h; reunión cerrada hace 10 min (feedback).
3. Llamar a cada función **una vez** y verificar en 2 capas: fila nueva en la tabla de avisos con `created_at` posterior; en el teléfono sube la campana y aparece en `/avisos` e `/inicio`.
4. **No se repite:** llamar a cada función 2 veces más seguidas y comprobar que no crea avisos duplicados.
5. **Scheduler real, una sola vez:** `cron.alter_job` de un job a `* * * * *` y comprobar en `cron.job_run_details` una corrida `succeeded` (≈1 min); restaurar ese único job con su horario original y comprobar con un `select`. `feedback-*` ya corre cada minuto.
No se prueba que el scheduler dispare cada uno de los otros tres jobs con su horario propio: se prueba la función y que pg_cron dispara.

## 3. Cuentas (14 + 8 personas sin cuenta)
Admin · Pastor · Resp. Programa (con vivo) · Int. Programa con facultad de vivo · Resp. Música · **Int. Música (cuenta principal de respuestas, 4 asignaciones, una por estado)** · Int. Música con asignar/confirmar · Resp. Multimedia · Resp. Sonido (recibe la cesión del vivo, pedidos entre equipos) · Integrante de Multimedia y Sonido · cuenta nueva sin equipo (`/completar-perfil`) · cuenta pendiente→suspendida · invitado por el camino real (correo en Inbucket) · anónimo. Transmisión y Sonido Stream los cubre `tests/e2e-auth/recorrido-roles.spec.ts`.

## 4. Checklist de superficies (condición de cierre: fila sin evidencia = «No se probó»)
| ID | Superficie | Cómo se dispara | Cuenta |
|---|---|---|---|
| M1–M6 | Hojas/diálogos: DetailSheet (editor, puestos, personas), BlockPicker, TeamRequestForm (`/completar-perfil`, `/cuenta`), vista escenario del vivo | tocar actividad / puesto / «Agregar» / «Agregar aquí» / «Pedir sumarme» / «Escenario» | 3, 5, 1, 11, 6 |
| C1–C9 | AlertDialog (confirmar y cancelar): catálogos, contenidos, personas, personas/[id], notas/[id], por-aprobar, editor, cancelar reunión; C9 = confirmar tocado antes de hidratar, con red lenta | borrar / quitar / suspender / rechazar / publicar | 3, 8, 5, 1 |
| R1–R2 | Diálogo con motivo (editor, review-panel) | acción con motivo | 3, 1 |
| N1–N3 | `window.confirm` nativo (`meeting-editor.tsx:232`, `use-unsaved-changes.ts:38`, `person-create-panel.tsx:51`) y **gesto atrás de Android** | editar y volver | 3, 1 |
| D1–D2 | `<details>`: menú del shell y «No puedo» | tocar | 6 |
| T1–T9 | Toasts Sonner: «Borrador creado», «Canción agregada» (canciones y repertorio), respuestas, letra copiada, guardar del editor, detail-panel, review-panel, **toast encima de un diálogo** | acción real | 3, 5, 6, 1 |
| K1–K12 | `?ok=`/`?error=` por familia de pantallas: un éxito real por familia; `?error=` en P0 y 3 errores reales en el teléfono (permiso, validación, sin red) | acción | varias |
| A1–A9 | useActionState inline (clave, perfil, solicitudes, pedidos entre equipos, feedback, invitaciones, tarea, catálogo, ingreso): éxito y error | formulario | varias |
| G1–G4 | Globales: offline-banner (`adb reverse --remove-all`), live-message-banner (la Mac envía mientras el teléfono está en `/inicio`), loading-watchdog (red lenta), campana (cron corto) | ver columna | 6, 4, 5 |
| X1 | «Abrir en Spotify/YouTube» abre la app nativa y el gesto atrás vuelve a Crono | tocar | 6 |
| S1–S32 | **Sensación nativa** (atrás con cada modal, borrador sin guardar, doble envío, toast bajo hoja modal, safe-area, teclado, splash oscuro, esqueletos, arrastre, objetivos táctiles). Filas completas en [Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/AUDITORIA-SENSACION-NATIVA-2026-11-18.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/AUDITORIA-SENSACION-NATIVA-2026-11-18.md) §7 y §8 | ver «Cómo se prueba» de cada fila del informe | 3, 1, 6 |

**Estados de asignación (cuenta 6, sesión F2):** pendiente→confirmado; pendiente→«No puedo» (con y sin motivo); pendiente→«Aún no lo sé» (con la nota del encargado visible); «Aún no lo sé»→confirmado; confirmado→«No puedo». Se recorren **una sola vez** las 8 vistas (`/confirmaciones`, `/respuestas`, `/avisos`, `/inicio`, puestos, `/cobertura`, `/calendario`, reportes) con la cuenta 5 y otra con la 3, con los 4 estados ya presentes.

## 5. Etapas
**P0 · automático, sin teléfono (~1,5 h, en paralelo):** los 29 specs de `tests/e2e-auth` en emulación de celular; axe + desbordes sobre todas las rutas por clase de rol; un spec «censo» que abre cada modal, toast y `?error=` y saca captura de referencia. Al teléfono va solo lo que el emulador no puede: gestos, teclado real, red, segundo plano, PWA, apps nativas.

| Sesión | Contenido | Dedo tuyo | Min |
|---|---|---|---|
| F0 | Montaje, reverse, build `/crono`, fixtures, reloj | Depuración USB, huella RSA, flag de Chrome | 45 |
| F1 | Ingreso, registro, recuperar clave, invitación real, completar perfil (M5), pendiente/suspendida | Teclado, autocompletar | 45 |
| F2 | **Estados de asignación + funciones de cron llamadas a mano**, campana, D2 | Mirar la campana | 60 |
| F3 | Editor, **una instancia real por tipo**: M1, M4, C7, R1, N1 + gesto atrás con diálogo abierto (S2) y con hoja de 2 niveles (S3), T1, T6, arrastre (S4/S5), cancelar reunión | Arrastre, gesto atrás | 40 |
| F4 | Personas, equipos, admin: M2, M3, N3, C3 (un confirmar real; los demás C por emulación), C9, R2, por-aprobar | — | 40 |
| F5 | Música y contenido: canciones (página 2, letra), repertorio, T2, X1, un catálogo y un contenido (un solo C real) | Abrir Spotify/YouTube | 35 |
| F6 | Avisos, notas, pedidos, ensayos, tareas: **un `?ok=` por familia + 3 `?error=` reales** (permiso, validación, sin red) y un formulario con `useActionState` (éxito y error) | — | 30 |
| F7 | Vivo (teléfono + Mac), M6, G1–G3, segundo plano, instalar PWA, sin red, `/` anónimo | Bloquear pantalla, desenchufar cable | 60 |
| F8 | TalkBack en 3 pantallas, letra grande, rotación, claro/oscuro | Todo | 30 |
| F9 | **Sensación nativa** (S1–S32 del informe de auditoría): atrás con cada modal y con borrador, arrastre en lista larga, doble envío, toast bajo hoja, safe-area y teclado en iPhone, splash oscuro, objetivos táctiles con el pulgar | Gesto atrás, arrastre, pulgar | 60 |

≈ 9 h de teléfono en 3 tandas (F0–F2, F3–F5, F6–F9). Tareas de UX con personas (E11) y Safari en iPad (E12) del plan anterior quedan aparte, sin cambios.

## 5 bis. Recorte de F3–F6 (18/11/2026)
Motivo: repetían lo ya cubierto por F0 (347 capturas por rol) y por `tests/e2e-auth` (emulación). Estimación de F3–F6: de 225 a ~145 min.
- **Una instancia real por componente repetido** (AlertDialog, Sonner, `useActionState`, `?ok=`/`?error=`): se prueba una en el teléfono; el resto queda por `confirm-delete.spec.ts`, `toast-undo` y emulación. Marcar en CHECKLIST como «Cubierto por emulación» con enlace al spec, no «No se probó».
- **Gesto atrás** (S1, S2, S18, S19, S20, S23): un caso real (diálogo abierto) prueba el patrón; los demás se confirman leyendo el código (`history` no se intercepta en ninguno).
- **Tamaños de toque** (S6, S27, S29, S30, S32): un script mide `getBoundingClientRect` en todas las rutas y por rol, sin dedo.
- **No re-visitar pantallas** ya capturadas en F0: F3–F6 ejecutan solo interacciones.
- **Fuera de Android** (S14, S17, S22, S24, y la parte iPhone de S28): pasan al pendiente de Safari/iPhone (E12).
- Pendiente tras F1: actualizar `CHECKLIST.md` con estos criterios (F1 la está editando).

## 6. Evidencia
[Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-2](https://github.com/damianjure/Crono-Docu/blob/main/informes/pasada-android-2): `F<n>.md` con filas `F3-07` (cuenta y estado · ruta y pasos · esperado con fuente · obtenido · estado · severidad · evidencia), `CHECKLIST.md` con enlace a la captura por fila, capturas por CDP o `capture_adb_screen`, video solo para gestos. Hallazgos: `review-refuter` (generales) y `rls-reviewer` (seguridad); al final, informe y pase a `PENDIENTES.md`.

## 7. Íconos de Spotify y YouTube (planificado, no se ejecuta ahora)
- **Los conseguimos:** el glifo SVG de `simple-icons` (CC0) para `spotify` y `youtube`, contrastado con las guías oficiales (Spotify Design Guidelines, YouTube Brand Resources): sin deformar, con tamaño mínimo y área libre, acompañando al texto.
- **Colores** solo en `src/app/tokens.css` (`--brand-spotify`, `--brand-youtube`; lo vigila `tests/design-tokens.test.ts`); versión monocromo con `currentColor`.
- **Un componente** `src/components/song-provider-icon.tsx` (`aria-hidden` cuando lleva texto). Reemplaza los 3 usos: `song-links.tsx` (botón de texto), `SongIcon` en `canciones/page.tsx` (se borra) y el texto de `repertorio/[id]/page.tsx`. Test que impide otros SVG de marca fuera del componente. Se verifica visualmente en F5.

## 8. Pendientes a anotar en `docs/PENDIENTES.md` (no se construyen ahora)
- [ ] **Reestructurar la entrada pública y mejorar la carga.** Unir en `/` agenda + llamada a la acción + login (hoy `/` = agenda con `force-dynamic`; `/ingresar` = AuthForm), jerarquizar Google, separar contraseña de enlace por correo. Rendimiento: `/` hace `public_agenda` y `public_now` en serie; `/inicio` hace 2 RPC secuenciales antes del `Promise.all`, ~20–25 llamadas en 5+ etapas, sin Suspense ni caché, `loadNavContext` duplicado servidor+cliente, un `getUser` por página. Propuesta: paralelizar, streaming con Suspense, un contexto de navegación por request, caché para lo público; **medir antes** (TTFB y LCP en el teléfono).
- [ ] **Recordatorios pg_cron cortos para pruebas** (receta de §2); documentarla en `docs/SETUP.md`. _(21/12/2026: ya documentada en `docs/SETUP.md` (punto 4 de las pruebas) con `scripts/pasada-cron-corto.mjs`; sigue abierto solo como «prueba en base local con cron» en PENDIENTES.md.)_

## 9. Riesgos
Service worker sirviendo la build vieja (limpiar sitio tras cada `next build`); `adb reverse` se cae al reconectar (script de rearmado); desfase de reloj de Colima y ventanas ART/UTC; Playwright `_android` experimental (plan B por CDP); X1 saca el foco de Chrome.

## 10. Verificación del plan
Se cierra con `CHECKLIST.md` sin filas «No se probó» (o con motivo), `cron.job` restaurado y comprobado, informe final en `docs/informes/PASADA-ANDROID-<fecha>.md` y pendientes nuevos en `PENDIENTES.md`.

## Preguntas abiertas (defaults si no objetás)
1. Humo de **solo lectura en prod** con tu Google (ingreso e íconos, sin escribir): **sí**.
2. Cron corto **solo en local**, nunca en prod: **sí**.
3. Íconos: **a color de marca** con variante monocromo.
4. Segunda persona: **la Mac con vista de celular** (no hace falta segundo teléfono).
