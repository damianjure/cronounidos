# Asignar personas, más simple — análisis y bocetos (18/12/2026)

**Estado:** opción A aprobada por el propietario el 18/12/2026; se construye después de publicar-guardar.

Origen: [auditoría 20, opinión de tres personas](../../auditoria-pantallas/20-opinion-personas-carga-18-12.md), punto 2 («asignar a la música es largo y confuso»). El propietario pidió explorarlo sin construir. **Nada de esto está construido ni aprobado.**

- Bocetos: [index.html](index.html) (se abre en el navegador; la imagen renderizada pesaba más de 300 KB y no entra al repo, ver `tests/repo-weight.test.ts`).
- Capturas «antes»: `antes-1` a `antes-6`. Son de `main` en `a88f27b`, con un build de producción local en el puerto 3200 contra el Supabase **local** y la semilla `pasada-android` (datos ficticios). Ancho 360 px, tema claro, rol Coordinación (`rprog`).

## Recomendación

Construir **A: Coordinación pide, el equipo elige** (regla del propietario del 18/12/2026, ver abajo). Hay dos hojas, y las dos usan los datos de hoy:

- **Coordinación** toca la fila de una actividad de equipo, elige de los puestos que creó ese equipo («Pedir Guitarra») y el Responsable recibe el aviso. Son 3 toques, sin ver personas.
- **El Responsable** recibe en Inicio «Falta Guitarra», abre «Elegir quién» y usa la hoja de asignar que ya existe. Son 3 toques.

Coordinación solo elige personas en equipos sin responsable o en el suyo (Programa). Para que el flujo cierre hay que sacar dos cosas de hoy, y eso toca permisos:

- la asignación «como excepción» en equipos con responsable;
- que el Responsable no vea la reunión mientras es borrador.

Después de A puede venir **B**: deducir quién lidera y mostrar los puestos en la ficha. **C** solo vale si con uso real aparecen duplicados.

| | Toques para «que Juan toque la guitarra el domingo» | Qué cambia en los datos | Riesgo | Costo aprox. |
|---|---|---|---|---|
| Hoy | Coordinación crea el puesto en 6 toques y asigna en 3 más, «como excepción». Por la ficha son 6 que no cuentan en la cobertura | — | — | — |
| **A** · Coordinación pide, el equipo elige | 3 para pedir + 3 para elegir | Nada en tablas: usa `configure_meeting_position`, el aviso y `staff_meeting_position` de hoy. Sacar «como excepción» toca permisos; para el borrador alcanza con llevarlo a Personas y pasarle el día | Bajo en pantallas; medio por permisos (RLS, con `rls-reviewer`) | 3–4 días |
| **B** · A + ocultar o deducir | Igual que A, y una sola lista por equipo | Sin tablas nuevas. Cambian lecturas: quién lidera, «Para completar», la ficha › Personas | Medio | +4–6 días |
| **C** · un solo modelo | Igual que A | Migración de datos y de funciones (ver abajo) | Alto | 2–3 semanas |

## Quién hace qué (propietario, 18/12/2026)

> El equipo define sus puestos, Coordinación pide de esos puestos los que necesita para la reunión y el Responsable del equipo elige a la persona.

Lo comprobé en la base local y en la app (puerto 3200) con `rmus` (Responsable de Música) y `rprog` (Coordinación):

| Paso | Quién | Hoy |
|---|---|---|
| Crear los puestos del equipo (Voz principal, Batería, Teclado…), con el nombre que quiera | Responsable del equipo | **Ya puede.** `rmus` tiene `edit_roles` sobre Música (lo mismo `rsonido` y `rmulti` en sus equipos). Lo hace en Personas y equipos › Música › Roles › «Agregar rol», y puede editar y eliminar. La regla es `private.can_edit_roles_in` (`20270121100000_edit_roles_faculty_scope.sql`). Coordinación también puede crear roles en Música, porque su `edit_roles` es global y es Responsable de Programa |
| Pedir puestos para una reunión, eligiendo de los del equipo | Coordinación | **Ya puede** (`plan` + `edit_roles`, `configure_meeting_position`), pero lo hace con «Agregar puestos» (Rol, Prioridad, Cantidad) y sin avisarle al equipo. «Pedirle que pregunte» o «Pedirle que complete» mandan aparte un pedido de texto entre equipos (`create_request`, `src/lib/staffing-actions.ts:106`) |
| Elegir quién | Responsable del equipo | **Ya puede** (`assign` de su equipo), pero **Corregido el 18/12/2026:** sí ve Personas del borrador. «Domingo de prueba» le abre en `/cronograma/<id>/personas`, con su equipo solo y «Sin puestos en esta reunión. Los carga Coordinación.», por la lectura acotada de `get_meeting_staffing` (`src/lib/meeting-nav.ts:160`). Lo que da «No encontramos esta reunión» es el Programa (`/cronograma/<id>`), y no le llega ningún aviso del borrador en Inicio. Tampoco recibe el día de la reunión: la hoja le pide un motivo escrito. No tiene `plan`, así que no puede sumar puestos a una reunión |
| Elegir quién en un equipo con responsable | Coordinación **no** | **Hoy puede.** La hoja dice «Música tiene responsable. Asignás como excepción.» (`positions-assign.tsx:54`) y lo deja, porque `rprog` tiene `assign` global |

Quedan dos preguntas para cuando se construya:

- ~~**Si Coordinación pide en borrador**~~ **Decidido (propietario, 18/12/2026): el Responsable ve Personas de su equipo en el borrador** y elige antes de publicar. Ya lo permite la base; falta la entrada y el día.
- **Si el Responsable puede sumar puestos a la reunión por su cuenta** (hoy no puede, le falta `plan`). La regla de arriba no lo pide.

## 1 · Mapa: cómo se guarda cada concepto

No son cuatro conceptos sino **cinco**. El quinto es el «Equipo del día» de Alabanza, en Setlist. Ninguno se conecta automáticamente con otro.

| Concepto | Dónde se guarda | Quién lo cambia | Dónde se ve y se edita | Quién lo usa |
|---|---|---|---|---|
| **Equipo principal** de la actividad | `meeting_blocks.team_id` (`supabase/migrations/20261014033407_foundation.sql:99`), escrito por el snapshot del editor (`private.write_editor_revision`) | Quien edita la reunión (`private.editor_allowed`, `20261014042412_meeting_editor.sql:39`) | Ficha › Datos, `<select>` (`src/components/editor/detail-panel.tsx:454`) | Abre la lista de responsables en ese equipo (`detail-panel.tsx:630`). Vistas de equipo (`get_team_block_responsibles`, `20261016013022_team_scoped_responsibles.sql:13`). Snapshot de en vivo |
| **Responsables** de la actividad | `assignments` con `block_id` y `position_id` nulo, con su propio `role_id` y su propio `status` (`foundation.sql:107`), más `block_assignment_links` | `private.block_can(block,'assign')` (`foundation.sql:365`). En la pantalla de un equipo, `edit_team_block_responsible` (`team_scoped_responsibles.sql:40`) | Ficha › Personas (`src/components/editor/team-responsibles.tsx`). Personas › «Responsables de actividades» (`src/components/meeting/positions-leaders.tsx`) | «Para completar» y «Sin responsable» del programa (`src/components/editor/meeting-editor.tsx:607`). En vivo. Copiar. **La cobertura no los cuenta** |
| **Puestos** del equipo | `meeting_required_positions` (rol, `priority` crítico/requerido/opcional, `quantity_index`), con las personas en `assignments.position_id` | Crear el puesto: `plan` + `edit_roles` (`configure_meeting_position`, `20270121100000_edit_roles_faculty_scope.sql`). Asignar: `assign` del equipo (`staff_meeting_position`, `20261016161348_sprint3_staffing.sql:42`) | Personas › equipo › «Agregar puestos» (`src/components/meeting/positions-team.tsx:205`). La hoja de asignar (`positions-assign.tsx`) | Cobertura (`coverage_matrix`), Puestos (`/cobertura`), Inicio (`inicio/page.tsx:264` y `:308`), «Faltan N cosas», avisos y reemplazos, Responder (`respond_availability`), carga automática con «puedo» (`private.load_position`, `20270122110000_load_who_can.sql:9`), copiar (`private.copy_meeting_staffing`, `:96`), plantillas, reportes |
| **Responsable de participación** del equipo ese día | `meeting_participation_leads (meeting, team) → person` (`20261123180000_participation_lead.sql:9`). Solo por RPC | `set_participation_lead`: `plan` o `assign` del equipo (`private.can_ask_availability`). Elige entre quienes dijeron «puedo» | Tarjeta del equipo en Personas, `<select>` y «Guardar» (`positions-team.tsx:164-197`) | Solo «Falta elegir responsable» (`src/lib/meeting-summary-attention.ts:183`). **No lo leen** Inicio, en vivo, avisos ni copiar |
| **Equipo del día** de Alabanza | `meeting_worship_team` (persona, orden, `leads`) (`20261216260000_worship_day_team.sql`) | Quien carga el repertorio de Música | Setlist › «Equipo del día» (`src/components/music/worship-day-team.tsx`) | La fila de Alabanza en el programa: con líder, la actividad cuenta como cubierta (`meeting-editor.tsx:613`) |

Al lado están el **Responsable del equipo**, que es un rol de membresía (`set_team_responsible`), y la **función principal** de cada persona (`team_primary_functions`). La hoja de asignar los mezcla en la misma pantalla: dice «Música tiene responsable. Asignás como excepción.» (`positions-assign.tsx:54`).

**Lo que más pesa, comprobado en la base local.** En «Domingo completo» (20/12), Música aparece dos veces:

- como responsables de «Alabanza y adoración», cada uno con su rol (Dirección musical, Teclado, Batería, Bajo, Guitarra) y todos *pendientes*;
- como puestos de Música (Batería, Dirección musical, tres Voces), con otras confirmaciones.

Hugo Medina figura como Batería en los dos lados: pendiente en uno y confirmado en el otro. Paula Gómez es Teclado como responsable, pero el puesto de Teclado está vacante, y la tarjeta dice «Faltan Teclado, Voz 2 y Voz 3». Tomás Benítez toca la guitarra solo como responsable de la actividad, así que la cobertura no sabe que está. La persona recibe dos pedidos de confirmación por la misma cosa («Responsables de actividades · 10 pendientes» y los puestos).

## 2 · Revisión de flujo (DESIGN.md › Revisión de flujo)

1. **Para qué se entra y quién.** Coordinación (y Admin) arma la reunión y necesita «guitarra el domingo»; quien elige a Juan es el Responsable de Música. El Responsable de equipo completa su equipo. El Integrante solo responde. Lo frecuente, asignar a alguien, hoy está detrás de crear el puesto.
2. **Entradas y toques.** Hay dos caminos y ninguno lleva al otro.
   - **Por la ficha:** fila › Personas › persona › Rol › Guitarra › «Guardar actividad». Son 6 toques. Si la actividad no tiene equipo principal, la lista arranca en «Todos» con 29 personas (captura `antes-3`).
   - **Por Personas:** pestaña › abrir Música › «Agregar puestos» › Rol › Guitarra › «Agregar puestos» › «+ Asignar» › Juan › «Asignar a Juan». Son 9 toques, y hay que decidir Prioridad y Cantidad.
   - «Para completar: N sin responsables» lleva a la ficha, no a los puestos.
3. **Qué se repite en la pantalla.** En la tarjeta de Música aparecen «Responsable: Carla Domínguez · No preguntó todavía», «Falta elegir responsable» y «Responsable de participación · Sin elegir» (captura `antes-4`): la palabra «responsable» tres veces, con tres significados distintos.
4. **Qué se repite en otras pantallas.** Las personas de Música se cargan en tres lugares: la ficha (responsables con rol), Personas (puestos) y Setlist (Equipo del día). Cada uno tiene su propia confirmación o su propio líder. **Dueño propuesto: el puesto.** Los demás lo muestran o enlazan.
5. **Qué sobra o se puede unir.** Crear el puesto y asignarlo pueden ser un solo paso. La prioridad casi siempre queda en «Requerido» y puede ir plegada. «Responsable de participación» se puede deducir cuando la Responsable del equipo dijo «puedo».
6. **Permisos (probado en la app con «Domingo completo»).**
   - **Admin y Coordinación** ven «Agregar puestos», «+ Asignar», «Pedirle que pregunte» y el selector de participación.
   - **Responsable de Música (`rmus`)** ve «+ Asignar», «Reemplazar» y el selector de participación, pero no «Agregar puestos». No puede crear un puesto nuevo, solo cubrir vacantes. En el borrador «Domingo de prueba» ve Personas de su equipo, pero el Programa le da «No encontramos esta reunión».
   - **Integrante (`imus`)** entra a Personas y ve «No tenés acceso a esto». Solo responde desde «Te toca».

   En A, cada rol ve su hoja: Coordinación pide y el Responsable elige (ver «Quién hace qué»).
7. **Nombres.** «Responsable» nombra tres cosas: el del equipo, el de la actividad y el de participación. En los bocetos se proponen «Lidera hoy» para el de participación, «Conduce» para el de la actividad, y los puestos se nombran por su rol. Antes de construir, hay que pasar `scripts/mapa/check.mjs` con esos nombres.

## 3 · Opciones

### A · Coordinación pide, el equipo elige — recomendada

- **Coordinación.**
  - En una actividad de un equipo con responsable, la fila dice «Música · lo arma Carla Domínguez» y «3 de 6 · Pedir puestos ›».
  - La hoja «Pedir a Música» muestra como pastillas los roles que creó Música y debajo «Ya pedidos».
  - «Pedir Guitarra» crea el puesto vacante (Requerido; cantidad y prioridad van en «Más opciones») y le avisa al Responsable.
  - Si el puesto no existe en el equipo, la hoja dice «Pedíselo a Carla»: Coordinación no crea roles en equipos ajenos.
  - En Programa, o en un equipo sin responsable, Coordinación ve la hoja completa, con la lista de personas.
- **Responsable del equipo.**
  - En Inicio, «Falta Guitarra», con borde de atención, el día, la actividad y quién lo pidió, y el botón «Elegir quién».
  - Abre la hoja de «Asignar una persona» de siempre, sin «Asignás como excepción».
  - En la tarjeta del equipo, los vacantes llevan «+ Asignar».
- **Toques:** 3 para pedir y 3 para elegir. Hoy Coordinación necesita 6 para crear el puesto y 3 más para asignar, y el Responsable no se entera del puesto si no abre la reunión.
- **Qué se rompe o hay que cambiar:**
  - No hay tablas nuevas.
  - El aviso de «Falta X» al Responsable puede reusar los asuntos de «Lo que falta» de Inicio, que ya existen para quien arma.
  - Sacar «como excepción» a Coordinación es un cambio de permisos: `staff_meeting_position` mira `assign` y `rprog` lo tiene global.
  - Para el borrador no hace falta tocar permisos: el Responsable ya abre Personas de su equipo. Falta llevarlo ahí desde el aviso y que la hoja reciba el día.
- **Riesgo:** bajo en las pantallas y medio en los dos permisos. Esos dos van con `rls-reviewer` y pruebas por rol.
- **Costo:** 3–4 días. Reusa `positions-assign.tsx`, `positions-team.tsx`, las acciones de `src/lib/staffing-actions.ts` y la fila del programa (`sortable-block.tsx`). La fila es el mismo archivo del arreglo «Sin responsable abre Personas», así que conviene construir A después de ese.

### B · A + ocultar o deducir

- **Qué cambia, además de A.**
  - **Quién lidera.** «Responsable de participación» deja de ser una pregunta: la tarjeta dice «Lidera hoy Carla Domínguez» si la Responsable del equipo dijo «puedo». Si no, dice «Falta quién lidere · Elegir». Desaparecen el desplegable, su frase y «Guardar».
  - **La ficha.** En una actividad con equipo, la ficha › Personas muestra «Conduce» y los puestos del equipo («Música en esta actividad»), no la lista de 29 casillas con su propio rol.
  - **El equipo principal.** Se deduce del primer puesto asignado desde la fila, y sale de Datos.
- **Qué se rompe o hay que cuidar:**
  - `meeting-summary-attention.ts` y el aviso de publicar (otra sesión lo está construyendo) cuentan «falta responsable».
  - «Para completar» del programa tiene que contar como cubierta una actividad de equipo con sus puestos completos.
  - Los responsables con rol que ya están cargados en actividades de equipo dejan de verse en la ficha. Hay que mostrarlos como «De antes» o pasarlos a puestos (eso es C).
  - Hay que decidir si la participación deducida se guarda en `meeting_participation_leads` o se calcula al leer.
- **Riesgo:** medio. Cambia lecturas que usan otras pantallas: «Para completar», la atención del resumen y el aviso de publicar.
- **Costo:** 4–6 días más que A.

### C · Un solo modelo

- **Qué cambia:**
  - Un puesto puede ligarse a una actividad.
  - Los responsables con rol de actividades de equipo se migran a puestos.
  - El responsable de participación pasa a ser una marca «lidera» del puesto, o se retira.
  - El Equipo del día de Setlist lee los puestos.
- **Qué se rompe o hay que migrar:**
  - datos existentes en `assignments` (migración irreversible si se borran filas);
  - `write_editor_revision`, `staff_meeting_position`, `copy_meeting_staffing`, `load_position`, `coverage_matrix` y el snapshot de en vivo;
  - RLS de `assignments` y de la tabla nueva de vínculo, con revisión de `rls-reviewer`;
  - plantillas.
- **Riesgo:** alto: migra datos guardados, toca RLS y cambia funciones que usan otras partes.
- **Costo:** 2–3 semanas.
- **Cuándo vale:** cuando haya iglesias reales usándolo y los duplicados del mapa aparezcan de verdad. Hoy no hay uso real.

## 4 · Bocetos

[index.html](index.html):

- **0 · Hoy:** las seis capturas del recorrido.
- **«Quién hace qué»:** la regla del propietario y lo que hoy permite la app.
- **A1–A4:** Coordinación (la fila y «Pedir a Música») y el Responsable de Música (el pedido en Inicio y la hoja para elegir).
- **B1–B2:** la tarjeta del equipo sin el selector de participación y la ficha de una actividad de equipo.
- La tabla de opciones.

Revisión propia de los bocetos:

- un script recorre cada teléfono y no encuentra textos cortados ni elementos fuera del borde;
- medí 33–39 px entre la última tarjeta y la barra o el aviso, sin solapes;
- las filas tienen 44 px o más;
- se usan los colores de `tokens.css` (claro) y la tipografía Nunito Sans.

## Lo que no se comprobó

- **Modo oscuro de los bocetos y `medir-aire.mjs`:** van con la construcción, porque son maquetas.
- **Pastor:** no se probó con ese rol.
- **Celular real y lector de pantalla:** no se probaron.
- **Admin:** solo se miró Personas, no la ficha.
- **El aviso «Falta Guitarra» en Inicio del Responsable:** es un diseño nuevo. No se comprobó si «Lo que falta» de Inicio se puede reusar tal cual para ese rol.
- **No se asignó ni se creó nada en la app.** La hoja de «+ Asignar» se abrió sobre una reunión publicada y se cerró sin confirmar. No quedaron datos nuevos en la base local.
- **Costos:** son estimaciones, no medidas.
- **Las versiones vigentes de `coverage_matrix` y del bucle de escritura del editor** se tomaron de la última migración que las redefine, sin correrlas.
- **«Lidera hoy» deducido** (opción B): no se verificó si choca con el «Responsable del día» de Setlist cuando son personas distintas.
