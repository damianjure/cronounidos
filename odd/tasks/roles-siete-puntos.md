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
- T1 (S1-S4, S6, S7) RED tests — inline — done, e1f6cd0
- T2 (S1-S4, S6, S7) migration `20270218141700` — inline — done, e1f6cd0 and 984a702
- T3 permission review, twice — delegated (high risk: permissions) — done; findings closed in 984a702
- T4 (S9) before/after sketches — done; owner: «Sí, construilas»
- T5 (S1, S2, S3, S5, S6, S7) screens — inline — done, 195af39 and the closing commit
- T6 role walk, docs, `npm run verify`, PR — inline — in progress

## Log
- L1 (30/12/2026) «Avanzá con los siete», answering «¿Avanzo con los siete como los recomiendo, o querés sacar o cambiar alguno?».
- L2 Compatibility: Coordinación keeps scope `shared` plus a new `preparation` field, and Transmisión gets the existing `multimedia` scope, so the published app keeps working between the migration and the deploy.
- L3 (30/12/2026) «Sí, construilas», after seeing the sketches.
- L4 First review: two medium findings and minor ones, fixed before the first commit. Second review (`led_draft` added): material of a private rehearsal reachable by a coordination member with a post there, and names in parts beyond the published programme; both fixed, plus four minor ones. RED observed with the previous migration for each.
- L5 Role walk on the local copy with eight accounts at 360 px, light and dark: matches the sketches after adding «Armado» to the draft. No overflow, no page errors.
- L6 Left as they were, in PENDIENTES: `get_draft_snapshot` by API, and a coordination member removing a message with its hidden preacher.
- L7 Not verified: real accounts, a real phone, two connections racing on `set_message_preacher`.
- L8 Permission recheck of 984a702 and the merge: both medium findings closed, no new access, nothing blocking. A hidden preacher's activity counts as missing in «Armado», so it gives nothing away.
- L9 Native review (risk and reliability lenses, granted by the owner): approved and acknowledged on 5921df1. Its warning R3-001 was real: Transmisión plus Coordinación lost the key. Fixed with a RED test. R3-002 got a database test; R3-003 has a single caller, which already handles it.
