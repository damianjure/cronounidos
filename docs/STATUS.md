# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Rediseño · fases 2–5 — rama `feat/redesign-phase-2`

- Arranque: [ULTIMO-ULTIMO-ULTIMO.md](ULTIMO-ULTIMO-ULTIMO.md) actualizado (fase 1 fusionada, CI en verde). Orden: 2.1–2.5, luego 4.1/4.2 ⚠ (borrador), 3.x, 4.3/4.4 y fase 5. Un PR por ítem, test en rojo primero.
- 4.3 Consola en vivo (rama `feat/redesign-4-3`, apilada sobre 4.2): desde 1024 px la consola va en dos columnas: «Ahora» y «Próxima» una sobre otra a la izquierda y «Planificado vs. real» a la derecha (fija mientras se desplaza); en pantallas angostas el orden no cambia. La barra de acciones queda fuera de las columnas. El texto «Vista de consulta. Para operar se necesita permiso global…» pasa a una pastilla «Solo ver» junto al título (el motivo queda para lectores de pantalla). Sin tocar comandos ni lógica del vivo. No se vio con un vivo en curso ni en un proyector: la consola necesita sesión (E2E en CI).
- 4.4 Mensaje al escenario (rama `feat/redesign-4-4`, apilada sobre 4.3): en la vista escenario el mensaje de la consola tiene letra propia, más grande que el nombre de la actividad (hasta 5,5 rem, borde grueso) en `StageMessage`. **Averiguado antes de tocar:** «Estirar 2 min», «Ir cerrando», «Cortar ya» y «Subir al escenario» son solo texto: el botón rellena el campo y `send_live_message` guarda el mensaje y sube `message_version`; no modifica ningún horario ni duración, ni cierra la actividad. Quien lo lea en el escenario puede creer que el tiempo cambió; si se quiere que «Estirar 2 min» agregue de verdad dos minutos, es una función nueva (decisión aparte). Sin verificar en un proyector real a 3 m.
- 4.1 Modo en vivo ⚠ (borrador, rama `feat/redesign-4-1`, necesita revisión de otra persona): el tiempo restante se lee como estado con texto (En hora / Último cuarto / Pasado de tiempo) en verde, ámbar y rojo, en la consola y en la vista escenario (que pasa de mostrar lo transcurrido a lo restante); el desvío de inicio dice «En hora», «+3 min tarde», «2 min antes» o «Programada para otro día» (desde 12 h). El «naranja» del handoff usa el token ámbar de cobertura. Sin revisión visual con una reunión corriendo ni E2E local.
- 4.2 Vista escenario ⚠ (borrador, rama `feat/redesign-4-2`, apilada sobre 4.1, necesita revisión de otra persona): «Finalizar y avanzar» queda detrás de un botón «Controles» que arranca cerrado cada vez que se entra al escenario. Sin E2E local ni prueba en un proyector.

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
