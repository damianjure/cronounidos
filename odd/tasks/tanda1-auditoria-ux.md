# Tanda 1 de la auditoría UX (14/12/2026)

Branch `claude/tanda1-auditoria-134e6f` from `origin/main` (bcf2d0f) · one PR, not merged · tests: Vitest.

## Specs
- S1 Before asking: a selected date's meeting with no post of the asked function shows «El 20/12 no tiene puesto de Guitarra. Quien pueda queda sin puesto hasta que Coordinación lo cree.»; with posts but all taken, «El 20/12 no queda puesto libre de Guitarra. Quien pueda queda sin puesto.» (owner, 14/12).
- S2 Result row: «Falta el puesto. Lo crea Coordinación.» under «Disponible · sin puesto»; «Asignar» only with a free post of the function, else «Agregar puesto» (to the meeting's Personas) only for who can configure posts; «Se consultó como X»; «Con puesto».
- S3 Meeting Personas, own team without posts: «Música · Sin puestos en esta reunión. Los carga Coordinación.»
- S4 Member's «Ya enviadas», «can» and no post: «Disponible · todavía sin puesto».
- S5 «Te toca» in the editor only, when the draft moves the time: «Hora publicada. En el borrador pasa a las 10:30.»
- S6 «No hay reuniones por venir con este equipo.»
- S7 Setlist locked: live «Bloqueado: el vivo ya empezó»; finished «Bloqueado: la reunión terminó.»; cancelled «Bloqueado: la reunión se canceló.»; same reason in the «vivo» error when the state is known.
- S8 With a consultation sent: per-date results first, both forms in one closed fold «Consultar otra fecha», «Se ofrecieron · N» folded. With none: as today.

## Tasks
- T1 S1, S2, S8 (and S4) · inline · done · 0dd698b (RED 8 failing, GREEN 245/245 focused)
- T2 S3 · inline · done · 9c0a2b6
- T3 S6 · inline · done · 9c0a2b6
- T4 S5 · inline · done · 9c0a2b6
- T5 S7 · inline · done · 9c0a2b6
- T6 DESIGN, STATUS, PENDIENTES, measurements, PR · inline · done · c5109d7 + follow-up commit; checked at 360 px light and dark

## Log
- L1 Brief: «Build "tanda 1" of the UX audit fixes, all approved by the owner on 14/12/2026, and finish with an open PR that you do NOT merge.»
- L2 14/12: owner turned the watchdog on; full posts use a separate text.
- L3 No migration: `list_my_availability_requests` already hides dates with a post (20270208100200); posts are read with `get_meeting_staffing` and `coverage_matrix`.
