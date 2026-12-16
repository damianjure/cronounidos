# Crono Unidos V2 — plan de las etapas 12 a 21

**Fecha:** 12/11/2026. **Estado:** plan para revisión del propietario. No autoriza por sí mismo cambios de código, migraciones, despliegues ni commits.

Continúa la numeración de [V2-PLAN-ETAPA-1](V2-PLAN-ETAPA-1.md) (etapas 1 a 11) con el orden confirmado en [PENDIENTES](PENDIENTES.md) §6. Cada etapa se puede abrir y arrancar leyendo solo su sección, más las reglas comunes de la §0.

**Cómo se armó:** lectura completa de `docs/PENDIENTES.md`, [Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/UX-Y-PLAN-V2-2026-11-12.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/UX-Y-PLAN-V2-2026-11-12.md), `docs/V2-PLAN-ETAPA-1.md`, `AGENTS.md`, `CLAUDE.md`, `docs/STATUS.md` (arriba y etapas), `docs/DECISIONS.md` (V2) y de los tramos del acta [VERSION-2-ENTREGA-FINAL](archivo/VERSION-2-ENTREGA-FINAL.md) que cita cada etapa. Las rutas se verificaron con `ls`/`grep`/lectura sobre la rama `fix/vinculo-cuenta-persona` (`68ee882`). No se ejecutó la aplicación, ni pruebas, ni se consultó ninguna base. «Existe» significa que el archivo o la línea está en el repositorio, no que funcione en producción.

**Convenciones:** «existe, se modifica» / «se crea» / «a confirmar» (no verificado: no inventar). Las líneas del acta van como «acta Lnnn». Los requisitos citan textual entre comillas latinas; lo que no es cita va sin comillas.

**Decisiones del 12/11/2026:** el propietario respondió P1 a P20 (§16, ahora «Decisiones tomadas»; detalle en [PENDIENTES](PENDIENTES.md) §7). Quedan reflejadas en cada etapa, en la matriz (§13), en la lista de archivos (§14) y en los cambios a otros documentos (§15). Lo que no se pudo resolver leyendo las respuestas está en PENDIENTES §7, «Para aclarar».

---

## 0. Reglas comunes a todas las etapas

1. **Antes de tocar nada:** leer `AGENTS.md`, `CLAUDE.md`, la sección de la etapa en este plan y, solo si hace falta el detalle de una regla, el tramo del acta citado. Si el acta contradice al plan o a una decisión de PENDIENTES §0/§6, vale la decisión.
2. **ODD:** cada etapa crea `odd/tasks/<etapa>.md` antes del primer cambio (cabecera de 2–3 líneas, `## Specs` con los S# de esta sección copiados textual, `## Tasks` con ruta y commit, `## Log` con el pedido original). Rama propia desde `main`; un commit por tarea (Conventional Commits). Push, PR y fusión los decide el propietario.
3. **Prueba primero:** cada regla arranca con una prueba que falla, por la interfaz pública (RPC, acción de servidor o pantalla). Por cada función existente que se toca, una prueba de que lo anterior sigue igual. Pruebas de base sobre PGlite (`tests/integration/*.test.ts`, `npm run test:rls`); carreras reales con `npm run test:concurrency` (`tests/concurrency/real-postgres.test.ts`, existe); E2E con `npm run test:e2e:auth:local` (`tests/e2e-auth/*.spec.ts`).
4. **Migraciones:** solo aditivas y nuevas en `supabase/migrations/`; nunca editar una versionada (lo bloquea `.claude/hooks/protect-files.mjs`). Varias funciones están parcheadas: antes de redefinir una, leer la definición efectiva con `pg_get_functiondef` tras reproducir todas las migraciones (así se hizo en `odd/tasks/v2-e1-defectos-v1.md` L6). La última versionada es `20261119130000_ensure_my_person.sql`; la lleva otra sesión y **E12 la usa, no la reescribe**.
5. **Seguridad:** toda migración y todo acceso a datos nuevo pasa por el agente `rls-reviewer` antes de darlo por hecho. Las tareas que nombran un ítem de riesgo alto llevan además verificación independiente.
6. **Ítems de riesgo alto** (lista ODD de `CLAUDE.md` global): (1) datos o efectos irreversibles; (2) seguridad: autenticación, permisos, guardas; (3) contratos que otros consumen; (4) concurrencia; (5) entrega o entorno; (6) sin prueba que detecte la regresión.
7. **Colores** solo en `src/app/tokens.css` (`tests/design-tokens.test.ts`). **Datos de prueba** ficticios. No tocar los Supabase de caja-chica ni docu-media-us. Nada se aplica a una base remota sin «sí» del propietario.
8. **Cierre de etapa:** `npm run verify`; E2E en móvil y escritorio si hubo interfaz; `docs/STATUS.md`, `docs/DECISIONS.md` y `docs/PENDIENTES.md` al día (ver §14); informe con «Riesgo: …».

### 0.1 Timestamps de migración reservados por etapa

Para que dos sesiones en paralelo no choquen, cada etapa usa su propio día. Las etapas sin migraciones no reservan.

| Etapa | Prefijo reservado | Nota |
| --- | --- | --- |
| E12 | `20261120…` | |
| E13, E14 | — | Sin migraciones. Si apareciera una, usar `20261120150000` en adelante y avisar a E12. |
| E15 | `20261121…` | Corre en paralelo con E16. |
| E16 | `20261122…` | Corre en paralelo con E15. |
| E17 | `20261123…` | |
| E18 | `20261124…` | |
| E19 | `20261125…` | |
| E20 | `20261126…` | Puede correr en paralelo con E19. |
| E21 | `20261127…` | |

**Cuidado al fusionar:** si E16 se fusiona y aplica antes que E15, las migraciones de E15 quedan con timestamp anterior a otras ya aplicadas y `supabase db push` las rechaza sin `--include-all`. Fusionar en orden de timestamp o renumerar antes de fusionar (así se resolvió en `odd/tasks/v2-e10-relevo-vivo.md` L3).

### 0.2 Resumen

| Etapa | Rama propuesta | Documento ODD (se crea) | Tareas | Riesgo | Depende de | En paralelo con |
| --- | --- | --- | :-: | --- | --- | --- |
| E12 · Usable en producción | `fix/v2-e12-usable-produccion` | `odd/tasks/v2-e12-usable-produccion.md` | 10 | Alto en T4; medio en pantallas | Fusión de `fix/vinculo-cuenta-persona` | E13 (con reparto de archivos, §2) |
| E13 · Defectos y pulido | `fix/v2-e13-defectos-pulido` | `odd/tasks/v2-e13-defectos-pulido.md` | 12 | Bajo | Nada | E12, E14 |
| E14 · Recorridos con datos de prueba | `chore/v2-e14-recorridos` | `odd/tasks/v2-e14-recorridos.md` | 9 | Bajo (solo mira) | Datos de prueba (otra sesión) y E12 | E13 |
| E15 · Vivo completo | `feat/v2-e15-vivo-completo` | `odd/tasks/v2-e15-vivo-completo.md` | 12 | Alto | E10 (hecha); E13 T3/T8 fusionadas | E16 |
| E16 · Invitaciones: modelo mixto | `feat/v2-e16-invitaciones-mixtas` | `odd/tasks/v2-e16-invitaciones-mixtas.md` | 10 | Alto | E12 | E15 |
| E17 · Cuentas y equipos | `feat/v2-e17-cuentas-equipos` | `odd/tasks/v2-e17-cuentas-equipos.md` | 12 | Alto | E16 | — |
| E18 · Tareas y asignación | `feat/v2-e18-tareas-asignacion` | `odd/tasks/v2-e18-tareas-asignacion.md` | 15 (crece por P10) | Medio a alto | E17 (y E15 para el reemplazo en vivo) | — |
| E19 · Editor, plantillas y series | `feat/v2-e19-editor-plantillas-series` | `odd/tasks/v2-e19-editor-plantillas-series.md` | 11 (T8 reducida por P13) | Medio | E18 | E20 |
| E20 · Feedback y repertorio | `feat/v2-e20-feedback-repertorio` | `odd/tasks/v2-e20-feedback-repertorio.md` | 10 | Medio (alto en privacidad) | E15 | E19 |
| E21 · Historial, retención y cierre | `feat/v2-e21-historial-cierre` | `odd/tasks/v2-e21-historial-cierre.md` | 6 (T3 retirada por P16) | Medio | Todas | — |

```text
fix/vinculo-cuenta-persona ──► E12 ──► E16 ──► E17 ──► E18 ──► E19 ──► E21
                               E13 (en paralelo con E12; antes de E15)       ▲
                               E14 (cuando haya datos de prueba y E12)       │
                     E13 T3/T8 ──► E15 ──► E20 (en paralelo con E19) ────────┘
```

---

## 1. Correcciones al informe encontradas al verificar rutas

Afectan el contenido de las etapas; se tuvieron en cuenta abajo.

| # | El informe o PENDIENTES dice | Lo que muestra el repositorio | Consecuencia |
| :-: | --- | --- | --- |
| 1 | «"Nueva persona" solo en `cronograma/[id]/puestos/page.tsx:310`» (Parte C, ítem 1) | Ahí es la etiqueta del selector «Proponer reemplazo». El nombre provisorio está en `redeem_member_link`: `20261114100000_enlace_integrantes.sql:123`, `20261114120000_invitaciones_endurecimiento.sql:97` y la definición efectiva más reciente `20261114130000_enlace_integrantes_programa.sql:22` (texto en `:55`). | E12 T4 redefine `redeem_member_link`, no la pantalla de Puestos. |
| 2 | D3 cita «acta L1562» para «Falta cerrar la reunión» | El acta L1562 trata del formulario de **tareas** (`TaskForm` permite elegir quién «cierra» sin tildarlo como asignado). El título del vivo viene de `STATUS.md:171` (revisión del 06/11). | Son dos defectos: el del vivo va a E13 T3; el de tareas (`src/components/area/task-form.tsx:78-91` frente a `src/lib/area-prep.ts:155`) va a E13 T12. |
| 3 | «`.button` sin variante» pendiente (PENDIENTES §2) | Solo quedan `cobertura/page.tsx:97` y `cobertura/personas/page.tsx:56`, que son la excepción aceptada (`DECISIONS.md:611`); hay guardia `tests/button-variants.test.ts`. | E13 T11 solo comprueba y tacha. |
| 4 | «Inicio: "Nada pendiente · No hay más reuniones próximas" se contradice» | `src/app/(interno)/inicio/page.tsx:657-663` ya distingue `pendingAreas > 0`. | E13 T11 comprueba con prueba y tacha. |
| 5 | «`/calendario`: "Hoy" con `aria-label` que no coincide» | `src/components/calendar/calendar-month.tsx:74` tiene `aria-label="Hoy, mes actual"`, que contiene el texto visible. | E13 T11 comprueba y tacha. |
| 6 | «Texto de cierre del vivo dice que las pendientes quedarán sin ejecutar aunque no queden» | La rama `allDone` (`live-console.tsx:1207-1215`) ya no lo dice; la frase solo aparece con `!allDone` (`:1177-1186`). | E13 T11 comprueba y tacha. |
| 7 | «`DECISIONS.md`: no encontré la entrada del 11/11 sobre Google OAuth» (PENDIENTES §5) | Está en `DECISIONS.md:640-642`. | Tachar sin trabajo. |
| 8 | «Brecha de despliegue: la app vieja contra la base nueva» (PENDIENTES §4) | `STATUS.md:31`: «La brecha Vercel/base queda cerrada» (12/11). | E14 T8 solo lo confirma. |
| 9 | «falta registrar quién cerró» (Parte C, ítem 11) | `private.meeting_live_events` guarda `actor_user_id` por comando, incluido `close` (`20261016185534_sprint4_live_operations.sql:20-23`). Falta mostrarlo y la marca «terminó por el cierre». | E15 T2 expone lo guardado en vez de crear otro registro. |
| 10 | D5 incluye «Letra copiada» | No existe acción para copiar la letra (no hay `clipboard` en canciones ni repertorio; solo en `team-invitations.tsx:165`). | El aviso va con la acción nueva en E20 T9. |
| 11 | D4: «confirmar en qué pantallas se elige» | El selector del caso del acta (L2305) es «Ceder a…» del vivo: `live-console.tsx:1134-1140` muestra solo `c.name`, que viene de la RPC `live_control_candidates` (`20261029090300_live_control_handover.sql`, `20261103091400_live_lead_roles.sql`). | Distinguirlos exige cambiar la RPC (migración): va a E15 T9. E13 T4 cubre Administración, donde el correo ya se lee (`administracion/page.tsx:79,121`). |
| 12 | «No hay pantalla para crear tipos de reunión» | Confirmado: `/cronograma/catalogos` crea tipos de **actividad** (`catalogos/page.tsx:105`); ningún archivo de `src/` escribe `meeting_types` (solo se lee en `src/lib/editor/server.ts:91` y `src/lib/share-program/server.ts:139`). | Pantalla nueva en E19 T9; E13 T6 solo evita la opción única muda. |

---

## 2. Reparto de archivos entre etapas que pueden correr juntas

| Archivo | Lo toca | Regla |
| --- | --- | --- |
| `src/app/(interno)/disponibilidad/page.tsx` | E12 T1 (vínculo, `:75-170`) y E13 T1 (`:222`) | E12 T1 primero; E13 T1 rebasa. |
| `src/components/live/live-console.tsx` | E13 T3, T8 y E15 casi entero | E13 T3 y T8 se fusionan antes de cortar la rama de E15; si E15 empieza antes, esas dos tareas pasan a E15. |
| `src/components/editor/meeting-editor.tsx` | E12 T6 (botón Publicar `:795-806`, `:840-852`), E13 T5 (avisos), E15 T7, E19 | Una etapa por vez; E19 corta rama después de E15. |
| `src/app/(interno)/administracion/page.tsx` | E12 T3 y T5, E13 T4 y T10, E17 | E12 primero. |
| `src/components/team-invitations.tsx`, `src/components/program-invitations.tsx`, `src/app/unirse/*` | E12 T3/T4, E16 | E16 después de E12 (ya es dependencia). |
| `supabase/migrations/` | E15 y E16 en paralelo | Días distintos (§0.1); ninguna redefine la misma función. E15 no toca invitaciones; E16 no toca el vivo. |
| `tests/integration/live-relay.test.ts` | E15 | Solo E15. |

---

## 3. E12 — Usable en producción

**Resultado:** una cuenta nueva puede usar la app: tiene su persona del directorio, nadie queda en un callejón sin salida, hay una sola forma de invitar y los textos dicen lo que pasa.

**Precondición (no es tarea de E12):** «Aplicar a producción la migración `20261119130000_ensure_my_person` y comprobar el vínculo entre cuenta y persona. […] Antes, revisión de `rls-reviewer`.» (PENDIENTES L29). La lleva la sesión de `fix/vinculo-cuenta-persona`, con el «sí» del propietario. E12 corta su rama de `main` **después** de fusionar esa rama, porque ya llama a `ensure_my_person` (`disponibilidad/page.tsx:83`, `inicio/page.tsx:56`).

**Entra:** PENDIENTES §1 completa salvo los datos reales del directorio; el vínculo por escrito (PENDIENTES §3 «Vínculo cuenta↔persona»).

**No entra:** cargar datos reales en el directorio de producción (P7, decidido: lo cargan el propietario o Administración, por Personas, después de E12; no es tarea de código); cambiar el modelo de invitación (E16); renombrar «Mi…» (E13).

### Requisitos

- **S1** «"Tu persona en el directorio" sin callejón. Si la lista está vacía, ofrecer crearla, no obligar a elegir.» (PENDIENTES L30; Parte A, Sev. 4)
- **S2** «"Alta o invitación" crea la persona o la busca antes de crear una nueva, en vez de dejar una cuenta sin persona. Quitar el nombre provisorio "Nueva persona".» (PENDIENTES L31; Parte A, Sev. 4)
- **S3** «Personas con 0 personas: no culpar a un permiso; ofrecer "Agregar persona".» (PENDIENTES L32)
- **S4** «Una sola vía para invitar (hoy "Invitar con acceso" en Personas y "Alta o invitación" en Administración).» (PENDIENTES L33)
- **S5** «Textos de aprobación que se contradicen: unificar lo que dicen Administración, ingreso y alta sobre si "un líder aprueba" o la invitación entra directo; quitar el aviso repetido en la pantalla de alta.» (PENDIENTES L34)
- **S6** «Confirmación de publicar: decir que la reunión aparece en la agenda pública; mostrar pendientes y destinatarios (pedido de la etapa 7, S3); explicar "No se avisará a nadie" cuando las personas asignadas no tienen cuenta. En el editor, "Publicar" hoy es el botón principal grande: revisar su jerarquía.» (PENDIENTES L35)
- **S7** «Puestos: "0 de 0 puestos requeridos confirmados" convive con responsables "Pendiente" en las actividades; que cobertura y asignaciones se lean como una sola cosa.» (PENDIENTES L36)
- **S8** «Mi área abre "Multimedia" sin explicar por qué ni dejar cambiar de área.» (PENDIENTES L37)
- **S9** «Confirmaciones promete "la vas a ver acá" a quien no tiene persona vinculada.» (PENDIENTES L38)
- **S10** «"Primeros pasos" debe incluir vincular la cuenta.» (PENDIENTES L39)
- **S11** «Vínculo cuenta↔persona: definirlo por escrito en el acta y en el plan (hoy ninguno lo hace) y dejarlo en `DECISIONS.md`.» (PENDIENTES L73), con lo que pide el informe B.5: «qué crea la persona, cómo se busca un duplicado, qué pasa con el nombre provisorio».

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | Si `ensure_my_person` no vincula (`reason` `ambiguous`, `suggestion`, `no_profile`, `not_approved` o error) y el directorio está vacío, no mostrar el `<select required>` vacío: Administración ve «Crear mi persona» (acción nueva que reintenta `ensure_my_person` y explica el motivo si falla); el resto ve el pedido de vínculo que ya existe (`:165-175`). | inline | `tests/availability-page.test.ts`: con `ensure_my_person` → `{linked:false,reason:'ambiguous'}` y directorio vacío, la página no renderiza «Elegí una persona» y sí «Crear mi persona». |
| T2 | S3 | En Personas vacía, el texto depende de la causa: directorio vacío → «Todavía no hay personas cargadas» y «Agregar persona» (si puede crear); sin permiso → el texto actual. | inline | Prueba de componente: `DirectoryView` con `people=[]` y permiso de crear no muestra «Tu cuenta no puede ver personas de otros equipos» (`directory-view.tsx:427`). |
| T3 | S2, S4 | Una sola vía: el alta de Administración pasa a ser el flujo de Personas (crear persona → invitar con acceso). Antes de crear, buscar coincidencias por correo y por nombre y ofrecer «Usar esta persona». En Administración, «Alta o invitación» (`administracion/page.tsx:251-258`) se reemplaza por un enlace a ese flujo. Retirar `provisionUser`/`provisionAccountInline` solo si una prueba demuestra que no quedan usos (`STATUS.md:352`). Decidido (P5): la única vía es Personas («Agregar persona» → «Invitar con acceso»); el panel «Invitar al equipo» del Responsable reutiliza el mismo componente acotado a su equipo; Administración enlaza a Personas. | inline | `tests/person-create-panel.test.ts`: con una persona de igual correo, el panel ofrece usarla y no llama a `createPerson`; `tests/provision-form.test.ts`: Administración ya no renderiza `ProvisionAccountForm`. |
| T4 | S2 | Migración nueva que redefine `public.redeem_member_link` (efectiva en `20261114130000_enlace_integrantes_programa.sql:22`): (a) si el directorio tiene una persona con el correo verificado de la cuenta (misma regla que `my_person_suggestion`), la vincula en vez de crear otra; (b) nunca usa `'Nueva persona'`: sin nombre en el perfil devuelve `needs_name` y `/unirse` manda a «Completá tus datos» y vuelve. Decidido (P6): se pide el nombre antes de canjear. | inline · `rls-reviewer` · verificación independiente | `tests/integration/v2-invitaciones.test.ts`: canje sin nombre no crea persona «Nueva persona» y devuelve `needs_name`; canje con persona existente por correo verificado no duplica; el canje de hoy (con nombre, sin coincidencia) sigue igual. `tests/unirse-actions.test.ts`: `needs_name` redirige. |
| T5 | S5 | Unificar textos: el ingreso y el alta dicen «Si te invitaron, entrás directo. Si no, Administración revisa tu cuenta» (texto final a validar); quitar el repetido de la pantalla de alta; el texto de Administración (`access-forms.tsx:20`) dice lo mismo. | inline | `tests/auth-form.test.ts`: «un líder aprueba» no aparece y el aviso sale una sola vez en `/registro`; `tests/repeated-texts.test.ts` si cubre la pantalla (a confirmar). |
| T6 | S6 | Ventana de publicar: agregar «La reunión va a aparecer en la agenda pública» (no en ensayos ni hijas), y explicar «No se avisará a nadie» con «N personas asignadas no tienen cuenta». Hace falta el dato: migración que agrega a `meeting_summary` (`20261116110000_summary_recipients.sql:7`) el campo opcional `assigned_without_account`. En el editor, «Publicar» deja de ser el botón principal cuando «Guardar ahora» está al lado (`meeting-editor.tsx:795-806`, `:840-852`). | inline · `rls-reviewer` | `tests/publish-preview.test.ts`: `describePublish` con `recipients=0` y `assignedWithoutAccount=6` explica la causa; `tests/integration/meeting-summary.test.ts`: el campo nuevo cuenta asignados sin cuenta y no cambia `recipients`. |
| T7 | S7 | En Puestos, cuando no hay puestos requeridos pero hay responsables de actividades «Pendiente», el resumen lo dice y enlaza a esas asignaciones (`puestos/page.tsx:170-186`). Sin cambiar la fórmula de cobertura (`AGENTS.md:14`). | inline | `tests/positions-page.test.ts`: 0 requeridos y 2 asignaciones pendientes → el resumen nombra las 2 pendientes. |
| T8 | S8 | Mi área: si quien entra es Administración o Responsable de Programa y además integra equipos, abrir primero su propio equipo; explicar «Ves todas las áreas porque sos …»; el selector (`AreaPicker`, `mi-area/page.tsx:207`) visible arriba. Hoy elige `areas[0]` (`:97`) entre todos los equipos (`:85-89`). | inline | `tests/my-area-page.test.ts`: cuenta privilegiada con equipo propio abre ese equipo y muestra el motivo. |
| T9 | S9, S10 | Confirmaciones sin persona vinculada muestra cómo vincularse, no la promesa (`confirmaciones/page.tsx:295`). «Primeros pasos» suma «Vincular tu cuenta» (`src/lib/onboarding.ts:9`; render en `inicio/page.tsx:616-630`). | inline | `tests/confirmations-page.test.ts` (cuenta sin `person_id`) y `tests/onboarding.test.ts` (paso nuevo, hecho cuando hay `person_id`). |
| T10 | S11 | Documentos: entrada «Vínculo cuenta–persona» en `DECISIONS.md` con las reglas del encabezado de `20261119130000_ensure_my_person.sql:6-14` y las de T3/T4; nota en el plan etapa 1 (§1) y en `STATUS.md`; tachar en PENDIENTES. La fecha del cambio de horario y la corrección de «No quedan decisiones de producto abiertas» en el plan etapa 1 ya se hicieron el 12/11/2026: no son parte de esta tarea. | inline | Lectura estructural (documento pasivo). |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `src/app/(interno)/disponibilidad/page.tsx` | existe, se modifica | T1 |
| `src/app/(interno)/disponibilidad/actions.ts` | existe, se modifica | T1 |
| `src/components/directory/directory-view.tsx` | existe, se modifica | T2 |
| `src/app/(interno)/personas/page.tsx` | existe, se modifica | T2, T3 |
| `src/components/directory/person-create-panel.tsx` | existe, se modifica | T3 |
| `src/app/(interno)/personas/create-actions.ts` | existe, se modifica | T3 |
| `src/components/program-invitations.tsx` | existe, se modifica | T3 |
| `src/app/(interno)/administracion/page.tsx` | existe, se modifica | T3, T5 |
| `src/components/directory/access-forms.tsx` | existe, se modifica | T3, T5 |
| `src/app/(interno)/administracion/actions.ts`, `inline-actions.ts`, `src/lib/account-provisioning.ts` | existen; se retiran usos solo con prueba | T3 |
| `supabase/migrations/20261120090000_member_link_person_lookup.sql` | se crea | T4 |
| `src/app/unirse/actions.ts`, `src/app/unirse/page.tsx`, `src/lib/invitations.ts` | existen, se modifican | T4 |
| `src/components/auth-form.tsx` | existe, se modifica | T5 |
| `supabase/migrations/20261120100000_summary_assigned_without_account.sql` | se crea | T6 |
| `src/lib/editor/publish-preview.ts`, `src/components/editor/meeting-editor.tsx` | existen, se modifican | T6 |
| `src/app/(interno)/cronograma/[id]/puestos/page.tsx` | existe, se modifica | T7 |
| `src/app/(interno)/mi-area/page.tsx`, `src/components/area/area-picker.tsx` | existen, se modifican | T8 |
| `src/app/(interno)/confirmaciones/page.tsx`, `src/lib/onboarding.ts`, `src/app/(interno)/inicio/page.tsx` | existen, se modifican | T9 |
| `tests/availability-page.test.ts`, `tests/person-create-panel.test.ts`, `tests/provision-form.test.ts`, `tests/integration/v2-invitaciones.test.ts`, `tests/unirse-actions.test.ts`, `tests/auth-form.test.ts`, `tests/publish-preview.test.ts`, `tests/integration/meeting-summary.test.ts`, `tests/positions-page.test.ts`, `tests/my-area-page.test.ts`, `tests/confirmations-page.test.ts`, `tests/onboarding.test.ts` | existen, se amplían | T1–T9 |
| `tests/directory-empty-state.test.ts` | se crea | T2 |
| `tests/e2e-auth/unified-person.spec.ts` | existe, se amplía (cuenta nueva sin persona → Disponibilidad usable) | cierre |

### Datos

Dos migraciones aditivas: `20261120090000_member_link_person_lookup.sql` (redefine `redeem_member_link`; mantiene hash del token, un solo uso, 30 días, correo verificado) y `20261120100000_summary_assigned_without_account.sql` (agrega un campo opcional a `meeting_summary`; `meeting_summary_core` no cambia).

### Pruebas

- Integración (PGlite): canje con y sin nombre; canje con persona existente por correo **verificado** (y negativo: correo no verificado no vincula); dos cuentas que canjean el mismo enlace (ya existe en `npm run test:concurrency`; volver a correrlo); `anon` sin acceso a la RPC; `meeting_summary` para quien no planifica sigue rechazado.
- Componentes: las pantallas de T1, T2, T5, T7, T8, T9.
- E2E: cuenta nueva aprobada → Inicio → Disponibilidad responde sin callejón (móvil y escritorio).

### Riesgo

T4: ítem 2 (canje de invitación: identidad y alta de persona) y 3 (`redeem_member_link` lo consume `/unirse`). Exige `rls-reviewer`, verificación independiente y commit propio. T6: migración con campo opcional (no es ítem 3 por la excepción «agregar un campo opcional»), pasa por `rls-reviewer`. T1–T3, T5, T7–T10: Risk: none o bajo; T3 retira código solo con prueba de que no hay usos.

### Dependencias, rama y paralelo

Rama `fix/v2-e12-usable-produccion` desde `main` con `fix/vinculo-cuenta-persona` fusionada. Puede correr con E13 respetando §2 (`disponibilidad/page.tsx`, `administracion/page.tsx`). E14 y E16 esperan a E12.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Disponibilidad: «Tu persona en el directorio» sin salida | A, Sev. 4, capt. 05/09 | Una cuenta aprobada sin persona, con directorio vacío, llega a responder disponibilidad o ve una salida concreta; prueba T1 en verde. |
| «Alta o invitación» crea cuenta sin persona; «Nueva persona» sin buscar | A, Sev. 4, capt. 05; C ítem 1 | Toda alta pasa por persona (creada o reutilizada); ningún canje genera «Nueva persona»; pruebas T3 y T4. |
| Personas vacía culpa a un permiso | A, Sev. 3, capt. 01/09 | T2. |
| Textos de aprobación contradictorios; aviso repetido | A, Sev. 3 (02/04) y Sev. 1 (08) | T5. |
| Mi área abre Multimedia | A, Sev. 3, capt. 01 | T8. |
| Confirmaciones promete sin persona | A, Sev. 3, capt. 01 | T9. |
| «Primeros pasos» sin vincular | A, Sev. 2, capt. 10 | T9. |
| Dos lugares para invitar | A, Sev. 2, capt. 04 | T3. |
| Publicada sin querer; «Publicar» como botón principal | A recorridos, Sev. 3, capt. 05/01 | T6 (jerarquía y texto de agenda pública). |
| «No se avisará a nadie» sin explicar; sin pendientes ni destinatarios | A recorridos, Sev. 3, capt. 01 | T6. |
| «0 de 0 puestos» frente a «Pendiente» | A recorridos, Sev. 3, capt. 01/02 | T7. |
| Vínculo cuenta↔persona sin definir | B.2 L44/L671; B.5 1.2; C ítem 1 | T10 y `DECISIONS.md`. L671 (aumento directo de nivel) va a E16. |

---

## 4. E13 — Defectos y pulido

**Resultado:** los defectos de V1 ya identificados (D1–D5 y los de severidad 2 y 1) quedan corregidos o comprobados, con una prueba cada uno.

**Entra:** PENDIENTES §2 y los defectos de V1 del informe B.5.3 (acta L1562, L1565, L1566). **No entra:** «Letra copiada» (la acción no existe; E20 T9), selector del vivo «Ceder a…» (E15 T9), crear tipos de reunión (E19 T9), «Canción creada, no agregada» (acta L1563; E20 T9).

### Requisitos

- **S1 (D1)** «Fecha mínima en Buenos Aires, no en UTC. Reemplazar `new Date().toISOString().slice(0,10)` por una función común que calcule "hoy" en `America/Argentina/Buenos_Aires` (acta L1564).» Acta L1564: «entre las 21:00 y medianoche locales puede tomar el día siguiente».
- **S2 (D2)** «Antes de reintentar, consultar el estado real (como hace el editor en `src/lib/editor/recovery.ts`) y explicar el resultado (acta L2436).» Hecho cuando: «Si la respuesta se pierde pero la reunión quedó cancelada, la pantalla lo dice y no ofrece cancelar de nuevo ni culpa a otra persona.»
- **S3 (D3)** «"Falta cerrar la reunión" (`live-console.tsx:538`): el motivo está en un panel plegado.» (PENDIENTES L48; `STATUS.md:171`)
- **S4 (D4)** «Dos cuentas con el mismo nombre visible: distinguirlas al elegir.» Acta L2305: «el selector las mostró indistinguibles por nombre».
- **S5 (D5)** «Avisos breves (toasts) donde el acta los pide: "Borrador creado", "Canción agregada", "Disponibilidad actualizada", "Letra copiada", "Cambios publicados", solo tras éxito.» Acta L1841: «No mostrar éxito antes de confirmación»; L1850: autoguardado «sin toast por cada guardado».
- **S6** «Nueva reunión: "Tipo", "Plantilla" y "Serie" con una sola opción y sin atajo para crear; sacar "Zona horaria".» (PENDIENTES L51; acta L1768: «no mostrar la leyenda "Hora de Buenos Aires" en el formulario»)
- **S7** «Editor: "Programas paralelos" aparece arriba del título y de las actividades; moverlo.» (L52)
- **S8** «Vivo antes de iniciar: el "10:00" enorme se lee como un reloj; achicar la hora planificada y destacar la real.» (L53)
- **S9** «"Cargando la agenda" queda en el árbol accesible tras cargar; comprobar con un lector de pantalla y corregir.» (L54)
- **S10** «Nombres "Mi…" y "Administración" repetido en Más; alta que pide el nombre dos veces; ícono de cuenta que cambia entre iniciales y genérico.» (L55)
- **S11** Comprobar y tachar lo ya resuelto (§1, filas 3–6): texto de cierre del vivo (L56), `.button` sin variante (L57), Inicio (L58), `/calendario` «Hoy» (L59).
- **S12** Defectos de V1 reproducidos (informe B.5.3): «quién cierra» en tareas (acta L1562: «permite seleccionar una persona que "cierra" sin tildarla como asignada»), «Agregar puestos requeridos» (L1565: «dice "Agregar puestos requeridos", aunque el selector permite opcionales») y texto perdido al fallar (L1566: «varias acciones vuelven a una ruta con un error general en vez de devolver el estado completo del formulario»).

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | Reusar `argentinaDate` (`src/lib/schedule-list.ts:5`, ya usada por Inicio, Calendario y Mi área); no crear otra. Reemplazar en `disponibilidad/page.tsx:222`, `disponibilidad/equipo/page.tsx:70`, `pedidos/page.tsx:25`, `repertorio/page.tsx:14`, `notas/page.tsx:28`, `ensayos/page.tsx:16`. Evaluar además `cronograma/[id]/page.tsx:51` y `src/lib/reports.ts:9` (mismo patrón); `src/lib/calendar/model.ts:57` y `cronograma/nueva/page.tsx:20` validan fechas y no deben cambiar (a confirmar caso por caso). | inline | `tests/today-buenos-aires.test.ts` (se crea): con `vi.setSystemTime` a las 22:30 de Buenos Aires, cada pantalla usa el día local. |
| T2 | S2 | `CancelMeetingForm` pasa a acción con resultado; ante error de red consulta el estado (`readEditorSnapshot`, `cronograma/actions.ts:59`) con `saveWithRecovery` (`src/lib/editor/recovery.ts:20`) y, si ya está cancelada, lo dice sin ofrecer cancelar otra vez. | inline | `tests/cancel-meeting-recovery.test.ts` (se crea): respuesta abortada con la reunión ya `cancelled` → mensaje de éxito comprobado, sin botón de reintento. |
| T3 | S3 | El título dice quién puede cerrar («Actividades finalizadas. Falta que Programa o Administración cierre la reunión») y la nota de `live-console.tsx:1170-1175` sale fuera de «Más acciones». | inline | `tests/live-console-layout.test.ts` (existe): sin `canLead`, el motivo está visible sin abrir `details`. |
| T4 | S4 | En Administración, cuando dos cuentas comparten nombre visible, mostrar el correo junto al nombre (los datos ya se leen: `administracion/page.tsx:79`, `:121`; render `:212-213`, `:393`). Otros selectores de cuenta: a confirmar al abrir la tarea. | inline | `tests/admin-people-access.test.ts` (existe) o prueba nueva: dos cuentas «Ana» se distinguen por correo. |
| T5 | S5 | «Borrador creado» al abrir el editor tras `createMeeting` (`cronograma/actions.ts`); «Disponibilidad actualizada» tras `disponibilidad/actions.ts`; «Canción agregada» como aviso breve en vez del texto de redirección (`repertorio/[id]/page.tsx:26`, `canciones/page.tsx:105`); «Cambios publicados.» ya existe (`meeting-editor.tsx:387`): solo comprobar. Toaster ya montado en `src/components/providers.tsx:51`. | inline | Pruebas de componente por aviso: aparece solo con resultado `ok`; con error no hay aviso de éxito. |
| T6 | S6 | `NewMeetingForm`: quitar el selector «Zona horaria» (`new-meeting-form.tsx:127-129`, valor fijo `DEFAULT_TIMEZONE`, `src/lib/editor/model.ts:124`); ocultar «Tipo», «Plantilla» y «Serie» cuando solo tienen «Sin…» y mostrar un enlace a donde se crean (plantillas: `/cronograma/catalogos`; tipos: «próximamente» hasta E19 T9). | inline | `tests/meeting-form-action.test.ts` (existe): la acción sigue aceptando el formulario sin zona; prueba de componente sin selectores mudos. |
| T7 | S7 | Mover `<ParallelPrograms>` (`cronograma/[id]/page.tsx:86`) debajo del editor o a una pestaña. | inline | `tests/parallel-programs-ui.test.ts` (existe): el orden del DOM pone título y actividades antes. |
| T8 | S8 | Antes de iniciar, la hora planificada en tamaño secundario y la real destacada (elemento exacto en `live-console.tsx`: a confirmar). | inline | `tests/live-console-layout.test.ts`: con `status=ready`, la hora planificada no usa la clase del cronómetro grande. |
| T9 | S9 | `PageSkeleton` (`src/components/page-skeleton.tsx`) usa `role="status"` + `aria-live` con «Cargando la agenda» (`src/app/loading.tsx:4`). Comprobar con lector (E14 T6) y, si se anuncia tras cargar, sacar el texto del árbol al desmontar o usar `aria-busy` en el contenedor real. | inline | `tests/loading-skeletons.test.ts` (existe): tras reemplazar el esqueleto no queda nodo con ese texto. |
| T10 | S10 | (a) «Administración» repetido en Más (`src/app/mas/page.tsx:30`, `:82-86`); (b) alta sin «Nombre visible» si «Completá tus datos» lo pide (`auth-form.tsx:63`, `completar-perfil/page.tsx:45`; `STATUS.md:343` avisa que toca E2E); (c) ícono de cuenta estable (`src/components/account-avatar.tsx:46`); (d) nombres «Mi…» según P8 (decidido): «Inicio» (por «Mi espacio»), «Mi equipo», «Mis datos», «Disponibilidad» y «Feedback» (sin «Mi»); título «Equipo · <nombre>» en vez de «Mi área · <nombre>». | inline | `tests/account-avatar.test.ts`, `tests/auth-form.test.ts`, `tests/nav.test.ts` (existen). |
| T11 | S11 | Comprobar con prueba de guardia lo ya resuelto y tacharlo: `tests/button-variants.test.ts`, Inicio (`inicio/page.tsx:657-663`), `calendar-month.tsx:74`, `live-console.tsx:1207-1215`. | inline | Si alguna guardia no existe, crearla (debe pasar ya en verde; se documenta como prueba de regresión, no RED). |
| T12 | S12 | (a) `TaskForm`: elegir quién «cierra» tilda a esa persona como asignada o lo explica antes de enviar (`task-form.tsx:78-91`; regla en `area-prep.ts:155`); (b) «Agregar puestos» en vez de «Agregar puestos requeridos» (`puestos/page.tsx:370`) con ayuda crítico/requerido/opcional; (c) conservar lo escrito ante error en tareas, puestos y disponibilidad (patrón de `src/components/directory/contact-form.tsx`). | inline | `tests/area-prep.test.ts` (existe) y pruebas de componente de cada formulario con error simulado. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `src/lib/schedule-list.ts` | existe; se reutiliza `argentinaDate`, no se modifica | T1 |
| las seis páginas de D1 (rutas en T1) y `src/lib/reports.ts` | existen, se modifican | T1 |
| `src/components/editor/cancel-meeting-form.tsx`, `src/app/(interno)/cronograma/actions.ts` (`:303`), `src/lib/editor/recovery.ts` | existen, se modifican | T2 |
| `src/components/live/live-console.tsx` | existe, se modifica | T3, T8 |
| `src/app/(interno)/administracion/page.tsx` | existe, se modifica | T4 |
| `src/app/(interno)/disponibilidad/actions.ts`, `src/app/(interno)/repertorio/[id]/page.tsx`, `src/app/(interno)/canciones/page.tsx`, `src/components/editor/meeting-editor.tsx` | existen, se modifican | T5 |
| `src/components/editor/new-meeting-form.tsx` | existe, se modifica | T6 |
| `src/app/(interno)/cronograma/[id]/page.tsx` | existe, se modifica | T7 |
| `src/components/page-skeleton.tsx`, `src/app/loading.tsx` | existen, se modifican | T9 |
| `src/app/mas/page.tsx`, `src/components/auth-form.tsx`, `src/app/completar-perfil/page.tsx`, `src/components/account-avatar.tsx`, `src/lib/nav.ts` | existen, se modifican | T10 |
| `src/components/area/task-form.tsx`, `src/lib/area-prep.ts`, `src/app/(interno)/cronograma/[id]/puestos/page.tsx`, `src/app/(interno)/mi-area/actions.ts` | existen, se modifican | T12 |
| `tests/today-buenos-aires.test.ts`, `tests/cancel-meeting-recovery.test.ts` | se crean | T1, T2 |
| `tests/live-console-layout.test.ts`, `tests/admin-people-access.test.ts`, `tests/meeting-form-action.test.ts`, `tests/parallel-programs-ui.test.ts`, `tests/loading-skeletons.test.ts`, `tests/account-avatar.test.ts`, `tests/auth-form.test.ts`, `tests/nav.test.ts`, `tests/area-prep.test.ts`, `tests/positions-page.test.ts` | existen, se amplían | T3–T12 |
| `tests/e2e-auth/home.spec.ts`, `tests/e2e-auth/editor-queue.spec.ts` | existen; actualizar si cambian textos (T6, T10) | — |

### Datos

Ninguna migración. Si T4 necesitara un dato de la base que no se lee hoy, se frena y se mueve a E15 T9 o a una etapa con migraciones.

### Pruebas

Unitarias y de componente por cada S; D1 con la hora simulada en los dos lados de la medianoche; D2 con respuesta abortada; `npm run verify`; E2E móvil y escritorio de Nueva reunión, editor y vivo antes de iniciar.

### Riesgo

Risk: none en general (texto, jerarquía, una función de fecha reutilizada). T1 cambia el «hoy» de seis pantallas: es lo pedido. T10(b) toca el alta y sus E2E (`STATUS.md:343`). Sin `rls-reviewer` (no hay acceso a datos nuevo).

### Dependencias, rama y paralelo

Rama `fix/v2-e13-defectos-pulido` desde `main`. En paralelo con E12 y E14 respetando §2. T3 y T8 deben fusionarse antes de cortar E15.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| D1 fecha en UTC | D1; C defectos extra; acta L1564 | Prueba de las 22:30 en verde en las seis pantallas. |
| D2 respuesta perdida al cancelar | D2; C; acta L2436 | Prueba con respuesta abortada en verde. |
| D3 «Falta cerrar la reunión» | D3; C; `STATUS.md:171` | Motivo visible sin abrir paneles. |
| D4 dos cuentas con el mismo nombre | D4; acta L2305 | Administración: T4. Selector «Ceder a…»: E15 T9. |
| D5 avisos breves | D5; C ítem 23; acta L1841–1852 | Borrador, disponibilidad, canción y publicado con aviso solo tras éxito; «Letra copiada» en E20 T9. |
| Nueva reunión: selectores mudos y zona horaria | A, Sev. 2, capt. 06/07/08 | T6. |
| Programas paralelos arriba | A recorridos, Sev. 2, capt. 08 | T7. |
| «10:00» enorme | A recorridos, Sev. 2, capt. 01/02 | T8. |
| «Cargando la agenda» accesible | A recorridos, Sev. 2, capt. 02/04 | T9 y comprobación con lector en E14 T6. |
| «Mi…», «Administración» repetido, nombre dos veces, ícono | A, Sev. 2, 2 y 1, capt. 04/06/08 | T10 (los nombres «Mi…» según P8, decidido). |
| `.button`, Inicio, «Hoy», texto de cierre | PENDIENTES §2 | T11 (ya resueltos; quedan con guardia). |
| «quién cierra», «Agregar puestos requeridos», texto perdido | B.2 L1562–1566; B.5.3 | T12. |

---

## 5. E14 — Recorridos con datos de prueba (solo verifica)

**Resultado:** se sabe, con evidencia, si armar y publicar, asignar y confirmar, y el vivo funcionan de punta a punta; lo que falle entra a PENDIENTES como tarea nueva con su origen.

**No programa.** Produce un informe `docs/informes/RECORRIDOS-V2-<fecha>.md` (se crea) y actualiza `docs/PENDIENTES.md` y `docs/STATUS.md`. Si encuentra un defecto, lo describe con pasos y lo asigna a la etapa que corresponde; no lo arregla.

**Entra:** PENDIENTES §4 y la parte «línea base» del hito 0 del acta (L2627). **No entra:** producción con escritura; volumen real (E21 T6).

### Requisitos

- **S1** «Recorridos con datos de prueba: armar y publicar, asignar y confirmar, y el vivo. Los prepara la sesión de datos de prueba; no se iniciaron ni se cerraron en producción.» (PENDIENTES L96)
- **S2** «E2E y navegador real de las etapas 1 (S4, S6), 6 (`mio-mi-equipo.spec.ts`) y siguientes.» (L97)
- **S3** «Google real: probar el ingreso con Google en un Supabase de prueba exclusivo (pasos en `STATUS.md` y GOOGLE-AUTH.md).» (L99; pasos en `STATUS.md:93`)
- **S4** «Brecha de despliegue: la app vieja contra la base nueva (`STATUS.md`).» (L100) — confirmar que `STATUS.md:31` la da por cerrada.
- **S5** «Control del vivo sin red (S7 de la etapa 1): comprobar en el código y el navegador; el cruce solo leyó el plan.» (L102)
- **S6** «Lector de pantalla sobre las pantallas con "Cargando…".» (L103)
- **S7** «Interruptores por equipo retirados sin conversión (etapa 2): confirmar que las facultades del único Integrante se dieron a mano después del cambio; hoy no hay registro de que se hizo.» (PENDIENTES L112)
- **S8** Acta L2627, hito 0: «Línea base, mapa de datos/permisos, entorno local aislado […] Comparar esquema y migraciones efectivas».
- **S9** «Su resultado puede agregar tareas.» (PENDIENTES §6, fila E14)

### Tareas

| T | S | Qué hacer | Ruta |
| --- | --- | --- | --- |
| T1 | S8 | Preparar: stack local con todas las migraciones (incluida `ensure_my_person`), datos de prueba de la otra sesión (`supabase/seed.sql`, `scripts/rehearsal-v2/seed-prod-like.sql`, existen; los nuevos: a confirmar con esa sesión), una cuenta por rol. Registrar la línea base: `npm run verify`, `npm run test:rls`, `npm run test:concurrency` con su resultado exacto. | inline |
| T2 | S1 | Recorrido «armar y publicar»: Nueva reunión → editor → enviar a revisión → publicar; agenda pública. Móvil 390 px y escritorio, claro y oscuro. | inline (delegable por recorrido, motivo: paralelo) |
| T3 | S1 | Recorrido «asignar y confirmar»: consulta de disponibilidad → Puestos → publicar → Confirmaciones de la persona → cobertura. | inline |
| T4 | S1, S5 | Recorrido «vivo»: iniciar, avanzar, partes, relevo (corte de red de quien controla), sin controlador, cerrar; feedback a los 10 minutos. Comprobar que sin red los controles quedan deshabilitados (etapa 1 S7, `odd/tasks/v2-e1-defectos-v1.md` T6, commit `3fff48e`). | inline |
| T5 | S2 | Correr los E2E nunca corridos: etapa 1 S4 (respuesta abortada; spec a confirmar, candidato `tests/e2e-auth/editor-queue.spec.ts`), S6 (`tests/e2e-auth/logout-cache.spec.ts` y `tests/e2e/offline-identity.spec.ts`), etapa 6 (`tests/e2e-auth/mio-mi-equipo.spec.ts`), etapas siguientes (`tests/e2e-auth/live-control.spec.ts`, `availability.spec.ts`, `hidden-preacher.spec.ts`, `v2-axe.spec.ts`). | per-action (corrida larga: trabajador nuevo) |
| T6 | S6 | VoiceOver (Mac) sobre Inicio, Puestos, editor y Disponibilidad: ¿se anuncia «Cargando…» después de cargar? Resultado a E13 T9. | inline |
| T7 | S3 | Google real en Supabase de prueba exclusivo, siguiendo `STATUS.md:93` pasos 1 a 7. Requiere que el propietario configure el proveedor (decisión). | inline, bloqueada hasta tener el entorno |
| T8 | S4, S7 | Con «sí» del propietario y solo lectura: confirmar en producción que no hay facultades de Integrante sin registro y que la brecha está cerrada; revisar los 3 avisos del asesor de seguridad (`STATUS.md:31`). | inline, requiere consentimiento |
| T9 | S9 | Informe y alta de tareas nuevas en PENDIENTES, cada una con etapa destino. | inline |

### Archivos

| Ruta | Estado |
| --- | --- |
| `docs/informes/RECORRIDOS-V2-<fecha>.md` | se crea |
| `odd/tasks/v2-e14-recorridos.md` | se crea |
| `docs/PENDIENTES.md`, `docs/STATUS.md` | existen, se modifican |
| `tests/e2e-auth/*.spec.ts` listados en T5 | existen; solo se corren (si un spec está desactualizado se anota, no se arregla) |
| `scripts/run-auth-e2e-local.mjs`, `scripts/verify-local.mjs` | existen (citados por `package.json`); solo se ejecutan |

### Pruebas

Las de T1 y T5, con resultado exacto por capa (lint, tipos, unitarias, integración, concurrencia, E2E). Lo no ejecutado se anota con el motivo.

### Riesgo

Bajo: no escribe código. T8 lee producción: solo con «sí» explícito, sin escritura. Las cuentas de prueba solo en la base local.

### Dependencias, rama y paralelo

Rama `chore/v2-e14-recorridos` (solo documentos). Espera los datos de prueba de la otra sesión y E12. Corre con E13. Su informe puede reordenar E15–E21.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Recorridos 2 a 4 pendientes; «iniciar y cerrar el vivo» no hecho | A, «Pendiente» y «No hecho» | T2–T4 con capturas y resultado por paso. |
| Etapa 1 «falta E2E de S4 y S6»; S7 no comprobado | C ítem 24 | T4 y T5 corridos con resultado. |
| «Cargando la agenda» a verificar con lector | A recorridos, Sev. 2 | T6. |
| Hito 0 (línea base) | B.2 L2625–2637 | T1 registrado. El hito 10 va a E21 T6. |

---

## 6. E15 — Vivo completo

**Resultado:** el vivo cubre lo que pasa un domingo real: el suplente recibe el control ofrecido, se puede interrumpir y reanudar la jornada, el cierre deja todo registrado, los cambios del programa durante el vivo se aplican sin sorpresas y el Integrante de Programa habilitado opera con las condiciones del acta.

**Decisión que manda (PENDIENTES §6 y §7, P1):** al perder la señal el titular, se le **ofrece** el control al suplente y lo acepta con un toque; tiene una ventana exclusiva de 30 s más (60 s desde la última señal); si no responde, lo puede tomar cualquier persona autorizada. Duración confirmada por el propietario el 12/11/2026. Reemplaza «solo destacado» de la etapa 10 y queda entre la regla del acta y la toma manual.

**Otras decisiones del 12/11/2026 que aplican:** la cesión del control pide aceptación de un toque; si no acepta, quien cedió conserva el control (P15, T9). «Renovar» la jornada interrumpida significa reanudarla (P20, T5).

**Entra:** interrumpir y reanudar; cierre completo; cambios durante el vivo; facultad de vivo del Integrante de Programa y cesión; suplente con ofrecimiento; pérdida de confirmación. Todo por `meeting_id`, así que vale igual para programas paralelos (etapa 11: cada hija es una fila de `meetings`).

**No entra:** cancelar una actividad suelta durante el vivo (acta L1033–1057; queda para después salvo cuando un cambio aplicado elimina una actividad futura, L1100); cancelar la reunión en vivo (acta L2034, L2528: diferido); «Pausar» de la lámina 4 (`STATUS.md:24`); reemplazo de personas en vivo (E18 T8).

### Requisitos

- **S1 Suplente:** la decisión citada arriba. Se conserva de la etapa 10: señal de vida cada 5 s, aviso a los 30 s, toma con comparación (`claim_live_control`), «El vivo está sin controlador» (`DECISIONS.md:618-624`). Ofrecimiento exclusivo: 30 s más, 60 s desde la última señal (P1, duración confirmada por el propietario el 12/11/2026).
- **S2 Interrumpir:** acta L2036 «usar "Interrumpir jornada" para distinguirla de cancelar antes de empezar. Conservar actividades realizadas y sus tiempos reales. La persona que controla el vivo elige finalizar la actividad en curso o dejarla marcada como interrumpida; registrar las actividades que no comenzaron como no realizadas sin borrarlas. Tras confirmar la interrupción, avisar a las personas asignadas.» L2038 «solo Administración o Responsable de Programa puede interrumpir la jornada en vivo; la persona con control del vivo no adquiere esa facultad por control solamente.» «Mostrar "Jornada interrumpida" en la agenda para personas autorizadas». L2040 «si controla otra persona, esta recibe solicitud para indicar si la actividad en curso terminó o se interrumpió y luego la persona autorizada confirma la interrupción. […] Hasta confirmarla, el vivo continúa y muestra "Interrupción pendiente".» L2050 «darle dos minutos para responder […] Si se cancela la solicitud antes de confirmar, el vivo continúa y no se envía aviso de jornada interrumpida. Registrar en historial quién solicitó y quién confirmó.»
- **S3 Reanudar:** acta L2042 «Administración o Responsable de Programa puede reanudar; conservar tiempos reales […] Las actividades que quedaron como no realizadas vuelven a pendientes […] avisar a las personas asignadas al reanudar.» L2046 «puede elegir continuar la actividad interrumpida o pasar a otra pendiente; si continúa, sumar tiempo de ejecución anterior y posterior sin contar como ejecución la interrupción». L2048 «si una actividad de 30 minutos se interrumpió tras 10 minutos de ejecución, proponer automáticamente 20 minutos restantes. La persona autorizada puede ajustar el tiempo restante […] Recalcular inmediatamente el final estimado». L2044 «el cronograma debe mostrar los horarios de reloj ajustados a partir del momento real de reanudación».
- **S4 Interrupción frente a cierre:** acta L2052 «mientras una jornada está interrumpida y puede reanudarse, no considerarla cerrada. Administración o Responsable de Programa puede elegir una acción separada "Cerrar jornada" […] Las solicitudes de feedback se generan diez minutos después del cierre efectivo definitivo, no de una interrupción reanudable».
- **S5 Cierre completo:** acta L207 «antes de cerrar se pide confirmación de que la reunión terminará y se indica si quedan actividades pendientes. Se registra quién cerró y la hora efectiva. […] se avisa internamente a las personas asignadas que la reunión terminó.» L209 «Si Administración cierra mientras otra persona controla, esta recibe aviso inmediato de que terminó la reunión.» L211 «La confirmación de cierre indica si hay una actividad en curso. Al confirmar, esta finaliza a la hora efectiva de cierre; el historial conserva su inicio real y registra esa hora como fin real, indicando que terminó por el cierre de la reunión.» L213 resumen posterior con planificado y real «y aclara si terminó por el cierre de la reunión». L1110 «advertir en la confirmación de cierre si quedan cambios publicados sin aplicar al vivo, pero permitir cerrar».
- **S6 Cambios durante el vivo:** acta L1104 «Programa prepara cambios en borrador; "Enviar cambios al vivo" los guarda y los pone a disposición de quien controla, mientras los equipos siguen viendo el programa anterior; al "Aplicar cambios", quien controla habilita la actualización visible para los equipos.» L1087 «"Aplicar cambios" aplica juntos los cambios de actividades futuras; si hay cambios en la actividad en curso, preguntar por separado». L1089 aviso «"Hay cambios del programa pendientes de aplicar"». L1091 publicaciones acumuladas en una sola revisión; L1093 cambio revertido deja de mostrarse. L1095 decisiones 1–6 (aviso a quien asume; equipos ven el anterior; avisos a afectados; actividad eliminada queda «Cancelada»; si se desconecta quedan pendientes; agenda pública marca «Cancelada»). L1106 «Responsable de Programa o Administración pueden enviar cambios al vivo». L1108 «quien envía ve "Enviados al controlador, pendientes de aplicar"». L1112 historial para Responsable de Programa y Administración. L1116 «quien deja de tener el control no puede aplicar cambios». L901–903 volver a comprobar el estado al aplicar; conservar el estado si falla.
- **S7 Facultad de vivo del Integrante de Programa:** acta L1431 «incluye iniciar y cerrar la reunión y operar o avanzar actividades del vivo […] No implica automáticamente facultad de ceder o recuperar control». L1435 la habilitan individualmente Responsable de Programa y Administración. L1441 «también debe estar confirmada en esa reunión para iniciarla y tomar el control directamente». L1445 «Si la persona controla el vivo, pierde el control […] se le avisa claramente.» L1447 ventana «"Ya no tenés el control"» con «Entendido».
- **S8 Cesión:** acta L181 «Responsable de Programa y Administración pueden ceder el control a un Responsable de equipo confirmado. Solo una persona tiene control efectivo a la vez». L215 «solo sus Responsables confirmados pueden recibir esta cesión temporal». L1437 cesión a Integrante de Programa habilitado; L1439 debe estar confirmada. L183 recuperación sin esperar y registro en historial. L1820: cesión «según elegibilidad y aceptación». Decidido (P15): aceptación de un toque; si no acepta, quien cedió conserva el control.
- **S9 Pérdida de confirmación:** acta L193 «si quien controla deja de estar confirmado para la reunión, pierde el control y Crono busca otra persona autorizada según las reglas acordadas» (con S1: se ofrece al suplente).
- **S10 Restricciones:** no redefinir quién puede tomar el control fuera de S7–S9: `take_live_control` se reutiliza (como hizo la etapa 10, `DECISIONS.md:620`); migraciones nuevas y aditivas; leer antes la definición efectiva de `transition_live` (última redefinición en `20261107090000_section_headers.sql`; ninguna de `2026111*` la toca).

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | Ofrecimiento al suplente: `private.live_substitute` (`20261113090000_live_relay.sql:22`) suma `offered_at`/`accepted_at`; `get_live_relay` (`:31`) devuelve la oferta; RPC nueva `accept_live_offer(p_meeting)` que llama a `take_live_control`; durante la ventana exclusiva (P1) `claim_live_control` (`:72`) rechaza a los demás; vencida, vuelve a la toma manual. Consola: botón de un toque para el suplente (`src/components/live/take-control.tsx`, `src/lib/live/relay.ts:20`, esquema `liveRelay` en `src/lib/live/model.ts:322`, acción en `en-vivo/[id]/actions.ts`). Ventana exclusiva: 30 s más, 60 s desde la última señal (P1, confirmada el 12/11/2026). | inline · `rls-reviewer` | `tests/integration/live-relay.test.ts`: a los 30 s el suplente acepta y queda con el control; otro autorizado no puede tomar dentro de la ventana (hasta los 60 s desde la última señal); vencida, sí; sin suplente, todo igual que hoy. |
| T2 | S5 | Cierre completo: el comando `close` de `transition_live` cierra la actividad en curso a la hora del cierre con marca «terminó por el cierre»; el informe de tiempos (`20261023110000_timing_report.sql`, pantalla `administracion/reportes/page.tsx`, `src/lib/reports.ts`) muestra quién cerró (ya está en `private.meeting_live_events.actor_user_id`) y esa marca; avisos `meeting_closed` a asignados y al controlador si cerró Administración. La confirmación (`live-console.tsx:1177-1231`) nombra la actividad en curso y los cambios sin aplicar (cuando exista T6). | inline · `rls-reviewer` | `tests/integration/timing-report.test.ts` y `tests/integration/live.test.ts`: cerrar con actividad en curso registra fin real = cierre y la marca; aviso a cada asignado una vez. |
| T3 | S2 | Interrumpir (base y servidor): `meeting_live_state.status` admite `interrupted` (reemplazar el `check` de `20261016185534_sprint4_live_operations.sql:4-5` sin romper `(status='finished')=(closed_at is not null)`); tabla `private.live_interruptions` (quién solicitó, respuesta del controlador, quién confirmó, horas); RPC `request_`, `answer_`, `confirm_`, `cancel_live_interruption`; solo `administer` o `private.is_program_responsible` (`20261103090800_program_responsible_predicate.sql:18`); resolver sin respuesta a los 2 minutos; actividades no comenzadas quedan «no realizadas». | inline · `rls-reviewer` · verificación independiente | `tests/integration/live-interruption.test.ts` (se crea): el controlador sin rol no puede iniciar la interrupción; con otro controlador, la confirmación antes de 2 min sin respuesta falla; cancelar la solicitud no avisa. |
| T4 | S2 | Interrumpir (consola y agenda): «Interrumpir jornada» en «Más acciones» para Administración y Responsable de Programa; solicitud al controlador; «Interrupción pendiente»; «Jornada interrumpida» en Inicio y Cronograma para personas autorizadas (componentes exactos: a confirmar entre `src/components/upcoming-meetings.tsx` y `src/app/(interno)/cronograma/page.tsx`). | inline | `tests/live-interruption-console.test.ts` (se crea): solo quien tiene el rol ve la acción; el controlador ve la solicitud con las dos opciones. |
| T5 | S3, S4 | Reanudar y «Cerrar jornada» («renovar» = reanudar, P20): comando `resume` con actividad elegida y minutos restantes (planificado − ejecutado, editable; excedido → tiempo adicional); tramos de ejecución en tabla nueva `private.live_block_segments` para no contar la pausa; horarios estimados recalculados desde la reanudación; «Cerrar jornada» desde interrumpida; el feedback solo se programa desde `finished`. | inline · `rls-reviewer` | `tests/integration/live-interruption.test.ts`: 30 min interrumpida a los 10 propone 20; reanudar no genera feedback; cerrar jornada sí, a los 10 min. |
| T6 | S6 | Cambios durante el vivo (base): «Enviar cambios al vivo» guarda una revisión pendiente para el vivo sin cambiar `published_revision_id` ni lo que ven los equipos; `apply_live_changes(p_meeting, p_include_current)` cambia la revisión del vivo con comprobación de versión y de control vigente; acumulación y reversión (L1091, L1093); historial `private.live_change_events`. Hoy `guard_started_meeting` impide cambiar la revisión publicada tras iniciar (`20261016185534_sprint4_live_operations.sql`, `20261028090100_live_start_keeps_editor_version.sql`): la migración lo adapta solo para este camino. Diseño a confirmar con la definición efectiva. | inline · `rls-reviewer` · verificación independiente | `tests/integration/live-pending-changes.test.ts` (se crea): enviar no cambia la agenda pública ni la de equipos; aplicar sin el control falla; aplicar sin la actividad en curso deja la actual como se ejecuta; dos envíos se ven como uno. |
| T7 | S6 | Cambios durante el vivo (pantallas y avisos): en el editor «Enviar cambios al vivo» (solo Responsable de Programa y Administración) y el estado «Enviados al controlador, pendientes de aplicar»; en la consola el aviso discreto, la revisión agrupada, «Aplicar cambios» y la pregunta aparte por la actividad en curso; aviso a quien asume el control; avisos agrupados a afectados; historial visible para Responsable de Programa y Administración. | inline (writer delegado posible: motivo paralelo con T8, superficies disjuntas) | `tests/live-pending-changes-console.test.ts` (se crea) y `tests/review-panel.test.ts` (existe) para el botón nuevo. |
| T8 | S7 | Facultad de vivo del Integrante de Programa: iniciar y recibir/tomar el control exige confirmación en esa reunión (`operate_live` de `member_faculties`, `20261112130000_facultades_individuales.sql`); no puede ceder ni recuperar; desactivar la facultad durante el vivo quita el control (disparador sobre `member_faculties`) y la consola muestra «Ya no tenés el control» con «Entendido». | inline · `rls-reviewer` · verificación independiente | `tests/integration/v2-facultades.test.ts` y `tests/integration/live-handover.test.ts`: Integrante habilitado sin confirmación no inicia; con confirmación sí; al desactivar, pierde el control y no puede operar desde la pantalla vieja. |
| T9 | S8 (+ D4) | Cesión: `live_control_candidates` (`20261103091400_live_lead_roles.sql`) suma Responsables de equipo confirmados e Integrantes de Programa habilitados y confirmados, y devuelve un dato que distinga nombres iguales (equipo o correo enmascarado); `hand_over_live_control` (`20261029090300_live_control_handover.sql`, llamado en `en-vivo/[id]/actions.ts:174`) con aceptación de un toque de quien recibe; si no acepta, quien cedió conserva el control (P15, decidido); recuperación por Responsable de Programa y Administración ya existe: probar. Con esto la cesión a un Responsable de equipo confirmado deja de estar diferida. | inline · `rls-reviewer` | `tests/integration/live-handover.test.ts`: Responsable de equipo no confirmado no es candidato; dos candidatos «Ana» se distinguen; la cesión no cambia el control hasta que quien recibe acepta, y si no acepta quien cedió lo conserva; `tests/take-control.test.ts` (existe) para el selector. |
| T10 | S9 | Pérdida de confirmación: si quien controla deja de estar confirmado (cambio en `assignments`), pierde el control y se ofrece al suplente (T1) o queda la toma manual. Solo aplica a quien necesita confirmación (Integrante de Programa y Responsable de equipo); Administración y Responsable de Programa no (acta L1441). | inline · `rls-reviewer` | `tests/integration/live-relay.test.ts`: Responsable de equipo con control que pasa a «no puedo» deja el vivo sin controlador y con oferta al suplente. |
| T11 | S1–S9 | Carreras reales: dos confirmaciones de interrupción, aplicar cambios frente a cambio de controlador, aceptar la oferta frente a otra toma. | per-action (`npm run test:concurrency`) | `tests/concurrency/real-postgres.test.ts` (existe): gana exactamente una operación en cada par. |
| T12 | docs | `DECISIONS.md` (cómo quedó construido: suplente ofrecido, cesión con aceptación, interrupción, cambios durante el vivo, facultad de vivo; las decisiones P1, P15 y P20 ya están anotadas desde el 12/11/2026), `docs/ROLES-V2.md` §5 «Relevo del vivo», `STATUS.md`, `PENDIENTES.md`. El suplente ya figura en «Reglas que cambian» del plan etapa 1 desde el 12/11/2026: solo se ajusta si lo construido difiere. | inline | Lectura estructural. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261121090000_live_substitute_offer.sql` | se crea | T1 |
| `supabase/migrations/20261121100000_live_close_record.sql` | se crea | T2 |
| `supabase/migrations/20261121110000_live_interruption.sql` | se crea | T3 |
| `supabase/migrations/20261121120000_live_resume.sql` | se crea | T5 |
| `supabase/migrations/20261121130000_live_pending_changes.sql` | se crea | T6 |
| `supabase/migrations/20261121140000_live_operate_faculty.sql` | se crea | T8, T10 |
| `supabase/migrations/20261121150000_live_handover_targets.sql` | se crea | T9 |
| `src/components/live/live-console.tsx`, `src/components/live/take-control.tsx`, `src/lib/live/relay.ts`, `src/lib/live/model.ts`, `src/lib/live/presentation.ts`, `src/app/(interno)/en-vivo/[id]/actions.ts`, `src/app/(interno)/en-vivo/[id]/page.tsx` | existen, se modifican | T1–T10 |
| `src/components/editor/meeting-editor.tsx`, `src/components/editor/review-panel.tsx` | existen, se modifican | T7 |
| `src/app/(interno)/administracion/reportes/page.tsx`, `src/lib/reports.ts` | existen, se modifican | T2 |
| `src/components/upcoming-meetings.tsx`, `src/app/(interno)/cronograma/page.tsx`, `src/app/(interno)/inicio/page.tsx` | existen; cuál muestra «Jornada interrumpida»: a confirmar | T4 |
| `src/components/public-agenda.tsx`, `src/lib/public-now.ts` | existen; marca «Cancelada» de L1102: a confirmar alcance | T6/T7 |
| `tests/integration/live-relay.test.ts`, `live.test.ts`, `live-handover.test.ts`, `live-lead.test.ts`, `timing-report.test.ts`, `parallel-live.test.ts`, `v2-facultades.test.ts` | existen, se amplían | T1–T10 |
| `tests/integration/live-interruption.test.ts`, `tests/integration/live-pending-changes.test.ts`, `tests/live-interruption-console.test.ts`, `tests/live-pending-changes-console.test.ts` | se crean | T3–T7 |
| `tests/live-relay.test.ts`, `tests/take-control.test.ts`, `tests/live-console-layout.test.ts`, `tests/live-actions-diagnostics.test.ts` | existen, se amplían | T1, T9 |
| `tests/concurrency/real-postgres.test.ts` | existe, se amplía | T11 |
| `tests/e2e-auth/live-control.spec.ts`, `tests/e2e-auth/live-stage.spec.ts` | existen, se amplían | cierre |

### Datos

Siete migraciones (lista arriba). Tablas nuevas privadas, sin acceso de cliente; todo por RPC `security definer` con `search_path=''`. Cambia el `check` de `meeting_live_state.status` (dato existente: todas las filas son `running` o `finished`, siguen válidas). `transition_live`, `get_live_snapshot` y `take_live_control` se leen con `pg_get_functiondef` antes de tocarlas.

### Pruebas

- Integración: cada S con su negativo (sin rol, sin control, sin confirmación, pantalla desactualizada con versión vieja, `anon`). Una reunión hija (programa paralelo) en cada prueba de interrupción y cierre: su vivo no se mezcla con el principal.
- Concurrencia real (T11).
- E2E: dos contextos de navegador (controlador y suplente; Administración y controlador) en móvil y escritorio.
- Regresión: el relevo de la etapa 10 sin suplente sigue igual; cerrar sin actividad en curso sigue igual; feedback a los 10 minutos del cierre sin cambios.

### Riesgo

Ítems 2 (quién controla y opera), 3 (contrato del vivo: `transition_live`, `get_live_snapshot` y la consola), 4 (carreras de control, interrupción y aplicación) y 1 (`meeting_live_state` y registros del vivo). `rls-reviewer` en cada migración, verificación independiente al final de la etapa sobre T3, T6 y T8 (los que nombran ítems), commit propio para cada uno.

### Dependencias, rama y paralelo

Rama `feat/v2-e15-vivo-completo` desde `main` con E13 T3 y T8 ya fusionadas. En paralelo con E16 (no comparten funciones ni archivos de `src/`; migraciones en días distintos). E20 espera a E15 (feedback tras cierre). E18 T8 (reemplazo en vivo) espera a E15.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Interrumpir y reanudar la jornada | B.2 L2036–2052, 2107 (verificado en B.4); C ítem 10 | T3–T5 en verde, E2E de interrumpir y reanudar. |
| Cierre con confirmación, «No ejecutadas», resumen posterior | B.2 L207–213; C ítem 11; B.5 1.4 | T2: quién cerró visible y actividad en curso cerrada con marca. |
| Cambios durante el vivo | B.2 L883, 1059–1116; C ítem 11 | T6–T7. |
| Facultad de vivo del Integrante de Programa | B.2 L1429–1447; C ítem 19; B.5 1.5 | T8. |
| Cesión del control sin listar | B.2 L179–181, 215; B.3 ítem 22 | T9, con aceptación de un toque (P15). |
| Reglas finas del relevo | B.2 L191–193 | «Vuelve antes de 30 s» ya probado (`odd/tasks/v2-e10-relevo-vivo.md` L4); «pierde confirmación» en T10. |
| Dos cuentas con el mismo nombre en «Ceder a…» | D4; acta L2305 | T9. |

---

## 7. E16 — Invitaciones: modelo mixto

**Resultado:** invitar a un equipo siempre pide que la persona acepte (por equipo); las invitaciones a Administración y a Pastor entran directas. Quien invitó se entera y queda historial.

**Decisión que manda (PENDIENTES §0, §6 y §7, P2):** aceptación por equipo siempre; entran directas la invitación a Administración y la invitación a Pastor (P2, confirmado dos veces). Reemplaza la «entrada directa para todo» de la etapa 3 (plan etapa 1, L129; `DECISIONS.md:643-645`). Declarado en «Reglas que cambian» del plan etapa 1 y en `DECISIONS.md` el 12/11/2026.

**Otras decisiones del 12/11/2026 que aplican:** P3, no se conservan «Otorgar acceso por correo» ni el aumento directo de nivel para equipos: subir de Integrante a Responsable también pide aceptación; bajar de nivel o sacar de un equipo se aplica directo con aviso (T7). P4, las invitaciones de equipo pendientes se convierten en ofertas a aceptar con su vigencia original, después de contarlas con una consulta de solo lectura que requiere el «sí» del propietario (T1–T2). P5, la única vía para invitar es Personas (E12 T3).

**Entra:** frontera directa/aceptación; aceptar o rechazar por equipo; cancelar por equipo; aviso a quien invitó e historial; solicitud con nota; Responsable que pide sumar a otro equipo; apodo y Web Share; subir de nivel con aceptación (P3). **No entra:** «Otorgar acceso por correo» como opción general de Administración para niveles de equipo y aumento directo de nivel (acta L667, L671): no se conservan (P3); reutilizar la solicitud de quien ya entró (ya aceptado por el propietario, `DECISIONS.md:653`).

### Requisitos

- **S1** Frontera: la decisión citada. Una invitación con Administración entra directa con correo verificado (como hoy, `DECISIONS.md:643`); la invitación con acceso Pastor también entra directa (P2); cualquier equipo o nivel queda como oferta que la persona acepta.
- **S2** Acta L663 «una persona con cuenta que recibe una invitación a varios equipos ve una sola notificación y decide aceptar o rechazar cada equipo por separado, sin motivo. Puede dejar equipos pendientes y responderlos después sin impedir la activación de los aceptados; los pendientes mantienen la vigencia de 30 días.» L664 persona nueva: igual tras verificar el correo. L665 «Ningún equipo aceptado inicialmente: la cuenta verificada queda creada sin acceso a esos equipos. Al ingresar, la persona ve sus invitaciones pendientes y puede responder […] Quien invitó ve que completó la cuenta pero todavía no aceptó equipos.» L662 «solo aceptar o rechazar, sin pedir ni ofrecer nota o motivo. Si rechaza, conserva sus accesos anteriores; quien invitó recibe una notificación interna y el historial registra "No aceptada".»
- **S3** Cancelar: acta L645 «quien invitó o Administración pueden cancelar por separado cada equipo todavía pendiente, sin afectar los ya aceptados». L646 «ese equipo figura como "Cancelada" y deja de ofrecer "Aceptar" y "Rechazar". La persona recibe una notificación interna, por ejemplo "Se canceló tu invitación a Sonido", sin correo.» L647 «al abrir una invitación vencida se muestra "Esta invitación venció"». L649 vencimiento durante el registro: «la invitación vencida no se vincula ni concede acceso. Se le explica que necesita una nueva.»
- **S4** Aviso e historial: acta L659 «se registra quién lo otorgó, qué acceso recibió y cuándo lo activó, y se notifica internamente a quien invitó. Administración puede consultar todo el historial, incluidas invitaciones creadas por Responsables de equipo o de Programa.»
- **S5** Persona con cuenta: acta L661 «proponer la incorporación a otro equipo mediante notificación interna con opciones de aceptar o rechazar, sin enviar correo; el acceso adicional se activa al aceptar. […] Una invitación para asumir una responsabilidad nueva, como pasar de Integrante a Responsable, también requiere aceptación previa». «La baja de un nivel o la salida de un equipo se aplica y se comunica por notificación interna, sin correo.»
- **S6** Solicitud propia con nota: acta L655 «la persona puede pedir sumarse a otro equipo y escribir una nota opcional de hasta 500 caracteres […] Pueden leerla quien solicitó, el Responsable del equipo destinatario y Administración; si el equipo no tiene Responsable, también Responsable de Programa […] Al aprobarse, se activa directamente su acceso como Integrante, sin pedirle que acepte otra vez».
- **S7** Pedido para otro equipo: acta L654 «el Responsable puede solicitar que la persona invitada también se sume a otro equipo, pero no concede ese acceso por sí mismo: la solicitud la resuelve el Responsable del equipo destinatario. […] El acceso solicitado al otro equipo requiere tanto aprobación como aceptación individual. Si el equipo destinatario no tiene Responsable designado, la solicitud llega a Responsable de Programa y Administración».
- **S8** Apodo y Web Share: acta L643 «Quien invita elige el acceso y puede añadir una referencia o apodo.» L634 «Web Share abre el selector nativo mediante acción del usuario […] Su resultado no prueba entrega ni lectura. Prever copia del enlace si no está disponible. No implica automatizar WhatsApp.»

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | Antes de migrar: contar invitaciones de equipo pendientes en producción con una consulta de solo lectura que requiere el «sí» del propietario (P4). La declaración del modelo en «Reglas que cambian» del plan etapa 1 y la decisión en `DECISIONS.md` ya se hicieron el 12/11/2026; al cerrar la etapa solo se completa `DECISIONS.md` con lo construido. | inline · requiere consentimiento | Lectura estructural y conteo registrado. |
| T2 | S1, S2 | Base: tabla `public.invitation_team_offers` (invitación, equipo, nivel, estado `pending/accepted/rejected/cancelled/expired`, vence a los 30 días, quién respondió y cuándo), RLS de lectura a la persona invitada, a quien invitó y a Administración; conversión de las invitaciones de equipo pendientes existentes en ofertas a aceptar que conservan su vigencia original (P4). | inline · `rls-reviewer` · verificación independiente | `tests/integration/invitation-offers.test.ts` (se crea): la persona ve sus ofertas y no las de otra; `anon` no ve nada; una invitación pendiente convertida conserva su vencimiento original. |
| T3 | S1, S2 | Canje: `claim_my_invitation` (`20261114090000_invitaciones_autoridad.sql:203`), `finish_directory_invitation` (efectiva en `20261114120000_invitaciones_endurecimiento.sql:11`) y `redeem_member_link` (efectiva en E12 `20261120090000`) crean ofertas en vez de aplicar niveles de equipo; Administración y Pastor siguen directos (P2) con `private.apply_access_additive` (`20261114090000:182`). | inline · `rls-reviewer` · verificación independiente | `tests/integration/v2-invitaciones.test.ts` (existe; 40 pruebas): invitación de Integrante deja oferta pendiente sin permisos; invitación de Administración entra directa como hoy; invitación de Pastor entra directa; las pruebas que hoy esperan entrada directa de equipos cambian a propósito y se anotan. |
| T4 | S2 | Responder: RPC `respond_invitation_offer(p_offer, p_accept)` que aplica el nivel con la regla aditiva al aceptar; bandeja en Inicio con una sola notificación agrupada (`src/components/invitation-offers.tsx`, se crea; patrón de la invitación de ensayo en Inicio 6B); «Ningún equipo aceptado» (L665). | inline | Integración: aceptar uno y dejar otro pendiente activa solo el aceptado; aceptar dos veces no duplica; rechazar conserva lo anterior y avisa a quien invitó. |
| T5 | S3 | Cancelar por equipo y vencimientos: `cancel_invitation_offer`, aviso «Se canceló tu invitación a …», textos de enlace vencido y cancelado en `/unirse`; vencimiento durante el registro. | inline | Integración: cancelar una oferta no toca las aceptadas; canje con la invitación vencida no concede nada y lo explica. |
| T6 | S4 | Aviso a quien invitó (activación, «No aceptada») y historial consultable: Administración todo; quien invitó lo suyo. Pantalla en Administración (`administracion/page.tsx`, estados de `src/lib/invitations.ts:17`). | inline · `rls-reviewer` | Integración: un Responsable no ve el historial de invitaciones de otro equipo. |
| T7 | S5 | Persona con cuenta existente (P3): la invitación llega por aviso interno con aceptar/rechazar; pasar de Integrante a Responsable también es oferta (no queda aumento directo de nivel ni «Otorgar acceso por correo» para equipos); bajar de nivel o sacar de un equipo se aplica directo y avisa. Ajustar `save_member_access` solo en el camino de invitación (a confirmar la definición efectiva: la tocan once migraciones, la última `20261114090000`). | inline · `rls-reviewer` | `tests/integration/my-team-invitation.test.ts` (existe) y `tests/integration/invitation-offers.test.ts`. |
| T8 | S6 | Nota de hasta 500 caracteres en `team_join_requests` (`20261105030000_team_join_requests.sql:15`, sin columna de nota) con lectura restringida; formulario (`src/components/team-request-form.tsx`, `src/app/completar-perfil/teams-action.ts`) y bandeja (`src/components/team-request-inbox.tsx`, `src/lib/team-request-inbox.ts`). | inline · `rls-reviewer` | `tests/integration/team-join-requests.test.ts` (existe): otro Integrante del equipo destino no lee la nota; 501 caracteres falla. |
| T9 | S7 | Pedido del Responsable para otro equipo: solicitud que resuelve el Responsable destino (o Responsable de Programa y Administración si no hay); al aprobarse, la persona recibe una oferta (doble paso). | inline · `rls-reviewer` | Integración: el Responsable que pide no puede aprobar; sin Responsable destino resuelve Programa. |
| T10 | S8 | Referencia o apodo al crear la invitación o el enlace; «Compartir» con `navigator.share` y copia de respaldo en `src/components/team-invitations.tsx` (ya copia, `:165`) y `src/lib/share.ts`. | inline | `tests/share.test.ts` (existe): sin `navigator.share` cae a copiar; el texto no promete entrega. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261122090000_invitation_team_offers.sql` | se crea | T2 |
| `supabase/migrations/20261122100000_invitation_claim_offers.sql` | se crea | T3 |
| `supabase/migrations/20261122110000_invitation_offer_responses.sql` | se crea | T4, T5 |
| `supabase/migrations/20261122120000_invitation_history_notices.sql` | se crea | T6 |
| `supabase/migrations/20261122130000_existing_account_offers.sql` | se crea | T7 |
| `supabase/migrations/20261122140000_join_request_note.sql` | se crea | T8 |
| `supabase/migrations/20261122150000_cross_team_request.sql` | se crea | T9 |
| `supabase/migrations/20261122160000_invitation_reference.sql` | se crea | T10 |
| `src/components/invitation-offers.tsx` | se crea | T4 |
| `src/app/(interno)/inicio/page.tsx`, `src/app/(interno)/avisos/page.tsx`, `src/lib/notifications/model.ts` | existen, se modifican | T4, T5 |
| `src/app/unirse/page.tsx`, `src/app/unirse/actions.ts`, `src/lib/invitations.ts` | existen, se modifican | T3, T5 |
| `src/app/(interno)/administracion/page.tsx`, `src/app/(interno)/administracion/inline-actions.ts` | existen, se modifican | T6 |
| `src/components/team-invitations.tsx`, `src/components/program-invitations.tsx`, `src/app/(interno)/mi-area/invitaciones-actions.ts`, `src/app/(interno)/personas/invitaciones-actions.ts`, `src/lib/directory-invitation.ts` | existen, se modifican | T3, T7, T10 |
| `src/components/team-request-form.tsx`, `src/components/team-request-inbox.tsx`, `src/lib/team-request.ts`, `src/lib/team-request-inbox.ts`, `src/app/completar-perfil/teams-action.ts`, `src/app/(interno)/team-request-actions.ts` | existen, se modifican | T8, T9 |
| `src/lib/share.ts` | existe, se modifica | T10 |
| `tests/integration/v2-invitaciones.test.ts`, `team-join-requests.test.ts`, `my-team-invitation.test.ts`, `invitation-preapproval.test.ts`, `team-request-inbox.test.ts` | existen, se amplían | T3–T9 |
| `tests/integration/invitation-offers.test.ts` | se crea | T2–T7 |
| `tests/invitations.test.ts`, `tests/unirse-actions.test.ts`, `tests/team-request.test.ts`, `tests/share.test.ts`, `tests/directory-invitation.test.ts` | existen, se amplían | T3–T10 |
| `tests/concurrency/real-postgres.test.ts` | existe, se amplía (aceptar frente a cancelar la misma oferta) | T5 |
| `tests/e2e-auth/invitation-offers.spec.ts` | se crea | cierre |

### Datos

Ocho migraciones. La de T2/T3 cambia datos de invitaciones pendientes existentes (P4: pasan a ofertas con su vigencia original): ensayar antes en copia local con `scripts/rehearsal-v2/run.sh` (existe). Avisos nuevos con el patrón de tipos de `20261118090000_team_notes_notice_kinds.sql`.

### Pruebas

Integración con negativos: canje con correo distinto; enlace vencido o cancelado; dos cuentas que canjean a la vez; oferta ajena; Responsable que intenta resolver su propio pedido; nota leída por quien no corresponde; `anon`. Regresión: invitación de Administración igual que hoy; invitación de Pastor directa; enlace de un solo uso, hash y 30 días igual que hoy. E2E: invitar a dos equipos, aceptar uno, cancelar el otro.

### Riesgo

Ítems 2 (puerta de entrada: quién recibe qué acceso), 3 (cambia el comportamiento de canje que consumen `/unirse`, Inicio y Administración), 1 (conversión de invitaciones pendientes) y 4 (aceptar frente a cancelar). `rls-reviewer` por migración; verificación independiente sobre T2 y T3 con commit propio.

### Dependencias, rama y paralelo

Rama `feat/v2-e16-invitaciones-mixtas` desde `main` con E12 fusionada. En paralelo con E15. E17 espera a E16.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Modelo de invitación de la etapa 3 simplificado sin declarar | B.2 L661–670; B.3; B.5 1.1; C ítems 2 y 3 | Declarado el 12/11/2026 (plan etapa 1 y `DECISIONS.md`); T1 cuenta las pendientes; T2–T5 en verde. |
| Cancelar por equipo; vencimiento durante el registro | B.2 L645–647, 649 | T5. |
| Aviso a quien invitó e historial | B.2 L659; C ítem 4 | T6. |
| Persona con cuenta: aviso interno, aceptar o rechazar | B.2 L661–665 | T4 y T7. |
| Aumento directo de nivel | B.2 L671 | No se conserva (P3): T7 hace que subir de nivel pida aceptación. |
| Solicitud propia con nota; pedido para otro equipo | B.2 L654–655; C ítem 4 | T8 y T9. |
| Web Share, WhatsApp, apodo | B.2 L631–635, 643; C ítem 4 | T10 (WhatsApp sin integración, `AGENTS.md:27`). |

---

## 8. E17 — Cuentas y equipos

**Resultado:** los equipos cambian de Responsable sin perder el control de sus facultades, las salidas y suspensiones tienen efectos claros, «Stream» se ve como «Transmisión» y las notas siguen las reglas de acceso del acta.

**Decisiones que mandan (PENDIENTES L150–151):** «"Stream" pasa a llamarse **Transmisión** (video y cámaras) y "Sonido Stream" sigue (audio de la transmisión). La clave interna `stream` no cambia; solo el nombre visible.» «Notas (se rehace en E17): mecanismo propio como el acta: se registra quién pierde y quién recupera acceso al cambiar su equipo o su confirmación; al volver a un equipo no se recuperan las notas. Es alto riesgo (contenido privado). Reemplaza la "simplificación" de la etapa 8.»

**Entra:** PENDIENTES §6 fila E17 más retirar a un Integrante (acta L94) y lo que la etapa 8 no recogió de las notas. **No entra:** mensajes del Pastor (diferido); historial general de acciones (E21).

### Requisitos

- **S1 Transmisión:** la decisión citada. El acta L66 dice que los equipos base no se renombran: la excepción es solo del nombre visible, decidida por el propietario.
- **S2 Historial de facultades:** acta L80 «El historial registra facultad, autor y fecha, y la pantalla explica qué permite antes de activarla.»
- **S3 Sucesión y autonomía:** acta L82 «si cambia la persona Responsable de Programa, la nueva hereda la capacidad de gestionar las facultades de los equipos sin Responsable creados por responsables de Programa y recibe un aviso de los equipos que gestiona.» L84 «Cuando se nombra un Responsable y acepta, el equipo pasa a ser autónomo; se conservan las facultades individuales habilitadas y el nuevo Responsable recibe un resumen para revisarlas. Si vuelve a quedar sin Responsable, Programa recupera la gestión […] Se avisa a los Integrantes quién gestiona el equipo en cada cambio.» L965 «Al nombrar Responsable, explicar que debe aceptar antes de que el equipo pase a ser autónomo».
- **S4 Salida y regreso:** acta L90 «Al salir del equipo se desactivan sus facultades individuales allí; si vuelve, comienzan desactivadas […] Quien deja de ser Responsable de Programa pierde la facultad de gestionar esos permisos por ese acceso, aunque haya creado el equipo.»
- **S5 Retirar a un Integrante:** acta L94 «La persona conserva su cuenta y accesos a otros equipos, recibe una notificación interna y el cambio queda en el historial con autor y fecha. Se quitan sus asignaciones futuras de ese equipo, incluso las confirmadas, y se avisa al Responsable del equipo y a Programa para buscar reemplazo.»
- **S6 Directorio para Integrantes:** acta L92 «pueden consultar nombres de compañeros de sus equipos, Responsables de otros equipos y Administración, además de las personas asignadas a reuniones y tareas que tengan autorizadas. Teléfono, correo y otros datos personales de contacto no se abren por defecto.»
- **S7 Suspensión:** acta L896 «Una cuenta suspendida conserva sus asignaciones futuras para revisión, pero no cuentan como confirmadas para cobertura mientras dure la suspensión.» L963 «marcarlas para revisión y avisar a Responsables de equipo y Programa. Si la persona conducía un equipo, avisar a Administración […] Al reactivar la cuenta no devolver automáticamente una asignación que otra persona ya cubrió. Registrar suspensión y reactivación con autor y fecha».
- **S8 Eliminación de cuenta:** acta L961 «Al eliminar una cuenta, advertir específicamente y pedir confirmación explícita; no inferir borrado automático de la ficha de persona ni de sus antecedentes. Antes de confirmar mostrar efectos conocidos y asuntos que requieren revisión». L959 «Diferenciar retirar de un equipo, suspender o retirar un acceso general y eliminar una cuenta.» Decidido (P11): desactivación definitiva, estado «eliminada», sin borrar la fila de Auth hasta decidir la retención.
- **S9 Notas:** la decisión citada, con el acta: L151 «al dejar de pertenecer al equipo destinatario, una persona pierde acceso a las notas particulares […] Si la persona vuelve al equipo, no recupera automáticamente las notas anteriores; recibe las nuevas». L152 lo mismo para notas generales. L150 confirmación perdida y recuperada. L153 «cuando una persona pierde el acceso a una nota, el aviso correspondiente desaparece de su bandeja». L154 «vuelve a recibir un aviso interno […] Evitar avisos duplicados». L142 «Cada respuesta nueva genera aviso interno a la autora y a las personas autorizadas, excepto quien respondió.» L144 «si llega una respuesta a una nota archivada, vuelve a aparecer». L137 (aviso de L136): «Administración puede tanto leer como responder las notas generales».
- **S10 Responsable de participación:** acta L921 «el Responsable del equipo puede elegir durante la preparación a la persona responsable o prioritaria entre quienes dieron su OK; Responsable de Programa o Administración también pueden designarla […] Si todavía no se eligió, mostrar "Falta elegir responsable". Este pendiente no impide publicar».

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | Migración: `update public.teams set name='Transmisión' where area_key='stream' and name='Stream'` (el disparador `guard_base_team` deja pasar sin `auth.uid()`, `20261103090000_team_protection.sql:30`); `private.area_key_for` acepta `transmision` además de `stream` (definición en `20261112100000_sonido_stream.sql:14-18`); `ensure_base_teams` crea con «Transmisión» (`:20-30`). En `src/` no hay el literal «Stream» (verificado). | inline · `rls-reviewer` | `tests/integration/v2-sonido-stream.test.ts` y `program-area-key.test.ts` (existen): el equipo `stream` se llama «Transmisión»; «Sonido Stream» sin cambios; crear otro equipo «Transmisión» sigue bloqueado. |
| T2 | S2 | Historial de facultades: tabla privada de eventos por cambio en `member_faculties` (disparador), autor y fecha; lista en «Equipo del área» (`src/app/(interno)/mi-area/equipo/page.tsx`) y explicación previa (`src/lib/member-faculties.ts:18`). | inline · `rls-reviewer` | `tests/integration/faculty-history.test.ts` (se crea): activar y desactivar deja dos eventos; un Integrante no lee el historial de otro equipo. |
| T3 | S3 | Sucesión y aceptación: nombrar Responsable crea una propuesta que la persona acepta (`set_team_responsible`, `20261112140000_programa_gestiona_equipos.sql`); al aceptar, autonomía y resumen de facultades; sin Responsable, vuelve `private.can_manage_faculties`; avisos a Integrantes y al nuevo Responsable de Programa. | inline · `rls-reviewer` · verificación independiente | `tests/integration/team-responsible-succession.test.ts` (se crea): antes de aceptar, Programa sigue gestionando; después, no; quien deja de ser Responsable de Programa pierde la gestión. |
| T4 | S4 | Salida y regreso: comprobar que las facultades no sobreviven a la membresía (`DECISIONS.md:633` dice que ya hay bloqueo) y que al volver empiezan apagadas; si ya funciona, queda la prueba. | inline | `tests/integration/v2-facultades.test.ts` (existe): salir y volver → facultades apagadas. |
| T5 | S5 | Retirar Integrante: RPC que quita asignaciones futuras de ese equipo (también confirmadas), avisa a la persona, al Responsable y a Programa, y registra autor y fecha; `removeTeamMember` (`src/app/(interno)/personas/actions.ts:225`) la usa (RPC actual que llama: a confirmar). | inline · `rls-reviewer` | `tests/integration/member-removal.test.ts` (se crea): asignación futura confirmada desaparece y avisa; la pasada queda; otros equipos intactos. |
| T6 | S6 | Directorio para Integrantes: contrastar con lo vigente (`20261105020000_collaborator_people_directory.sql`; `DECISIONS.md:600`) y sumar «personas asignadas a reuniones y tareas que tengan autorizadas» si falta. | inline · `rls-reviewer` | `tests/integration/collaborator-people-directory.test.ts` (existe): ve a una persona asignada en su reunión; no ve teléfono ni correo. |
| T7 | S7 | Suspensión: asignaciones futuras marcadas «para revisión», fuera de la cobertura (SQL de `meeting_summary_core` y `src/lib/staffing/coverage.ts`), avisos; reactivar no devuelve puestos ya cubiertos; registro. `suspendMember` en `administracion/actions.ts:65` (RPC `set_member_status`). | inline · `rls-reviewer` · verificación independiente | `tests/integration/account-suspension.test.ts` (se crea) y `tests/staffing.test.ts` (existe): suspendida confirmada no suma cobertura; un crítico así no deja verde. |
| T8 | S8 | Eliminar cuenta como desactivación definitiva (P11): estado «eliminada», sin borrar la fila de `auth.users` hasta decidir la retención; confirmación explícita con efectos; no borra la persona ni el historial. Qué datos de perfil e identidades se quitan: ver PENDIENTES §7, «Para aclarar». Hoy no existe (`src/lib/directory-invitation.ts:15`: «Never deletes Auth accounts»). | inline · `rls-reviewer` · verificación independiente | `tests/integration/account-deletion.test.ts` (se crea): la cuenta eliminada no entra; la persona y su historial quedan; nadie salvo Administración puede hacerlo. |
| T9 | S9 | Notas (datos y reglas): tabla de eventos de acceso por persona y nota (perdió/recuperó, motivo); `private.note_can_read` (`20261118100000_team_notes.sql`, ajustada en `20261118110000` y `20261118120000`) deja de devolver notas anteriores al regreso al equipo (corte por fecha de ingreso); confirmación perdida y recuperada para notas de reunión. | inline · `rls-reviewer` · verificación independiente | `tests/integration/team-notes.test.ts` (existe, 22): salir y volver no recupera la nota vieja y sí recibe la nueva; la autora conserva; Administración no lee la particular. |
| T10 | S9 | Notas (avisos y bandeja): el aviso desaparece al perder acceso; vuelve al recuperar la confirmación sin duplicar; respuesta avisa a autora y destinatarios salvo a quien respondió; archivada reaparece con una respuesta; Administración responde notas generales (`src/lib/team-notes.ts`, `src/app/(interno)/notas/*`). | inline · `rls-reviewer` | `tests/integration/team-notes.test.ts` y `tests/team-notes-page.test.ts` (existe). |
| T11 | S10 | Responsable de participación por reunión: campo por equipo y reunión entre quienes dieron «puedo»; «Falta elegir responsable» en Puestos y resumen; no bloquea publicar. | inline · `rls-reviewer` | `tests/integration/participation-lead.test.ts` (se crea): solo elige el Responsable del equipo, Programa o Administración; publicar sin elegir funciona. |
| T12 | docs | `DECISIONS.md` (cómo quedó construido: Transmisión, sucesión, suspensión, eliminación, notas; las decisiones de Transmisión, notas y P11 ya están anotadas desde el 12/11/2026), plan etapa 1 (etapa 8: reemplazar la «simplificación»), `docs/ROLES-V2.md` y diagramas de la sección 11 del acta (ver §14), `STATUS.md`, `PENDIENTES.md`. | inline | Lectura estructural. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261123090000_team_display_transmision.sql` | se crea | T1 |
| `supabase/migrations/20261123100000_faculty_history.sql` | se crea | T2 |
| `supabase/migrations/20261123110000_team_responsible_acceptance.sql` | se crea | T3 |
| `supabase/migrations/20261123120000_member_removal_effects.sql` | se crea | T5 |
| `supabase/migrations/20261123130000_integrante_directory_scope.sql` | se crea solo si T6 encuentra una brecha (a confirmar) | T6 |
| `supabase/migrations/20261123140000_suspension_effects.sql` | se crea | T7 |
| `supabase/migrations/20261123150000_account_deletion.sql` | se crea | T8 |
| `supabase/migrations/20261123160000_note_access_events.sql` | se crea | T9 |
| `supabase/migrations/20261123170000_note_notices.sql` | se crea | T10 |
| `supabase/migrations/20261123180000_participation_lead.sql` | se crea | T11 |
| `src/app/(interno)/mi-area/equipo/page.tsx`, `src/lib/member-faculties.ts`, `src/app/(interno)/mi-area/actions.ts` | existen, se modifican | T2–T4 |
| `src/app/(interno)/personas/actions.ts`, `src/app/(interno)/personas/page.tsx`, `src/components/directory/team-panels.tsx` | existen, se modifican | T3, T5, T6 |
| `src/app/(interno)/administracion/actions.ts`, `src/app/(interno)/administracion/page.tsx`, `src/app/(interno)/administracion/personas/[userId]/page.tsx` | existen, se modifican | T7, T8 |
| `src/lib/staffing/coverage.ts` | existe, se modifica | T7 |
| `src/lib/team-notes.ts`, `src/app/(interno)/notas/page.tsx`, `src/app/(interno)/notas/[id]/page.tsx`, `src/app/(interno)/notas/actions.ts` | existen, se modifican | T9, T10 |
| `src/app/(interno)/cronograma/[id]/puestos/page.tsx`, `src/app/(interno)/cronograma/[id]/resumen/page.tsx` | existen, se modifican | T11 |
| `tests/integration/v2-sonido-stream.test.ts`, `program-area-key.test.ts`, `program-area-seed.test.ts`, `team-protection.test.ts`, `v2-facultades.test.ts`, `v2-programa-equipos.test.ts`, `area-team.test.ts`, `collaborator-people-directory.test.ts`, `team-notes.test.ts`, `rls.test.ts` | existen, se amplían | T1–T10 |
| `tests/integration/faculty-history.test.ts`, `team-responsible-succession.test.ts`, `member-removal.test.ts`, `account-suspension.test.ts`, `account-deletion.test.ts`, `participation-lead.test.ts` | se crean | T2–T11 |
| `tests/directory.test.ts`, `tests/helpers/music-fixture.ts` | existen; nombran «Stream»: revisar en T1 | T1 |

### Datos

Diez migraciones (una condicional). T1 y T8 cambian datos existentes (nombre de un equipo base; estado de cuentas): ensayo previo en copia local. T9 cambia quién lee notas privadas: verificación independiente obligatoria.

### Pruebas

Matriz de notas del acta como casos (salir/volver, confirmar/desconfirmar, mención, Administración, autora, eliminada); suspensión frente a cobertura con crítico; eliminación sin pérdida de historial; sucesión con dos Responsables de Programa; regresión de `area_key_for` para los otros cinco equipos.

### Riesgo

Ítems 1 (renombre y eliminación de cuentas), 2 (facultades, suspensión, notas privadas), 3 (nombre visible de un equipo base que consumen pantallas y pruebas) y 4 (aceptación del cargo frente a nuevo nombramiento). `rls-reviewer` por migración; verificación independiente sobre T3, T7, T8 y T9.

### Dependencias, rama y paralelo

Rama `feat/v2-e17-cuentas-equipos` desde `main` con E16 fusionada. Sin paralelo (toca permisos de base que leen E18–E20).

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| «Stream» y «Sonido Stream» sin diferencia | A, Sev. 3, capt. 04/05 | T1. |
| Historial de facultades | B.2 L80; C ítem 6; B.5 2.11 | T2. |
| Sucesión de Responsable, autonomía | B.2 L82–90; C ítem 6; B.3 ítem 1 | T3, T4. |
| Directorio para Integrantes | B.2 L92; C ítem 5 | T6. |
| Retirar a un Integrante | B.2 L94 (verificado B.4); C ítem 5 | T5. |
| Notas: aviso a la autora, reaparición, pérdida y recuperación | B.2 L137, 142–144, 153–155; B.3 ítem 3 | T9, T10. |
| Suspensión y eliminación de cuenta | B.2 L959–963; C ítem 7; B.5 2.12 | T7, T8. |
| Responsable de participación por reunión | B.2 L802–808, 921; C ítem 20 | T11 (el corte de 24 h de recordatorios va a E18 T4). |

---

## 9. E18 — Tareas y asignación

**Resultado:** las tareas tienen salida cuando alguien no puede hacerlas, avisan antes de vencer, y la asignación aprovecha la función principal sin pisar cruces de horario; el reemplazo durante la reunión queda registrado.

**Entra:** PENDIENTES §6 fila E18 más las pruebas de lectura de `area_tasks` (PENDIENTES §4); todas las acciones de tareas (cancelar, eliminar, reactivar, restaurar) y la confirmación por actividad (P10, decidido el 12/11/2026: **E18 crece de 12 a 15 tareas**); la hora personal de recordatorios (P12, decidido). **No entra:** bases y plazos relativos de plantilla (E19 T4); tareas independientes de reunión y delegación (diferidas en el plan etapa 1); retirar un equipo invitado durante el vivo (P9, decidido: los ensayos no tienen vivo, `STATUS.md:82`; queda en «Queda para después» del plan etapa 1).

### Requisitos

- **S1 «No puedo hacerla»:** acta L717 «la persona responsable puede indicar "No puedo hacerla" incluso después de haber aceptado la tarea. Mientras una persona propuesta considera asumir la responsabilidad, la tarea muestra "Necesita responsable".» L716, L718–721 (propuesta a una persona por vez, aceptar o rechazar, cancelar propuesta, sin colaboradores → «Necesita responsable» y aviso al Responsable o, sin él, a Responsable de Programa y Administración).
- **S2 Recordatorios:** acta L690 «Las tareas pendientes con fecha límite tienen un recordatorio el día anterior a las 17:00 por defecto o a la hora personal, agrupando las que venzan ese mismo día, y otro al vencerse.» L822 «si la tarea tiene solo fecha límite, vence a las 23:59 de ese día en Buenos Aires». L691 destinatarios. L692–695 hora personal (P12, decidido: entra solo la preferencia, 17:00 por defecto, con el corte de 24 h). L804–808 recordatorio de reunión y corte de 24 h.
- **S3 Función principal:** acta L746 «cada persona puede tener una función principal predeterminada por equipo […] Al indicar que está disponible para una reunión, se la asigna automáticamente al puesto correspondiente a esa función». L750 «si la reunión no tiene creado el puesto correspondiente, el Responsable del equipo lo agrega; Crono no lo crea automáticamente». L752–760 cambios, conflictos y excepciones (elección manual se conserva).
- **S4 Cruces:** acta L762 «si al asignar se detecta que dos puestos requieren a la misma persona al mismo tiempo, Crono muestra el conflicto antes de guardar y permite cancelar o continuar con un motivo de excepción.» L764 automática con conflicto queda sin asignar. L2483 «autorizar un cruce con motivo y proponer un reemplazo corresponde al Responsable del equipo que asigna, Responsable de Programa y Administración; no se concede por la sola facultad individual de asignar.» L2485 excepción de Integrante de Programa con «Puede asignar».
- **S5 Reemplazo en la reunión:** acta L770–790: «Necesita reemplazo», propuesta y aceptación específica, una por vez, sin cuenta con registro manual, regreso de la persona original, cobertura sin cubrir mientras tanto.
- **S6 Reuniones idénticas:** acta L2105 «Encuentros con idénticos inicio y fin: elegir uno. Cruces parciales: permitir ambos con advertencia».
- **S7 Disponibilidad que no cargó:** acta L1790 «permitir crear el borrador aun si no se pueden cargar las respuestas de disponibilidad, con advertencia». L1792 «"Reintentar" antes de crear o "Crear borrador igual". En el borrador, mostrar una nota persistente en "Personas y puestos" con "Reintentar carga" […] al éxito, retirarla y mostrar "Disponibilidad actualizada" […] Al publicar con esta disponibilidad aún sin cargar, advertir en la ventana y permitir continuar». L1794–1796 recuperación parcial e idempotente.
- **S8 Retirar equipo invitado ya aceptado:** acta L1642 «Para retirar a un equipo que ya aceptó, pedir confirmación y avisar a su Responsable y a las personas asignadas de ese equipo. Conservar invitación, aceptación y retiro con fecha y autor». L1644 efectos en reunión futura; L1646 tareas dejan de contar y nueva invitación pide nueva aceptación.
- **S9 Lectura de `area_tasks`:** «Pruebas de integración de lectura de `area_tasks` (sugerido por la revisión de acceso de la etapa 6).» (PENDIENTES L98)
- **S10 Cancelar y reactivar tareas (P10):** acta L708 «cancelar y eliminar son acciones distintas. Una tarea cancelada deja de afectar la preparación del equipo y deja de generar recordatorios; se avisa internamente a sus personas asignadas. Pueden cancelarla el Responsable del equipo y Administración; si no hay Responsable del equipo, también Responsable de Programa.» L709 «al cancelar se solicita un motivo y la tarea permanece en el historial como "Cancelada"; una persona autorizada puede reactivarla si fue un error.» L710 «Al reactivarse vuelve pendiente o se muestra vencida si ya pasó su fecha límite; se avisa internamente a las personas asignadas.»
- **S11 Eliminar y restaurar tareas (P10):** acta L709 «La eliminación se reserva a tareas creadas por error: desaparecen de la lista, pero el historial conserva quién las eliminó y cuándo.» L710 pueden eliminar el Responsable del equipo y Administración; sin Responsable, también Responsable de Programa. L711 «antes de eliminar se pide confirmación, explicando que la tarea desaparecerá de la lista, y un motivo breve. […] Administración puede restaurarla si la eliminación fue un error; recupera sus datos y asignaciones anteriores y vuelve pendiente para revisar su estado.» L712 «Si ya pasó su fecha límite, queda pendiente y se muestra "Vencida"; si la fecha es futura, se programan los recordatorios que aún no hayan ocurrido. La asignación de una persona que ya no pertenece al equipo queda pendiente de revisión, sin reactivarse automáticamente. El historial registra quién restauró la tarea y cuándo.»
- **S12 Confirmar actividades específicas (P10):** acta L2100 «Confirmar toda la reunión una vez; actividades específicas se responden separadamente.»

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S9 | Red de seguridad antes de tocar tareas: pruebas de quién lee `area_tasks` y `meeting_tasks_for_me` (`20261116090000_me_encargo.sql`). | inline | `tests/integration/area-tasks-read.test.ts` (se crea): Integrante de otro equipo no lee; notas privadas no salen. (Prueba de regresión: debe pasar ya.) |
| T2 | S1 | «No puedo hacerla», «Necesita responsable», propuesta y aceptación, cancelación de propuesta; avisos; historial. | inline · `rls-reviewer` | `tests/integration/task-cant-do.test.ts` (se crea): aceptar y cancelar a la vez → gana la primera guardada; sin colaboradores avisa a Programa si no hay Responsable. |
| T3 | S2 | Vencimiento y recordatorios: el día anterior a las 17:00 y al vencer, agrupados por persona y día, sin duplicar en reintentos; trabajo programado con el patrón `cron.schedule` existente (`20261016192417_sprint5_feedback_scheduler.sql`, `20261022120100_assignment_notice_extras.sql`). | inline · `rls-reviewer` | `tests/integration/task-reminders.test.ts` (se crea): dos tareas del mismo día → un aviso; tarea terminada → sin aviso; correr dos veces → un aviso. |
| T4 | S2 | Hora personal en Configuración (`src/app/configuracion/page.tsx`), solo la preferencia con 17:00 por defecto, y corte de 24 h de recordatorios de reunión (L804–808) (P12, decidido). | inline · `rls-reviewer` | Integración: cambiar la hora a una futura del mismo día reprograma; con menos de 24 h para la reunión no reenvía. |
| T5 | S3 | Función principal por persona y equipo (datos y pantalla), con aviso cuando la cambia la persona o el Responsable. Base: `team_member_functions` (prueba `tests/integration/team-member-functions.test.ts` existe; migración exacta: a confirmar). | inline · `rls-reviewer` | `tests/integration/primary-function.test.ts` (se crea): la persona elige entre sus funciones del equipo; no la de otro equipo. |
| T6 | S3 | Asignación automática al decir «puedo» (`respond_availability`, `20261115090000_availability_dates.sql`; `private.confirm_if_available`, `DECISIONS.md:660`): al puesto de su función si existe y no hay cruce; «Disponible sin puesto» si no; elección manual se conserva. | inline · `rls-reviewer` · verificación independiente | `tests/integration/availability-dates.test.ts` (existe): «puedo» con puesto existente asigna confirmado; sin puesto queda disponible; con cruce no asigna. |
| T7 | S4 | Cruces al asignar con motivo, solo para quien puede autorizarlo (L2483–2485); se apoya en la detección de la etapa 4 (`20261115120000_availability_cross_team.sql`). | inline · `rls-reviewer` | `tests/integration/schedule-conflicts.test.ts` (se crea): Integrante con «Puede asignar» no autoriza el cruce; el Responsable sí, con motivo guardado. |
| T8 | S5 | Reemplazo durante la reunión: «Necesita reemplazo», propuesta y aceptación, sin cuenta, regreso; reutilizar `private.block_replacements` (`20261016162029_sprint3_block_replacements.sql`) y `swap_requests` (`20261022150100_swap_requests.sql`) donde encajen. Pantalla en Puestos y aviso en la consola (sin tocar el control: E15 ya fusionada). | inline · `rls-reviewer` · verificación independiente | `tests/integration/live-replacement.test.ts` (se crea): propuesta aceptada y cancelada a la vez → gana una; cobertura sin cubrir hasta aceptar. |
| T9 | S6 | Reuniones idénticas: al crear, advertir y elegir; cruces parciales con advertencia. | inline | `tests/integration/identical-meetings.test.ts` (se crea). |
| T10 | S7 | Disponibilidad que no cargó: «Crear borrador igual», nota persistente con «Reintentar carga», recuperación silenciosa e idempotente, advertencia al publicar. Creación en `src/app/(interno)/cronograma/actions.ts`; nota en el editor o en Puestos (lugar exacto a confirmar). | inline · `rls-reviewer` | `tests/integration/availability-link-recovery.test.ts` (se crea): reintentar dos veces no duplica vínculos; recuperación parcial conserva lo hecho. |
| T11 | S8 | Retirar equipo invitado ya aceptado en reunión futura: `cancel_rehearsal_invitation` hoy solo cancela pendientes (`20261117100000_team_rehearsals_rpc.sql:84-92`); RPC nueva de retiro con efectos de L1644–1646. Durante el vivo no (P9: diferido). | inline · `rls-reviewer` | `tests/integration/team-rehearsals-invitations.test.ts` (existe): retirar quita asignaciones y acceso de ese equipo, avisa y conserva historial; reinvitar pide aceptar. |
| T12 | S10 | Cancelar y reactivar tareas: estado «Cancelada» con motivo (hoy `area_tasks.status` solo admite `active` y `proposed`, `20261103091700_task_proposals.sql:17`), fuera de la preparación y de los recordatorios de T3; reactivar vuelve a pendiente o «Vencida»; avisos a asignados; historial; permisos de L708 y L710. Puede ejecutarse antes de T3 (se numeró al final para no mover referencias). | inline · `rls-reviewer` | `tests/integration/task-cancel-delete.test.ts` (se crea): cancelada no cuenta en la preparación ni genera recordatorio; un Integrante no puede cancelar; sin Responsable cancela Programa; reactivar con fecha pasada se ve «Vencida»; cancelar frente a reactivar a la vez gana una. |
| T13 | S11 | Eliminar y restaurar tareas: confirmación con motivo, la tarea desaparece de la lista y el historial conserva quién y cuándo; solo Administración restaura, con datos y asignaciones anteriores; la asignación de quien ya no está en el equipo queda pendiente de revisión; recordatorios futuros se reprograman. | inline · `rls-reviewer` · verificación independiente | `tests/integration/task-cancel-delete.test.ts`: eliminada no aparece y su historial sí; el Responsable no restaura; restaurar no reactiva a quien salió del equipo; restaurar con fecha futura programa solo los recordatorios pendientes. |
| T14 | S12 | Confirmar actividades específicas por separado de la reunión entera: la persona confirma la reunión una vez y responde aparte las actividades específicas en Confirmaciones (`src/app/(interno)/confirmaciones/page.tsx`, acción `respondAssignments` en `confirmaciones/actions.ts:7`); modelo de datos de la respuesta por actividad: a confirmar con la definición efectiva de las asignaciones por bloque. | inline · `rls-reviewer` | `tests/integration/activity-confirmation.test.ts` (se crea): confirmar la reunión no confirma una actividad específica; rechazar una actividad no retira la confirmación de la reunión; la cobertura cuenta cada una por separado. |
| T15 | docs | `DECISIONS.md` (cómo quedó construido; P9, P10 y P12 ya anotadas el 12/11/2026), `STATUS.md`, `PENDIENTES.md`. «Retirar equipo invitado en vivo» ya figura en «Queda para después» del plan etapa 1 desde el 12/11/2026. | inline | Lectura estructural. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261124090000_task_cant_do.sql` | se crea | T2 |
| `supabase/migrations/20261124100000_task_reminders.sql` | se crea | T3 |
| `supabase/migrations/20261124110000_reminder_hour.sql` | se crea (P12) | T4 |
| `supabase/migrations/20261124120000_primary_function.sql` | se crea | T5 |
| `supabase/migrations/20261124130000_auto_assign_available.sql` | se crea | T6 |
| `supabase/migrations/20261124140000_schedule_conflict_reason.sql` | se crea | T7 |
| `supabase/migrations/20261124150000_live_replacement.sql` | se crea | T8 |
| `supabase/migrations/20261124160000_identical_meetings.sql` | se crea | T9 |
| `supabase/migrations/20261124170000_availability_link_recovery.sql` | se crea | T10 |
| `supabase/migrations/20261124180000_rehearsal_withdraw_team.sql` | se crea | T11 |
| `supabase/migrations/20261124190000_task_cancel_reactivate.sql` | se crea | T12 |
| `supabase/migrations/20261124200000_task_delete_restore.sql` | se crea | T13 |
| `supabase/migrations/20261124210000_activity_confirmation.sql` | se crea | T14 |
| `src/components/area/task-form.tsx`, `src/lib/area-prep.ts`, `src/app/(interno)/mi-area/page.tsx`, `src/app/(interno)/mi-area/actions.ts`, `src/app/(interno)/cronograma/[id]/equipos/[teamId]/page.tsx` | existen, se modifican | T2, T3, T12, T13 |
| `src/app/(interno)/confirmaciones/page.tsx`, `src/app/(interno)/confirmaciones/actions.ts` | existen, se modifican | T14 |
| `src/app/configuracion/page.tsx` | existe, se modifica | T4 |
| `src/components/directory/team-functions-form.tsx`, `src/app/(interno)/personas/create-actions.ts` (`saveTeamFunctions`, `:156`) | existen, se modifican | T5 |
| `src/app/(interno)/disponibilidad/page.tsx`, `src/app/(interno)/disponibilidad/actions.ts`, `src/app/(interno)/disponibilidad/equipo/page.tsx`, `src/lib/availability/model.ts` | existen, se modifican | T6 |
| `src/app/(interno)/cronograma/[id]/puestos/page.tsx`, `src/app/(interno)/cronograma/[id]/puestos/actions.ts`, `src/lib/staffing/people-matrix.ts`, `src/lib/staffing/coverage.ts` | existen, se modifican | T7, T8 |
| `src/components/live/live-console.tsx` | existe; solo el aviso «Necesita reemplazo» | T8 |
| `src/app/(interno)/cronograma/actions.ts`, `src/components/editor/new-meeting-form.tsx`, `src/components/editor/meeting-editor.tsx` | existen, se modifican | T9, T10 |
| `src/app/(interno)/ensayos/[id]/page.tsx`, `src/app/(interno)/ensayos/actions.ts`, `src/lib/rehearsal.ts` | existen, se modifican | T11 |
| `tests/integration/area-preparation.test.ts`, `area-task-claim.test.ts`, `task-proposals.test.ts`, `team-member-functions.test.ts`, `availability-dates.test.ts`, `people-matrix.test.ts`, `swap-requests.test.ts`, `team-rehearsals-invitations.test.ts` | existen, se amplían | T2–T11 |
| `tests/integration/area-tasks-read.test.ts`, `task-cant-do.test.ts`, `task-reminders.test.ts`, `primary-function.test.ts`, `schedule-conflicts.test.ts`, `live-replacement.test.ts`, `identical-meetings.test.ts`, `availability-link-recovery.test.ts`, `task-cancel-delete.test.ts`, `activity-confirmation.test.ts` | se crean | T1–T14 |
| `tests/concurrency/real-postgres.test.ts` | existe, se amplía (aceptar frente a cancelar propuestas; cancelar frente a reactivar) | T2, T8, T12 |

### Datos

Trece migraciones (antes «hasta diez»: la de T4 deja de ser condicional por P12 y P10 suma tres). T6 cambia asignaciones automáticamente: idempotente y sin tocar elecciones manuales. T12 amplía el `check` de `area_tasks.status` (las filas existentes, `active` o `proposed`, siguen válidas). T13 oculta y restaura tareas existentes sin borrar su fila ni su historial. Los recordatorios usan Buenos Aires (acta L693).

**Tamaño (P10):** la etapa pasa de 12 a 15 tareas. Las acciones nuevas se separan en tres unidades para que ninguna supere el orden de ~400 líneas cambiadas: T12 (cancelar y reactivar, que tocan preparación y recordatorios), T13 (eliminar y restaurar, que tocan historial y datos existentes) y T14 (confirmación por actividad, que toca Confirmaciones y cobertura). Es la etapa más grande del plan.

### Pruebas

Negativos de alcance (facultad de un equipo usada en otro; Integrante de Programa fuera de los equipos de la reunión), carreras de aceptación, cobertura con crítico en «Necesita reemplazo», recordatorios sin duplicar y con la reunión cancelada; tarea cancelada o eliminada sin recordatorios; restauración por quien no es Administración rechazada; confirmación por actividad sin tocar la de la reunión.

### Riesgo

Ítems 2 (quién asigna, autoriza cruces, cancela, elimina y restaura), 4 (aceptaciones simultáneas; cancelar frente a reactivar), 1 (asignaciones cambiadas sin intervención; tareas eliminadas y restauradas) y 6 en recordatorios (difícil de ver sin prueba de tiempo). Verificación independiente sobre T6, T8 y T13.

### Dependencias, rama y paralelo

Rama `feat/v2-e18-tareas-asignacion` desde `main` con E17 (facultades) y E15 (consola) fusionadas. Sin paralelo. E19 T4 depende de T3. T12 conviene antes de T3 (los recordatorios deben excluir las canceladas) aunque esté numerada después.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Tareas: «No puedo hacerla», «Necesita responsable», recordatorios | B.2 L675–722; C ítem 14; B.5 2.6 | T2–T4. Bases y plazo relativo en E19 T4. |
| Tareas: cancelar, eliminar, reactivar y restaurar | B.2 L675–722 (L708–712); P10 | T12, T13. |
| Función principal y asignación automática | B.2 L746–760; C ítem 16; B.5 2.7 | T5, T6. |
| Cruces, retiro por no disponible, reemplazo en vivo | B.2 L762–790; C ítem 15 | T7, T8. |
| Alcance de «Puede asignar» por reunión; confirmar actividades | B.2 L2100, 2483–2487 | T7 y T14 (la confirmación por actividad entra por P10). |
| Reuniones que coinciden | B.2 L2105; C ítem 15 | T9. |
| Disponibilidad que no cargó | B.2 L1768–1796 (parte); C ítem 16 | T10. |
| Retiro del equipo invitado | B.2 L1636–1646; C ítem 21; B.5 1.3 | T11 (en reunión futura). Durante el vivo (L1648–1650): diferido por P9, en «Queda para después» del plan etapa 1. |
| Lectura de `area_tasks` | PENDIENTES §4 | T1. |

---

## 10. E19 — Editor, plantillas y series

**Resultado:** armar el cronograma es directo (insertar entre actividades, deslizar para borrar), las plantillas traen partes y tareas con plazo, las reuniones habituales se preparan desde una base y las series se nombran y numeran.

**Entra:** PENDIENTES §6 fila E19 y la pantalla de tipos de reunión (Parte A). **No entra:** unir series duplicadas (acta L1778: «pendiente de una función futura»); renumeración de series en fechas pasadas (L1782: excepcional); eventos y jornadas (diferidos).

### Requisitos

- **S1 Insertar:** acta L1932 «permitir agregar entre dos actividades desde "Agregar aquí" o al final. Abrir una ventana para elegir tipo y completar datos básicos: nombre y duración […] Al cancelar, no crear una actividad vacía ni alterar el cronograma. Recalcular horas posteriores y final previsto». L1934 formulario (errores junto al campo, «Sin guardar» y reintentar, cruce de medianoche).
- **S2 Deslizar para borrar:** acta L1926 «deslizar horizontalmente un bloque hacia la izquierda muestra la acción "Borrar"; no borra por el gesto solo. Al tocar "Borrar", si el bloque contiene canciones, tareas o indicaciones, mostrar una ventana que explique su contenido antes de confirmar. Ofrecer también "Borrar" en el menú de la actividad.» L1928–1930 efectos (canciones quedan en Biblioteca; tareas solo del bloque se quitan; terminadas quedan en historial; bloque vacío se quita sin segunda ventana).
- **S3 Partes como plantilla:** acta L2137 «Personas autorizadas pueden crear bloques con partes y nombres propios y guardarlos como plantilla reutilizable.» L2139 «Cambiar una parte en una reunión afecta solo esa reunión, no la plantilla. La plantilla puede incluir indicaciones y tareas.»
- **S4 Tareas de plantilla con plazo relativo:** acta L2141 «puede recordar el equipo responsable y una persona específica, y guardar un plazo relativo». L2143 «La persona recordada aparece como sugerencia, sin asignación automática […] El plazo relativo se mueve automáticamente cuando cambia la fecha de la reunión.» L2145 «Si al aplicar la plantilla el plazo relativo calculado ya pasó, pedir elegir otro plazo». L2147 «Sin plazo» y aplicar el mismo a varias. L2201 «al mover la fecha de la reunión, desplazar también un plazo modificado manualmente la misma cantidad de días» (reemplaza a L685, que conservaba los ajustados a mano).
- **S5 Bases habituales:** acta L1616 «guardar y reutilizar varias bases de reunión habitual, cada una con su nombre, día o patrón y horario». L1620 «consultar disponibilidad usando una base habitual no crea reuniones ni borradores». L1628 permisos (Programa y Administración bases generales; Responsable usa y crea propias). L1680–1684 varios días, visibilidad, archivo y reactivación.
- **S6 Crear desde base:** acta L1622 resumen de respuestas a vincular; L1626 «"Ver reunión existente", "Crear otra reunión" y "Cancelar"». L1768 vista previa de plantilla, respuestas por base y fecha. L1770 «Permitir crear una reunión sin plantilla […] Agregar debajo del nombre de la reunión un campo opcional "Nombre de la serie"». L1788 «exigir nombre de reunión, fecha y hora; serie, base habitual y plantilla son opcionales. Tras crear, abrir directamente el borrador y mostrar confirmación breve "Borrador creado".»
- **S7 Series:** acta L1774 sugerir coincidencias, crear, quitar o cambiar sin alterar las demás, renombrar la serie completa con conteo y confirmación. L1776 permisos y «Para cambiar esta serie completa, contactá a Administración». L1778 acceso a las demás, archivo; L1784 numeración desde la última finalizada; L1786 «mostrar nombre y número de serie juntos en la reunión y en la agenda pública de reuniones principales publicadas». **Regla cambiada (P13, 12/11/2026):** la agenda pública no muestra nombre ni número de serie; queda como hoy y `AGENTS.md:21` no cambia. Se conserva mostrarlos juntos en la reunión (vista interna). Declarado en «Reglas que cambian» del plan etapa 1.
- **S8 Tipos de reunión:** Parte A: «No hay pantalla para crear tipos de reunión, así que "Tipo" queda siempre en "Sin tipo".»
- **S9 Calendario de equipo:** acta L1664 «identificar estas reuniones como "Reunión de equipo · [equipo]"; mostrarlas en el calendario de personas con acceso autorizado; ofrecer a Programa y Administración un filtro de todas, reuniones principales y reuniones de equipo.»

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | «Agregar aquí» entre bloques y ventana mínima; recálculo de horas y final previsto en el borrador. | inline | `tests/editor.test.ts` (existe): insertar entre dos recalcula las siguientes; cancelar no crea nada. |
| T2 | S2 | Deslizar para revelar «Borrar», «Borrar» en el menú, ventana de consecuencias, efectos sobre tareas y canciones; arrastre por manija y teclado se conservan (`src/components/editor/sortable-block.tsx`). | inline | `tests/editor-row-layout.test.ts` (existe) y prueba de modelo de borrado: tarea en dos bloques conserva la otra relación. |
| T3 | S3 | Plantilla de bloque con partes (`block_parts`, `20261029090000_block_parts.sql`; `src/lib/program/parts.ts:108`). | inline · `rls-reviewer` | `tests/integration/block-part-templates.test.ts` (se crea): editar la parte en una reunión no toca la plantilla. |
| T4 | S4 | Tareas de plantilla con equipo, persona sugerida y plazo relativo; resolución de plazos ya pasados; desplazamiento al cambiar la fecha. Copia actual en `copy_template_area_prep` (`20261111090000_series_template_prep.sql`). | inline · `rls-reviewer` | `tests/integration/area-preparation.test.ts` (existe): reunión del 15 al 22 mueve el plazo del 11 al 18 (ejemplo de L2201). |
| T5 | S5 | Bases habituales: datos, permisos, archivo; consultar disponibilidad desde una base (`src/app/(interno)/disponibilidad/equipo/page.tsx`). | inline · `rls-reviewer` | `tests/integration/meeting-bases.test.ts` (se crea): Programa ve la base propia de un equipo pero no la edita. |
| T6 | S6 | Crear desde base: respuestas vinculables, duplicado con tres opciones, sin plantilla, «Nombre de la serie» debajo del nombre, «Borrador creado». | inline · `rls-reviewer` | `tests/meeting-form-action.test.ts` (existe) y `tests/integration/meeting-bases.test.ts`: segunda reunión de la misma base y fecha no copia respuestas. |
| T7 | S7 | Series (nombre y gestión): campo separado, sugerencias sin distinguir mayúsculas, renombrar con conteo sin revelar reuniones privadas, archivo. Hoy hay tabla de series (`20261014033407_foundation.sql`) y selector (`new-meeting-form.tsx:150`). | inline · `rls-reviewer` | `tests/integration/meeting-series.test.ts` (existe): quien no ve todas las reuniones de la serie no puede renombrarla. |
| T8 | S7 | Numeración (reducida por P13): número desde la última finalizada, renumeración de futuras, nombre y número juntos en la reunión (vista interna; pantalla exacta a confirmar), aviso de cuántas reuniones cambian de número antes de confirmar. **Sin cambios en la agenda pública** (`public_agenda`, `src/lib/agenda/public-summary.ts`, `src/components/public-agenda.tsx` no se tocan; `AGENTS.md:21` no cambia). | inline · `rls-reviewer` | `tests/integration/meeting-series.test.ts` (existe): agregar una reunión futura renumera las siguientes y no las finalizadas; `tests/integration/rls.test.ts` (existe; regresión): `anon` sigue sin ver nombre ni número de serie. |
| T9 | S8 | Pantalla de tipos de reunión en `/cronograma/catalogos` (permiso de escritura en `meeting_types`: a confirmar; si falta, migración). | inline · `rls-reviewer` si hay migración | `tests/catalog-action.test.ts` (existe): crear un tipo y verlo en Nueva reunión. |
| T10 | S9 | Calendario: «Reunión de equipo · [equipo]» y filtro para Programa y Administración (`src/app/(interno)/calendario/page.tsx`, `src/lib/calendar/model.ts`, `src/components/calendar/calendar-month.tsx`). Si los ensayos ya salen en el calendario: a confirmar. | inline | `tests/calendar.test.ts` (existe): el ensayo se rotula así y el filtro lo separa. |
| T11 | docs | `DECISIONS.md` (bases, series, plazos; P13 ya anotada el 12/11/2026), `STATUS.md`, `PENDIENTES.md`. `AGENTS.md:21` no cambia (P13). | inline | Lectura estructural. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261125090000_block_part_templates.sql` | se crea | T3 |
| `supabase/migrations/20261125100000_template_task_relative_due.sql` | se crea | T4 |
| `supabase/migrations/20261125110000_meeting_bases.sql` | se crea | T5 |
| `supabase/migrations/20261125120000_meeting_from_base.sql` | se crea | T6 |
| `supabase/migrations/20261125130000_series_name_management.sql` | se crea | T7 |
| `supabase/migrations/20261125140000_series_numbering.sql` | se crea (sin proyección pública, P13) | T8 |
| `supabase/migrations/20261125150000_meeting_types_write.sql` | se crea solo si falta el permiso (a confirmar) | T9 |
| `src/components/editor/meeting-editor.tsx`, `sortable-block.tsx`, `block-picker.tsx`, `editor-detail.tsx`, `parts-editor.tsx`, `src/lib/editor/model.ts`, `src/lib/editor/transaction.ts` | existen, se modifican | T1–T3 |
| `src/lib/program/parts.ts`, `src/lib/editor/templates.ts` | existen, se modifican | T3, T4 |
| `src/app/(interno)/cronograma/catalogos/page.tsx`, `src/app/(interno)/cronograma/catalogos/actions.ts` | existen, se modifican | T3, T9 |
| `src/components/editor/new-meeting-form.tsx`, `src/app/(interno)/cronograma/nueva/page.tsx`, `src/app/(interno)/cronograma/actions.ts`, `src/lib/editor/series.ts` | existen, se modifican | T6, T7 |
| `src/app/(interno)/disponibilidad/equipo/page.tsx`, `src/lib/availability/dates.ts` | existen, se modifican | T5 |
| `src/lib/agenda/public-summary.ts`, `src/components/public-agenda.tsx`, `src/app/reuniones/[id]/page.tsx` | existen; **no se modifican** (P13: la agenda pública queda como hoy) | — |
| `src/app/(interno)/calendario/page.tsx`, `src/lib/calendar/model.ts`, `src/components/calendar/calendar-month.tsx` | existen, se modifican | T10 |
| `tests/editor.test.ts`, `editor-row-layout.test.ts`, `parts.test.ts`, `series.test.ts`, `meeting-form-action.test.ts`, `catalog-action.test.ts`, `calendar.test.ts` | existen, se amplían | T1–T10 |
| `tests/public-summary.test.ts` | existe; se amplía solo si hace falta una guardia de que no sale la serie (P13) | T8 |
| `tests/integration/block-parts.test.ts`, `area-preparation.test.ts`, `meeting-series.test.ts`, `rls.test.ts` | existen, se amplían | T3–T8 |
| `tests/integration/block-part-templates.test.ts`, `tests/integration/meeting-bases.test.ts` | se crean | T3, T5, T6 |
| `tests/e2e-auth/editor-insert-delete.spec.ts` | se crea (móvil: deslizar; escritorio: teclado) | T1, T2 |

### Datos

Hasta siete migraciones. T7 y T8 cambian lo que se ve de reuniones terminadas (nombre de serie) sin reescribir revisiones publicadas (acta L1833): diseñar como dato aparte. La proyección pública no cambia (P13).

### Pruebas

Negativos: renombrar una serie con reuniones que no se ven; `anon` sin datos de ensayos ni hijas y sin nombre ni número de serie (P13); borrar un bloque con contenido sin confirmar; plazo pasado sin elegir. E2E con gesto real en móvil (el acta L2434 advierte que la emulación no lo prueba).

### Riesgo

Ítem 1 en T7 (nombre visible en reuniones terminadas). T8 ya no toca la proyección pública (P13): deja de ser ítem 3 y no lleva verificación independiente; conserva `rls-reviewer` y la prueba de regresión de `anon`. El resto medio.

### Dependencias, rama y paralelo

Rama `feat/v2-e19-editor-plantillas-series` desde `main` con E18 fusionada. En paralelo con E20 (sin archivos en común salvo `meeting-editor.tsx`: E20 no lo toca).

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Editor: insertar, deslizar | B.2 L1920–1934, 2098; C ítem 12; B.5 2.4 | T1, T2. |
| Partes como plantilla; tareas de plantilla con plazo relativo | B.2 L2137–2147, 2199–2201; C ítem 13; B.5 2.5 | T3, T4. |
| Reuniones habituales y bases | B.2 L1614–1628, 1676–1684; C ítem 17; B.5 2.9 | T5, T6. |
| Creación de reunión y series | B.2 L1768–1796 (parte); C ítem 17 | T6–T8 (la serie en la agenda pública no se construye: P13). |
| Sin pantalla de tipos de reunión | A recorridos, Sev. 2, capt. 07 | T9. |
| Calendario «Reunión de equipo» | B.2 L1664; C ítem 21; B.5 2.10 | T10. |

---

## 11. E20 — Feedback y repertorio

**Resultado:** el feedback llega a quien corresponde (observaciones, menciones, participación parcial) y las canciones se ven y corrigen como pide el acta.

**Entra:** PENDIENTES §6 fila E20 más «Letra copiada» y «Canción creada, no agregada». **No entra:** mensajes del Pastor (diferido), ProPresenter (diferido; solo la marca manual «Actualicé en ProPresenter»), recordatorios de letras (diferido en el plan etapa 1).

### Requisitos

- **S1 Observación:** acta L237 «Acción para que personas autorizadas que no editan el programa envíen una observación sobre la reunión o un bloque, dirigida a Programa y Administración. Nombre propuesto "Enviar una observación" […] Es un envío **sin ida y vuelta** y no modifica el borrador por sí mismo. Mantener separado del feedback privado posterior a la reunión y del canal de mensajes.»
- **S2 Menciones:** acta L241 «Quien envía feedback puede mencionar con `@` a un Responsable de equipo […] El Responsable mencionado puede leer todo el envío y Administración también puede leerlo. Es una excepción nueva al contrato anterior». L255 «puede mencionar al equipo por su nombre con `@`, por ejemplo `@Sonido`. Administración y las personas del equipo mencionado que trabajaron en esa reunión pueden leer el envío». L257 avisos y deduplicación. L263 «Si no menciona equipo ni Responsable, solo lo leen la persona autora y Administración.» L265 acceso histórico.
- **S3 Participación:** acta L247 «quien trabajó parte de la reunión y después se retiró también recibe la solicitud de feedback». L249 «el Responsable del equipo puede registrar quiénes trabajaron […] Si una persona estaba confirmada y nadie corrige su participación, se la considera participante. Después del cierre se puede corregir el registro». L251 «alcanza con marcar "Participación parcial" […] Si se corrige que alguien no trabajó, se retira su solicitud pendiente […] Si se reconoce que sí trabajó después de los diez minutos, se crea entonces la solicitud». L253, L259.
- **S4 Sonido y Sonido Stream:** acta L130 «Sonido y Sonido Stream vean las canciones desde la carga, sin esperar al compartir. Para Sonido Stream el propietario confirmó letra, tonalidad y enlaces.» L132 «Multimedia puede ver nombre, letra y enlaces desde la carga. Sonido puede ver todos los datos musicales, incluidos nombre, letra, tonalidad, enlaces y cifrados. Las notas internas privadas de Música mantienen la regla de privacidad».
- **S5 Corrección de letra:** acta L1727 «reflejar automáticamente la corrección en los repertorios de reuniones futuras o en curso […] no implica actualizar automáticamente los demás campos ni alterar reuniones ya terminadas. Mostrar en las letras cargadas una acción con icono para copiar la letra completa al portapapeles». L1729 terminadas conservan. L1731 durante el vivo: aviso a Multimedia, Sonido y Sonido Stream; «Letra actualizada»; historial.
- **S6 Revisión de Multimedia:** acta L1744 «avisar a Responsables de Multimedia y a personas de Multimedia asignadas a la reunión […] Ofrecer "Ya revisé el cambio"». L1746–1750 «Revisé la letra» y «Actualicé en ProPresenter» (la segunda da por revisada); nueva corrección vuelve a pendiente; sin opción «No requiere actualización en ProPresenter».
- **S7 Repertorio previo:** acta L1701 «Un repertorio preparado antes de existir la reunión se vincula y comparte automáticamente con los equipos autorizados cuando se crea la reunión correspondiente. Esto no publica automáticamente la reunión». L1735–1740 (base o fecha concreta; sin plantillas de repertorio; varias reuniones → elección; fallo parcial reintentable).
- **S8 Agregar canción:** acta L1686 «si se confirma que se guardó en biblioteca pero falló el agregado al repertorio, informar ese resultado parcial y ofrecer "Reintentar agregar" sin crear otra canción». L1702 repetir con advertencia. L1703 falta de letra advierte sin impedir. L1847 «"Letra copiada", solo tras éxito comprobado».

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | «Enviar una observación» (reunión o bloque) para quien no edita; lectura de Programa y Administración; sin respuestas. | inline · `rls-reviewer` | `tests/integration/meeting-observations.test.ts` (se crea): quien edita no la necesita; un Integrante ajeno no la lee. |
| T2 | S2 | Menciones en el feedback (`@Responsable`, `@Equipo`) con audiencias y avisos sin texto; hoy el feedback es solo de Administración (`20261016192255_sprint5_feedback_requests.sql`; `AGENTS.md:17`). Autorizado (P14, 12/11/2026): arranca después de la parte de T10 que cambia `AGENTS.md:17` al abrir la etapa. | inline · `rls-reviewer` · verificación independiente | `tests/integration/feedback-mentions.test.ts` (se crea): `@Sonido` lo leen quienes trabajaron en Sonido esa reunión, no todo el equipo; sin mención, solo autora y Administración. |
| T3 | S3 | Registro y corrección de participación (parcial con nota opcional) por el Responsable o Administración, con historial; base en `private.participant_events` (`20261031100100_participant_integrity.sql`) y `src/lib/program/participants.ts`. | inline · `rls-reviewer` | `tests/integration/participation-record.test.ts` (se crea): confirmado sin corrección cuenta como participante; corrección registra autor. |
| T4 | S3 | Efectos de la corrección sobre solicitudes de feedback: retirar la pendiente, crear la tardía sin duplicar, conservar lo ya enviado. | inline · `rls-reviewer` | `tests/integration/participation-record.test.ts`: reconocer participación a los 20 minutos crea una sola solicitud. |
| T5 | S4 | Lectura de canciones desde la carga para Sonido (todo lo musical) y Sonido Stream (letra, tonalidad, enlaces); notas privadas de Música cerradas. Políticas actuales en `20261030110000_music_library.sql`, `20261030110100_shared_repertoire.sql`, `20261030120200_songs_lyrics_music_writers.sql` (cuál define la lectura efectiva: a confirmar). | inline · `rls-reviewer` · verificación independiente | `tests/integration/sound-song-access.test.ts` (se crea): Sonido Stream no ve cifrados; ninguno ve notas privadas de Música; `anon` nada. |
| T6 | S5 | Propagar la corrección de letra a repertorios de reuniones futuras y en curso (no terminadas), con historial de la versión anterior y «Letra actualizada» en el vivo. | inline · `rls-reviewer` · verificación independiente | `tests/integration/lyrics-propagation.test.ts` (se crea): la terminada conserva la letra vieja; la futura cambia; otros campos no. |
| T7 | S6 | Revisión de Multimedia: aviso agrupado, «Revisé la letra», «Actualicé en ProPresenter», vuelta a pendiente con nueva corrección; material en `src/app/(interno)/material/[id]/page.tsx`. | inline · `rls-reviewer` | `tests/integration/multimedia-material.test.ts` (existe): nueva corrección deja pendiente; la marca guarda autor y hora. |
| T8 | S7 | Repertorio previo por base o fecha, vinculación al crear la reunión, elección si hay varias, reintento del compartido. | inline · `rls-reviewer` | `tests/integration/advance-repertoire.test.ts` (se crea): crear la reunión comparte una vez; dos reuniones posibles no comparten sin elegir. |
| T9 | S8 | Agregar canción: resultado parcial y «Reintentar agregar» sin duplicar (hoy `addSong` crea primero en biblioteca con `add_library_song`, `repertorio/[id]/actions.ts:86-107`); repetición con advertencia (hoy `addItem` evita duplicados, `src/lib/music/repertoire.ts:9`); aviso de letra faltante; acción «Copiar letra» con aviso «Letra copiada» solo si el navegador copió. | inline | `tests/music-write-actions.test.ts` (existe): falla del segundo paso ofrece reintentar sin crear otra canción; `tests/repertoire-model.test.ts` (existe): repetir con confirmación. |
| T10 | docs | **Al abrir la etapa, antes de T2:** cambiar `AGENTS.md:17` para que el texto privado del feedback lo lean también los destinatarios mencionados (autorizado por P14 el 12/11/2026), con entrada en `DECISIONS.md` y verificación independiente del cambio. **Al cierre:** `DECISIONS.md`, `STATUS.md`, `PENDIENTES.md`. | inline · verificación independiente (la parte de `AGENTS.md`) | Lectura estructural. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261126090000_meeting_observations.sql` | se crea | T1 |
| `supabase/migrations/20261126100000_feedback_mentions.sql` | se crea | T2 |
| `supabase/migrations/20261126110000_participation_record.sql` | se crea | T3, T4 |
| `supabase/migrations/20261126120000_sound_reads_songs.sql` | se crea | T5 |
| `supabase/migrations/20261126130000_lyrics_propagation.sql` | se crea | T6 |
| `supabase/migrations/20261126140000_multimedia_lyrics_review.sql` | se crea | T7 |
| `supabase/migrations/20261126150000_advance_repertoire.sql` | se crea | T8 |
| `supabase/migrations/20261126160000_add_song_idempotent.sql` | se crea | T9 |
| `src/app/(interno)/feedback/page.tsx`, `src/app/(interno)/feedback/actions.ts`, `src/app/(interno)/feedback/admin/page.tsx`, `src/components/feedback-form.tsx`, `src/lib/feedback/model.ts`, `src/lib/feedback/email.ts`, `src/app/api/internal/feedback-email/route.ts` | existen, se modifican | T1–T4 |
| `src/app/(interno)/cronograma/[id]/participantes/page.tsx`, `src/app/(interno)/cronograma/[id]/participantes/actions.ts`, `src/lib/program/participants.ts` | existen, se modifican | T3, T4 |
| `src/app/(interno)/canciones/page.tsx`, `src/app/(interno)/canciones/actions.ts`, `src/app/(interno)/repertorio/page.tsx`, `src/app/(interno)/repertorio/[id]/page.tsx`, `src/app/(interno)/repertorio/[id]/actions.ts`, `src/lib/music/repertoire.ts`, `src/lib/music/errors.ts` | existen, se modifican | T5, T6, T8, T9 |
| `src/app/(interno)/material/[id]/page.tsx`, `src/app/(interno)/material/[id]/actions.ts` | existen, se modifican | T7 |
| `src/components/live/live-console.tsx` | existe; solo la señal «Letra actualizada» (lugar exacto a confirmar) | T6 |
| `tests/feedback.test.ts`, `feedback-inline.test.ts`, `feedback-email.test.ts`, `participants-model.test.ts`, `music-write-actions.test.ts`, `repertoire-model.test.ts`, `song-input.test.ts` | existen, se amplían | T1–T9 |
| `tests/integration/participants.test.ts`, `live-participants.test.ts`, `shared-repertoire.test.ts`, `music-library.test.ts`, `song-details.test.ts`, `multimedia-material.test.ts`, `music-concurrency.test.ts`, `feedback-worker-path.test.ts` | existen, se amplían | T2–T9 |
| `tests/integration/meeting-observations.test.ts`, `feedback-mentions.test.ts`, `participation-record.test.ts`, `sound-song-access.test.ts`, `lyrics-propagation.test.ts`, `advance-repertoire.test.ts` | se crean | T1–T8 |
| `tests/e2e-auth/feedback.spec.ts` | existe, se amplía | cierre |

### Datos

Ocho migraciones. T2 y T5 amplían quién lee contenido privado: verificación independiente. T6 modifica copias compartidas de reuniones futuras: idempotente y con historial.

### Pruebas

Negativos de privacidad por cada audiencia (equipo que no trabajó, Responsable no mencionado, Integrante de Música frente a notas privadas, `anon`); feedback histórico tras salir del equipo (L265); correo de feedback no incluye texto privado a destinatarios nuevos.

### Riesgo

Ítem 2 (feedback y canciones: audiencias nuevas sobre contenido privado), ítem 1 (letras en copias compartidas), ítem 3 (`AGENTS.md:17` es una regla de producto que consumen otras pantallas; su cambio está autorizado por P14). Verificación independiente sobre T2, T5, T6 y el cambio de `AGENTS.md:17` de T10.

### Dependencias, rama y paralelo

Rama `feat/v2-e20-feedback-repertorio` desde `main` con E15 fusionada (cierre y feedback). En paralelo con E19.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Sección 8 sin etapa: observación, `@`, participación parcial | B.2 L237–265; C ítem 9; B.5 2.1 | T1–T4. |
| Sonido y Sonido Stream desde la carga | B.2 L128–132; C ítem 8 | T5. |
| Repertorio previo, cambios de letra, revisión de Multimedia | B.2 L1686–1702, 1727–1751; C ítem 8; B.3 ítem 17; B.5 2.2 | T6–T8. |
| «Canción creada, no agregada» | acta L1563 (informe B.2 fila 1562–1566) | T9. |
| «Letra copiada» | D5 | T9. |

---

## 12. E21 — Historial, retención y cierre

**Resultado:** Administración y cada Responsable consultan qué pasó y quién lo hizo; los avisos operativos caducan como acordó el acta; hay plan de reversión por etapa y una validación integral de V2.

**Entra:** PENDIENTES §6 fila E21: la consulta del historial y solo la caducidad de avisos a 48 h (P17). **No entra:** histórico de reuniones eliminadas (va con «eliminación con histórico», diferido); borrado del historial (P16, diferido el 12/11/2026: E21 hace solo la consulta); plazos de retención de notas, mensajes, feedback y registros (P17: no se borra contenido hasta fijarlos).

### Requisitos

- **S1 Historial:** acta L2193 «historial son los registros de cambios y acciones, por ejemplo quién modificó un horario o eliminó una reunión». L2195 «Administración ve todo el historial; cada Responsable ve las acciones relacionadas con su propio equipo. El borrado del historial sigue reservado al propietario con doble confirmación.»
- **S2 Retención:** acta L1156 «Definir cuánto se conservan notas, mensajes generales, feedback y registros; distinguir eliminar de la bandeja de eliminar contenido.» L824 «Los avisos operativos vinculados a una reunión […] se retiran automáticamente 48 horas después de su cierre efectivo; si se cancela, 48 horas después de la cancelación. Una reunión no cancelada que no se cerró conserva sus avisos hasta su cierre». L144 «El plazo de conservación del historial queda pendiente, sin fijar ahora un borrado automático.»
- **S3 Reversión:** acta L2596 «Preservar IDs, membresías, asignaciones, historial y publicado/borrador». L2643 «Una reversión de código no siempre revierte una migración o datos escritos con el nuevo modelo: diseñar y ensayar estrategia específica por etapa antes de aplicarla.» L2653 «preparar la versión, evidencia, plan de reversión y condiciones de operación».
- **S4 Validación integral:** acta L2637 hito 10 «Recorridos encadenados y preparación de entrega por versiones. […] Comprobar cada persona y equipo, estados, migración, rollback y pruebas finales; resultados por entorno, sin afirmar producción a partir de pruebas locales.»

### Tareas

| T | S | Qué hacer | Ruta | Prueba que falla primero |
| --- | --- | --- | --- | --- |
| T1 | S1 | RPC `action_history(p_org, filtros)` que une los registros existentes (`public.assignment_events`, `private.live_control_events`, `private.meeting_live_events`, `private.participant_events`, auditoría de membresías de `20261103090500_team_membership_audit_lock.sql`) y los de E15–E20; Administración todo, Responsable solo su equipo. Solo lectura: sin borrado (P16). | inline · `rls-reviewer` · verificación independiente | `tests/integration/action-history.test.ts` (se crea): un Responsable no ve acciones de otro equipo ni notas privadas; `anon` nada; ningún rol, tampoco Administración, puede borrar historial por la app. |
| T2 | S1 | Pantalla `/administracion/historial` con filtros y paginado; el Responsable la ve acotada. | inline | `tests/action-history-page.test.ts` (se crea): error de lectura se muestra como error, no como vacío. |
| T3 | — | **Retirada (P16, 12/11/2026):** se difiere el borrado del historial; E21 hace solo la consulta. El número se conserva para no mover referencias. La prueba de T1 incluye que ningún rol borra por la app. | — | — |
| T4 | S2 | Caducidad de avisos operativos a 48 h del cierre o la cancelación (trabajo programado); sin tocar historial ni registros de invitaciones y accesos. Solo eso (P17): no se borra contenido de notas, mensajes ni feedback hasta fijar plazos. | inline · `rls-reviewer` | `tests/integration/notice-expiry.test.ts` (se crea): reunión sin cerrar conserva sus avisos; cerrada hace 49 h los retira; notas, mensajes y feedback no se tocan. |
| T5 | S3 | Plan de reversión por etapa E12–E20: qué migración es reversible, qué datos quedan escritos, cómo se restaura; ensayo en copia local con `scripts/rehearsal-v2/run.sh`. | inline | Ensayo registrado con resultado. |
| T6 | S4 | Validación integral: recorridos encadenados por rol con datos de prueba, `npm run verify`, `test:rls`, `test:concurrency`, E2E autenticado móvil y escritorio, PWA; resultados por entorno. | per-action (corridas largas: trabajador nuevo) | — |
| T7 | docs | Cierre: `STATUS.md` deja solo el enlace a PENDIENTES para lo que falta (PENDIENTES §5), plan etapa 1 «Queda para después» al día (ya incluye desde el 12/11/2026 el borrado del historial, los plazos de retención y el criterio de P18), `PENDIENTES.md`. | inline | Lectura estructural. |

### Archivos

| Ruta | Estado | Tarea |
| --- | --- | --- |
| `supabase/migrations/20261127090000_action_history.sql` | se crea | T1 |
| `supabase/migrations/20261127110000_notice_expiry.sql` | se crea | T4 |
| `src/lib/action-history.ts`, `src/app/(interno)/administracion/historial/page.tsx` | se crean | T1, T2 |
| `src/components/admin/admin-tabs.tsx`, `src/lib/nav.ts` | existen, se modifican (entrada nueva) | T2 |
| `docs/RUNBOOK-V2.md` | existe, se amplía con la reversión por etapa | T5 |
| `scripts/rehearsal-v2/run.sh`, `scripts/rehearsal-v2/snapshot.sql` | existen; se amplían si hace falta | T5 |
| `tests/integration/action-history.test.ts`, `tests/integration/notice-expiry.test.ts`, `tests/action-history-page.test.ts` | se crean | T1, T2, T4 |
| `tests/e2e-auth/flows.spec.ts` | existe, se amplía | T6 |

### Datos

Dos migraciones (la de borrado del historial se quitó por P16). T4 borra avisos visibles (no historial): ítem 1. Ninguna borra registros de auditoría.

### Pruebas

Negativos de visibilidad del historial; caducidad con reuniones no cerradas, canceladas y paralelas; ensayo de reversión.

### Riesgo

Ítems 1 (caducidad de avisos), 2 (quién lee el historial), 5 (plan de reversión y validación de entrega). Verificación independiente sobre T1 (T3 retirada por P16).

### Dependencias, rama y paralelo

Rama `feat/v2-e21-historial-cierre` desde `main` con todas las anteriores fusionadas. Sin paralelo.

**Nota de construcción (13/11/2026):** las migraciones salieron como `20261129090000_action_history.sql` y `20261129090500_notice_expiry.sql` (prefijo decidido por el propietario; ver `DECISIONS.md`, «E21 · Historial, retención y cierre»). T3 quedó como prueba dentro de `action-history.test.ts`; T5 sumó `tests/integration/stage-upgrade-rehearsal.test.ts`.

### Qué del informe se completa

| Hallazgo | Origen | Hecho cuando |
| --- | --- | --- |
| Historial de acciones | B.2 L2193–2195; C ítem 18; B.5 2.11 | T1, T2. |
| Retención y eliminación de datos | B.2 L1156; C ítem 18; B.5 2.12 | T4 (solo caducidad de avisos a 48 h, P17). Plazos de contenido y borrado del historial: diferidos (P16, P17). |
| Plan de reversión | B.2 L2596, 2653; B.5 2.18 | T5. |
| Hitos 0 y 10 | B.2 L2625–2637; B.5 1.7 | Hito 0 en E14 T1; hito 10 en T6. |

---

## 13. Matriz de trazabilidad completa

### 13.1 Parte A — revisión de UX

| # | Sev. | Hallazgo (capt.) | Etapa | Tarea |
| :-: | :-: | --- | --- | --- |
| A1 | 4 | Disponibilidad: «Tu persona en el directorio» sin salida (05, 09) | E12 | T1 |
| A2 | 4 | «Alta o invitación» crea cuenta sin persona; enlace con «Nueva persona» (05) | E12 | T3, T4 |
| A3 | 3 | Personas con 0 culpa a un permiso (01, 09) | E12 | T2 |
| A4 | 3 | Textos de aprobación contradictorios (02, 04) | E12 | T5 |
| A5 | 3 | Mi área abre Multimedia (01) | E12 | T8 |
| A6 | 3 | Confirmaciones promete sin persona (01) | E12 | T9 |
| A7 | 3 | «Stream» y «Sonido Stream» (04, 05) | E17 | T1 |
| A8 | 2 | «Primeros pasos» sin vincular (10) | E12 | T9 |
| A9 | 2 | Nueva reunión: selectores mudos y zona horaria (06, 07, 08) | E13 | T6 (tipos en E19 T9) |
| A10 | 2 | Dos lugares para invitar (04) | E12 | T3 |
| A11 | 2 | Nombres «Mi…»; «Administración» dos veces en Más (04, 06) | E13 | T10 (nombres según P8, decidido) |
| A12 | 2 | Alta pide «Nombre visible» dos veces (08) | E13 | T10 |
| A13 | 1 | Ícono de cuenta cambia (04) | E13 | T10 |
| A14 | 1 | Aviso «un líder aprueba» dos veces en el alta (08) | E12 | T5 |
| A15 | 3 | Reunión publicada sin querer; «Publicar» principal (05, 01) | E12 | T6 |
| A16 | 3 | «No se avisará a nadie» sin explicar; sin pendientes ni destinatarios (01) | E12 | T6 |
| A17 | 3 | Puestos «0 de 0» frente a «Pendiente» (01, 02) | E12 | T7 |
| A18 | 2 | «Programas paralelos» arriba del editor (08) | E13 | T7 |
| A19 | 2 | «10:00» enorme antes de iniciar (01, 02) | E13 | T8 |
| A20 | 2 | Sin pantalla de tipos de reunión (07) | E19 | T9 |
| A21 | 2 | «Cargando la agenda» en el árbol accesible (02, 04) | E13 / E14 | T9 / T6 |
| A22 | — | Pendiente: recorridos; no hecho: iniciar y cerrar el vivo | E14 | T2–T4 |

### 13.2 Parte B — plan frente al acta

**Regla cambiada declarada:**

| Línea | Tema | Etapa / destino |
| --- | --- | --- |
| 742, 1618, 2123–2129, 2544 | Cambio de horario (regla única; se eliminó la excepción del domingo) | Sin tarea de código. Fecha de la decisión (11/11/2026) registrada en el plan etapa 1 el 12/11/2026. |
| 185–203, 1449–1467, 1475–1530 | Relevo del vivo: toma manual, ampliada con el suplente ofrecido (P1, 30 s más) | Declarado en «Reglas que cambian» el 12/11/2026; E15 T1 lo construye. |
| 645, 659, 661–671 | Modelo de invitación: aceptación por equipo siempre; directas Administración y Pastor (P2); sin «Otorgar acceso por correo» ni aumento directo para equipos (P3) | Declarado en «Reglas que cambian» el 12/11/2026; E16 T2–T7. |
| 1786 (aprobado en 1833) | Agenda pública sin nombre ni número de serie (P13) | Declarado en «Reglas que cambian» el 12/11/2026; E19 T8 reducida; `AGENTS.md:21` no cambia. |

**Para después (ya declarado en el plan):** eventos de varias jornadas, franjas de turnos y colaboradores por un día (L1964–2024); cancelación con espera de 30 minutos y en vivo (L814–818, 1033–1057, 2026–2034, 2528); eliminación con histórico (L2177–2191); mensajes del Pastor (L223–233); tareas independientes y delegación (L700–701, 2489–2505); recordatorios de letras (L1703–1721); renumeración de series (L1780–1786); Web Push (L2565, 2588–2594); ProPresenter (L1725, 1764). → **Sin etapa: diferido declarado.** Decidido (P18, 12/11/2026): no entran en E12–E21; cada uno se decide «cuando una reunión real lo necesite dos veces». Se suman a la lista, por decisión del 12/11/2026: retirar un equipo invitado durante el vivo (L1648–1650, P9), borrado del historial (L2195, P16) y plazos de retención de contenido (L1156, P17). Nota: la numeración de series (L1784–1786) sí entra en E19 T8 porque PENDIENTES §3 la pide dentro de «series», sin la agenda pública (P13); queda diferida solo la renumeración en fechas pasadas (L1782).

**Parciales y omitidos (tabla B.2 completa):**

| Línea | Tema | Etapa | Tarea |
| --- | --- | --- | --- |
| 44, 671 | Vínculo cuenta↔persona | E12 (44) / E16 (671) | E12 T10; E16 T7 (P3: subir de nivel pide aceptación) |
| 80 | Historial de facultades | E17 | T2 |
| 82–90 | Sucesión, autonomía, facultades al salir | E17 | T3, T4 |
| 92 | Directorio para Integrantes | E17 | T6 |
| 94 | Retirar a un Integrante | E17 | T5 |
| 128–132 | Sonido y Sonido Stream ven canciones | E20 | T5 |
| 137, 142–144, 153–155 | Notas: autora, reaparición, pérdida y recuperación | E17 | T9, T10 |
| 179–181, 215 | Cesión del control | E15 | T9 (aceptación de un toque, P15) |
| 191–193 | Reglas finas del relevo | E15 | T10 (y regresión de E10) |
| 207–213 | Cierre, «No ejecutadas», resumen | E15 | T2 |
| 237–265 | Observación y feedback | E20 | T1–T4 |
| 631–635, 643 | Web Share, WhatsApp, apodo | E16 | T10 |
| 645–647, 649 | Cancelar por equipo; vencimiento durante el registro | E16 | T5 |
| 654–655 | Pedido para otro equipo; solicitud con nota | E16 | T8, T9 |
| 659 | Aviso a quien invitó e historial | E16 | T6 |
| 661–665 | Persona con cuenta: aceptar o rechazar por equipo | E16 | T4, T7 |
| 666–670 | «Otorgar acceso» frente a «Invitar a un equipo» | E16 | T1–T3 (frontera decidida; Pastor directo, P2; el otorgamiento general para equipos no se conserva, P3) |
| 671 | Aumento directo de nivel | E16 | T7 (no se conserva: subir pide aceptación, P3) |
| 675–722 | Tareas: bases, plazos, recordatorios, «No puedo hacerla», «Necesita responsable» | E18 / E19 | E18 T2–T4; cancelar, eliminar, reactivar y restaurar en E18 T12–T13 (P10); bases y plazos en E19 T4 |
| 746–760 | Función principal y asignación automática | E18 | T5, T6 |
| 762–790 | Cruces, retiro por no disponible, reemplazo en vivo | E18 | T7, T8 |
| 802–808, 921 | Responsable de participación; corte de 24 h | E17 / E18 | E17 T11; E18 T4 |
| 883, 1059–1116 | Cambios durante el vivo | E15 | T6, T7 |
| 959–963 | Suspensión y eliminación de cuenta | E17 | T7, T8 |
| 1156 | Retención y eliminación de datos | E21 | T4 (solo caducidad de avisos, P17; plazos de contenido diferidos) |
| 1429–1447 | Facultad de vivo del Integrante de Programa | E15 | T8 |
| 1562–1566 | Defectos de formularios de V1 | E13 / E20 | E13 T12 (1562, 1565, 1566), E13 T1 (1564), E20 T9 (1563) |
| 1614–1628, 1676–1684 | Reuniones habituales y bases | E19 | T5, T6 |
| 1636–1646 | Gestión y retiro del equipo invitado | E18 | T11 (en vivo, L1648–1650: diferido por P9) |
| 1664 | Calendario «Reunión de equipo · [equipo]» | E19 | T10 |
| 1686–1702, 1727–1751 | Repertorio previo, letras, revisión de Multimedia | E20 | T6–T9 |
| 1768–1796 | Creación, series, disponibilidad que no cargó | E19 / E18 | E19 T6–T8 (sin serie en la agenda pública, P13); E18 T10 |
| 1841–1852 | Avisos breves | E13 | T5 (y E20 T9 «Letra copiada») |
| 1920–1934, 2098 | Editor: insertar, deslizar | E19 | T1, T2 |
| 2036–2052, 2107 | Interrumpir y reanudar | E15 | T3–T5 |
| 2137–2147, 2199–2201 | Partes como plantilla, plazo relativo | E19 | T3, T4 |
| 2100, 2483–2487 | Confirmar actividades específicas, cruces, «Puede asignar» por reunión | E18 | T7; T14 (confirmación por actividad, P10) |
| 2105 | Reuniones que coinciden | E18 | T9 |
| 2193–2195 | Historial de acciones | E21 | T1, T2 (consulta; borrado diferido, P16) |
| 2305 | Dos cuentas con el mismo nombre | E13 / E15 | E13 T4; E15 T9 |
| 2436 | Respuesta perdida al cancelar | E13 | T2 |
| 2596, 2653 | Migración con reversión | E21 | T5 |
| 2625–2637 | Hitos 0 y 10 | E14 / E21 | E14 T1; E21 T6 |

**B.3 — lo que la lectura completa corrige:**

| Punto | Destino |
| --- | --- |
| Cita errónea de la línea 136 (Google en `DECISIONS.md`) | Sin etapa: la entrada existe (`DECISIONS.md:640-642`); tachar en PENDIENTES §5. |
| «Disponibilidad y ensayos en la etapa 1» | Descartado por el informe; sin acción. |
| Cambio de horario sin fecha en §6 | Hecho el 12/11/2026 (plan etapa 1 §1). |
| Etapa 3 simplifica el modelo de invitación | Declarado el 12/11/2026 (plan etapa 1 y `DECISIONS.md`); E16 T1–T3. |
| Los 22 ítems nuevos de B.3 | Cada uno ya figura en la tabla anterior por su línea: 1→E17 T3; 2→E17 T2; 3→E17 T9/T10; 4→E15 T10; 5→E15 T2; 6→E18 T2–T4, T12–T13/E19 T4; 7→E18 T5/T6; 8→E18 T7/T8; 9→E17 T11/E18 T4; 10→E15 T6/T7; 11→E21 T4; 12→E15 T8; 13→E13 T1/T2/T12, E20 T9; 14→E19 T5/T6; 15→E18 T11; 16→E19 T10; 17→E20 T6/T7; 18→E19 T6–T8, E18 T10; 19→E13 T5; 20→E13 T4/E15 T9; 21→E21 T5/T6, E14 T1; 22→E15 T9. |

**B.5 — lo que el plan tendría que sumar:**

| Lista | Destino |
| --- | --- |
| 1.1 Modelo de invitación | Hecho el 12/11/2026 (plan etapa 1 «Reglas que cambian» y `DECISIONS.md`); E16 T1 cuenta las pendientes |
| 1.2 Vínculo cuenta↔persona | E12 T10 |
| 1.3 Retiro del equipo invitado | E18 T11; en vivo, «Queda para después» (P9, hecho el 12/11/2026) |
| 1.4 Cierre del vivo | E15 T2 / T12 |
| 1.5 Facultad de vivo y cesión | E15 T8, T9 (cesión con aceptación, P15; ya no es diferida) / T12 |
| 1.6 Fecha del cambio de horario | Hecho el 12/11/2026 (plan etapa 1 §1) |
| 1.7 Orden de construcción e hitos 0 y 10 | E21 T7 (documento) |
| 2.1–2.18 «Queda para después» | Ahora se construyen: 2.1→E20; 2.2→E20; 2.3→E15; 2.4→E19; 2.5→E19; 2.6→E18/E19; 2.7→E18; 2.8→E15; 2.9→E19; 2.10→E18 (coinciden) y E19 (calendario); 2.11→E17 (facultades) y E21 (acciones); 2.12→E17 y E21; 2.13→E16; 2.14→E17; 2.15→E13; 2.16→E17; 2.17→E18; 2.18→E21. «Queda para después» solo debe nombrar lo que siga diferido (§14). |
| 3 Defectos de V1 (2436, 1562, 1564, 1565, 1566, 2305) | E13 T2, T12, T1, T12, T12, T4 (y E15 T9) |

### 13.3 Parte C — cruce con código y base

| # | Ítem | Veredicto del informe | Etapa | Tarea |
| :-: | --- | --- | --- | --- |
| C1 | Vínculo cuenta↔persona | Existe, sin aplicar | Precondición de E12 (otra sesión); E12 T4, T10 | — |
| C2 | Varios equipos, aceptar o rechazar, cancelar por equipo | A medias | E16 | T2–T5 |
| C3 | «Otorgar acceso» frente a «Invitar» | No existe | E16 | No se construye para equipos (P3); T7 (subir pide aceptación) |
| C4 | Aviso a quien invitó, historial, nota, pedido, apodo, Web Share | A medias | E16 | T6, T8–T10 |
| C5 | Retirar Integrante; directorio para Integrantes | A medias | E17 | T5, T6 |
| C6 | Sucesión, autonomía, historial de facultades | No existe | E17 | T2–T4 |
| C7 | Suspensión y eliminación | A medias | E17 | T7, T8 |
| C8 | Repertorio: Sonido, previo, letras | A medias | E20 | T5–T8 |
| C9 | Feedback: observación, `@`, parcial | A medias | E20 | T1–T4 |
| C10 | Interrumpir y reanudar; «No ejecutadas»; resumen | Interrumpir no existe | E15 | T2–T5 |
| C11 | Cierre con confirmación; cambios durante el vivo | A medias | E15 | T2, T6, T7 (quién cerró ya se guarda: §1 fila 9) |
| C12 | Editor: insertar, arrastrar, deslizar | A medias | E19 | T1, T2 |
| C13 | Partes como plantilla; plazo relativo | A medias | E19 | T3, T4 |
| C14 | Tareas: «No puedo hacerla», «Necesita responsable», recordatorios; cancelar, eliminar, reactivar, restaurar | A medias | E18 | T2–T4, T12, T13 |
| C15 | Reuniones que coinciden; cruces y reemplazo | A medias | E18 | T7–T9 |
| C16 | Disponibilidad, función principal, no cargó | A medias | E18 | T5, T6, T10 |
| C17 | Reuniones habituales, bases y series | A medias | E19 | T5–T8 |
| C18 | Historial; retención | A medias | E21 | T1, T2, T4 (T3 retirada, P16) |
| C19 | Facultad de vivo del Integrante; cesión; relevo | A medias | E15 | T1, T8, T9 |
| C20 | Responsable de participación por reunión | No existe | E17 | T11 |
| C21 | Ensayos; retiro de equipo invitado; calendario de equipo | A medias | E18 / E19 | E18 T11; E19 T10 |
| C22 | Notas dirigidas y predicador oculto | Existe | E17 (notas se rehacen) | T9, T10; predicador: sin acción |
| C23 | Avisos breves | A medias | E13 | T5 |
| C24 | Defectos de V1 de la etapa 1 | Corregidos con reservas | E14 | T4, T5 |
| C-x1 | Fecha mínima en UTC | No corregido | E13 | T1 |
| C-x2 | Respuesta perdida al cancelar | No corregido | E13 | T2 |
| C-x3 | «Quién cierra» | Pendiente | E13 | T3 (vivo) y T12 (tareas): ver §1 fila 2 |
| C-x4 | Dos cuentas con el mismo nombre | Sin tratamiento | E13 / E15 | T4 / T9 |

### 13.4 Parte D

| # | Tarea | Etapa | Hecho cuando |
| :-: | --- | --- | --- |
| D1 | Fecha en Buenos Aires | E13 T1 | «Una prueba con la hora simulada entre las 21:00 y la medianoche locales devuelve el día de hoy, no el siguiente, en las seis pantallas.» |
| D2 | Respuesta perdida al cancelar | E13 T2 | «Si la respuesta se pierde pero la reunión quedó cancelada, la pantalla lo dice y no ofrece cancelar de nuevo ni culpa a otra persona. Prueba con la respuesta abortada.» |
| D3 | «Quién cierra» | E13 T3 (y T12 para tareas) | «El título y el motivo dicen lo mismo y se ven sin abrir nada.» |
| D4 | Dos cuentas con el mismo nombre | E13 T4; E15 T9 | «Con dos cuentas de igual nombre visible, la lista las distingue.» |
| D5 | Avisos breves | E13 T5; E20 T9 | «Cada acción lista muestra su aviso tras confirmarse; un fallo no muestra éxito; el autoguardado sigue silencioso.» |

### 13.5 PENDIENTES.md, secciones 0 a 5

| Sección | Ítem (abreviado) | Etapa / destino |
| --- | --- | --- |
| §0 | Modelo de invitación (decidido; declarado el 12/11/2026 con Administración y Pastor directos) | E16 T1–T7 |
| §0 | Alcance: construir todo por etapas (decidido) | Este plan |
| §0 | «Stream» → «Transmisión» (decidido) | E17 T1 |
| §0 | «Propuestas» decididas (Pastor, notas, suplente) | E15 T1, E17 T9–T10; Pastor: sin acción; anotadas en `DECISIONS.md` el 12/11/2026; lo construido, en E15 T12 y E17 T12 |
| §0 | «Confirmar o descartar las Propuestas» (sigue sin tachar) | Ya decidido en el ítem anterior: tachar (cambio de documento, §14) |
| §0 | Condición para decidir los diferidos | Sin etapa: decidida (P18) «se decide cuando una reunión real lo necesite dos veces»; anotada en el plan etapa 1 el 12/11/2026 |
| §0 | Corregir «No quedan decisiones de producto abiertas» | Hecho el 12/11/2026 (plan etapa 1 §6) |
| §0 | Paleta y tarjeta oscura de énfasis | Sin etapa: fuera de E12–E21 (P19) hasta que el propietario cierre el azul |
| §1 | Aplicar `ensure_my_person` a producción | Precondición de E12 (otra sesión, «sí» del propietario) |
| §1 | «Tu persona en el directorio» | E12 T1 |
| §1 | «Alta o invitación» crea la persona | E12 T3, T4 |
| §1 | Personas con 0 personas | E12 T2 |
| §1 | Una sola vía para invitar | E12 T3 (Personas, P5) |
| §1 | Textos de aprobación | E12 T5 |
| §1 | Confirmación de publicar | E12 T6 |
| §1 | Puestos | E12 T7 |
| §1 | Mi área | E12 T8 |
| §1 | Confirmaciones | E12 T9 |
| §1 | «Primeros pasos» | E12 T9 |
| §1 | Datos reales en el directorio | Sin etapa: decidido (P7), lo cargan el propietario o Administración por Personas después de E12 |
| §2 | D1–D5 | E13 T1–T5 |
| §2 | Nueva reunión | E13 T6 (tipos: E19 T9) |
| §2 | Editor: Programas paralelos | E13 T7 |
| §2 | Vivo antes de iniciar | E13 T8 |
| §2 | «Cargando la agenda» | E13 T9 |
| §2 | Nombres «Mi…», alta, ícono | E13 T10 |
| §2 | Texto de cierre del vivo | E13 T11 (ya resuelto) |
| §2 | `.button` sin variante | E13 T11 (ya resuelto) |
| §2 | Inicio «Nada pendiente» | E13 T11 (ya resuelto) |
| §2 | `/calendario` «Hoy» | E13 T11 (ya resuelto) |
| §3 | Interrumpir y reanudar | E15 T3–T5 |
| §3 | Cierre del vivo completo | E15 T2 |
| §3 | Cambios durante el vivo | E15 T6, T7 |
| §3 | Suspensión y eliminación de cuenta | E17 T7, T8 |
| §3 | Retirar un equipo invitado ya aceptado | E18 T11 (en vivo: diferido, P9) |
| §3 | Invitación a varios equipos… | E16 T2–T6 |
| §3 | Vínculo cuenta↔persona por escrito | E12 T10 |
| §3 | Feedback completo | E20 T1–T4 |
| §3 | Repertorio y letras | E20 T5–T8 |
| §3 | Editor del cronograma | E19 T1, T2 |
| §3 | Tareas V2 | E18 T2–T4, T12–T14 (P10); plazos de plantilla E19 T4 |
| §3 | Partes como plantilla | E19 T3 |
| §3 | Asignación: función principal, cruces, reemplazo, idénticas | E18 T5–T9 |
| §3 | Disponibilidad que no cargó | E18 T10 |
| §3 | Reuniones habituales, bases y series | E19 T5–T8 |
| §3 | Equipos: sucesión, historial, directorio, participación | E17 T2–T6, T11 |
| §3 | Solicitud con nota; pedido; apodo; Web Share | E16 T8–T10 |
| §3 | Historial de acciones; retención | E21 T1, T2, T4 (borrado del historial y plazos de contenido diferidos: P16, P17) |
| §3 | Facultad de vivo del Integrante y cesión | E15 T8, T9 (cesión con aceptación, P15) |
| §3 | Calendario «Reunión de equipo» | E19 T10 |
| §3 | Plan de reversión y validación integral | E21 T5, T6 |
| §4 | Recorridos con datos de prueba | E14 T2–T4 |
| §4 | E2E y navegador de etapas 1, 6 y siguientes | E14 T5 |
| §4 | Integración de lectura de `area_tasks` | E18 T1 |
| §4 | Google real | E14 T7 |
| §4 | Brecha de despliegue | E14 T8 (según `STATUS.md:31` ya cerrada) |
| §4 | Datos y volumen reales de producción | E21 T6 (lo que se pueda en local); producción: sin etapa, requiere «sí» |
| §4 | Control del vivo sin red | E14 T4 |
| §4 | Lector de pantalla con «Cargando…» | E14 T6 (arreglo en E13 T9) |
| §5 | «Reglas que cambian»: modelo de invitación y fecha del cambio de horario | Hecho el 12/11/2026 (también el suplente y la agenda pública sin serie) |
| §5 | «Queda para después»: lo no construido y diferidos de etapas 5 y 10 | Hecho el 12/11/2026: retiro en vivo (P9), borrado del historial (P16), plazos de retención (P17); la cesión no queda diferida (E15 T9). Lista final en E21 T7 |
| §5 | `DECISIONS.md`: entrada de Google | Ya existe (`DECISIONS.md:640`): tachar |
| §5 | `DECISIONS.md`: toasts | E13 (cierre de etapa) |
| §5 | Diagramas de la sección 11 | E17 T12 (accesos) y E15 T12 (relevo); ver §14 |
| §5 | Interruptores retirados sin registro | E14 T8 |
| §5 | `STATUS.md`: mover pendientes por etapa | E21 T7 |

**No encaja en ninguna etapa (dicho explícitamente):** los diferidos ya declarados del plan etapa 1 (§13.2), más retirar un equipo invitado durante el vivo (P9), el borrado del historial (P16) y los plazos de retención de contenido (P17), todos con el criterio de P18; la paleta y tarjeta oscura (P19, fuera de E12–E21); la carga de datos reales del directorio (P7: la hacen el propietario o Administración, no es código); el volumen real de producción (requiere autorización); las decisiones abiertas de `STATUS.md` «Para ver con el propietario» y «Decisiones del propietario» (`STATUS.md:307-376`), que el informe no trató y este plan no absorbe.

---

## 14. Lista consolidada de archivos por etapa

| Etapa | Migraciones (se crean) | `src/` que se modifica (existe) | `src/` que se crea | Pruebas que se crean | Pruebas que se amplían (existen) |
| --- | --- | --- | --- | --- | --- |
| E12 | `20261120090000_member_link_person_lookup.sql`, `20261120100000_summary_assigned_without_account.sql` | `disponibilidad/page.tsx`, `disponibilidad/actions.ts`, `directory-view.tsx`, `personas/page.tsx`, `person-create-panel.tsx`, `personas/create-actions.ts`, `program-invitations.tsx`, `administracion/page.tsx`, `access-forms.tsx`, `unirse/actions.ts`, `unirse/page.tsx`, `lib/invitations.ts`, `auth-form.tsx`, `lib/editor/publish-preview.ts`, `meeting-editor.tsx`, `puestos/page.tsx`, `mi-area/page.tsx`, `area-picker.tsx`, `confirmaciones/page.tsx`, `lib/onboarding.ts`, `inicio/page.tsx` | — | `tests/directory-empty-state.test.ts` | `availability-page`, `person-create-panel`, `provision-form`, `integration/v2-invitaciones`, `unirse-actions`, `auth-form`, `publish-preview`, `integration/meeting-summary`, `positions-page`, `my-area-page`, `confirmations-page`, `onboarding`, `e2e-auth/unified-person.spec` |
| E13 | — | seis páginas de D1, `lib/reports.ts`, `cancel-meeting-form.tsx`, `cronograma/actions.ts`, `lib/editor/recovery.ts`, `live-console.tsx`, `administracion/page.tsx`, `disponibilidad/actions.ts`, `repertorio/[id]/page.tsx`, `canciones/page.tsx`, `meeting-editor.tsx`, `new-meeting-form.tsx`, `cronograma/[id]/page.tsx`, `page-skeleton.tsx`, `app/loading.tsx`, `mas/page.tsx`, `completar-perfil/page.tsx`, `account-avatar.tsx`, `lib/nav.ts`, `task-form.tsx`, `lib/area-prep.ts`, `puestos/page.tsx`, `mi-area/actions.ts` | — | `today-buenos-aires.test.ts`, `cancel-meeting-recovery.test.ts` | `live-console-layout`, `admin-people-access`, `meeting-form-action`, `parallel-programs-ui`, `loading-skeletons`, `account-avatar`, `auth-form`, `nav`, `area-prep`, `positions-page` |
| E14 | — | — | `docs/informes/RECORRIDOS-V2-<fecha>.md` (documento) | — | Solo se corren: `e2e-auth/editor-queue`, `logout-cache`, `mio-mi-equipo`, `live-control`, `availability`, `hidden-preacher`, `v2-axe`, `e2e/offline-identity` |
| E15 | `20261121090000_live_substitute_offer.sql` … `20261121150000_live_handover_targets.sql` (7) | `live-console.tsx`, `take-control.tsx`, `lib/live/relay.ts`, `lib/live/model.ts`, `lib/live/presentation.ts`, `en-vivo/[id]/actions.ts`, `en-vivo/[id]/page.tsx`, `meeting-editor.tsx`, `review-panel.tsx`, `administracion/reportes/page.tsx`, `lib/reports.ts`, `upcoming-meetings.tsx` o `cronograma/page.tsx` (a confirmar), `public-agenda.tsx`/`lib/public-now.ts` (a confirmar) | — | `integration/live-interruption`, `integration/live-pending-changes`, `live-interruption-console`, `live-pending-changes-console` | `integration/live-relay`, `live`, `live-handover`, `live-lead`, `timing-report`, `parallel-live`, `v2-facultades`; `live-relay`, `take-control`, `live-console-layout`, `live-actions-diagnostics`; `concurrency/real-postgres`; `e2e-auth/live-control`, `live-stage` |
| E16 | `20261122090000_invitation_team_offers.sql` … `20261122160000_invitation_reference.sql` (8) | `inicio/page.tsx`, `avisos/page.tsx`, `lib/notifications/model.ts`, `unirse/*`, `lib/invitations.ts`, `administracion/page.tsx`, `administracion/inline-actions.ts`, `team-invitations.tsx`, `program-invitations.tsx`, `mi-area/invitaciones-actions.ts`, `personas/invitaciones-actions.ts`, `lib/directory-invitation.ts`, `team-request-form.tsx`, `team-request-inbox.tsx`, `lib/team-request.ts`, `lib/team-request-inbox.ts`, `completar-perfil/teams-action.ts`, `(interno)/team-request-actions.ts`, `lib/share.ts` | `src/components/invitation-offers.tsx` | `integration/invitation-offers`, `e2e-auth/invitation-offers.spec` | `integration/v2-invitaciones`, `team-join-requests`, `my-team-invitation`, `invitation-preapproval`, `team-request-inbox`; `invitations`, `unirse-actions`, `team-request`, `share`, `directory-invitation`; `concurrency/real-postgres` |
| E17 | `20261123090000_team_display_transmision.sql` … `20261123180000_participation_lead.sql` (10, una condicional) | `mi-area/equipo/page.tsx`, `lib/member-faculties.ts`, `mi-area/actions.ts`, `personas/actions.ts`, `personas/page.tsx`, `team-panels.tsx`, `administracion/actions.ts`, `administracion/page.tsx`, `administracion/personas/[userId]/page.tsx`, `lib/staffing/coverage.ts`, `lib/team-notes.ts`, `notas/*`, `puestos/page.tsx`, `resumen/page.tsx` | — | `integration/faculty-history`, `team-responsible-succession`, `member-removal`, `account-suspension`, `account-deletion`, `participation-lead` | `integration/v2-sonido-stream`, `program-area-key`, `program-area-seed`, `team-protection`, `v2-facultades`, `v2-programa-equipos`, `area-team`, `collaborator-people-directory`, `team-notes`, `rls`; `directory`, `team-notes-page`, `staffing`, `helpers/music-fixture` |
| E18 | `20261124090000_task_cant_do.sql` … `20261124210000_activity_confirmation.sql` (13; P12 quitó la condición de T4 y P10 sumó `20261124190000_task_cancel_reactivate.sql`, `20261124200000_task_delete_restore.sql` y `20261124210000_activity_confirmation.sql`) | `task-form.tsx`, `lib/area-prep.ts`, `mi-area/page.tsx`, `mi-area/actions.ts`, `cronograma/[id]/equipos/[teamId]/page.tsx`, `configuracion/page.tsx`, `team-functions-form.tsx`, `personas/create-actions.ts`, `disponibilidad/*`, `lib/availability/model.ts`, `puestos/*`, `lib/staffing/people-matrix.ts`, `lib/staffing/coverage.ts`, `live-console.tsx` (aviso), `cronograma/actions.ts`, `new-meeting-form.tsx`, `meeting-editor.tsx`, `ensayos/[id]/page.tsx`, `ensayos/actions.ts`, `lib/rehearsal.ts`, `confirmaciones/page.tsx`, `confirmaciones/actions.ts` | — | `integration/area-tasks-read`, `task-cant-do`, `task-reminders`, `primary-function`, `schedule-conflicts`, `live-replacement`, `identical-meetings`, `availability-link-recovery`, `task-cancel-delete`, `activity-confirmation` | `integration/area-preparation`, `area-task-claim`, `task-proposals`, `team-member-functions`, `availability-dates`, `people-matrix`, `swap-requests`, `team-rehearsals-invitations`; `concurrency/real-postgres` |
| E19 | `20261125090000_block_part_templates.sql` … `20261125150000_meeting_types_write.sql` (7, una condicional; la de T8 pasa a `20261125140000_series_numbering.sql`, sin proyección pública por P13) | `meeting-editor.tsx`, `sortable-block.tsx`, `block-picker.tsx`, `editor-detail.tsx`, `parts-editor.tsx`, `lib/editor/model.ts`, `lib/editor/transaction.ts`, `lib/program/parts.ts`, `lib/editor/templates.ts`, `catalogos/*`, `new-meeting-form.tsx`, `cronograma/nueva/page.tsx`, `cronograma/actions.ts`, `lib/editor/series.ts`, `disponibilidad/equipo/page.tsx`, `lib/availability/dates.ts`, `calendario/page.tsx`, `lib/calendar/model.ts`, `calendar-month.tsx` | — | `integration/block-part-templates`, `integration/meeting-bases`, `e2e-auth/editor-insert-delete.spec` | `editor`, `editor-row-layout`, `parts`, `series`, `meeting-form-action`, `catalog-action`, `calendar`, `public-summary` (solo guardia de P13, si hace falta); `integration/block-parts`, `area-preparation`, `meeting-series`, `rls` |
| E20 | `20261126090000_meeting_observations.sql` … `20261126160000_add_song_idempotent.sql` (8) | `feedback/*`, `feedback-form.tsx`, `lib/feedback/model.ts`, `lib/feedback/email.ts`, `api/internal/feedback-email/route.ts`, `participantes/*`, `lib/program/participants.ts`, `canciones/*`, `repertorio/*`, `lib/music/repertoire.ts`, `lib/music/errors.ts`, `material/[id]/*`, `live-console.tsx` (señal) | — | `integration/meeting-observations`, `feedback-mentions`, `participation-record`, `sound-song-access`, `lyrics-propagation`, `advance-repertoire` | `feedback`, `feedback-inline`, `feedback-email`, `participants-model`, `music-write-actions`, `repertoire-model`, `song-input`; `integration/participants`, `live-participants`, `shared-repertoire`, `music-library`, `song-details`, `multimedia-material`, `music-concurrency`, `feedback-worker-path`; `e2e-auth/feedback.spec` |
| E21 | `20261127090000_action_history.sql`, `20261127110000_notice_expiry.sql` (la de borrado del historial se quitó por P16) | `admin/admin-tabs.tsx`, `lib/nav.ts`, `docs/RUNBOOK-V2.md`, `scripts/rehearsal-v2/*` | `src/lib/action-history.ts`, `src/app/(interno)/administracion/historial/page.tsx` | `integration/action-history`, `integration/notice-expiry`, `action-history-page` | `e2e-auth/flows.spec` |

Rutas de `src/` abreviadas: `(interno)/…` cuelga de `src/app/(interno)/`; los componentes de `src/components/`; `lib/…` es `src/lib/…`. Pruebas abreviadas sin `tests/` ni `.test.ts`.

---

## 15. Cambios a otros documentos que obliga cada etapa (sin hacerlos ahora)

| Etapa | Documento | Cambio |
| --- | --- | --- |
| E12 | `docs/DECISIONS.md` | Entrada «Vínculo cuenta–persona» (reglas de `ensure_my_person`, búsqueda de duplicados, sin «Nueva persona», una sola vía de alta). |
| E12 | `docs/V2-PLAN-ETAPA-1.md` §1 «Reglas que cambian» | **Hecho el 12/11/2026:** fecha de la decisión del cambio de horario (11/11/2026). |
| E12 | `docs/V2-PLAN-ETAPA-1.md` §6 | **Hecho el 12/11/2026:** corregido «No quedan decisiones de producto abiertas». |
| E12 | `docs/PENDIENTES.md` §0 | Tachar «Confirmar o descartar las Propuestas» (ya decidido en el ítem anterior) y §5 «entrada de Google» (existe en `DECISIONS.md:640`). |
| E13 | `docs/DECISIONS.md` | Avisos breves: cuáles, solo tras éxito, autoguardado silencioso (PENDIENTES L110). Los nombres del menú (P8) ya están anotados desde el 12/11/2026. |
| E13 | `docs/STATUS.md` | Tachar los resueltos de §1 filas 3–6 con su prueba de guardia. |
| E14 | `docs/PENDIENTES.md`, `docs/STATUS.md` | Tareas nuevas de los recorridos; qué se verificó y qué no. |
| E15 | `docs/V2-PLAN-ETAPA-1.md` §1 «Reglas que cambian» | Suplente con ofrecimiento: **hecho el 12/11/2026**. Al cerrar, solo si lo construido difiere; agregar interrupción y cambios durante el vivo si cambian una regla del acta. |
| E15 | `docs/V2-PLAN-ETAPA-1.md` «Queda para después» | Cancelar una actividad suelta en vivo y cancelar la reunión en vivo ya figuran como «cancelación durante el vivo». La cesión a Responsable de equipo no queda diferida (T9, P15): **aclarado el 12/11/2026**. |
| E15 | `docs/DECISIONS.md` | Las decisiones P1 (30 s más), P15 y P20 están anotadas desde el 12/11/2026; al cerrar, cómo quedaron construidos el suplente, la interrupción, «Cerrar jornada», los cambios durante el vivo y la facultad de vivo del Integrante. |
| E15 | `docs/ROLES-V2.md` §5 y acta §11 (no hay diagrama del relevo, plan §3) | Redibujar el relevo con el ofrecimiento. |
| E16 | `docs/V2-PLAN-ETAPA-1.md` §1 «Reglas que cambian» | «Modelo de invitación» (aceptación por equipo siempre; Administración y Pastor directos; P3): **hecho el 12/11/2026**. Queda ajustar el texto de la etapa 3 (L128–129) al cerrar E16. |
| E16 | `docs/DECISIONS.md` | El modelo mixto y P2–P7 están anotados desde el 12/11/2026 (entrada nueva; `DECISIONS.md:643-645` no se edita). Al cerrar: nota de 500 caracteres, pedido para otro equipo y cómo quedó la conversión de pendientes. |
| E16 | `docs/ROLES-V2.md` §3 «Quién invita a qué» | Agregar la aceptación por equipo. |
| E17 | `docs/V2-PLAN-ETAPA-1.md` etapa 8 | Reemplazar la «Simplificación propuesta» (L210) por el mecanismo propio. |
| E17 | `docs/DECISIONS.md` | Transmisión, notas y P11 anotadas desde el 12/11/2026; al cerrar: sucesión con aceptación, suspensión y cobertura, cómo quedó la eliminación, Responsable de participación. |
| E17 | Acta §11 (11.1–11.17) y `docs/ROLES-V2.md` §1–§4 | Redibujar según plan §3 «Desactualizaciones de los diagramas»: Responsable de Programa gestiona solo equipos creados por Programa o autorizados; Responsable de equipo con lectura del borrador y ensayos; Integrante con facultades individuales; nombre «Transmisión». |
| E18 | `docs/DECISIONS.md` | Función principal, cruces con motivo, reemplazo en vivo, recordatorios y hora personal; cancelar, eliminar, reactivar y restaurar tareas; confirmación por actividad (P9, P10 y P12 anotadas desde el 12/11/2026). |
| E18 | `docs/V2-PLAN-ETAPA-1.md` «Queda para después» | Retirar un equipo invitado durante el vivo (etapa 5, P9): **hecho el 12/11/2026**. |
| E19 | `docs/DECISIONS.md` | Bases habituales, series (nombre y número; la agenda pública no los muestra, P13 anotada el 12/11/2026), plazos de plantilla (L2201 prevalece sobre L685). |
| E19 | `AGENTS.md:21` | **No cambia** (P13): la agenda pública sigue mostrando solo actividades, horario y duración. |
| E20 | `AGENTS.md:17` | Autorizado (P14, 12/11/2026): al abrir E20 (T10, antes de T2), el texto privado del feedback lo leen también los destinatarios mencionados; con entrada en `DECISIONS.md` y verificación independiente. |
| E20 | `docs/DECISIONS.md` | Audiencias del feedback, participación, lectura de canciones de Sonido y Sonido Stream, propagación de letras. |
| E21 | `docs/STATUS.md` | Pasar los «Pendiente para después» sueltos por etapa a PENDIENTES y dejar solo el enlace (PENDIENTES L113). |
| E21 | `docs/V2-PLAN-ETAPA-1.md` «Queda para después» y §5 | Lista final de diferidos (el criterio de P18 ya está desde el 12/11/2026); orden de construcción que reemplaza la §24 del acta, con los hitos 0 y 10 (B.5 1.7). |
| E21 | `docs/RUNBOOK-V2.md` | Reversión por etapa. |
| Todas | `docs/STATUS.md`, `docs/PENDIENTES.md` | Al cerrar cada tarea: tachar en PENDIENTES y anotar en STATUS lo verificado y lo no verificado (PENDIENTES «Cómo se mantiene»). |

---

## 16. Decisiones tomadas (antes «Preguntas abiertas»)

**Respondidas por el propietario el 12/11/2026:** P1 a P20, con el detalle en [PENDIENTES.md](PENDIENTES.md) §7. Difieren de la opción que se había recomendado P2, P10 y P13; en P1 se eligió primero «sin ventana exclusiva» y, al resolver el choque con el ofrecimiento al suplente, quedó la ventana de 30 s más. Ya están reflejadas en cada etapa y en §13–§15. Lo que no se pudo resolver leyendo las respuestas está en PENDIENTES §7, «Para aclarar».

| # | Pregunta | Etapa | Decisión (12/11/2026) |
| :-: | --- | --- | --- |
| P1 | Suplente: ¿cuánto dura el ofrecimiento exclusivo antes de que «lo pueda tomar cualquier persona autorizada»? | E15 T1 | Se le ofrece el control al suplente y lo acepta con un toque; ventana exclusiva de 30 s más (60 s desde la última señal); si no responde, cualquier autorizado puede tomarlo. Duración confirmada por el propietario el 12/11/2026. |
| P2 | La invitación con acceso Pastor, ¿entra directa o con aceptación? | E16 | Entra directa (confirmado dos veces). Se suma a Administración como excepción a «aceptación siempre». *Recomendada: con aceptación.* |
| P3 | «Otorgar acceso por correo» (acta L667) y el aumento directo de nivel de una cuenta existente (L671), ¿se conservan para niveles de equipo? | E16 T7 | No. Aceptación por equipo siempre, también para pasar de Integrante a Responsable; bajar de nivel o sacar de un equipo se aplica directo con aviso (L661). |
| P4 | Invitaciones de equipo pendientes al cambiar el modelo: ¿se convierten en ofertas a aceptar o siguen con entrada directa? | E16 T1–T2 | Se convierten en ofertas a aceptar con su vigencia original, después de contar cuántas hay con una consulta de solo lectura que requiere el «sí» del propietario. |
| P5 | «Una sola vía para invitar»: ¿cuál queda? | E12 T3 | Personas («Agregar persona» → «Invitar con acceso»); el panel del Responsable reutiliza el componente acotado a su equipo; Administración enlaza a Personas. |
| P6 | Enlace de Integrantes sin nombre en el perfil: ¿qué se hace en vez de «Nueva persona»? | E12 T4 | Pedir el nombre en «Completá tus datos» antes de canjear (`needs_name`). |
| P7 | Datos reales del directorio de producción: ¿quién los carga y cuándo? | Sin etapa | El propietario o Administración, por Personas, después de E12; E14 usa datos de prueba en local. |
| P8 | Nombres «Mi…»: ¿cuáles quedan? | E13 T10 | «Inicio» (por «Mi espacio»), «Mi equipo», «Mis datos», «Disponibilidad» y «Feedback» (sin «Mi»); título «Equipo · <nombre>» en vez de «Mi área · <nombre>». |
| P9 | Retirar un equipo invitado **durante el vivo** (acta L1648–1660): ¿entra en E18? | E18 T11 | No: los ensayos todavía no tienen vivo (`STATUS.md:82`); está en «Queda para después» del plan etapa 1. |
| P10 | Tareas: cancelar, eliminar, reactivar y restaurar (acta L708–713) y confirmar actividades específicas (L2100), ¿entran? | E18 T12–T14 | Entran todas: cancelar, eliminar, reactivar, restaurar y confirmar por actividad. E18 pasa de 12 a 15 tareas. *Recomendada: solo cancelar y reactivar.* |
| P11 | Eliminar cuenta: ¿se borra el usuario de Auth o se desactiva? | E17 T8 | Desactivación definitiva: estado «eliminada», sin borrar la fila de Auth hasta decidir la retención. |
| P12 | Hora personal de recordatorios (acta L692–695), ¿en E18? | E18 T4 | Sí: solo la preferencia, 17:00 por defecto, con el corte de 24 h. |
| P13 | Agenda pública con nombre y número de serie (acta L1786, aprobado en L1833) contradice `AGENTS.md:21`. ¿Se cambia `AGENTS.md`? | E19 T8 | No. La agenda pública no muestra nombre ni número de serie (queda como hoy) y `AGENTS.md:21` no cambia. Contradice el acta: declarado en «Reglas que cambian» del plan etapa 1. E19 T8 se reduce a la numeración interna. *Recomendada: sí.* |
| P14 | Feedback con menciones (acta L241, L255) cambia `AGENTS.md:17`. ¿Se autoriza? | E20 T2, T10 | Sí, al abrir E20, con entrada en `DECISIONS.md` y verificación independiente. |
| P15 | Cesión del control: ¿requiere aceptación de quien recibe? | E15 T9 | Sí, aceptación de un toque; si no acepta, quien cedió conserva el control. |
| P16 | «Solo el propietario puede borrar el historial» (acta L2191–2195): ¿cómo se identifica al propietario en la app? | E21 T3 | Se difiere el borrado del historial; E21 hace solo la consulta (T3 retirada). |
| P17 | Plazos de retención de notas, mensajes, feedback y registros (acta L1156). | E21 T4 | Solo la caducidad de avisos a 48 h (L824); no se borra contenido hasta fijar plazos. |
| P18 | Diferidos ya declarados del plan etapa 1: ¿«construir todo» los incluye? ¿Con qué criterio se deciden? | Sin etapa | No entran en E12–E21; cada uno «se decide cuando una reunión real lo necesite dos veces». |
| P19 | Paleta y tarjeta oscura de énfasis (el azul por ajustar). | Sin etapa | Fuera de E12–E21 hasta que el propietario cierre el azul en `src/app/tokens.css`. |
| P20 | Interrumpir: el acta L2038 pide confirmar si «renovarla» significa reanudarla más tarde. | E15 T5 | «Renovar» significa reanudar (acta L2042–2048). |

*Preparado el 12/11/2026. Rutas verificadas por lectura estática en `fix/vinculo-cuenta-persona` (`68ee882`); no se ejecutó la aplicación ni las pruebas.*
