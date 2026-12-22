# Avisos tanda 3: nobody left without hearing

Branch `feat/avisos-tanda-3` (from main 559ad2e). Delivery: single PR. Tests: focused, through vigia-run.py; `npm run verify` once, at the end.
Source: docs/PLAN-AVISOS.md, rows 6, 7, 8, 10 and 12 of «El flujo de una reunión», rules 1, 6 and 7.

## Specs

- **S1 Who stands in.** «Si no hay a quién avisar, sube un nivel. Un equipo sin Responsable avisa a Coordinación.» One function answers who hears about a team: its Responsables (approved account and membership, active team), except the person excluded; if none is left, the Responsables of the Programa team (`area_key='program'`, same conditions and exclusion); if none is left either, `private.review_recipients`. Nobody outside the organization, ever.
- **S2 «No puedo».** «**sin Responsable, correo a Coordinación** (hoy no le llega a nadie por correo)». The mail of `planner_unavailable_response` keeps going to the team's Responsable; it goes to S1's stand-ins when the team has none, and also when the only Responsable is the very person who said «no puedo». The in-app notice keeps its audience. Whoever asked the question still hears the answer.
- **S3 Two days before.** «2 días antes y sigue sin responder | Responsable de su equipo | Quiénes faltan responder | App y correo, en un solo aviso por equipo». The daily job of 09:00 (`private.send_assignment_reminders`) gives, for each published meeting from today to two days ahead that starts in 24 hours or more, one in-app notice per team and recipient (S1), kind `team_pending`, with the first names of the people with an account who have not answered («no sé» counts as not answered), and one mail. Once per meeting, date, team and person.
- **S4 No doubles.** Whoever gets the S3 notice of a team does not also get `planner_unsure_pending` for people of that team in that meeting. The others who get it today keep getting it.
- **S5 Cancelled meeting.** «Se cancela la reunión | Todos los asignados y Responsables | Sumar a Responsables». When a published meeting that has not started or passed is cancelled, each Responsable of a team with people or required places in it gets one in-app notice, kind `team_cancelled`, naming their teams, and one mail. One per person even with several teams. Not to whoever cancels, nor to someone who already hears `meeting_cancelled` for a place of their own. A team without a Responsable notifies nobody else here: Coordinación is who cancels.
- **S6 Mail kinds.** `team_pending` (switch `topic_asks`) and `team_cancelled` (switch `topic_mine`), class `notice`, through `private.enqueue_mail`; they obey quiet hours and switches. At send time each is cancelled if it is no longer true for that person: `team_pending` if the meeting is no longer published and ahead, nobody is left to answer, or the person is no longer who hears about the team or cannot read the meeting; `team_cancelled` if the meeting is no longer cancelled, its date is past, or the person is no longer Responsable of any of those teams or cannot read it.
- **S7 Safety.** A failure in any of this never blocks an answer, a cancellation or the daily job. Rehearsals follow `private.team_takes_part`. No notes, reasons, emails or phones in payloads. Both in-app kinds expire with the other operational notices.
- **S8 Publish texts.** Approved by the owner. Dialog, first time: «Se avisará a 12 personas y a los Responsables de equipo, en la app y por correo.» Dialog, republish: «Se avisará solo a quienes les cambió algo, en la app y por correo.» (no number: it would need simulating the publish). After: «Cambios publicados. Se avisó a 14 personas.» or «Cambios publicados. No hizo falta avisar a nadie.» From 22 to 8 it adds «Los correos salen desde las 8.» The number counts each person once, Responsables included, and comes from the notices written. Assumption, not in the approved table: first time with nobody who has an account but with teams in the plan, «Se avisará solo a los Responsables de equipo, en la app y por correo.», because «no se avisará a nadie» stopped being true.

## Tasks

- [x] T1 S1-S7. Delegated writer. d7a107c; rehearsal step-up found in review: own commit, migration 20270218123700.
- [x] T2 S8. Inline, own files. d534366; RED 7, then GREEN.
- [x] T3 Docs, access review, `npm run verify`, push, PR. Inline. #586, merged 42c496e; migrations applied 21/12/2026.

## Log

- L1 (21/12/2026) Owner: «Sí, arrancá con esa tanda», answering the proposal of the four gaps.
- L2 (21/12/2026) Owner, on the table of texts: «Sí, van esos textos».
- L3 (21/12/2026) The first runs of `team-notices.test.ts` failed only for its own setup and expectations; 83/83 after fixing them. Three older tests changed on purpose: the Responsable hears «no sé» through the team notice (S4) and a cancellation now queues `team_cancelled` (S5).
- L4 (21/12/2026) Access review: nothing blocking. One fix, with RED first: in a private rehearsal of a team without Responsable the stand-in was Programa, who cannot read it. Accepted as is: a sole Responsable who has not answered is not told about themselves; the names in a queued mail are those of when the notice was written.
- L5 (21/12/2026) Tried locally at 360 px, light and dark: publish as Admin (2 people) and Programa (1), republish without changes («No hizo falta avisar a nadie»), and the notices in the Bandeja. The counts match the notices in the database.
