# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fase 1 completa (PR 1.4, 1.5 y 1.6) — rama `feat/redesign-phase-1`

- **PR 1.4 · Disponibilidad:** una cuenta sin persona vinculada ve, si es admin, «Vincularme» (elige su persona del directorio; usa `link_member_person`, que sigue siendo solo para admins y la acción vuelve a comprobar `administer`). Los demás ven «Pedir vínculo», que abre WhatsApp con un mensaje armado que solo lleva el nombre visible de la cuenta (decisión del propietario: sin migración ni aviso dentro de la app, así que no queda registro). `administracion/page.tsx` no cambia: su formulario «Vincular persona» ya cubre a un admin vinculando cualquier cuenta.
- **PR 1.5 · Menú:** «Crono» pasa a «Cronograma». Un Integrante (Colabora / Solo ve) tiene el menú corto —Inicio, Mi área, Calendario y sus páginas personales— sin Cronograma, Confirmaciones ni Pedidos; el Responsable conserva su menú; Consulta, Producción y Admin no cambian. «En vivo» aparece para cualquier miembro aprobado el día de una reunión publicada (antes solo Producción/Admin o asignados). Es visibilidad del menú: cada página y RPC sigue aplicando sus reglas. La lectura del texto del handoff es ambigua y quedó documentada en `odd/tasks/redesign-phase-1.md` (L3). **No verificado visualmente:** la barra inferior muestra ahora «Cronograma» completo en 375 px (antes «Crono», elegido por el ancho).
- **PR 1.6 · Errores del vivo:** una falla de transporte dice «Sin conexión. Revisá tu internet.»; sin permiso conserva «No tenés permiso para operar esta reunión.». **La tercera causa, «Esta reunión es de otra organización.», no se implementó:** `get_live_snapshot` responde `Forbidden` igual para una reunión inexistente, de otra organización o sin permiso, así que distinguirla exige una migración (el handoff la prohíbe) y además revelaría que esa reunión existe en otra organización. Requiere decisión del propietario si todavía se quiere ese texto.
- Pruebas: RED observado antes de cada cambio (9, 11 y 5 fallas) y verde focalizado. Los resultados de `npm run check` y `npm run test:rls` se registran en cada PR. No se verificó en navegador con cuentas reales.
- `.env.example` sigue sin la línea `ACCESS_REQUEST_ORG_SLUG=unidos-demo`: el guardia del agente bloquea los archivos `.env*`.

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), y PR 1.3, [#59](https://github.com/damianjure/cronounidos/pull/59), están fusionados en `main`; Vercel reportó el despliegue exitoso (`9ff56ce`). Production tiene `ACCESS_REQUEST_ORG_SLUG=unidos`.
- Las suites E2E completas autenticada y de subruta siguen fallando; GitHub Actions no está disponible por el bloqueo de facturación/límite de gasto. Por eso no se presentan como aprobadas. Ver [PR 1.2](STATUS-HISTORIAL.md#rediseño--pr-12--pantalla-unificada-de-acceso-denegado--corrección-verificada-integración-autorizada).

## Pendiente

- Continuar con las fases 2–5 del [plan por pantalla](redisenio-2026-10/HANDOFF.md#6-el-plan-pr-por-pr): menú por rol, pantallas diarias, editor/administración, vivo y pantallas restantes; el detalle histórico está en [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12).
- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; las suites E2E autenticada/subpath siguen fallando. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo; auditar la paleta azul PDF antes de migrar `tokens.css`. Ver [Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44).
- La extracción de `meeting-editor.tsx` está programada dentro de los PR de rediseño 3.1a/3.1b y la de `live-console.tsx` dentro de 4.x; no son un trabajo independiente de esta rama.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
