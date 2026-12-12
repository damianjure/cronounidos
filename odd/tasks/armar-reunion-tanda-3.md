# Armar la reunión · tanda 3
Branch claude/loving-noyce-50df3b (from 532e768), single PR. Tests: vitest.

## Specs
Approved copy and decisions: docs/wireframes/tanda-3-armar/README.md (quoted strings are binding).
- S1 Personas, draft only (never published): «Se cargaron {N} personas que podían este día.» + «Deshacer»; after: «Se quitaron las {N} personas». Undone people are not auto-loaded again for that date. Planner sees all, Responsable only their team.
- S2 «Duplicar reunión» only in the menu, opens a sheet: «Fecha de la nueva» (+7 days), «Título» (no «(copia)»), fold «Qué se copia», «Las personas quedan por confirmar, salvo quien ya dijo que puede ese día.», «Duplicar».
- S3 Publishing a new date: «¿Publicar la fecha nueva?», «Pasa del {día} al {día}. Quienes confirmaron tienen que confirmar de nuevo.» + recipients and unassigned.
- S4 Notice: «Cambió la fecha de {reunión}»; if still waiting: «Confirmá de nuevo.»

## Tasks
- T1 S3 S4 inline: done, commits ab2922a, 961c1d5
- T2 S2 inline: done, commits ab2922a, 961c1d5
- T3 S1 inline (migration, high risk: permissions, assignments): done, commits ab2922a, 961c1d5

## Log
L2 (12/12/2026) «Sí, como excepción»: «Deshacer» may delete history rows of auto-loaded assignments in never-published drafts.
L1 (12/12/2026) «Dale, ya está el todo libre.» (build batch 3 after PR #420 merged). Design approved the same day.
