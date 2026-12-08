# mejoras-visuales

Objective: apply the 15 approved visual improvements from docs/PLAN-MEJORAS-VISUALES.md, stage by stage.
Branch: feat/mejoras-visuales · Delivery: ask-on-risk · Test runner: vitest (`npm test`), checks `npm run check`.

## Specs

- S1 (E1, option 10): in dark mode the emphasis card is navy with a border, cream text and a cream button, instead of `#b4c2d6`. All emphasis pairs stay ≥ 4.5:1.
- S2 (E1, option 12): three button levels: primary, secondary and text. «Volver» (`.back-link`) is always a text link, with no pill or border, and keeps its 44 px target.
- S3 (E1, option 13): each person gets one soft tone out of six, computed from their initials (always the same one), with dark text of that same tone (≥ 4.5:1). A photo replaces it; «··» (vacant) stays neutral.
- S4 (E1, option 4, tokens only): six `--team-*` tones for light and dark. Assigning them to teams is decided in E5.
- S5 (E1, option 11): DESIGN.md rule: section titles in 18/800, not in uppercase; uppercase only for the label inside the emphasis card and in live mode.
- S6 (E2, option 14): centered empty states with an icon in a soft circle, an 18/800 title, a hint and an action where there is a next step; skeletons with the shape of the real rows (Inicio). Mi servicio › Próximas offers «Marcar días que puedo».
- S7 (E2→E6, option 5): grouped list, built together with Avisos in E6 so it is not left as a pattern with no use.
- S8 (option 15): the owner chose «En el lugar de la tarjeta (Recomendado)»: after answering from Inicio, a line with the saved answer and «Cambiar respuesta» stands where the card was.
- S9 (E3, options 1 and 11, owner «Sí, así» 07/12/2026): Inicio's emphasis card shows the next meeting with «Tu próxima reunión · hoy/mañana/en N días», title, «Dom 13/12 · 10:00» and «Te toca»; no arrival time and no end time; «Confirmar» / «No puedo» while pending, «Abrir reunión» once answered. «Para vos» + «También te piden» become «Para hacer · N» with a dot per row; «Próximas» shows 3 with «Ver las N»; section titles 20/800 in sentence case.
- S10 (E4): done, see T9.
- S11 (E5, option 7, owner «Segui con todo lo que puedas» 07/12/2026): each team in «Estado por equipo» shows a ring «confirmed/required» in its team tone, the coverage words with their color, what is missing, the faces of who confirmed and one dashed hole per open required place (four places at most, then «+N»). Team tone from the team id (decision 1, recommended option, no migration).
- S12 (E6, option 5): informative notices in Avisos cut by day («Hoy · N nuevos», «Ayer», date), hour at the right, only unread titles in bold.
- S13 (E7, option 8): «Ahora» with the --live-now-* tokens and the time left at 64 px at 360 px. Decision 2 (always dark) stays open.
- S14 (E8, option 16): public agenda with the navy emphasis header and the public program of the next meeting in view, from the same public read. Church name, meeting title and series stay out (not in the public read).
- S15 (E9): desktop at 1280 px on every touched screen, the full e2e suite, and publishing. The emphasis card buttons stop stretching across the card on desktop.

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S1 | inline | done (RED→GREEN) | E1 commit |
| T2 | S2 | inline | done (RED→GREEN) | E1 commit |
| T3 | S3 | inline | done (RED→GREEN) | E1 commit |
| T4 | S4, S5 | inline | done (RED→GREEN) | E1 commit |
| T5 | S6 | inline | done (RED→GREEN) | E2 commit |
| T6 | S7 | inline | moved to E6 | |
| T7 | S8 | inline | done (RED→GREEN) | E2 commit 2 |
| T8 | S9 | inline | done (RED→GREEN) | E3 commit |
| T9 | E4 option 3 | inline | done (RED→GREEN) | E4 option 3 commit |
| T10 | S11 | inline | done (RED→GREEN) | E5 commit |
| T11 | S12 | inline | done (RED→GREEN) | E6 commit |
| T12 | S13 | inline | done (RED→GREEN) | E7 commit |
| T13 | S14 | inline | done (RED→GREEN) | 65f7ae1 |
| T14 | S15 | inline | done | 3e1ff2f + E9 commit |

## Log

- L1 (07/12/2026, owner): «Sí, empezá E1».
- L2: E1 does not ask decision 1 (team colors): it only defines the tokens; assigning them goes to E5, where they are first used.
- L3 (07/12/2026): E1 done. RED: 44 tests in tests/visual-base-e1.test.ts plus the dark emphasis expectation failed; GREEN after implementing. `npm run check`: 5621 passed, build OK. Visual check in a harness page with the real tokens.css/globals.css, in light and dark. medir-aire was not run (no local stack; E1 does not change any block's height).
- L4: review assess for E1 (base 2420f34, committed-only, untracked excluded): risk medium, review_due false (under_budget); the slice stays pending until a later commit reaches the budget.
- L5 (07/12/2026): E2 option 14 done. RED 7 tests (tests/visual-e2.test.ts), GREEN. npm run check: 5628 passed, 35 lint warnings (same as before). Harness check: the icon circle was invisible on the light background; fixed with a panel surface plus a border on the page background.
- L6 (07/12/2026): finding on option 15. Confirming from Inicio goes back to /inicio with no message (respondAssignments → redirect("/inicio")) and the card disappears, so the «✓ Confirmado» button never gets drawn. It needs a decision on where the confirmation is shown.
- L7 (07/12/2026, owner): «En el lugar de la tarjeta (Recomendado)». Implemented: redirect to /inicio?respondido=<id>, AnsweredLine reads the status from ownMeetings.
- L8 (07/12/2026, owner): «Primero medir». Measured on the local stack (Iglesia Demo Pasada) at 360 px, light and dark, roles admin/imus/nueva, routes /inicio, /mi-servicio, /cronograma, /personas/:id, /cronograma/:id/personas. medir-aire found 2 gaps out of rule: Mi servicio tabs → first heading 32 (should be 16), and an empty «Pasadas» rendered with no heading, 0 px under «Próximas»; meeting people screen heading → moment tabs 24 (should be 16; the rule missed the .vista-personas-reunion wrapper). RED 3 tests, GREEN; remeasured: 0 gaps out of rule. medir-aire.mjs now descends into a single wrapper child. auditar-diseno: 9 findings, all pre-existing (none in files this branch changes); the Inicio emphasis title at 20 px goes to E3. Full suite: 5634 passed.
- L9 (07/12/2026, owner): «Ok, arregla a las 7, 8 y 9. Y de las 3 a las 6 preguntame lo que me querés decir y lo resolvemos.» Fixed: «Todavía no hay participantes» and «Sin cuenta vinculada» now use EmptyState (no trailing period, as EmptyState titles), and Mi servicio's pending queries link sits inside a <p>. RED 3, GREEN; two old expectations dropped the period. Suite: 5637 passed. Not remeasured in the browser (stack was off); the screens reuse the EmptyState already measured.
- L10 (07/12/2026, owner): «Subirlos a 20 px». Findings 3-5: the three section titles on the meeting people screen are now 20/700 sentence case (scoped to .vista-personas-reunion; other reunion-kicker uses unchanged). RED 1, GREEN. DESIGN.md updated with the measurement round.
- L11 (07/12/2026, owner): «Sí, cambialo». Finding 6: ParticipantTarget picks the person with PillPicker (single, required, hidden personId) instead of a 30-option select; groups keep their short select. The server schema already rejects a submit with no person. RED 2, GREEN.
- L12 (07/12/2026, owner): «Sí, seguí con E3». Flow review found the arrival time and the end time do not exist as reliable data, and «Abrir reunión» clashes with answering. L13 (owner): «Sí, así».
- L14: E3 built. RED: tests/visual-e3.test.ts (module missing, then CSS and audit). Page tests added in inicio-groups (answered card, «Ver las N», asks inside «Para hacer»); 11 old expectations renamed («Para vos» → «Para hacer», h3 → h2, meetings out of «Después»). «Para hacer» was renamed «Falta resolver» in October 2026 because rows had no verb; it returns because rows are whole links now and the owner approved option 1. Correction: the own-assignment feed does carry ends_at (start + block durations, 2 h fallback when there is no program); not shown, to avoid an invented time. Measured at 360 light/dark (admin, imus, nueva): 0 gaps; audit found «Ver las 4» at 19 px and «1 pedido» h3 at 20 px, both fixed; then 0 failures. The audit now accepts weight 800 and no longer exempts .inicio-group-title. 1280: the «Te toca» line was capped by a paragraph max-width, fixed (not re-shot); full-width buttons on desktop go to E9. Suite: 5654 passed.
- L15 (07/12/2026, owner): «me digas si todo esto ya está probado … y que anotes todo antes de comenzar con lo próximo para que yo cuando vuelva a abrir otra sesión diga continuar con las mejoras visuales y sigas desde el lugar donde te quedaste». Handoff written in docs/PLAN-MEJORAS-VISUALES.md §6 (done, verified, still to check, next, measuring recipe). Next step: the verification round, then E4.
- L16 (07/12/2026, owner): «Sí, ahora». Verification round on a fresh build: the three fixed screens give 0 gaps and 0 audit failures at 360 light/dark. Participant search works end to end; the «Persona» legend was 16/400 and is fixed to 14/600 (test + browser). Option 15 verified in the browser and the DB. «Te toca» spans the full width at 1280. The answered card never shows while «Para hacer» has items (ahoraKind needs forYouTotal 0): covered by tests only, and it is an open product question for the owner. Seed data restored.
- L17 (07/12/2026, owner): «Sí, siempre». The answered card now shows whenever «Ahora» has no other card and no read failed, even with «Para hacer» full. RED → GREEN in tests/inicio-groups.test.ts; DESIGN.md updated. Seen in the browser as imus at 360 (all turns answered, availability and feedback pending): card with «Abrir reunión» on top, «Para hacer» below. Seed data restored.
- L18 (07/12/2026, owner): «Seguí con el... E4.» Flow review mapped two rows of tabs, plus two filter rows on Personas; En vivo was empty on drafts and Cierre before the meeting. L19 (owner): «Sí, ocultarlas».
- L20: Option 6 built. New `meetingTabMoments` (row only; `visibleMoments` still gates page access), one row of text tabs, and Personas filters as `.filter-chips`. RED: tests/visual-e4.test.ts. 14 old expectations updated to the single row. Measured at 360 light/dark (admin, imus): 0 audit failures. Fixed «Cierre» cut off at 360 (extra padding) and 24 px between title and «Te toca» (now 16). Suite: 5666 passed. Pending in E4: bottom menu active section, option 2 and option 3, and the programa segmented filter to chips.
- L21 (07/12/2026, owner): «Sí, seguí» (option 2). Shared MeetingHeading for ver, personas, en-vivo and cierre. The time comes from start_local_time in both nav loaders. The audit flagged 32 px against the 28 rule; owner L22: «30». Token --text-title 1.875rem; the audit accepts 30 only for .meeting-heading h1. Measured at 360 in light and dark: 0 gaps, 0 failures. Suite: 5672 passed.
- L23 (07/12/2026, owner): «Primero el menú». New bottomCurrent in src/lib/nav.ts: inside a meeting the bar marks the origin of ?volver=, the same as «‹», or «Más» when that origin is not in the bar; outside a meeting nothing changes. The shell reads ?volver= through useSyncExternalStore, because useSearchParams would need Suspense around the shell and would break 9 tests that mock navigation. RED → GREEN in tests/visual-e4-menu.test.ts. Seen in the browser (imus, admin). Suite: 5677 passed.
- 07/12/2026 · E4 opción 3. Propietario sobre «Armado»: «A» (actividades con responsable). RED de `tests/visual-e4-timeline.test.ts` (8 fallas) → GREEN. Medido a 360 y 1280 con 4 roles; ajustes por medición: 3 px/min, la barra solo para quien edita y chips sin números. Suite: 5687 pasan.
- L-E5 (07/12/2026, owner): «Segui con todo lo que puedas». Decision 1 taken with the recommended option (tone from team id). RED: tests/visual-e5-coverage.test.ts (9). Two older tests caught that the row had lost «Cobertura baja/completa» and that the tone dot changed the team h2: fixed (coverage words kept, dot outside the h2).
- L-E6: RED tests/visual-e6-avisos.test.ts (6). groupByDay generalized as groupRowsByDay (history unchanged). Respuestas left grouped by meeting.
- L-E7: RED tests/visual-e7-vivo.test.ts (3); styles only. Overtime text now uses --text on the light overtime background.
- L-E8: RED tests/visual-e8-publica.test.ts (5). tests/home-page.test.ts «no longer lists every block» replaced: option 16 shows the next meeting's program. No new RPC; anon reads the same rows.
- L-E9 (08/12/2026): emphasis card buttons at ≥1024 px keep their own width (192 px, min 12rem); phones keep the full-width stack. Test tests/visual-e9-escritorio.test.ts. Audit at 1280, light and dark, admin/imus/rprog/rsonido/anon on 12 routes: only known pre-existing findings (Avisos «Confirmar» and underlined links, acento-familias, imus h1 20 px, team-content-link 32 px). Local live state of «Ensayo de mañana» removed.
- L-E9 e2e (08/12/2026): first full run stopped after 23 failures, all landing on /completar-perfil (fixtures approved users without profile_completed_at; gate from 53fda46). Fixed 13 fixture files (3e1ff2f), sample of 2 specs green, full run: 174 passed, 21 skipped, 11 failed in 3 specs: offline-theme (now syncs an empty snapshot) and shell-stability (menu server-rendered since 9978784) adapted; editor-permissions mobile was a one-off and passed on rerun. Rerun of the 3 specs: 12 passed.
