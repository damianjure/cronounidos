# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Informe del proyecto, `STATUS`/`DATABASE`, CI y limpieza — 03/11/2026 · [#111](https://github.com/damianjure/cronounidos/pull/111) (borrador; documentación y workflow)

- [INFORME-PROYECTO-2026-11-03.md](INFORME-PROYECTO-2026-11-03.md), sobre `main` en `f51c430`: lint, typecheck, 1484 tests, cobertura (90,2 % de líneas), build y `npm audit` en verde en local; los E2E de Playwright no se ejecutaron. Lo enlazan los dos README.
- Este archivo: lo ya fusionado (fases 2–5, A1–A3d, wireframes de alta fidelidad, paleta) pasó al [historial](STATUS-HISTORIAL.md); aquí queda lo abierto.
- [DATABASE.md](DATABASE.md): se corrigieron las marcas «no aplicada al remoto» y «solo local» de migraciones que están en el ledger de producción, y se documentaron las dos del 02/11.
- `.github/workflows/ci.yml`: una sola corrida por cambio (sin duplicar `push` y `pull_request`) y se cancelan las superadas. **No destraba el CI**: el bloqueo era de la cuenta y el propietario apagó Actions (ver «Pendiente» y [DECISIONS](DECISIONS.md#github-actions-apagado--03112026)).
- Limpieza autorizada por el propietario (grupos A y B): se quitaron `src/lib/domain.ts`, Schedule-X y otros 6 paquetes sin uso, 5 componentes de UI, `docs/design`, `.impeccable`, `.agents`, `odd/`, `qa/` y `design-system/`; se agregaron `.nvmrc`, `engines` y la configuración de Prettier, y `ULTIMO-ULTIMO-ULTIMO.md` pasó a [REDISENO-PENDIENTES.md](REDISENO-PENDIENTES.md). Motivo y cómo recuperar lo retirado: [DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026).
- Las dos ramas remotas de Dependabot (ESLint 10 y TypeScript 7) las borró el propietario; en el remoto solo quedan `main` y la rama de este PR.
- Verificación contra el remoto: una consulta de **solo lectura** al ledger de migraciones del proyecto Crono (03/11/2026). No se consultó Vercel.

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), y PR 1.3, [#59](https://github.com/damianjure/cronounidos/pull/59), están fusionados en `main`; Vercel reportó el despliegue exitoso (`9ff56ce`). Production tiene `ACCESS_REQUEST_ORG_SLUG=unidos`.
- PR 1.4–1.6, [#62](https://github.com/damianjure/cronounidos/pull/62)–[#64](https://github.com/damianjure/cronounidos/pull/64), y la reparación de la suite E2E autenticada, [#65](https://github.com/damianjure/cronounidos/pull/65), están fusionados (`2fc1464`). El check requerido `authenticated-local` pasaba en `main` al 01/11; hoy GitHub Actions está apagado (ver «Pendiente»). Ver [fase 1 completa](STATUS-HISTORIAL.md).
- Rediseño fases 2–5 ([#66](https://github.com/damianjure/cronounidos/pull/66), 89 commits, 02/11), densidad móvil A1–A3d ([#96](https://github.com/damianjure/cronounidos/pull/96)–[#101](https://github.com/damianjure/cronounidos/pull/101)), wireframes de alta fidelidad con la paleta «Papel y tinta» ([#102](https://github.com/damianjure/cronounidos/pull/102)), validación de rutas de recursos ([#103](https://github.com/damianjure/cronounidos/pull/103)), reparación de E2E ([#104](https://github.com/damianjure/cronounidos/pull/104)), pulido posterior al despliegue ([#105](https://github.com/damianjure/cronounidos/pull/105)), rendimiento del shell y de RLS ([#106](https://github.com/damianjure/cronounidos/pull/106), [#107](https://github.com/damianjure/cronounidos/pull/107)), igualación de la migración de canciones ([#108](https://github.com/damianjure/cronounidos/pull/108)) y el ícono de Google ([#110](https://github.com/damianjure/cronounidos/pull/110)): fusionados en `main` (`89f6292`, 03/11). Detalle en el [historial](STATUS-HISTORIAL.md).
- Base de datos: 108 migraciones en el repo, hasta `20261102232629`. El ledger de producción, consultado en solo lectura el 03/11/2026, llega hasta la misma migración: `20261102231842` (RLS) y `20261102232629` (filtro de etiquetas de canciones) **ya están aplicadas**.
- Vercel despliega cada merge a `main` (`vercel.json` no lo desactiva); no se verificó qué commit corre hoy en Production.

## Pendiente

### Bloqueos y revisión

- **GitHub Actions apagado desde el 03/11/2026 (decisión del propietario).** Desde el 02/11 (última corrida verde: #458) los trabajos no recibían runner (`runner_id: 0`), también en `main`; la causa, de cupo o facturación de la cuenta, no se confirmó. Mientras esté apagado no hay verificación en los PR: `npm run check` y los E2E en local antes de fusionar, con el resultado en el PR ([CONTRIBUTING.md](../CONTRIBUTING.md), [DECISIONS](DECISIONS.md#github-actions-apagado--03112026)). El apagado lo informó el propietario; no se pudo comprobar desde la API. Detalle: [informe, H1](INFORME-PROYECTO-2026-11-03.md#9-hallazgos).
- **Revisión humana de 3.1b, 3.4, 4.1 y 4.2** (marcados ⚠ en el plan): entraron a `main` dentro de [#66](https://github.com/damianjure/cronounidos/pull/66) (89 commits, título «docs(redesign)…») sin reviews registrados en GitHub.

### Sin verificar (el [historial](STATUS-HISTORIAL.md) dice qué se vio y qué no)

- **Con sesión real:** Inicio del admin (2.2), Cronograma (2.3), Confirmaciones (2.5), Puestos y Participantes (3.2), Mi área (3.3), Administración (3.4), consola en vivo (4.3), Pedidos, Repertorio y Feedback (5.4), Calendario (5.2), Configuración (5.3), Reportes y Diagnóstico (5.5), Más, Nueva reunión y Tipos (5.6). Solo hay tests unitarios; los E2E autenticados solo corrían en CI, que está apagado.
- **En dispositivo o pantalla:** modo claro y escritorio de A1/A2/A3; días con 2 o más reuniones y coberturas verde/roja (A2); nombres largos e invitados (A3a); guardado desde la barra fija y pestañas de la hoja (A3b); «Último cuarto», «Pasado de tiempo» y la vista escenario en proyector a 3 m (A3d, 4.1, 4.2); barra inferior real de 57 px y editor con 5 filas (fase 1 de wireframes); barra inferior a 375 px (1.5); PWA instalada.
- **Modo en vivo y roles:** «Ceder a», «Cerrar reunión», el aviso de feedback posterior, «Estirar 2 min» y «Cortar ya»; la pasada manual por rol (Consulta, Colabora, Producción).
- **Wireframes de alta fidelidad ([#102](https://github.com/damianjure/cronounidos/pull/102)):** falta la prueba e2e, la comparación visual antes/después y la decisión de entrega.
- **Paleta «Papel y tinta»:** falta la revisión visual completa de todas las pantallas y el e2e en navegador.

### Decisiones del propietario

- 2.2 Inicio del admin: el plan dice «6 áreas sin responsable confirmado», pero `area_overview` no informa quién es responsable; hoy dice «N áreas pendientes».
- «Integrante» sigue siendo un nombre provisorio; retirar `viewer` de la base es una decisión aparte (3.3).
- 4.4: «Estirar 2 min», «Ir cerrando», «Cortar ya» y «Subir al escenario» solo envían texto; si «Estirar 2 min» debe sumar tiempo de verdad, es una función nueva.
- 3.4: la guardia del último admin es de la aplicación y no es atómica; cerrarlo exige un trigger (migración sin autorización).
- 1.6: la tercera causa de error del vivo («otra organización») exige un contrato nuevo ([fase 1 completa](STATUS-HISTORIAL.md)).
- A3b: mover el «⋯» junto a la «✕» y usar el nombre de la actividad como título exige tocar `DetailSheet`/`meeting-editor.tsx`; B2: la ayuda del editor queda siempre visible porque ocultarla exige persistir un «ya lo vio».

### Operación

- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; la suite de subruta sigue sin verificarse. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Auth de Supabase con «Leaked password protection» desactivado y copia del respaldo fuera de la Mac, anotados el 29/10 ([gates A/B](GATES-AB-PRODUCCION-2026-10-29.md)); no se verificó si siguen así.

### Deuda técnica e higiene

- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo ([Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44)). La paleta «Papel y tinta» ya está en `tokens.css`; la azul del PDF dejó de ser el plan.
- `meeting-editor.tsx` (1906 líneas) y `live-console.tsx` (1093) siguen sin extraerse: los PR 3.1a/3.1b y 4.x que lo preveían se fusionaron sin hacerlo. Hoy no hay una rama abierta que lo cubra.
- Del [informe](INFORME-PROYECTO-2026-11-03.md#9-hallazgos): H6 falta `ACCESS_REQUEST_ORG_SLUG` en `.env.example` (lo edita el propietario); H10 `main` sin protección de rama (con Actions apagado, confirmar que ninguna regla exija checks); H15 quedan `docs/diagramas` y `docs/qa` (10 MB) y los 36 documentos fechados por decidir.
- Prettier está configurado (`.prettierrc.json`) pero no se exige: 163 de 511 archivos TS/MJS no cumplen sus valores por defecto. Reformatearlos va en un PR aparte.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
- Después de fusionar CSS a mano, correr `npm run build`: los tests unitarios no compilan la hoja y una llave perdida en `globals.css` ya rompió el build (hoy lo cubre `tests/css-valid.test.ts`).
