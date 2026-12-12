# Assign people with fewer taps (stage 3)

Branch claude/silly-thompson-585c4a. Delivery: local commits only, no push. Tests: vitest.
Specs: the owner-approved mockup and README in docs/wireframes/asignar-2-toques/.

## Specs
- S1 Vacant position row is the «+ Asignar» button; occupied keeps «Reemplazar».
- S2 Person list in groups «Pueden», «Sin respuesta», «No pueden»; tap a person, then «Asignar a {nombre}» (3 taps). No checkbox, no dropdown, note stays on the position.
- S3 Reason only for someone with an absence that day; «Asignar igual».
- S4 Nobody asked yet: no groups, «Todavía no se preguntó quién puede» + «Preguntar quién puede».
- S5 Coordination: «Pedirle que pregunte» / «Pedirle que complete» through Pedidos.
- S6 Team with a Responsable: coordination sees it is an exception.
- S7 «Última vez» from data readable today.
- Held for the owner (new database permission): notice to the Responsable on exceptional assignment; «Ocupada» across other teams.

## Tasks
- [ ] T1 S2-S4 list model (inline)
- [ ] T2 S1-S4 picker and position row (inline)
- [ ] T3 S5-S7 board data and ask action (inline)
- [ ] T4 DESIGN.md, spacing at 360 px, verification (inline)

## Log
L1 (peer session, quoting the owner): "ya con el boceto podes construirlo?"
