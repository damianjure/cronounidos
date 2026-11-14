# «Primeros pasos» para quien no es administrador
Rama `claude/primeros-pasos-no-admin-fe8c76`. Sin push/PR/merge. Entrega: commits chicos. Runner: vitest (`npm test`, `npm run test:rls`).

## Specs
- S1 — «Una tarjeta «Primeros pasos» personal para cualquier cuenta aprobada que no sea administradora, con pasos propios y cortos según su situación real (vincular la cuenta con su persona si falta; completar nombre/disponibilidad; ver y responder sus confirmaciones pendientes; para Responsables, invitar a su equipo desde «Equipo del área»)».
- S2 — «que se marque sola al cumplirse cada paso y desaparezca cuando todos estén hechos o la persona la descarte».
- S3 — «No debe mostrar datos de otras personas ni conteos globales a quien no es admin.»
- S4 — «Los administradores siguen viendo lo que ven hoy, sin cambios.»
- S5 — «evitá migración si podés resolverlo con datos que ya existen»; descarte «almacenamiento mínimo y reversible».
- S6 — Textos en español rioplatense (voseo).

## Suposiciones (marcadas)
- A1 (producto): pasos = vincular cuenta (`ensure_my_person.linked`), responder asignaciones pendientes (las de Inicio), responder consultas de disponibilidad pendientes, y para Responsable invitar al equipo (hecho si el área tiene más de un miembro, `list_area_team`). «Completar nombre» ya lo fuerza `/completar-perfil` antes de Inicio: no es paso.
- A2 (técnica, REEMPLAZADA 14/11/2026 por decisión del propietario, ver L2): el descarte iba en una cookie por dispositivo; ahora va por cuenta en `public.first_steps_dismissals` (migración `20261130090000`, sin aplicar a producción).
- A3: un dato no leído omite el paso (nunca se muestra por una suposición).

## Tasks
- T1 (S1,S2,S3,S6) `personalSteps` puro + pruebas — inline
- T2 (S1-S5) cableado en Inicio + descarte + pruebas por rol — inline
- T2b (S5, L2) descarte por cuenta: migración + RLS + pruebas de integración — inline
- T3 docs (STATUS, PENDIENTES, DECISIONS)

## Log
L1 (13/11/2026): «Tarea: «Primeros pasos» para quien no es administrador. Hoy `src/app/(interno)/inicio/page.tsx` muestra «Primeros pasos» solo a quien tiene `onboarding_counts` (administradores)… Diseño por defecto (suposición: marcala como tal en el documento ODD)…»

L2 (14/11/2026): «el descarte de «Primeros pasos» va POR CUENTA (no por cookie)… Migración aditiva nueva con prefijo `20261130090000`… cada cuenta solo lee/escribe lo suyo, sin acceso anon.»
