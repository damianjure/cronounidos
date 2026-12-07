# T6 · Retiro de Puestos y Confirmaciones (06/12/2026)

- Redirecciones en `next.config.ts`; probadas con navegador: `/cronograma/M/puestos?ok=1#puesto-x` → `/personas?ok=1#puesto-x`; `/confirmaciones?meeting=M&ok=nota` → `/respuestas?meeting=M&ok=nota&tab=confirmar`.
- 12 roles × 5 URLs, base (5b9557d) contra nuevo: `/puestos` nuevo == `/personas` base; `/personas` igual en los 12; `/confirmaciones` termina en Respuestas en los 12; sin errores 5xx ni de JS.
- Hallazgo y corrección: una primera versión mandaba `/confirmaciones?meeting=` a Personas; para imus, iprog, suplente y pastormus eso dejaba sin sus botones de responder (en la base iban a Respuestas). Se cambió a Respuestas y el «Cambiar» de la bandeja apunta a Respuestas.
- Ancla `#puesto-ID` a un puesto dentro de un equipo plegado: visible tras ir (11 de 13 estaban en pliegues cerrados) en Chrome; otros navegadores no se probaron.
- Acciones reales desde Personas (Admin): confirmar fila abierta y cerrada, nota, «Todos»; base restaurada (5 confirmadas).
- Lint 0 errores, typecheck OK, build OK, 5563 tests. Specs e2e/carga actualizados, no corridos.
