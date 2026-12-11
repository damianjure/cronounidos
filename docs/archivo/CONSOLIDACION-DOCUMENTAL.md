# Registro de consolidación documental

## Pasada inicial — 05/11/2026

Esta pasada unifica las referencias principales, sin borrar ni mover archivos. No constituye una auditoría completa de los 108 documentos Markdown de `docs/`: la revisión integral por tema queda pendiente.

| Dónde | Ajuste | Qué se conserva |
| --- | --- | --- |
| `docs/README.md` | Se corrigió la identidad vigente a Everforest / carbón y se aclaró que informes fechados no certifican la versión actual. | El antecedente azul PDF permanece en `DESIGN.md` y documentos históricos. |
| `docs/STATUS.md` | Se separaron los requisitos históricos de invitaciones y menú del trabajo construido localmente; se actualizó la verificación de 2322 tests y el estado incierto de Docker. | Se conservan requisitos, decisiones y límites de las pruebas anteriores. |
| `docs/STATUS.md` | Se aclara que el `verify` con pasos OK salió con código 1 por el árbol con cambios, y que las migraciones se probaron en PGlite. | No se afirma aplicación remota, E2E ni aceptación en Production. |

## Material retirado

Ningún archivo ni sección histórica fue eliminado en esta pasada. Los textos anteriores que describían solicitudes como «sin hacer» se identificaron como requisitos históricos: su contenido y decisiones se conservan en `STATUS.md`.

## Por continuar

- Revisar los documentos vivos y sus referencias uno por uno contra el código y `STATUS.md`; registrar cada traslado, sustitución o retiro aquí.
- Conservar propuestas, decisiones del propietario y evidencias fechadas, incluso cuando ya no representen el estado actual.
- Comprobar enlaces y evitar presentar documentación histórica como prueba de despliegue o aceptación.

## Pasada de revisión por grupos

- Se añadieron avisos de contexto histórico y enlace a `STATUS.md` en `PRODUCTION-RELEASE.md`, `PRODUCCION-CHECKLIST.md`, `archivo/ULTIMO-SPRINT.md`, `RUNBOOK-VENTANA-RELEASE.md`, `CONTACTOS-DIRECTORIO.md` y `DIRECTORIO-EQUIPOS.md`. No se eliminó su contenido.
- El estado operativo local de Docker se verificó solo en el momento de consulta; no responde actualmente. No se inspeccionó producción.

## Inventario de esta pasada

Se inventariaron 109 archivos Markdown y se verificó mecánicamente la existencia de destinos de enlaces locales Markdown. **El inventario no equivale a una revisión semántica completa de cada documento.**

### raíz (47)

- `ARCHITECTURE.md`
- `BOOTSTRAP-DESIGN.md`
- `CONSOLIDACION-DOCUMENTAL.md`
- `CONTACTOS-DIRECTORIO.md`
- `DATABASE.md`
- `DATOS-DEMO.md`
- `DECISIONS.md`
- `DESKTOP-EDITOR.md`
- `DIRECTORIO-EQUIPOS.md`
- `DOMINIO-UNIDOS-DIGITAL.md`
- `EMAIL.md`
- `GOOGLE-AUTH.md`
- `GUIA-VISUAL.md`
- `IMPLEMENTATION-NOTES.md`
- `LATENCIA-EN-VIVO-BASELINE.md`
- `MATRIZ-UI.md`
- `MOBILE-UX.md`
- `MODO-EN-VIVO-V2.md`
- `PERFORMANCE.md`
- `PRD.md`
- `PRODUCCION-CHECKLIST.md`
- `PRODUCTION-RELEASE.md`
- `README.md`
- `RECUPERACION.md`
- `RECURSOS-Y-CANCIONES.md`
- `REDISENO-PENDIENTES.md`
- `REFACTOR-ARCHIVOS-GRANDES.md`
- `REFERENCIA-DESKTOP-TECNOIGLESIA.md`
- `archivo/ROADMAP-UNIFICACION-CODEX.md`
- `ROADMAP-V2.md`
- `ROADMAP.md`
- `RUNBOOK-VENTANA-RELEASE.md`
- `SETUP.md`
- `archivo/SPRINT-2-CLOSURE.md`
- `archivo/SPRINT-2.md`
- `archivo/SPRINT-3-CLOSURE.md`
- `archivo/SPRINT-3.md`
- `archivo/SPRINT-4.md`
- `archivo/SPRINT-5.md`
- `archivo/SPRINTS-0-1.md`
- `STATUS-HISTORIAL.md`
- `STATUS.md`
- `archivo/UI-SECOND-PASS.md`
- `archivo/ULTIMO-SPRINT.md`
- `UNIFICACION-CODEX.md`
- `archivo/UX-AUDIT-CONTINUATION.md`
- `archivo/UX-AUDIT-SLICE-5.md`

### producto (22)

- `producto/EDITOR-CONTACTOS-2026-10-21.md`
- `producto/EMAIL-INVITACION-2026-11-03.md`
- `producto/ESCENARIO-MODULO-ALCANCE-2026-10-26.md`
- `producto/EVOLUCION-CRONO-ANALISIS-2026-10-23.md`
- `producto/FUNCIONES-EQUIPO-2026-10-21.md`
- `producto/MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md`
- `producto/MODULOS-ROLES-Y-PERMISOS-2026-10-26.md`
- `producto/MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md`
- `producto/MUSICA-MODULO-ALCANCE-2026-10-26.md`
- `producto/PILOTO-FISICO-2026-10-28.md`
- `producto/PLAN-CONTRASENAS-2026-11-03.md`
- `producto/PLAN-CONTRASENAS-IMPLEMENTACION-2026-11-03.md`
- `producto/PLAN-PROXIMOS-PASOS-2026-10-26.md`
- `producto/PLAN-TESTEO-FULL-Y-RECORRIDO-2026-11-04.md`
- `producto/PRESENTACION-TECNICA-Y-PRODUCCION-2026-10-26.md`
- `producto/PRIMERA-VISITA-GUIADA-2026-11-03.md`
- `producto/PROXIMA-FASE-ANALISIS-2026-10-26.md`
- `producto/RESUMEN-ROLES-Y-VISTAS-2026-10-27.md`
- `producto/ROADMAP-PILOTO-2026-10-27.md`
- `producto/SONIDO-MODULO-ALCANCE-2026-10-26.md`
- `producto/STREAM-MODULO-ALCANCE-2026-10-26.md`
- `producto/diagramas/crono-roles-2026-10-28/README.md`

### archivo (20)

- `archivo/CARGA-Y-CONCURRENCIA-2026-10-26.md`
- `archivo/CIERRE-CINCO-PASOS-LOCAL-2026-10-29.md`
- `archivo/CIERRE-LIMPIEZA-REGRESION-2026-10-29.md`
- `archivo/CIERRE-PENDIENTES-LOCALES-2026-10-29.md`
- `archivo/CIERRE-UX-2026-10-21.md`
- `archivo/CONTINUIDAD-CODEX-2026-10-28.md`
- `archivo/GATES-AB-PRODUCCION-2026-10-29.md`
- `archivo/NAVIGATION-SETTINGS-2026-10-20.md`
- `archivo/PENDIENTES-2026-10-27.md`
- `archivo/REVIEW-2026-10-15.md`
- `archivo/REVIEW-2026-10-17-CODEX.md`
- `archivo/REVIEW-2026-10-17.md`
- `archivo/UX-AUDIT-2026-10-20.md`
- `archivo/UX-EXPLORATION-2026-10-20.md`
- `archivo/UX-FOLLOWUP-2026-10-20.md`
- `archivo/UX-HARDENING-2026-10-20.md`
- `archivo/UX-SKILLS-REVIEW-2026-10-21.md`
- `archivo/UX-WIREFRAMES-INTEGRALES-2026-10-21.md`
- `archivo/VALIDACION-LOCAL-AUDITORIA-2026-10-29.md`
- `archivo/qa/skills-review-2026-10-21/README.md`

### informes (4)

- `informes/INFORME-PROYECTO-2026-11-03.md`
- `informes/REVISION-TEXTOS-2026-10-30.md`
- `informes/UX-AUDITORIA-CAPTURAS-2026-11-05.md`
- `informes/UX-AUDITORIA-FASE1-2026-11-04.md`

### otros (16)

- `briefs/ALTA-UNIFICADA-2026-10-21.md`
- `investigacion/crono-us/00-indice-crono-us-2026-10-23.md`
- `investigacion/crono-us/01-contexto-y-alcance-crono-us-2026-10-23.md`
- `investigacion/crono-us/02-procedimientos-y-herramientas-crono-us-2026-10-23.md`
- `investigacion/crono-us/05-navegacion-competitiva-crono-us-2026-10-23.md`
- `investigacion/crono-us/06-arquitectura-actual-crono-us-2026-10-23.md`
- `investigacion/crono-us/07-propuesta-navegacion-crono-us-2026-10-23.md`
- `investigacion/crono-us/08-user-flow-crono-us-2026-10-23.md`
- `investigacion/crono-us/16-estados-documentados-crono-us-2026-10-23.md`
- `investigacion/crono-us/17-consolidado-para-decidir-crono-us-2026-10-23.md`
- `investigacion/crono-us/guia-revision-crono-us-2026-10-23.md`
- `investigacion/crono-us/historial/etapa-1/00-indice-crono-us-2026-10-23.md`
- `qa/auditoria-ux-desktop-2026-11-03/REPORT.md`
- `redisenio-2026-10/HANDOFF.md`
- `redisenio-2026-10/PROMPT.md`
- `wireframes/README.md`

## Enlaces a revisar

La comprobación mecánica detectó dos referencias de código no resolubles como rutas relativas en `qa/auditoria-ux-desktop-2026-11-03/REPORT.md`: `src/app/globals.css:503` y `src/lib/editor/server.ts:7`. Son referencias con número de línea, no se modificó el informe histórico ni se asumió que el código actual conserve esas líneas.

## Ejecución del plan — avance parcial

- Línea base al iniciar: rama `feat/invitaciones-sin-friccion`, HEAD `5c0abf4`, 110 Markdown y 69 HTML dentro de `docs/` (incluido el plan). El índice contenía cambios de invitaciones y documentación preexistentes. No se modificó el índice, ni código, ni worktrees. `git diff --cached --check` ya señalaba dos líneas con espacios finales en el informe de auditoría preparado previamente; `git diff --check` de cambios no preparados no presenta errores.
- Correcciones hechas: en `SETUP.md` se fechó el snapshot y se sacó `supabase db reset --local` del camino normal, conservando el comando con advertencia de pérdida; se aclaró Google/invitaciones. En `ARCHITECTURE.md` se actualizó la referencia a Google; en `GOOGLE-AUTH.md` se distinguió evidencia histórica de preaprobación; en `RECUPERACION.md` el ledger de 35 migraciones quedó identificado como snapshot. `EMAIL.md` deja de afirmar vigencia en el título. En `DATABASE.md` se agregó el contrato local de solicitudes y vínculo; `DECISIONS.md` identifica la integración #121 según STATUS; `STATUS.md` distingue pendientes de validación de implementación local. `archivo/UX-AUDIT-CONTINUATION.md` quedó identificado como traspaso histórico.
- Lectura íntegra independiente reportada: cinco fichas de módulos (Escenario, Sonido, Stream, Multimedia y Música); `producto/EDITOR-CONTACTOS-2026-10-21.md`, `producto/FUNCIONES-EQUIPO-2026-10-21.md`, `briefs/ALTA-UNIFICADA-2026-10-21.md`, `producto/PRIMERA-VISITA-GUIADA-2026-11-03.md`, `producto/RESUMEN-ROLES-Y-VISTAS-2026-10-27.md`, `producto/PILOTO-FISICO-2026-10-28.md`, `producto/PLAN-TESTEO-FULL-Y-RECORRIDO-2026-11-04.md`, `producto/EMAIL-INVITACION-2026-11-03.md`, `producto/EVOLUCION-CRONO-ANALISIS-2026-10-23.md`, `producto/PLAN-PROXIMOS-PASOS-2026-10-26.md`, `producto/PROXIMA-FASE-ANALISIS-2026-10-26.md`; `ARCHITECTURE.md`, `PERFORMANCE.md`, `DATOS-DEMO.md`, `LATENCIA-EN-VIVO-BASELINE.md`, `RECURSOS-Y-CANCIONES.md`, `IMPLEMENTATION-NOTES.md`; `archivo/UX-AUDIT-CONTINUATION.md`, `archivo/UX-AUDIT-SLICE-5.md`, `archivo/SPRINT-2-CLOSURE.md`, `archivo/SPRINT-3-CLOSURE.md`, `archivo/CONTINUIDAD-CODEX-2026-10-28.md` y `archivo/PENDIENTES-2026-10-27.md`. Los demás documentos solo se inspeccionaron parcialmente o aún no se leyeron: el inventario no equivale a su revisión íntegra.
- No se eliminó ni movió documentación. No se verificaron entornos remotos, navegador ni Production. Pendiente completar una matriz de dictámenes por documento, leer los demás archivos y adjuntos, comprobar anclas y enlaces y hacer la revisión final independiente.

### Continuación de la revisión por tema

- Se creó [CONSOLIDACION-MATRIZ.md](CONSOLIDACION-MATRIZ.md) con dictámenes explícitos para 28 documentos de producto y los documentos de historia/operación que fueron leídos íntegramente. La lectura completa no significa que se verificó cada afirmación contra el código o Production. Los documentos aún no incluidos en la matriz permanecen pendientes; el inventario previo no cuenta como revisión.
- `DECISIONS.md`: se aclaró la excepción global de Consulta sin asignarle permisos de Admin; se marcó como reemplazada, junto a su texto original, la recomendación histórica de borrar una cuenta Auth; se enlazaron las decisiones posteriores sobre calendario y directorio de Colabora. Se conserva la cita anterior por trazabilidad.
- `ROADMAP.md` ya distingue invitaciones locales de sus verificaciones/release pendientes. `UNIFICACION-CODEX.md` y `archivo/ROADMAP-UNIFICACION-CODEX.md` conservan los acuerdos e historia y advierten qué fuentes gobiernan estado y diseño posteriores. El índice advierte que el kit de piloto de 28/10 requiere contraste, especialmente offline y roles. Los sprints 2, 3 y 5 quedaron marcados con contexto histórico; no se retiró evidencia.
- `DATABASE.md`: se registró sin resolver la contradicción previa sobre aplicación remota de `20261031100100_participant_integrity` y se distinguió la comprobación del 04/11 de la nota anterior sobre preaprobación. No se consultó el ledger remoto; ambas situaciones requieren verificación antes de release.
- Continuación: la matriz ahora separa lecturas íntegras reportadas de rutas aún pendientes; no se ha certificado el conjunto. Se retiraron del camino normal de `SETUP.md` tanto el reset destructivo como la copia que podía sobrescribir `.env.local`, conservando advertencias. `DATABASE.md` identifica el mapa de roles inicial como histórico; `RECUPERACION.md` y `EMAIL.md` fechan la evidencia de operación sin afirmar el estado remoto. `README.md` presenta la revisión de textos como diagnóstico/propuestas, no reglas automáticamente aprobadas. Todo lo sustituido conserva trazabilidad en este registro; no se borraron ni movieron archivos.
- Lectura íntegra reportada de las tandas de producto (28 documentos), historia/QA (33) y operación/arquitectura (19), con contraste focal y sin verificar todas las afirmaciones ni servicios remotos. La matriz registra las rutas individuales y sus límites: 81 documentos con dictamen y 98 rutas aún pendientes de lectura o dictamen, sobre 179 documentos de origen; se excluye la propia matriz. No equivale a certificación de la aplicación.
- Se aclararon puntos de `DECISIONS.md` sobre Consulta y la supersesión de la antigua instrucción de borrar cuentas Auth, y el estado histórico de los sprints 2, 3 y 5. Ningún documento original fue eliminado ni movido.

### Cierre de lectura y dictamen — 05/11/2026

- Se completó lectura/dictamen individual de **179/179 documentos fuente** bajo `docs/`: 110 Markdown y 69 HTML. El conteo excluye solo la matriz para evitar autorreferencia; incluye el plan y esta bitácora. La comprobación mecánica del árbol coincide con las 179 rutas clasificadas en la matriz y no deja faltantes ni rutas extra. La lectura no equivale a revalidar cada afirmación de cada fuente contra código, Production o servicios remotos.
- Los 65 artboards HTML de `wireframes/domingo-por-area/` y `wireframes/menu-por-rol/` se conservaron individualizados como prototipos estáticos; el runtime `support.js` no está incluido. Las cuatro páginas HTML restantes se dictaminaron como plan/historial/wireframes. Las propuestas de permisos, paleta, roles o comportamiento no se promueven como contrato por estar dibujadas.
- Las investigaciones, planes, informes y cierres se mantienen como históricos/propuestas porque preservan decisiones, evidencia o límites únicos. No se encontró material que justifique borrado irreversible. No se movieron fuentes ni se alteró el índice preparado previamente.
- Ajustes de navegación a `docs/README.md`: enlaces a la matriz/bitácora, distinción entre fuentes canónicas e historia en raíz, y etiquetado de `DESKTOP-EDITOR.md` como cierre histórico y `MOBILE-UX.md` como complemento.
- **Retiro puntual de ruido de merge, recuperable:** en el final de `docs/STATUS-HISTORIAL.md` se quitó el marcador literal `||||||| base` y la línea duplicada del traspaso a `archivo/ULTIMO-SPRINT.md`. Se conserva la entrada equivalente del cuerpo histórico. Recuperación exacta del archivo previo: `git show 5c0abf4:docs/STATUS-HISTORIAL.md` (la ruta estaba limpia en ese HEAD al iniciar la revisión).
- `docs/STATUS.md` ahora informa 179/179 dictámenes y deja explícitos los pasos de verificación final que aún faltan. El conteo previo 81/98 queda como fotografía de una etapa anterior de la revisión, no como estado final.
- Al cierre de los dictámenes todavía faltaba escanear referencias/anclas, repasar el diff y confirmar el índice staged. Esta lista describe ese corte; el estado posterior se registra a continuación. No se hizo commit/push, despliegue, migración ni verificación remota.

### Comprobación de referencias — 05/11/2026

- Escaneo local de Markdown/HTML: 902 referencias locales en el estado actual. Los destinos locales documentales/recursos existen excepto los runtime/fragmentos intencionalmente ausentes descritos a continuación. No se comparó contra una línea base previa, por lo que no se afirma «cero roturas nuevas». El escáner no certifica URLs externas, enlaces de Artifact ni disponibilidad web.
- Excepciones intencionales de los artboards: 65 cargas de `./support.js` faltan porque ese runtime no fue incluido; tres `href` internos (`#referencias`, `#letras` x2) requieren esa interacción/canvas. No se cambió su contenido y el README de wireframes advierte que son previews estáticos.
- El enlace de `STATUS.md` al heading «Contraste de color — 30/10/2026 · PR #44» existe; el primer verificador de fragmentos normalizó incorrectamente la puntuación Unicode. Se revisó la cabecera destino a mano y no se alteró.
- La lista anterior de «pendientes» y el primer resultado del escáner quedan como registros de sus cortes; fueron actualizados por esta comprobación. La revisión independiente recomendó aprobación con dos correcciones de consistencia; ambas se aplicaron. Se verificó el índice staged sin alterarlo.
