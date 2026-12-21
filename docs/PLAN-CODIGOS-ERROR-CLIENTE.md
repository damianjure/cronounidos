# Plan: códigos de error estables en el cliente (PR C)

**Estado al 21/12/2026:** cerrado. Los siete grupos de PR (#504 a #509 y el de la guardia) se fusionaron el 17/12/2026, las claves `swapStale` y `resourceInUse` entran con #511 y el respaldo por texto de `isDbError` está retirado. Nada abierto: la migración `20270218120400` está en el Supabase real (comprobado el 21/12/2026).

> Documento de traspaso, escrito el 17/12/2026 para no perder el hilo si se cierra la cuenta o la sesión. Contexto: etapas 1 y 2 (#499, #501) ya están en `main` y aplicadas en el Supabase real. Falta que el **cliente** decida por `isDbError(error, "clave")` (`src/lib/db-errors.ts`) en vez de `message.includes("texto")`. Decisión base: `docs/DECISIONS.md › Códigos de error estables`.

## Reglas de la serie
- Un PR por grupo, ordenado por riesgo. Sin migraciones nuevas salvo texto sin código (pedir OK al propietario; nunca aplicar al Supabase real). No tocar caja-chica ni docu-media-us.
- El respaldo por texto de `isDbError` se **retiró** el 17/12/2026: decide solo por código (los `messages` de la tabla quedan para el generador, el contrato y el guardia).
- Cada sitio migrado lleva test con el error **por código** y **por texto viejo**, y se muestra el negativo (el test falla contra el código viejo y falla si se rompe la decisión). Helper: `tests/helpers/db-error-variants.ts` (`dbErrorVariants(key)`, `otherDbError`).
- Para no cambiar conducta: ver qué textos emite cada RPC con `select pg_get_functiondef(...)` en el Supabase local y migrar a las claves que emite (un `includes("Confirmation required")` viejo cubría 3 claves; `/conflict/` cubría varias).
- Evidencia por grupo: E2E por rol (`PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium npm run test:e2e:auth:local -- <specs> --trace off`), `npm run verify:push` (tarda ~30 min; una tarea pesada a la vez), y decir qué no se pudo comprobar. Push: `git -c push.negotiate=true -c core.hooksPath="$PWD/.githooks" push -u origin RAMA`. Commits sin mencionar el modelo. No mergear.
- Entorno local: `sudo dockerd &` + `chmod 666 /var/run/docker.sock`; CLI de Supabase 3.x (`npm i supabase@3.6.0` en un directorio aparte; la 2.x rechaza `local_smtp`); `supabase start --exclude vector`.

## Estado de los PRs
Todos mergeados el 17/12/2026:

| # | Grupo | PR |
|---|---|---|
| 1 | Editor, publicación y versión | #504 |
| 2 | En vivo | #505 |
| 3 | Dotación, disponibilidad y confirmaciones | #506 |
| 4 | Personas, equipos, accesos y ensayos | #507 |
| 5 | Lecturas «Forbidden» | #508 |
| 6 | Música y notas | #509 |
| 7 | Test guardia + catálogos y contenidos que faltaban | este PR |

Hecho después: claves `swapStale` (CU116) y `resourceInUse` (CU319) con la migración `20270218120400` (#511), aplicada a mano en el Supabase real el 17/12/2026 por el propietario (comprobado en la lista de migraciones de la base real el 21/12/2026).

Respaldo por texto de `isDbError` **retirado** el 17/12/2026; «Base team is locked» queda fuera de la tabla. Serie cerrada.

## Test guardia (PR 7)
Un test que **falle** si aparece en `src` un `message.includes("<texto de DB_ERRORS>")` (también `===`, `startsWith`, regex) fuera de `src/lib/db-errors.ts`. Mostrar el negativo agregando uno a propósito. Excepciones explícitas: «Base team is locked» y los textos de la sección C.

## Decisiones pendientes del propietario
- **«Swap is stale»** (`decide_swap`; lo lee `avisos/actions.ts`) y **«Resource in use» / «Resource file in use»** (`cronograma/contenidos/upload.ts`) salen de la base sin código. Merecen clave: requiere una migración nueva (`npm run migracion:nueva -- nombre`), dejarla lista y pedir OK antes de aplicar.
- «Base team is locked» queda fuera de la tabla (decidido); se distingue por texto con `42501`.
- Notas por sitio ya detectadas para el grupo 4: `justifyIfGiven` pierde el código (ya corregido en la rama del grupo 3); «Duplicate» como subcadena cubre 5 claves `Duplicate*` (usar las que emite `create_team_person`/`create_team_person_request`); `Responsible` solo cubre la clave `responsible`; «duplicate key» es 23505 nativo (no se toca).
- Fixtures de tests con textos que la base nunca emite («Forbidden: operator required», «Published meeting») se cambian a los reales (grupo 2).

# Inventario — migrar decisiones por texto a `isDbError` (PR C)

Base: main 34b0923 · `DB_ERRORS` = 115 claves. Búsqueda: todos los literales y regex de `src` contra los textos de DB_ERRORS y contra fragmentos en minúscula, más barrido de `.message.includes/===/test`, `.code`.

## Resumen
- **A** — 123 sitios que buscan un texto exacto (o subcadena) de DB_ERRORS → migrables 1:1 (lista por grupo abajo).
- **B** — ~25 sitios con fragmento en minúscula o familia («conflict», «changed», «not running»…) → 1 o varias claves.
- **C** — 4 textos que la base emite y NO están en DB_ERRORS: «Base team is locked» (queda fuera por decisión previa), «Swap is stale», «Resource (file) in use», «permission denied» (nativo 42501). No se tocan.
- **D** — errores que no vienen de la base (red, supabase-auth, zod, 23505 nativo, textos propios de la app). No se tocan.

## Orden de PRs (riesgo)
G1 editor/publicación/versión · G2 en vivo · G3 dotación/disponibilidad/confirmaciones · G4 personas/equipos/accesos/ensayos · G5 lecturas «Forbidden»→notFound/null · G6 música/notas · G7 test guardia.

## A — por grupo (archivo:línea ← texto → clave)

### G1
- `src/app/(interno)/cronograma/[id]/cierre/attendance-actions.ts`
  - L39: forbidden ← «Forbidden»
- `src/app/(interno)/cronograma/[id]/observacion/actions.ts`
  - L34: meetingClosed ← «Meeting closed»
  - L36: forbidden ← «Forbidden»
- `src/app/(interno)/cronograma/actions.ts`
  - L148: forbidden ← «Forbidden»
  - L152: forbidden ← «Forbidden»
  - L661: seriesArchived ← «Series archived»
  - L670: pastDeadline ← «Past deadline»
  - L672: invalidDeadline ← «Invalid deadline»
  - L674: retryInputChanged ← «Retry input changed»
  - L676: forbidden ← «Forbidden»
- `src/app/(interno)/cronograma/catalogos/actions.ts`
  - L478: forbidden ← «Forbidden»
- `src/app/(interno)/cronograma/contenidos/actions.ts`
  - L42: seriesChanged ← «Series changed»
- `src/lib/cierre-read.ts`
  - L15: forbidden ← «Forbidden»
- `src/lib/editor/cancel-message.ts`
  - L10: meetingClosed ← «Meeting closed»
  - L12: liveRevisionFrozen ← «Live revision frozen»
- `src/lib/editor/model.ts`
  - L645: versionConflict ← «Version conflict»
  - L647: publishPermissionRequired ← «Publish permission required»
  - L649: reviewOutOfDate ← «Review out of date»
  - L651: draftRevisionRequired ← «Draft revision required»
  - L653: noPendingReview ← «No pending review»
  - L655: forbidden ← «Forbidden»
- `src/lib/editor/server.ts`
  - L124: forbidden ← «Forbidden»

### G2
- `src/lib/live-actions.ts`
  - L91: forbidden ← «Forbidden»
  - L97: anotherController ← «Another operator has control»
  - L109: confirmationRequired ← «Confirmation required»
  - L111: anotherController ← «Another operator has control»
  - L158: forbidden ← «Forbidden»
  - L206: forbidden ← «Forbidden»
  - L252: invalidRecipient ← «Invalid recipient»
  - L254: notController ← «Not the controller»
  - L256: forbidden ← «Forbidden»
  - L341: confirmationRequired ← «Confirmation required»
  - L343: forbidden ← «Forbidden»
  - L391: forbidden ← «Forbidden»
  - L395: notController ← «Not the controller»
  - L406: notController ← «Not the controller»
  - L410: confirmationRequired ← «Confirmation required»
  - L442: invalidSubstitute ← «Invalid substitute»
  - L475: controllerAnswerRequired ← «Controller answer required»
  - L483: forbidden ← «Forbidden»
  - L544: invalidActivity ← «Invalid activity»
  - L546: forbidden ← «Forbidden»
  - L598: anotherController ← «Another operator has control»
  - L600: pendingChangesChanged ← «Pending changes changed»
  - L610: forbidden ← «Forbidden»
- `src/lib/live/errors.ts`
  - L18: forbidden ← «Forbidden»

### G3
- `src/app/(interno)/avisos/actions.ts`
  - L105: invalidSwap ← «Invalid swap»
- `src/app/(interno)/cronograma/[id]/equipos/[teamId]/actions.ts`
  - L62: invalidReason ← «Invalid reason»
- `src/app/(interno)/cronograma/[id]/ver/actions.ts`
  - L11: alreadyTaken ← «Already taken»
  - L12: meetingClosed ← «Meeting closed»
  - L13: forbidden ← «Forbidden»
- `src/app/(interno)/disponibilidad/actions.ts`
  - L15: invalidRange ← «Invalid range»; invalidNote ← «Invalid note»
  - L17: forbidden ← «Forbidden»
  - L132: forbidden ← «Forbidden»
  - L276: notAsked ← «Not asked»
- `src/lib/availability/dates.ts`
  - L56: alreadyAssigned ← «Already assigned»
  - L57: notRequested ← «Not requested»
  - L58: invalidDates ← «Invalid dates»
  - L59: forbidden ← «Forbidden»
- `src/lib/participant-actions.ts`
  - L50: forbidden ← «Forbidden»
  - L56: meetingClosed ← «Meeting closed»
- `src/lib/staffing-actions.ts`
  - L134: invalidReason ← «Invalid reason»
  - L135: replacementChanged ← «Replacement changed»
  - L136: liveNotLive ← «Not live»
- `src/lib/staffing/board.ts`
  - L53: forbidden ← «Forbidden»
  - L157: forbidden ← «Forbidden»
- `src/lib/staffing/participants-board.ts`
  - L6: forbidden ← «Forbidden»

### G4
- `src/app/(interno)/administracion/inline-actions.ts`
  - L66: accessAlreadyDefined ← «Access already defined»
- `src/app/(interno)/administracion/personas/actions.ts`
  - L66: tooManyResponsibles ← «Too many responsibles»
  - L68: rolesChanged ← «Roles changed»
- `src/app/(interno)/cobertura/personas/page.tsx`
  - L50: forbidden ← «Forbidden»
  - L94: forbidden ← «Forbidden»
- `src/app/(interno)/mi-area/actions.ts`
  - L440: invalidName ← «Invalid name»
  - L442: forbidden ← «Forbidden»
- `src/app/(interno)/mi-area/equipo/actions.ts`
  - L34: formationExists ← «Formation exists»
  - L35: invalidFormation ← «Invalid formation»
  - L36: forbidden ← «Forbidden»
  - L146: invalidDates ← «Invalid dates»
  - L148: emptyFormation ← «Empty formation»
  - L150: forbidden ← «Forbidden»
  - L193: meetingClosed ← «Meeting closed»
  - L195: forbidden ← «Forbidden»
- `src/app/(interno)/mi-area/invitaciones-actions.ts`
  - L233: duplicate ← «Duplicate»
- `src/app/(interno)/personas/[id]/actions.ts`
  - L136: tooManyResponsibles ← «Too many responsibles»
  - L138: rolesChanged ← «Roles changed»
  - L194: responsible ← «Responsible»
- `src/app/(interno)/personas/actions.ts`
  - L325: responsible ← «Responsible»
- `src/app/(interno)/personas/cargar/actions.ts`
  - L72: retryInputChanged ← «Retry input changed»
- `src/app/(interno)/responsible-proposal-actions.ts`
  - L26: tooManyResponsibles ← «Too many responsibles»
- `src/app/(interno)/team-person-request-actions.ts`
  - L15: teamWithoutResponsible ← «Team has no Responsable»
  - L17: requestAlreadyExists ← «Request already exists»
  - L21: duplicate ← «Duplicate»
  - L23: forbidden ← «Forbidden»; forbidden ← «Not allowed»
- `src/lib/rehearsal-actions.ts`
  - L121: forbidden ← «Forbidden»
- `src/lib/rehearsal-meeting.ts`
  - L114: forbidden ← «Forbidden»
- `src/lib/rehearsal.ts`
  - L135: forbidden ← «Forbidden»
  - L137: forbidden ← «Forbidden»

### G5
- `src/app/(interno)/calendario/page.tsx`
  - L73: forbidden ← «Forbidden»
- `src/app/(interno)/cobertura/page.tsx`
  - L53: forbidden ← «Forbidden»
- `src/app/(interno)/inicio/page.tsx`
  - L427: forbidden ← «Forbidden»
- `src/lib/agenda/server.ts`
  - L257: forbidden ← «Forbidden»
- `src/lib/justify-unavailable.ts`
  - L34: invalidReason ← «Invalid reason»
- `src/lib/meeting-nav.ts`
  - L157: forbidden ← «Forbidden»
  - L205: forbidden ← «Forbidden»

### G6
- `src/lib/music/errors.ts`
  - L6: liveStarted ← «Live started»
  - L7: alreadyAnswered ← «Already answered»
  - L8: forbidden ← «Forbidden»
  - L10: meetingClosed ← «Closed meeting»
  - L11: invalidPlaylist ← «Invalid playlist»
  - L12: invalidChords ← «Invalid chords»
  - L13: invalidKey ← «Invalid key»
  - L14: invalidLeadVoices ← «Invalid lead voices»
  - L15: invalidWorshipTeam ← «Invalid worship team»
  - L16: invalidLeader ← «Invalid leader»
  - L17: invalidNote ← «Invalid note»
  - L18: invalidLink ← «Invalid link»
  - L19: emptyRepertoire ← «Empty repertoire»
  - L20: noMaterial ← «No material»
  - L23: nothingToUndo ← «Nothing to undo»
- `src/lib/team-notes.ts`
  - L53: forbidden ← «Forbidden»
  - L55: invalidRecipient ← «Invalid recipient»
  - L56: invalidMention ← «Invalid mention»
  - L57: invalidMeeting ← «Invalid meeting»

## B — fragmentos en minúscula o familias (decide una lista de claves; no 1:1)

| Sitio | Busca | Claves que cubre | Nota |
|---|---|---|---|
| `cronograma/actions.ts:683` | `/deadline/i` | pastDeadline, invalidDeadline | ya decidido arriba (670–672) por texto exacto |
| `cronograma/catalogos/actions.ts:352` | `/conflict\|draft\|closed/i` | familia versión/borrador/cerrada (≈14 claves) | **propongo helper `isAnyDbError(error, [claves])`** |
| `cronograma/contenidos/upload.ts:160,184` | `/changed/i` | familia `*Changed` (≈11 claves) | idem |
| `cronograma/contenidos/actions.ts:38,40,366` | «name taken», «private meetings», `/duplicate song/i` | seriesNameTaken, seriesHasPrivateMeetings, duplicateSong | 1:1 |
| `cronograma/[id]/equipos/[teamId]/actions.ts:62,77,111` | `=== "Invalid reason"`, `/conflict/i` | invalidReason; familia conflict | |
| `avisos/actions.ts:103,144` | «already pending», «not pending» | swapAlreadyPending, swapNotPending | «stale» → ver C |
| `lib/live-actions.ts:92,160,397,408,440,477,479,481,538,540,542,602,604,606,608` | «Only the Responsable…», «not live», «not running», «already started», «already requested», «No pending», «not interrupted», «Invalid remaining», «Activity choice», «Current activity removed», «Publish permission» | leadOnly, liveNotLive, meetingNotRunning, liveAlreadyStarted, interruptionAlreadyRequested, noPendingInterruption+noPendingActivities, meetingNotInterrupted, invalidRemainingTime, activityChoiceRequired+invalidActivityChoice, currentActivityRemoved, publishPermissionRequired | 1:1 o par de claves |
| `lib/live-actions.ts:~100` (`toLowerCase().includes("conflict")`) | «conflict» | familia conflict | |
| `lib/live/errors.ts:19` | «Published meeting» | publishedMeetingRequired | |
| `lib/music/errors.ts:5,22` | «version conflict», «changed since» | repertoireVersionConflict+materialVersionConflict; repertoireChangedSince+chordsChangedSince+lyricsChangedSince | |
| `lib/participant-actions.ts:52,54` | «duplicate», «version conflict» | 23505 nativo (D); participantVersionConflict | |
| `lib/staffing-actions.ts:136` | `toLowerCase().includes("conflict")` | familia conflict | |
| `lib/confirmation-actions.ts:82,222` | «conflict», «closed» | familia conflict; meetingClosed | |
| `team-person-request-actions.ts:19` | «Too many pending» | tooManyPendingRequests | |
| `personas/invitaciones-actions.ts:43` | «in progress» | invitationInProgress | |
| `administracion/inline-actions.ts:64` | «Legacy request» | legacyAccessRequest | |
| `lib/rehearsal.ts:54–59,93–104,107,137` | tablas `{texto: código}` | already invited, not pending, only pending/accepted, meeting is live, meeting closed, version conflict, invalid team, forbidden | las claves del mapa pasan a claves de DB_ERRORS |
| `mi-area/page.tsx:420`, `cobertura/personas/page.tsx:49` | `/forbidden/i`, `"Forbidden"` | forbidden | |

## C — texto que sale de la base pero NO está en DB_ERRORS (no se tocan; decidir si merecen clave)

| Sitio | Texto | Origen | Propuesta |
|---|---|---|---|
| `personas/actions.ts:24` | «Base team is locked» | `20261103090000_team_protection.sql` (42501) | queda fuera (ya decidido en DECISIONS.md) |
| `avisos/actions.ts:144` | «stale» ← «Swap is stale» | `20261022150100`/`…180000_*swap*` | **sí merece clave** (`swapStale`, CU116): no la agrego en esta serie sin tu OK; hasta entonces el sitio conserva el texto |
| `cronograma/contenidos/upload.ts:158,182` | `/in use/i` ← «Resource in use», «Resource file in use», «Resource file still in use» | `20261015140846_resource_file_lifecycle.sql` | **sí merece clave** (`resourceInUse`, CU3xx/0xx): idem, necesita migración con OK |
| `lib/music/errors.ts:8`, `lib/team-notes.ts:53` | «permission denied» | Postgres nativo (42501) | `isDbError(…, "forbidden")` ya lo cubre por el código 42501 |

## D — no viene de la base (no se tocan)

`lib/live/errors.ts` (`connectionLost`, red) · `components/personas/person-request-inbox.tsx:14` («Ya hay una persona», texto de la propia app) · `lib/auth-errors.ts`, `app/auth/actions.ts:109`, `app/cambiar-clave/actions.ts`, `lib/directory-invitation.ts:189` (supabase-auth) · `components/live/use-live-sync.ts:166` (`!error.code` = red) · `lib/live/songs.ts:69-70` (42703/PGRST204) · `personas/actions.ts:28`, `personas/cargar/actions.ts:112` (23505, Postgres nativo, ya por código), `participant-actions.ts` y `mi-area/actions.ts` (23505: pasaron de buscar «duplicate key» a leer `error.code === "23505"`) · `personas/create-actions.ts:109`, `lib/staffing/coverage.ts:157`, `lib/staffing/participants-board.ts:6` (ya por código 42501) · `lib/editor/presentation.ts`, `editor/meeting-editor.tsx:978`, `feedback-form.tsx`, `mi-area/equipo/page.tsx` (no son errores).

## Diferencias de conducta a vigilar (por eso cada sitio lleva test con código Y texto viejo)

1. **`forbidden`**: `includes("Forbidden")` cubre 4 textos; `isDbError` suma «Not allowed» y *cualquier* `42501` (RLS, «permission denied», «Base team is locked»). Solo difiere si ese flujo puede recibir un 42501 con otro texto; lo reviso por grupo y lo anoto.
2. **Texto exacto vs subcadena**: `isDbError` compara el texto entero. Medí que ningún `raise exception` de la base arma texto con `%`/`||` (solo scripts de parcheo de migraciones), así que subcadena y exacto coinciden.
3. **Claves con varios textos** («Meeting closed»/«Closed meeting», «Not live»/«Meeting not live»): el sitio viejo veía solo uno; el código compartido los junta. Se anota por sitio.
