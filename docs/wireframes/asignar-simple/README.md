# Asignar personas, más simple — análisis y bocetos (18/12/2026)

Origen: [auditoría 20, opinión de tres personas](../../auditoria-pantallas/20-opinion-personas-carga-18-12.md), punto 2 («asignar a la música es largo y confuso»). El propietario pidió explorarlo sin construir. **Nada de esto está construido ni aprobado.**

- Bocetos: [index.html](index.html), renderizados en [bocetos.png](bocetos.png).
- Capturas «antes»: `antes-1` a `antes-6`. Son de `main` en `a88f27b`, con un build de producción local en el puerto 3200 contra el Supabase **local** y la semilla `pasada-android` (datos ficticios). Ancho 360 px, tema claro, rol Coordinación (`rprog`).

## Recomendación

Construir **A**: un solo «Asignar», en la fila del programa y en la tarjeta del equipo. Abre una hoja que pregunta qué hace la persona y quién es. Si ese puesto todavía no existe, lo crea al confirmar. No cambia los datos, así que cobertura, avisos, Responder, Inicio, en vivo y copiar siguen igual. Baja de 9 toques a 4.

Después, si el propietario lo quiere, sumar **B**: deducir quién lidera y mostrar los puestos en la ficha de una actividad de equipo. **C** solo vale si con uso real aparecen duplicados.

| | Toques para «que Juan toque la guitarra el domingo» | Qué cambia en los datos | Riesgo | Costo aprox. |
|---|---|---|---|---|
| Hoy | 9 por Personas (cuenta en la cobertura); 6 por la ficha (no cuenta) | — | — | — |
| **A** · un solo «Asignar» | 4 (5 si la actividad no tiene equipo) | Nada. Usa `configure_meeting_position` y `staff_meeting_position` de hoy | Bajo | 2–3 días |
| **B** · A + ocultar o deducir | 4, y una sola lista por equipo | Sin tablas nuevas. Cambian lecturas: quién lidera, «Para completar», la ficha › Personas | Medio | +4–6 días |
| **C** · un solo modelo | 3–4 | Migración de datos y de funciones (ver abajo) | Alto | 2–3 semanas |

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

1. **Para qué se entra y quién.** Coordinación (y Admin) arma la reunión y quiere «Juan, guitarra, domingo». El Responsable de equipo completa su equipo. El Integrante solo responde. Lo frecuente, asignar a alguien, hoy está detrás de crear el puesto.
2. **Entradas y toques.** Hay dos caminos y ninguno lleva al otro.
   - **Por la ficha:** fila › Personas › persona › Rol › Guitarra › «Guardar actividad». Son 6 toques. Si la actividad no tiene equipo principal, la lista arranca en «Todos» con 29 personas (captura `antes-3`).
   - **Por Personas:** pestaña › abrir Música › «Agregar puestos» › Rol › Guitarra › «Agregar puestos» › «+ Asignar» › Juan › «Asignar a Juan». Son 9 toques, y hay que decidir Prioridad y Cantidad.
   - «Para completar: N sin responsables» lleva a la ficha, no a los puestos.
3. **Qué se repite en la pantalla.** En la tarjeta de Música aparecen «Responsable: Carla Domínguez · No preguntó todavía», «Falta elegir responsable» y «Responsable de participación · Sin elegir» (captura `antes-4`): la palabra «responsable» tres veces, con tres significados distintos.
4. **Qué se repite en otras pantallas.** Las personas de Música se cargan en tres lugares: la ficha (responsables con rol), Personas (puestos) y Setlist (Equipo del día). Cada uno tiene su propia confirmación o su propio líder. **Dueño propuesto: el puesto.** Los demás lo muestran o enlazan.
5. **Qué sobra o se puede unir.** Crear el puesto y asignarlo pueden ser un solo paso. La prioridad casi siempre queda en «Requerido» y puede ir plegada. «Responsable de participación» se puede deducir cuando la Responsable del equipo dijo «puedo».
6. **Permisos (probado en la app con «Domingo completo»).**
   - **Admin y Coordinación** ven «Agregar puestos», «+ Asignar», «Pedirle que pregunte» y el selector de participación.
   - **Responsable de Música (`rmus`)** ve «+ Asignar», «Reemplazar» y el selector de participación, pero no «Agregar puestos». No puede crear un puesto nuevo, solo cubrir vacantes. El borrador «Domingo de prueba» le da «No encontramos esta reunión».
   - **Integrante (`imus`)** entra a Personas y ve «No tenés acceso a esto». Solo responde desde «Te toca».

   En A, la hoja solo le ofrece a cada rol lo que la base le deja hacer. Un Responsable de equipo ve solo los roles con vacante.
7. **Nombres.** «Responsable» nombra tres cosas: el del equipo, el de la actividad y el de participación. En los bocetos se proponen «Lidera hoy» para el de participación, «Conduce» para el de la actividad, y los puestos se nombran por su rol. Antes de construir, hay que pasar `scripts/mapa/check.mjs` con esos nombres.

## 3 · Opciones

### A · Un solo «Asignar» (solo presentación) — recomendada

- **Qué cambia.**
  - La fila de una actividad con equipo dice lo que le falta al equipo («Faltan Teclado, Voz 2 y 3 · Asignar ›»).
  - En la tarjeta del equipo, «Agregar puestos» pasa a ser una fila: «+ Asignar a alguien más».
  - Las dos abren la misma hoja. Arriba, «¿Qué hace?» con las pastillas de roles del equipo, primero las vacantes, más «Conduce». Debajo, la lista de «Asignar una persona», sin cambios.
  - Al confirmar, si no hay un puesto vacante de ese rol, se crea uno «Requerido» y se asigna a la persona. «Conduce» escribe el responsable de la actividad, igual que hoy.
  - Prioridad y «otro más del mismo rol» quedan en «Más opciones».
- **Toques:** de 9 a 4. Son 5 si la actividad no tiene equipo, porque primero se elige el equipo.
- **Qué se rompe o hay que migrar:** nada en la base. Las dos funciones ya existen y se llaman en orden.
- **Riesgos:**
  - Si falla la segunda llamada, queda un puesto vacante a la vista. Es recuperable y se puede avisar «Se creó el puesto, pero no se pudo asignar».
  - «Conduce» sigue siendo un dato aparte, aunque ahora esté en la misma hoja.
- **Costo:** 2–3 días, con pruebas por rol. Reusa `positions-assign.tsx` y las acciones de `src/lib/staffing-actions.ts`.
- **Riesgo alto:** no toca datos guardados, seguridad, contratos, concurrencia ni entrega. Hay que probar que el Responsable de equipo no vea roles que no puede crear.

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

[index.html](index.html) y [bocetos.png](bocetos.png):

- **0 · Hoy:** las seis capturas del recorrido.
- **A1–A4:** la fila, la hoja con «¿Qué hace?», la persona elegida con su botón y la vuelta a Personas.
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
- **No se asignó ni se creó nada en la app.** La hoja de «+ Asignar» se abrió sobre una reunión publicada y se cerró sin confirmar. No quedaron datos nuevos en la base local.
- **Costos:** son estimaciones, no medidas.
- **Las versiones vigentes de `coverage_matrix` y del bucle de escritura del editor** se tomaron de la última migración que las redefine, sin correrlas.
- **«Lidera hoy» deducido** (opción B): no se verificó si choca con el «Responsable del día» de Setlist cuando son personas distintas.
