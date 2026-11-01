# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · PR 1.3 + correcciones de revisión — rama `feat/redesign-pending-and-cleanup`

- La pantalla pendiente muestra «Estamos revisando tu cuenta», sin campo de organización ni menú interno; conserva «Ver agenda pública» y «Cerrar sesión». La organización se obtiene en servidor mediante `ACCESS_REQUEST_ORG_SLUG`. **Antes de desplegar, Production necesita `ACCESS_REQUEST_ORG_SLUG=unidos` en Vercel**; sin ella, las cuentas pendientes no pueden pedir acceso.
- `.env.example` no se actualizó porque la política de seguridad del agente bloqueó editarlo. La pantalla pendiente **no se verificó en navegador** con una cuenta pendiente. La revisión nativa está bloqueada porque no existe una ruta de modelo `review-risk`.
- Correcciones ya comprometidas en esta rama: selección compartida de membresía aprobada para servidor y menú; test de matriz de navegación por rol; carga paralela del snapshot offline; tests de renderizado de páginas.
- Últimos checks: `npm run check` — **1222 tests y build aprobados**; `npm run test:rls` — **451/451**.

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), y PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), están fusionados en `main` (`de515d3`); Vercel reportó el despliegue exitoso.
- Las suites E2E completas autenticada y de subruta siguen fallando; GitHub Actions no está disponible por el bloqueo de facturación/límite de gasto. Por eso no se presentan como aprobadas. Ver [PR 1.2](STATUS-HISTORIAL.md#rediseño--pr-12--pantalla-unificada-de-acceso-denegado--corrección-verificada-integración-autorizada).

## Pendiente

- Continuar PR 1.4–1.6 y las fases 2–5 del [plan por pantalla](redisenio-2026-10/HANDOFF.md#6-el-plan-pr-por-pr): menú por rol, pantallas diarias, editor/administración, vivo y pantallas restantes; el detalle histórico está en [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12).
- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; las suites E2E autenticada/subpath siguen fallando. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo; auditar la paleta azul PDF antes de migrar `tokens.css`. Ver [Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44).
- La extracción de `meeting-editor.tsx` está programada dentro de los PR de rediseño 3.1a/3.1b y la de `live-console.tsx` dentro de 4.x; no son un trabajo independiente de esta rama.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
