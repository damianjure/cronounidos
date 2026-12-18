# Asignar por rol: Coordinación pide, el Responsable elige (opciones A y B)

Objetivo: construir las opciones A y B de `docs/wireframes/asignar-simple/README.md`. Rama: una rama nueva desde la de publicar-guardar (`claude/publicar-responsables-guardado-28cb2d`), cuando esa sesión termine. Entrega: `ask-on-risk`; la estimación pasa las 400 líneas, así que antes del segundo commit hay que elegir cómo se encadenan los PR. Pruebas: Vitest (`npm test`), `npm run test:rls`, E2E por rol; cada paso pesado pasa por `vigia-run.py`.

## Specs

- **S1 · Coordinación pide de los puestos del equipo.** Lo dijo el propietario: «los puestos los crearían los responsables de equipo que son los que pueden y tienen y saben qué puestos irían y otra cosa es eh coordinación pide el puesto dependiendo si dilás puestos que creó el equipo correspondiente».
  - En una actividad de un equipo con responsable, la fila del programa dice «Música · lo arma {responsable}» y «{n} de {m} · Pedir puestos ›».
  - La hoja «Pedir a {equipo}» muestra como pastillas los roles de ese equipo, «Ya pedidos» y «Pedir {rol}». Pedir crea el puesto vacante, Requerido por defecto; cantidad y prioridad van en «Más opciones».
  - El Responsable recibe un aviso. Coordinación no crea roles en equipos ajenos: si el puesto no existe, la hoja dice «¿Falta uno? Pedíselo a {responsable}.».
  - Boceto: A1 y A2.
- **S2 · El Responsable elige quién.**
  - En Inicio, «Falta {rol}», con borde de atención, el día, la actividad, «Lo pidió {nombre}» y el botón «Elegir quién».
  - Ese botón abre la hoja de «Asignar una persona» que ya existe.
  - Boceto: A3 y A4.
- **S3 · Coordinación no asigna en equipos con responsable.**
  - Se saca «Asignás como excepción» (`positions-assign.tsx:54`), en la pantalla y en la base.
  - Coordinación sigue asignando en equipos sin responsable y en Programa.
  - *Supuesto, a confirmar:* Admin conserva la excepción.
- **S4 · El Responsable ve su equipo en el borrador.** El propietario respondió «Sí, en borrador». El Responsable abre Personas de su equipo en una reunión en borrador y asigna antes de publicar. No ve el resto del borrador. La base ya lo permite (`get_meeting_staffing` sin filtro de borrador); falta llevarlo ahí desde el aviso y pasarle el día de la reunión a la hoja.
- **S5 · La ficha de una actividad de equipo muestra los puestos (B).**
  - La ficha › Personas muestra «Conduce», el responsable de la actividad, y «{equipo} en esta actividad», con los puestos de ese equipo para el día.
  - En una actividad de equipo, la ficha ya no ofrece elegir personas con rol fuera de los puestos.
  - *Supuesto, a confirmar:* los responsables con rol ya cargados en actividades de equipo se muestran como «De antes», solo para leer, sin migrarlos.
  - Boceto: B2.
- **S6 · «Lidera hoy» deducido (B).**
  - La tarjeta del equipo dice «Lidera hoy {nombre}» cuando la Responsable del equipo dijo «puedo», con «Cambiar».
  - Si no, «Falta quién lidere · Elegir».
  - Sin desplegable, sin la frase y sin «Guardar».
  - Boceto: B1.
- **S7 · Lo que tiene que seguir funcionando.** Cobertura, avisos, Responder, Inicio, en vivo, copiar reunión, plantillas, «Para completar» y el aviso de publicar cuentan los puestos igual que antes.
  - Una actividad de equipo con todos sus puestos cubiertos no figura como «Sin responsable».
  - Cada cambio de UI aprobado se registra en `DESIGN.md`.
  - Cada cambio se entrega con evidencia en la app, por rol (AGENTS.md, regla 10).

## Tasks

| ID | Specs | Ruta | Estado | Commit / evidencia |
|---|---|---|---|---|
| T1 | S3, S4 | inline; permisos con `rls-reviewer` como verificador | pendiente | — |
| T2 | S1 | inline | pendiente | — |
| T3 | S2 | inline | pendiente | — |
| T4 | S6 | inline | pendiente | — |
| T5 | S5 | inline | pendiente | — |
| T6 | S7 | inline: recorrido por rol a 360 px, `medir-aire.mjs`, DESIGN.md, PENDIENTES | pendiente | — |

Ninguna tarea delega por ahora: las unidades dependen unas de otras (T2 y T3 usan T1). T1 toca seguridad (ítem 2), así que lleva verificador independiente y su propio commit.

## Log

- **L1 (18/12/2026, propietario):** «Apruebo la A, construila después de publicar-guardar»
- **L2 (18/12/2026, propietario, la regla):** «No, lo ideal es que lo haga... El flujo sería así. Coordinación debería pedir lo que ya existe o lo que creó eh el equipo. El equipo. También fíjate eso también. Si los responsables de equipo pueden crear eh roles. Es que en realidad no es roles, es eh puestos. Voz principal, por ejemplo, eh música. Voz principal, batería, teclado. Si ellos lo pueden crear así... y después eh multimedia también si puede crear que ellos después les pongan el nombre que quieran eh los puestos los crearían los responsables de equipo que son los que pueden y tienen y saben qué puestos irían y otra cosa es eh coordinación pide el puesto dependiendo si dilás puestos que creó el equipo correspondiente ¿se entiende?»
- **L3 (18/12/2026, propietario, sobre el borrador):** «Sí, en borrador»
- **L4 (18/12/2026, propietario):** «Bueno, si es importante la A y la B, hace ambas.»
- **L5 (18/12/2026), evidencia de partida:**
  - En la base local, `rmus` tiene `edit_roles`, `assign` y `confirm` sobre Música, sin `plan`; `rprog` tiene `plan`, `assign` y `edit_roles` globales.
  - `rmus` recibe «No encontramos esta reunión» en el Programa de un borrador, pero **sí abre** `/personas` del borrador, con solo su equipo (`loadStaffingOnlyNav`, `src/lib/meeting-nav.ts:160`). Sin el día: la hoja pide motivo. Corregido el 18/12 tras probarlo.
  - La hoja deja asignar a Coordinación «como excepción».
  - El mapa con archivo:línea está en `docs/wireframes/asignar-simple/README.md`.
- **Siguiente paso:** esperar el aviso de publicar-guardar, crear la rama desde la suya, `git var GIT_AUTHOR_IDENT`, `npm ci`, y empezar por T1.
