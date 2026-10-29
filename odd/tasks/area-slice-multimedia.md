# Slice vertical Multimedia · U2 + U3 + U4 + preparación de área

Objective: validar el modelo de áreas con UNA área (Multimedia) antes de repetirlo en Música, Sonido y Stream. Genérico por `team_id`: sumar un área no exige cambios de esquema.
Branch: `claude/area-slice-multimedia-ba6759` · Delivery: PR apilado con base `claude/u1-area-roles-779de7` (PR #21, ya fusionado en `main`; rama rebasada sobre `main` el 29/10/2026). Sin merge, deploy ni migraciones remotas (Supabase compartido con Production). Runners: `npm test`, `npm run test:rls` (PGlite), `npm run lint`, `npm run typecheck`, `npm run build`.

## Specs

- S1 (A01) — «Menú distinto para cada rol»; móvil: barra inferior + «Más»; escritorio: opciones autorizadas directamente, sin «Más». «Si alguien tiene varios roles, suma pestañas.» «Producción ve Personas en solo lectura.»
- S2 (U4) — «una indicación general de Producción y una por área, de hasta 140 caracteres, con quién la editó. Cada área ve la general y la suya; Admin y Producción ven todas.» «Requiere migrar los datos del campo actual sin perderlos.»
- S3 (U4/4.3) — Plantilla: «Copiarlas» o «Empezar vacías».
- S4 (A19–A21) — Tareas por reunión: título, nota opcional, Necesaria/Opcional (A20: sin fecha límite propia), varias personas asignadas y UNA responsable de cierre.
- S5 (A19, A23, A26) — Responsable del área agrega/quita/asigna tareas; Colabora ve todas las del área y «solo pueden marcar listas aquellas que tienen asignadas» (como responsable de cierre); Producción solo ve; Admin todo (A16).
- S6 (A35) — Producción marca «Listo · Producción» las tareas cuya responsable no tiene cuenta.
- S7 (A04, A10, A17, A26) — Estado de área Pendiente / Lista / No interviene, separado de la cobertura. Lista cuando todas las Necesarias están hechas; Responsable/Admin lo fijan; Producción solo lee.
- S8 (A22, A24) — Editar descripción, material o personas de una tarea Lista la reinicia a Pendiente y avisa a las asignadas; asignar/quitar avisa (campana en la app).
- S9 (A18, A36) — Plantilla copia las tareas vacías (sin asignadas, sin hecho); quitar una tarea de la reunión no cambia la plantilla. Aparece trabajo Necesario en un área No interviene → Pendiente.
- S10 (A27) — «Una tarea asignada da acceso a la información de esa área en esa reunión»; pertenecer al área no abre todas las reuniones.
- S11 (U3) — «El responsable suma, cambia (Colabora o Solo ve) y quita personas con cuenta de su área. No nombra responsables ni da cuentas.»
- S12 — Pantallas Multimedia: Responsable «Mi área» (tareas + estado), vista Colabora, Producción Inicio con estado de área separado de la cobertura.
- S13 — RLS: aislamiento entre organizaciones, `anon` nada, contrato SECURITY DEFINER (search_path vacío, guarda, sin ejecución pública), migraciones aditivas.

## Decisiones técnicas (asumidas, ver DECISIONS.md)

- Área = fila de `teams` (Multimedia). Tarea ligada a `(meeting_id, team_id)`. Asignadas = `people` (con o sin cuenta); responsable de cierre = una de las asignadas.
- Indicaciones fuera de las revisiones: `block_indications` por `(meeting_id, block_client_key, team_id|null=general)`. `meeting_blocks.live_note` sigue siendo la fuente del editor y de la consola del vivo (sin cambio de formato); un trigger la refleja como indicación general con quién la guardó, y la migración rellena las existentes (sin perder datos).
- Fuera de alcance: invalidación del área por cambio de canción/letra/material (A11/A37–A39) y compartir repertorio; solo se reinicia por edición de tarea y por trabajo nuevo Necesario en No interviene. Las indicaciones por área de la plantilla se leen de `definition_json.blocks[i].areaIndications` (sin pantalla para crearlas).

## Tasks

| ID | Specs | Route | Status | Commit |
|---|---|---|---|---|
| T1 | S4–S10, S13 (tareas, estado, avisos, plantilla: SQL + RLS RED→GREEN) | inline | done | 598c0d2 |
| T2 | S2, S3, S13 (indicaciones: SQL + RLS RED→GREEN) | inline | done | 36bcaf8 |
| T3 | S11 (equipo del área: SQL + RLS RED→GREEN) | inline | done | db1d4f3 |
| T4 | S7 (derivación de estado, helper TS + unit) | inline | done | see git log |
| T5 | S1 (menú por rol, helper + shell) | inline | done | f13f1d3 |
| T6 | S2, S3, S4–S12 (acciones y pantallas) | inline | done | see git log |
| T7 | docs STATUS/DATABASE/DECISIONS, checks, PR | inline | done | see git log |

Route evidence: cadena dependiente SQL → helpers → UI → docs; sin unidades paralelas ni writer delegado. T1–T3 son riesgo alto (ítems 1–2: migración de datos guardados y permisos): commit propio cada una.

## Log

- L1 (28/10/2026) — Pedido original: construir el paso 4 de la hoja de ruta, un slice vertical completo para Multimedia sobre U1: U2 menú por rol, U4 indicaciones, preparación del área (tareas + estado), U3 equipo del área, pantallas Responsable «Mi área», vista Colabora, Producción Inicio. PR apilado sobre PR #21; sin merge/deploy/migración remota; tests RED primero.
- L2 — Orden real: tareas/estado (T1) y indicaciones (T2) se intercambiaron respecto del plan porque las indicaciones dependen de los ayudantes de acceso por tarea. RED observado: `area-preparation` 21/24 en rojo sin migración; luego verde. `block-indications` y `area-team` en rojo sin sus migraciones (14 omitidas por fallo del `beforeAll`, 9 fallos) y verdes después. Las pruebas detectaron un defecto real (un `NULL` en `if not can_manage_area` saltaba la guarda): se corrigió con `coalesce`.
- L3 — `nav`, `area-prep` y los avisos de tarea se escribieron junto con su prueba; no se observó un RED separado para esas unidades. No se pudo correr Playwright (sin navegadores instalados) ni abrir las pantallas en un navegador.
- L4 — Risk: ítems 1–2 (indicación guardada que se refleja en otra tabla; permisos/RLS). Verificación independiente: suite RLS completa (292) + pruebas adversariales dentro de cada unidad; no se lanzó un verificador aparte.
- L5 (29/10/2026) — QA: `private.recompute_area_state` ya no promueve a Lista un área con `review_pending` (reinicio A11) y `set_area_task_done` exige un responsable designado para que Producción cierre (A35). Migraciones `20261030120100` y `20261030120300`, apiladas después de las del paso 5. Rama rebasada sobre `main` (`d756c11`).
