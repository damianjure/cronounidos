# Errores del celular (revisión 09/12/2026)

Objective: fix the Media bugs found in the phone review of 09/12/2026. Branch `fix/errores-celular-09-12` (from `origin/main` aa083e1). Delivery: ask-on-risk. Runner: `npx vitest run <file>`; full gate `npm run check` (one at a time).
Source: [Crono-Docu: informes/revision-celular-2026-12-09/INFORME.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md); items in `docs/PENDIENTES.md › Revisión con celular (09/12/2026)`.

## Specs

Quoted from the report (verbatim).

- **S1** (B3, B4, B9) «Reunión cancelada: sus avisos viejos siguen con «Confirmar / No puedo» y cuentan en «Necesitan tu decisión»; al tocar sale «Esa asignación ya no está vigente» y la asignación queda `pending` en la base.» / «su página muestra el programa con «Participás».» / «Tras cancelar una reunión, el aviso «Cambió el horario» sigue en «Necesitan tu decisión» con «Confirmar»».
- **S2** (B3) «Aviso de cambio que dice «Ahora 27 dic 10:00 (antes 27 dic 10:00)» cuando solo cambió la duración.»
- **S3** (B3, B4) «`/cronograma/[id]/personas` con un responsable asignado: «Sin puestos requeridos», «Equipos» vacío y «Participantes: ninguno todavía».» / «se contradice: «5 sin confirmar» junto a «1 de 5 confirmados — 4 pendientes»; contadores en 0 con gente debajo; «3 de 6» y «3 de 10» a la vez.»
- **S4** (B5) «Abrir o responder una nota o un pedido no baja la campana: el aviso sigue «Sin leer» y solo se marca al tocarlo desde Avisos».
- **S5** (B5) «`/pedidos` a 360 px: el texto del pedido recibido queda en una columna angosta de 6–8 líneas porque fecha y «Esperando» ocupan los costados.»
- **S6** (B5) «Feedback: el texto invita a mencionar con «@…», pero el formulario no ofrece a nadie y escribir «@Carla» no hace nada.»
- **S7** (B6) «Música no puede cargar BPM ni enlaces de Spotify/YouTube, ni eliminar una canción: «Datos de la canción» y «Eliminar» solo aparecen para Admin y Coordinación, pero la ficha dice «Música todavía no cargó un video ni un enlace» y DECISIONS:153 dice que Música los edita.»
- **S8** (B7) «Recursos › Materiales muestra a todos los roles el enlace «Material de Multimedia»; quien no es Multimedia llega a un texto sin acceso y sin botón para volver (callejón).»
- **S9** (B7, B9, B2) Errors that do not say what failed or lie: «Contenido por equipo» con un enlace sin https: saca a Cronograma con «Datos inválidos.», sin decir qué falló y perdiendo lo escrito.» / «Agregar una serie con título repetido dice «Catálogo actualizado.» y no agrega nada» / «Agregar equipo» con nombre repetido dice «No se guardó… Revisá la conexión»: mensaje falso.» / «Editar reunión con título vacío: error en inglés «Too small: expected string to have >=1 characters».» / «Cambiar clave con la actual mal: solo «Revisá los campos indicados.», sin marcar el campo.»
- **S10** (B7) «Recurso en uso: «Cambiá primero sus vínculos en un borrador» no dice dónde; la serie dice «Sin usar todavía» aunque un mensaje la usa y muestra Eliminar igual.» / «Multimedia no puede quitar un enlace que agregó en su material.»
- **S11** (B8) «`/cronograma/[id]/en-vivo` no se actualiza sola (seguía en la actividad anterior a los 32 s)» / «Enviar mensaje» abre una ventana con el mismo título y un desplegable repetido; «Mensaje enviado.» queda fuera de pantalla.» / «El texto promete que el mensaje «queda en Notificaciones», pero tras «Entendido» no aparece en Avisos.»
- **S12** (B9) «Pastor, `/calendario`: todos los días dicen «Sin reuniones», aunque Inicio y Cronograma listan 7 publicadas.»
- **S13** (B9) «Suspender acceso» actúa al instante, sin confirmar, y responde «Operación completada.».»
- **S14** (B2) «Cuenta suspendida: `/cuenta` la manda a «Tus datos» (`/completar-perfil`) sin «Cerrar sesión» ni volver.» / «Unirse por enlace/QR pide cuatro confirmaciones («Unirme al equipo», perfil, otra vez «Unirme», «Aceptar» y «Sí, confirmo»).»
- **S15** (B1b, B1) «`/mi-servicio` (Integrante, 360 px): «Próxima 10 de diciembre de 2026» corta «diciembre» a mitad de palabra.» / «`/actualizar-clave` (todos): botón de 24 px y enlace de 22 px de alto, debajo de los 44 px.»
- **S16** (B10) «Sin red, «No puedo» → «Sí, confirmo»: la pantalla entera pasa a «No pudimos cargar esta página»; con la red de vuelta, «Reintentar» recupera recién al tercer toque. La respuesta no se guarda (bien), pero no lo dice.»
- **S17** Both Altas fixed in PR #336 («+ voz» in repertorio; «Ahora» dark on dark in stage view) still need a look on the phone.

Out of scope (need owner input or are features): «Compartir repartido» (B3), the five «Decidido» items, all Bajas.

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T0 | — | Haiku explorer: map files per spec | done | — |
| T1 | S1, S2 | Sonnet writer W1 (notices of cancelled meetings, change summary) | done | — |
| T2 | S4, S5, S6 | Sonnet writer W2 (notes, requests, feedback) | done | — |
| T3 | S3, S12 | Sonnet writer W3 (personas counters, Pastor calendar) | done | — |
| T4 | S7, S8, S10, S9 (contenidos parts) | Sonnet writer W4 (songs, materials, catalog) | done | — |
| T5 | S9 (team, title, password), S13, S14 | Sonnet writer W5 (admin and accounts) | done | — |
| T6 | S11 | Sonnet writer W6 (live) | done | — |
| T7 | S15, S16 | Sonnet writer W7 (phone layout, offline confirm) | done | — |
| T8 | all | Parent: diff review, rls-reviewer, `npm run check`, test:rls, measure 360 px, PENDIENTES | in progress | — |
| T10 | S9, S13, S14, S11 | Sonnet writer W8: suspend server confirm, second «Unirme», addTeamLink https, dead `.live-compose > summary` | done | e1f16da, 802699e |
| T9 | S17 | Look at the two Altas on the phone | pending (needs phone) | — |

## Log

- **L1** (09/12/2026) User: «¿ Cómo seguimos con los pendientes de Cron Unidos? ¿Qué queda?» → recommended the phone-review bugs → user: «Errores del celular».
- **L2** Routing: code goes to Sonnet medium writers (owner rule 08/12), reading-only to Haiku; disjoint edit surfaces; `globals.css` and `docs/PENDIENTES.md` edited only by the parent at the end; builds and tests one at a time.
- **L3** (09/12/2026) W1–W7 done; unit tests green per writer. Open from their reports: S11c cause likely the «Sin leer» default filter in /avisos (copy made truthful instead); S12 widened for Pastor only; S7 delete stays with editors (DECISIONS gives Música only BPM/links); request notices marked by meeting (no request id in payload). Loose ends sent to W8. Migrations 20270102100100/100300/100400 to rls-reviewer.
- **L4** (09/12/2026) User: «los 5 arreglos estan contruidos?» → not built (out of scope here) → «Sí, después»: the five «Decidido» items are the next tanda after this one closes.
- **L5** (09/12/2026) rls-reviewer: BLOCKER fixed (rehearsal_ok restored in get_agenda_relevance, W9); W10 fixed 3 failing tests (all test-side). `npm run check` green (5,985 tests incl. PGlite integration). Commits c198fd3, a89058c, 3aeb909, 35aa736, e1f16da, 802699e, ad2cebd, 8f14d88 (not pushed). Local Supabase: migrations applied with `migration up` (no reset). medir-aire 360 px light/dark: /mi-servicio, /pedidos OK; /notas folder-pills→cards 0 is pre-existing (untouched). Pending: phone check (T9), real Supabase migrations (owner OK), PR.
