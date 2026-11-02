# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fases 2–5 — rama `feat/redesign-phase-2`

- Arranque: [ULTIMO-ULTIMO-ULTIMO.md](ULTIMO-ULTIMO-ULTIMO.md) actualizado (fase 1 fusionada, CI en verde). Orden: 2.1–2.5, luego 4.1/4.2 ⚠ (borrador), 3.x, 4.3/4.4 y fase 5. Un PR por ítem, test en rojo primero.
- 5.5 Diagnóstico (rama `feat/redesign-5-5`, **parcial**): «Cifras del período» arriba (fallas, estado del tiempo real, p95 de «Pantalla nueva» contra el objetivo de 1 s; cada estado con su frase, no solo color, con los tokens `--status-*`) y las dos tablas plegadas y cerradas. **Sin hacer:** Reportes («cifras arriba») y Matriz de cobertura («celdas con círculo y número»): el handoff no los define con precisión y la matriz ya tiene su componente y sus pruebas; conviene verlos con el dueño antes de rediseñarlos. Pruebas: `tests/admin-diagnostics-figures.test.ts` (4). No visto con sesión real.
- 5.5b Reportes (rama `feat/redesign-5-5b`, sobre 5.5): «Cifras del período» arriba (cobertura global con «N de M puestos requeridos confirmados» y total de asignaciones con cuántos respondieron «No disponible»; sin puestos requeridos no inventa porcentaje) y las tablas «Cobertura por equipo» y «Carga por persona» plegadas. Sin consultas nuevas ni cambio de permisos; «Puntualidad» queda como estaba. El color de cobertura usa 60/90 % sin la regla de roles críticos porque el reporte no la trae: por eso la frase nunca dice «completa». Pruebas: `tests/admin-report-figures.test.ts` (3). Queda sin hacer la Matriz de cobertura.
- Sin PRs de fase 2 abiertos todavía.

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), y PR 1.3, [#59](https://github.com/damianjure/cronounidos/pull/59), están fusionados en `main`; Vercel reportó el despliegue exitoso (`9ff56ce`). Production tiene `ACCESS_REQUEST_ORG_SLUG=unidos`.
- PR 1.4–1.6, [#62](https://github.com/damianjure/cronounidos/pull/62)–[#64](https://github.com/damianjure/cronounidos/pull/64), y la reparación de la suite E2E autenticada, [#65](https://github.com/damianjure/cronounidos/pull/65), están fusionados (`2fc1464`). El check requerido `authenticated-local` pasa en `main`. Ver [fase 1 completa](STATUS-HISTORIAL.md).

## Pendiente

- Continuar con las fases 2–5 del [plan por pantalla](redisenio-2026-10/HANDOFF.md#6-el-plan-pr-por-pr): menú por rol, pantallas diarias, editor/administración, vivo y pantallas restantes; el detalle histórico está en [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12).
- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; la suite de subruta sigue sin verificarse. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo; auditar la paleta azul PDF antes de migrar `tokens.css`. Ver [Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44).
- La extracción de `meeting-editor.tsx` está programada dentro de los PR de rediseño 3.1a/3.1b y la de `live-console.tsx` dentro de 4.x; no son un trabajo independiente de esta rama.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
