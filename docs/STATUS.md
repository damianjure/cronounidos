# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fases 2–5 — rama `feat/redesign-phase-2`

- Arranque: [ULTIMO-ULTIMO-ULTIMO.md](ULTIMO-ULTIMO-ULTIMO.md) actualizado (fase 1 fusionada, CI en verde). Orden: 2.1–2.5, luego 4.1/4.2 ⚠ (borrador), 3.x, 4.3/4.4 y fase 5. Un PR por ítem, test en rojo primero.
- 3.3 Mi área (rama `feat/redesign-3-3`): el área y la reunión se eligen con dos selectores y un botón «Ver» (GET, sin JavaScript; el selector de área solo aparece con más de una). «Colabora» y «Solo ve» se muestran como «Integrante» (`levelLabel`, inicio, Equipo del área, lista de Administración); los valores de la base (`collaborator`/`viewer`) no cambian. «Solo ve» se retira de lo que se puede ELEGIR (Equipo del área y ficha de la persona ofrecen Responsable / Integrante); el valor `viewer` sigue en la base y solo aparece como opción («Integrante · solo ve (anterior)») para quien ya lo tiene, así que guardar nunca le quita el rol. Sin migración; borrarlo de la base queda como decisión aparte. «Integrante» sigue siendo provisorio. Visto por tests unitarios; la página necesita sesión (E2E en CI).
- 3.4 Administración ⚠ (rama `feat/redesign-3-4`, apilada sobre 3.3, PR en borrador): pestañas «Accesos · Personas · Reportes · Diagnóstico» en las cuatro pantallas y la ficha; «Editar acceso» (lleva a la ficha, que ya usa `save_member_access`) por cuenta y en la lista de Personas; los formularios de permisos finos (vincular persona, agregar y revocar acciones) quedan plegados en «Permisos finos». **Guardia del último admin:** «Revocar» ya no borra el último permiso de administración org-wide de una cuenta aprobada (`ultimo-admin`, `src/lib/last-admin.ts`); antes la política RLS dejaba que un admin se lo borrara a sí mismo y dejara a la organización sin acceso. La guardia es de la aplicación, no atómica: dos admins revocándose a la vez en el mismo instante podrían saltarla; cerrarlo del todo requiere un trigger (migración, sin autorización todavía). Ya estaban protegidos en la base: suspenderse a uno mismo y sacarse el rol Admin desde la ficha. Visto por tests unitarios; necesita revisión de otra persona y E2E en CI.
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
