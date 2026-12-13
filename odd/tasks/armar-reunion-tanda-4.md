# Armar la reunión · tanda 4
Branch claude/cool-dirac-61eaf6 (from 52783af), single PR. Tests: vitest (PGlite for SQL).

## Specs
Binding copy, flow and decisions: docs/wireframes/tanda-4-armar/README.md and index.html.
- S1 Ajustes: a usual meeting also stores optional «Título de la reunión», «Tipo», «Plantilla», «Equipos» (same organization). Team page saves keep them.
- S2 «Nueva reunión»: one question per screen, four cards, «Paso {n} de {total}», proposed date, teams preselected.
- S3 «Copiar la anterior»: latest of each (by usual meeting, else title), no cancelled or team meetings; asks date, time, title; keeps teams and usual meeting.
- S4 «Repetir cada semana» accepts teams and a usual meeting.
- S5 «Personas» shows «Equipos de esta reunión» first, then «Otros equipos».
- Assumption: the approved tanda 4 mockup wins for the copy screen («Fecha», «Hora de inicio», «Copiar»); the «Duplicar» sheet stays as built in tanda 3.

## Tasks
- T1 S1 S3 S4 migration + SQL tests (inline, high risk: data, permissions): done
- T2 S2 S3 S4 new meeting screen and actions (inline): done
- T3 S1 Ajustes form (inline): done
- T4 S5 Personas (inline): done
- T5 docs and rls-reviewer: done (fef7097); review approved with one correction (6a7dfef); 360 px measurement and PR: pending

## Log
L1 (12/12/2026, from the main session) «Construí la tanda 4 de «armar la reunión»: reunión habitual y «Copiar la anterior».»
L2 (12/12/2026) Measurement waits: starting the local server needs the owner's approval on the computer. Owner: «No estoy en la compu pero segui», so verify, push and PR go first.
