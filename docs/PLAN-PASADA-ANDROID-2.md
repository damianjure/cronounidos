# Plan: pasada en el celular Android (versión eficiente)

## Contexto
La obra de agrupación y navegación ya está en `main` y desplegada. Falta verificar en un teléfono real que todo se vea y funcione: pantallas, modales, avisos, confirmaciones y rechazos, roles, equipos, contenido y música. Este plan **reemplaza** el de `docs/PLAN-PASADA-ANDROID.md` (13 etapas por tema → 1 bloque automático + 8 sesiones en el teléfono, con una checklist de superficies que solo se cierra con evidencia). Diseñado con Opus 5.5 a partir de un relevamiento del código.

## 1. Entorno
- **Base: Supabase local (Colima) + fixtures** (`scripts/fixtures/pasada-android.mjs`). Aislada, reiniciable, deja usar `cron.alter_job` sin riesgo, correos en Inbucket. Descartadas: rama de Supabase (plan Pro, sin correo real) y prod (tiene tus datos «PRUEBA…»).
- **Conexión:** cable USB + `adb reverse` de `3000` (app), `54321` (API + Realtime) y `54324` (Inbucket). Build de producción local bajo `/crono` (`NEXT_PUBLIC_BASE_PATH=/crono`, `next build && next start`) para probar service worker, CSP y velocidad reales.
- **Control:** Playwright `_android` (plan B: CDP por `adb forward`). Del MCP REA: `capture_adb_screen` (teclado, barra del sistema, apps nativas) y `read_adb_logcat`.
- **Solo en local, revertido al cierre:** redirecciones de Auth a `localhost:3000/crono/*`, límites de Auth más altos. Antes de cada sesión: comparar hora del teléfono, Mac y Colima contra Buenos Aires.

## 2. pg_cron con horarios cortos (solo base local, sin migración)
1. Respaldar `cron.job` en un JSON del scratchpad.
2. `cron.alter_job(..., schedule => '*/2 * * * *')` para `assignment-reminders`, `task-reminders` y `notice-expiry` (`feedback-*` ya corre cada minuto).
3. El fixture genera, con fechas relativas en ART al empezar F2: reunión a 7 días con una asignación «Aún no lo sé» + nota; reunión a 2 días con «Aún no lo sé» (dispara también `planner_unsure_pending` a Responsables de Música y Programa); reunión de mañana con asignación pendiente; tarea que vence en <15 min; aviso cerrado hace >48 h; reunión cerrada hace 10 min (feedback).
4. Verificación en 3 capas: `cron.job_run_details` en `succeeded`; fila en la tabla de avisos con `created_at` posterior; en el teléfono sube la campana y aparece en `/avisos` e `/inicio`. Dejar correr 3 vueltas para confirmar que **no se repite**.
5. Restaurar los horarios desde el JSON y comprobar con un `select`.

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
| S1–S32 | **Sensación nativa** (atrás con cada modal, borrador sin guardar, doble envío, toast bajo hoja modal, safe-area, teclado, splash oscuro, esqueletos, arrastre, objetivos táctiles). Filas completas en `docs/informes/AUDITORIA-SENSACION-NATIVA-2026-11-18.md` §7 y §8 | ver «Cómo se prueba» de cada fila del informe | 3, 1, 6 |

**Estados de asignación (cuenta 6, sesión F2):** pendiente→confirmado; pendiente→«No puedo» (con y sin motivo); pendiente→«Aún no lo sé» (con la nota del encargado visible); «Aún no lo sé»→confirmado; confirmado→«No puedo». Se recorren **una sola vez** las 8 vistas (`/confirmaciones`, `/respuestas`, `/avisos`, `/inicio`, puestos, `/cobertura`, `/calendario`, reportes) con la cuenta 5 y otra con la 3, con los 4 estados ya presentes.

## 5. Etapas
**P0 · automático, sin teléfono (~1,5 h, en paralelo):** los 29 specs de `tests/e2e-auth` en emulación de celular; axe + desbordes sobre todas las rutas por clase de rol; un spec «censo» que abre cada modal, toast y `?error=` y saca captura de referencia. Al teléfono va solo lo que el emulador no puede: gestos, teclado real, red, segundo plano, PWA, apps nativas.

| Sesión | Contenido | Dedo tuyo | Min |
|---|---|---|---|
| F0 | Montaje, reverse, build `/crono`, fixtures, reloj | Depuración USB, huella RSA, flag de Chrome | 45 |
| F1 | Ingreso, registro, recuperar clave, invitación real, completar perfil (M5), pendiente/suspendida | Teclado, autocompletar | 45 |
| F2 | **Estados de asignación + pg_cron corto**, campana, D2 | Mirar la campana | 75 |
| F3 | Editor: M1, M4, C7, R1, N1, N2, T1, T6, T7, T9, arrastre, desborde a 360 px, cancelar reunión | Arrastre, gesto atrás | 75 |
| F4 | Personas, equipos, admin: M2, M3, N3, C3–C6, C9, R2, T8, por-aprobar | — | 60 |
| F5 | Música y contenido: canciones (página 2, letra), repertorio, T2, T3, T5, X1, contenidos, catálogos, material | Abrir Spotify/YouTube | 45 |
| F6 | Avisos, notas, pedidos, ensayos, tareas, K1–K12 | — | 45 |
| F7 | Vivo (teléfono + Mac), M6, G1–G3, segundo plano, instalar PWA, sin red, `/` anónimo | Bloquear pantalla, desenchufar cable | 60 |
| F8 | TalkBack en 3 pantallas, letra grande, rotación, claro/oscuro | Todo | 30 |
| F9 | **Sensación nativa** (S1–S32 del informe de auditoría): atrás con cada modal y con borrador, arrastre en lista larga, doble envío, toast bajo hoja, safe-area y teclado en iPhone, splash oscuro, objetivos táctiles con el pulgar | Gesto atrás, arrastre, pulgar | 60 |

≈ 9 h de teléfono en 3 tandas (F0–F2, F3–F5, F6–F9). Tareas de UX con personas (E11) y Safari en iPad (E12) del plan anterior quedan aparte, sin cambios.

## 6. Evidencia
`docs/informes/pasada-android-2/`: `F<n>.md` con filas `F3-07` (cuenta y estado · ruta y pasos · esperado con fuente · obtenido · estado · severidad · evidencia), `CHECKLIST.md` con enlace a la captura por fila, capturas por CDP o `capture_adb_screen`, video solo para gestos. Hallazgos: `review-refuter` (generales) y `rls-reviewer` (seguridad); al final, informe y pase a `PENDIENTES.md`.

## 7. Íconos de Spotify y YouTube (planificado, no se ejecuta ahora)
- **Los conseguimos:** el glifo SVG de `simple-icons` (CC0) para `spotify` y `youtube`, contrastado con las guías oficiales (Spotify Design Guidelines, YouTube Brand Resources): sin deformar, con tamaño mínimo y área libre, acompañando al texto.
- **Colores** solo en `src/app/tokens.css` (`--brand-spotify`, `--brand-youtube`; lo vigila `tests/design-tokens.test.ts`); versión monocromo con `currentColor`.
- **Un componente** `src/components/song-provider-icon.tsx` (`aria-hidden` cuando lleva texto). Reemplaza los 3 usos: `song-links.tsx` (botón de texto), `SongIcon` en `canciones/page.tsx` (se borra) y el texto de `repertorio/[id]/page.tsx`. Test que impide otros SVG de marca fuera del componente. Se verifica visualmente en F5.

## 8. Pendientes a anotar en `docs/PENDIENTES.md` (no se construyen ahora)
- [ ] **Reestructurar la entrada pública y mejorar la carga.** Unir en `/` agenda + llamada a la acción + login (hoy `/` = agenda con `force-dynamic`; `/ingresar` = AuthForm), jerarquizar Google, separar contraseña de enlace por correo. Rendimiento: `/` hace `public_agenda` y `public_now` en serie; `/inicio` hace 2 RPC secuenciales antes del `Promise.all`, ~20–25 llamadas en 5+ etapas, sin Suspense ni caché, `loadNavContext` duplicado servidor+cliente, un `getUser` por página. Propuesta: paralelizar, streaming con Suspense, un contexto de navegación por request, caché para lo público; **medir antes** (TTFB y LCP en el teléfono).
- [ ] **Recordatorios pg_cron cortos para pruebas** (receta de §2); documentarla en `docs/SETUP.md`.

## 9. Riesgos
Service worker sirviendo la build vieja (limpiar sitio tras cada `next build`); `adb reverse` se cae al reconectar (script de rearmado); desfase de reloj de Colima y ventanas ART/UTC; Playwright `_android` experimental (plan B por CDP); X1 saca el foco de Chrome.

## 10. Verificación del plan
Se cierra con `CHECKLIST.md` sin filas «No se probó» (o con motivo), `cron.job` restaurado y comprobado, informe final en `docs/informes/PASADA-ANDROID-<fecha>.md` y pendientes nuevos en `PENDIENTES.md`.

## Preguntas abiertas (defaults si no objetás)
1. Humo de **solo lectura en prod** con tu Google (ingreso e íconos, sin escribir): **sí**.
2. Cron corto **solo en local**, nunca en prod: **sí**.
3. Íconos: **a color de marca** con variante monocromo.
4. Segunda persona: **la Mac con vista de celular** (no hace falta segundo teléfono).
