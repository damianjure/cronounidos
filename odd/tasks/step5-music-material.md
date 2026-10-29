# Step 5 · Music library, shared repertoire, Multimedia material, notices and requests (U15, U8, U9, U10, U7)

Objective: Música keeps one library and a per-meeting repertoire it shares on its own; Multimedia gets song + lyrics early and a «Material» state per block; the bell tells people; areas, Producción and the pastor can send minimal requests.
Branch: `claude/step5-music-material-d2f42d` · Delivery: PR stacked on `claude/u1-area-roles-779de7` (no merge, no remote migration, Supabase is shared with Production) · Runners: `npm test`, `npm run test:rls` (PGlite), `npm run lint`, `npm run typecheck`, `npm run build`.

## Specs

- S1 — U15: «Una sola biblioteca para Coro y Música, con etiqueta Coro, Música o ambos. Una canción nueva cargada en un repertorio se guarda sola, con quién la cargó.»
- S2 — U15: «Al escribir el título aparecen las canciones de la biblioteca que coinciden, para agregarlas sin duplicar.»
- S3 — U15: «Cargan canciones el responsable y quienes tienen “Colabora” en Música.» Solo ve, other areas and anon cannot.
- S4 — U15: «El repertorio acepta un enlace de playlist de Spotify o YouTube además de las canciones.» The validator today rejects Spotify playlists; extend it without accepting other paths.
- S5 — U15: «Música, Multimedia y Producción pueden agregar enlaces (Canva, Drive, archivos) en sus notas por bloque. Se abren en el proveedor; Crono no descarga ni cambia permisos.»
- S6 — U8: «“Compartir repertorio” de Música, independiente de publicar el programa; se bloquea al empezar el vivo. Cifrados y notas quedan en Música.» Only the Música Responsable (and Admin) shares.
- S7 — U8: Shared copy = songs, order, key, lyrics and playlist, frozen at share time; «Volver a compartir avisa la actualización; editar no avisa»; other areas keep the copy until re-shared (A34/A40). Detail of added/removed/changed songs in the notice (A15).
- S8 — U8: Multimedia sees song + lyrics «En preparación» from the moment they are added (A12–A13) and nothing else of the draft (no chords, notes or keys).
- S9 — U8: «Grupos y especiales musicales dejan canción y letra para Multimedia; si no hay cuenta o referente, la carga Producción.»
- S10 — U9: «Pestaña Material con lo recibido por bloque y “Marcar como preparado”. Si cambia, vuelve a “Nuevo” con aviso. Producción ve el estado.» Private music notes never reset it.
- S11 — U10: «Repertorio compartido, pedido recibido y respondido, y material nuevo. Solo en la app, sin correo.»
- S12 — U7: «Texto, reunión, emisor, destinatario y estado pendiente/respondido. Los envían responsables, Producción y el pastor. Responde el área destinataria; la primera respuesta lo cierra. Producción ve todos.» No chat, attachments or forwarding.
- S13 — U7: «El pastor responde con los versículos sin compartir su bosquejo.» An answer stores only the text the pastor typed.
- S14 — A11/A39: a relevant Música change resets an area that was Lista to Pendiente. Step 4 owns area state (another branch): here only a hook `private.on_music_relevant_change(org, meeting)` that is a documented no-op until that branch lands.

## Design

- Areas are found by a new nullable `teams.area_key` (`music|sound|stream|multimedia`), backfilled by the standard names. U1 only has team ids.
- Role helpers `private.is_production`, `area_level`, `my_person_id` are created with `create or replace` and bodies identical to the step 4 branch, so both stacks merge.
- Repertoire lives per meeting (`meeting_repertoire`, `repertoire_items`) with a frozen copy `repertoire_shared`; tables are deny-all, read and written only through SECURITY DEFINER functions that check the caller. Blocks are keyed by `meeting_blocks.client_key` (stable across revisions).
- Notices reuse `assignment_notifications` (bell and /avisos already read it) with four new kinds.
- Migrations are timestamped after the step 4 ones (`20261030110xxx`).

## Tasks

| ID  | Specs                                                | Route  | Status | Commit                        |
| --- | ---------------------------------------------------- | ------ | ------ | ----------------------------- |
| T1  | S1–S3 (library SQL + PGlite) — high risk             | inline | done   | feat(db): shared song library |
| T2  | S4 (playlist validator)                              | inline | done   | see git log                   |
| T3  | S6–S9, S14 (repertoire SQL + PGlite) — high risk     | inline | done   | see git log                   |
| T4  | S10, S11 (material + notice kinds) — high risk       | inline | done   | see git log                   |
| T5  | S12, S13 (requests SQL + PGlite) — high risk         | inline | done   | see git log                   |
| T6  | S5 (block links)                                     | inline | done   | see git log                   |
| T7  | UI: library, repertoire, material, requests, notices | inline | done   | see git log                   |
| T8  | docs                                                 | inline | done   | docs: step 5                  |

Route evidence: one dependent chain (schema → UI), no parallel units, no writer delegation. T1/T3/T4/T5 name high-risk items 1–2 (permissions, cross-area reads): each in its own commit with adversarial PGlite tests.

## Log

- L1 (28/10/2026) — Original request: build step 5 (U15, U8, U9, U10, U7) on top of U1, stacked PR on `claude/u1-area-roles-779de7`; do not merge, deploy or apply migrations remotely; no second area-state model.
- L2 — RED observed for every SQL unit (function missing) → GREEN; `test:rls` 29 files green. Bug caught by tests: `area_level` is NULL without a role, `not (NULL)` does not raise, so recipient checks use `coalesce(..., false)` (a Música Responsable could have answered a Sonido request).
- L3 — Build failed once on `"use server"` arrow exports; fixed with async functions. Not run: migrations against the real Supabase, pages in a browser.
- L4 (29/10/2026) — QA independiente sobre #24/#25: ver la sección «QA 29/10/2026» de `docs/STATUS.md`. Migraciones nuevas `20261030120000…120300` (kind `area_reset`, reinicio A11 con retención, guard de `songs.lyrics`, cierre de tareas por Producción). RED observado para cada una; `test:rls` y `npm test` completos. Sin aplicar al Supabase remoto.
