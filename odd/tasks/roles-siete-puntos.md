# Siete ajustes de roles
Objective: apply the seven role changes the owner approved after the role analysis of 30/12/2026.
Branch: feat/roles-siete-puntos (from origin/main c7e0272) · Delivery: ask-on-risk; permissions travel in a batch of their own · Runner: vitest (`tests/integration`, PGlite)

## Specs
- S1: «El Responsable no puede ver el borrador, aunque lo habías aprobado.» → «hacerla, solo de lectura», «un cartel claro de «Borrador»». Internal notes in the snapshot are not drawn. He also needs a way to reach it: general drafts from today on.
- S2: «Coordinación ve el setlist después que Sonido y Multimedia» → «que lo vea con la marca «En preparación», sin cifrados ni notas». Coordinador and Integrante, read only.
- S3: «Transmisión no ve el setlist como los demás equipos técnicos» → «igualarla a Multimedia: canción, letra y enlaces».
- S4: «El Integrante de Coordinación puede reemplazar a un predicador oculto sin saber quién es» → «cerrarlo».
- S5: «Recursos» → «que los integrantes entren directo a Materiales y que al Pastor no le aparezca»; the notice must also name Música and Multimedia.
- S6: «El Integrante de Coordinación edita mensajes, pero no puede abrir el material de Multimedia» → «dejarlo verlo, sin marcarlo como preparado».
- S7: «El Pastor no ve el setlist ni cuando está compartido» → «mostrárselo solo en reuniones publicadas».
- S8 (assumption): unchanged on purpose: Sonido and Sonido Stream reads, who writes the setlist, who deletes songs, private rehearsals.
- S9: the owner approves before/after sketches before any screen or text changes (rule of 25/12/2026).

## Tasks
- T1 (S1-S4, S6, S7) RED tests `tests/integration/roles-siete-puntos.test.ts` — inline — in progress
- T2 (S1-S4, S6, S7) migration — inline — pending
- T3 `rls-reviewer` over the migration (high risk: permissions) — delegated — pending
- T4 (S9) before/after sketches, owner's OK — pending
- T5 (S1, S2, S5, S6) screens — inline — pending
- T6 role walk, docs (DECISIONS, DESIGN-PANTALLAS, STATUS, PENDIENTES), `npm run verify` — pending

## Log
- L1 (30/12/2026) «Avanzá con los siete», answering «¿Avanzo con los siete como los recomiendo, o querés sacar o cambiar alguno?».
- L2 Compatibility: Coordinación keeps scope `shared` plus a new `preparation` field, and Transmisión gets the existing `multimedia` scope, so the published app keeps working between the migration and the deploy.
