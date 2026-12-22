# Pendientes — Crono US

Lista única de lo que falta construir, decidir o comprobar, **ordenada por lo que hace falta para cerrar cada ítem**: primero lo que sigue, después lo que espera una decisión tuya, lo que se arregla en código (por área), lo que solo se comprueba con celular o cuenta real, y las pruebas. Lo ya hecho está en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md). El estado de lo construido está en [STATUS.md](STATUS.md).

**Resumen (21/12/2026):** 366 abiertos: 2 en «Ahora», 49 por decidir, 189 de código, 60 para probar en celular o cuenta real, 64 de pruebas y deuda técnica y 2 fuera de alcance por ahora (tercera etapa). El 21/12/2026 se revisaron todos contra el código: casi todos siguen abiertos de verdad; se tacharon los ya hechos u obsoletos y se corrigieron las notas viejas. Se reorganizó el 15/12/2026 desde una lista de 30 secciones por fecha de origen; los ítems repetidos quedaron unidos y los tachados pasaron al historial. Las 43 decisiones del propietario del 29/11/2026 están en [DECISIONS.md](DECISIONS.md).

**Cómo agregar uno:** buscá antes con `grep -n` por palabras clave (si ya está, sumá el dato al ítem existente); ponelo en el grupo que corresponda; una línea por ítem, prioridad solo si es «Alta» o «Baja» (sin prefijo = media) y el origen con fecha al final entre paréntesis. Al terminarlo, tachalo con la fecha y movelo a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

## Ahora

- [ ] Alta · Barra inferior con letra grande (alta; F8-04): zoom 200 % en celular. (Pasada F8 y F9, 19/11/2026)
  - Repetido en otra sección: Barra inferior de 5 columnas con letra grande, sin cortar «Más» (F8-04); editor a 133 % y 200 % con título completo y botones enteros (F8-03, F8-05); «AHORA» en una línea (F7-14); botones de 44 px solo donde se aprobó (F9-11). (Segunda pasada corta en el celular, 19/11/2026)
- [x] Alta · Correo de invitación roto (alta): plantilla pegada en el Supabase real el 21/12/2026; falta probar una invitación real de punta a punta. (Pasada F1, 18/11/2026)
  - Repetido en otra sección: Invitación por correo (E2): confirmar en producción la plantilla de invitación del panel de Supabase y que `/auth/confirm` tolere el enlace o muestre un mensaje útil. (Pendientes de la pasada en Android, 14/11/2026)
  - Repetido en otra sección: Plantilla de invitación corregida en local (`invite.html`) y canje de la invitación (F1-01), después de pegarla en el Supabase real. (Segunda pasada corta en el celular, 19/11/2026)
- [ ] Etapa 7 de [PLAN-UX-POR-ROL](PLAN-UX-POR-ROL.md). Es lo próximo: un Integrante, un Responsable y alguien de Coordinación, en sus celulares. Guía: [GUIA-TESTERS](GUIA-TESTERS.md). (UX por rol, 13/12/2026)

## Por decidir (tuyo)

- [ ] Alta · **Plan de avisos, correo y WhatsApp:** decidir los 6 puntos de [PLAN-AVISOS](PLAN-AVISOS.md) (aviso al Responsable al publicar, horas de silencio, revisión por correo, el «Puedo», preferencias, WhatsApp). (Plan de avisos, 21/12/2026)
- [x] ~~Alta · **Copia «Simplificar por rol» adoptada: publicarla.**~~ Publicada el 21/12/2026: PR #556 fusionado y las seis migraciones (`20270218121300`, `20270218121400`, `20270218121700`, `20270218121800`, `20270218121900` y `20270218122000`) aplicadas a la base real con OK del propietario. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~Alta · **Privacidad de ensayos en la app publicada:** aplicar a la base real la corrección de `team_stepped_down` (`20270218121500` y `20270218121600`), aunque no se adopte la copia. (recorrido de la copia «Simplificar por rol», 20/12/2026)~~ Aplicado a la base real con OK del propietario (20/12/2026), registrado con las versiones de los archivos.
- [x] ~~**«Ya no puedo» con puesto y actividades:** anulaba solo el puesto y las actividades seguían confirmadas.~~ Construido en la copia (20/12/2026): pregunta qué deja. En la app publicada sigue como antes hasta que se adopte la copia. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~**Que el Pastor cargue su propio mensaje** (título y enlace) sin pertenecer a Programa.~~ Construido en la copia (21/12/2026): solo donde figura como predicador. En la app publicada no está hasta que se adopte la copia. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~**Versículo del mensaje:** no hay dónde escribirlo.~~ Decidido 20/12/2026: no hace falta. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~**Asignar personas, más simple:** elegir entre A (Coordinación pide de los puestos del equipo y el Responsable elige quién, recomendado; incluye sacar «Asignás como excepción» y que el Responsable vea el borrador), B (A + deducir quién lidera y mostrar puestos en la ficha) o C (un solo modelo). Análisis y bocetos en [docs/wireframes/asignar-simple](wireframes/asignar-simple/README.md).~~ **Hecho:** A aprobada el 18/12/2026 y construida con B en #548 (19/12/2026); lo que quedó abierto está en «Esperan una decisión del propietario (19/12/2026, cierre de asignar por rol)». (auditoría 20, 18/12/2026)
- [x] ~~Aplicar al Supabase real la migración `20270218120100_live_state_single_read` y borrar `readLiveStateOneByOne`.~~ Aplicada el 16/12/2026 con el OK del propietario (versión registrada en `schema_migrations`); la lectura de respaldo se borró. (revisión de código, 15/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: Admin no tiene ningún enlace a Equipo (decidir si se agrega). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] **Alta con aprobación · decisiones y detalles** · El nombre rechazado queda en los avisos después de la purga de 90 días; el tope de 20 pendientes no es estricto ante envíos simultáneos. (construcción y revisión RLS, 12/12/2026)
- [ ] «Ficha de persona › Equipos»: quien solo tiene «Asignar puestos», al quitar a alguien, también le quita facultades y la propuesta pendiente de Responsable: confirmar. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Informe final con evidencia, dudas y pantallas de formato distinto (las de `archivo/auditoria-pantallas/01-inventario.md` sección 5); decisión del propietario sobre si entran al Estándar. (Auditoría de pantallas, 02/12/2026)
- [ ] Revisar si «Mi servicio» (confirmaciones pendientes) y la tarjeta «Ahora» de Inicio deben llevar el borde de atención; regla nueva del 10/12/2026 en DESIGN.md › Estándar › Acento; ya está en Notas, Pedidos y Avisos. (propietario, 10/12/2026)
- [ ] Decidir: en «Cargar personas», avisar «ya está cargada» mientras se escribe (hoy se marca recién al «Revisar»). (pregunta del propietario, 13/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: textos propuestos en el informe (sin decidir). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Revertir `supabase/config.toml` al terminar la pasada: config.toml:158,196,205,208 con comentarios PASADA. Nota 29/11: la suite E2E local depende de esos límites altos; decidir si quedan fijos para tests antes de revertir. (h:597) (Preparación de la pasada sin celular, 18/11/2026)
- [ ] Confirmar las 19 rutas «a confirmar»: el plan mantiene marcas a confirmar. (h:235) (primera carga 12/11/2026, §7)
- [ ] Verificar si es intencional que Coordinación vea «No encontramos esta reunión» en Puestos y Participantes. (Correcciones de la auditoría de pantallas)
- [ ] Correo de aprobación de cuenta: hacer al final (decisión del 30/11/2026). El servicio ya está (Brevo, con `unidos.digital`); es «08 Cuenta aprobada» de la tanda 2 de [PLAN-CORREOS](PLAN-CORREOS.md). Nunca enviar el correo del propietario a ningún servicio sin pedirlo. (UI en el celular: lo elegido el 24/11/2026)
  - Repetido en otra sección: (aprobar una cuenta no envía correo: sin proveedor). (h:888) (UI en el celular: lo elegido el 24/11/2026)
- [x] El correo «alguien se bajó» llegó a 7 personas: ahora solo llega al Responsable del equipo (decidido 15/12/2026; migración 20270218100000, aplicada al Supabase real; comprobado el 21/12/2026). (repaso en celular, 14/12/2026)
- [ ] «Ficha de persona › Equipos»: cuentas que hoy ya tienen lista y acceso desparejos: decidir si se emparejan. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Aprobación de cuentas pendientes y cuentas sin persona: siguen con la lista de equipos «Sin rol». Decidir si usan «Agregar equipo». (Ficha de persona unificada, 03/12/2026)
- [ ] Ordenar dónde se muestra la cobertura (Puestos, Personas, equipos): plan en `docs/PLAN-COBERTURA.md` (empezar por «Dónde quedamos»). Al 21/12/2026 la Lista de Reuniones ya está limpia (18/12) y el aviso de baja y la tarjeta de cobertura del Inicio del Responsable ya existían (comprobado el 21/12/2026); quedan sin aprobar unir en Inicio la tarjeta del equipo con la lista «Falta» cuando alguien ve las dos, unir las matrices (publicado en #567 el 21/12/2026) y la limpieza dentro de la reunión. (revisión de Reuniones, 15/12/2026; puesto al día 21/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: pantalla y textos del informe (sin decidir). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] **F7** · Limpieza local: el 12/12/2026 se borraron con OK 23 worktrees y 22 ramas locales ya fusionadas o vacías, y después 8 ramas con PR fusionado (#297, #298, #314, #369, #379, #380, #382, #383) y el worktree `docs/handoff-12-12`. Falta decidir qué hacer con el grupo C (ramas con commits sin PR fusionado) y los worktrees con cambios sin commit; la lista está en `docs/HANDOFF-faltafinal-12-12.md`. (faltafinal 11/12)
- [ ] Boceto y tabla de textos sin aprobar; repetidos y nombres (§2) sin tocar. (Inicio y Avisos: lo que quedó de la revisión, 04/12/2026)
- [ ] Más adelante, evaluar que el integrante vuelva a proponer quién lo cubre (`memberSwapProposals`): la función se retiró el 20/12/2026 (ddb7b61; `src/lib/member-swap-proposals.ts` ya no existe), así que habría que construirla de nuevo; sus restos están en «Pruebas y deuda técnica». (Gestión de personas, pedido del propietario, 13/12/2026)
- [ ] Programa: un integrante no ve los responsables de las actividades de otros (la base no se los muestra), así que su vista «General» tampoco los muestra. Decidir si es lo buscado. Origen: medición de la opción 3, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] Decidir qué pasa al mover la fecha con las invitaciones de ensayo aceptadas y con los programas paralelos. (verificación de la etapa 1, 12/12/2026)
- [ ] «Mi área (`/mi-area`)»: programas paralelos: en una reunión hija sin publicar, quien no tiene `plan` (p. ej. el líder de Música) deja de abrir tareas, notas y compartir; confirmar que es lo buscado. (Prueba de funcionamiento por rol, 04/12/2026)
- [x] ~~Inicio: «Próximas reuniones» sin ninguna igual se muestra y abre «No hay más reuniones próximas» (el informe proponía ocultarlo); a decidir. (Inicio y Avisos, 04/12/2026)~~ (hecho: ya no aplica: la cadena «No hay más reuniones próximas» ya no existe en `src` y `src/components/upcoming-meetings.tsx` solo muestra «Después» si `later.length > 0`; 21/12/2026)
- [ ] Ramas viejas, revisadas el 13/12: `feat/escritorio-flujo` trae tablas de escritorio de cronograma y contenidos sin publicar (decidir si se rehacen); `docs/revision-celular` son capturas y notas; las de permisos y `fix/personas-create-rls-error` quedaron reemplazadas; `fix/editor-hallazgos-3-11` entró por #424. Falta borrar las que ya no sirven, con OK del propietario. (10/12)
- [ ] Recordatorio de letras: decidir si se repite (hoy avisa una sola vez, a quien guardó el repertorio; migración `20261222100200`). (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] Registro de lo que hoy no se cubre: la eliminación de la canción y la nota de materiales de Multimedia (`add_material_note`). Decidir si entran. (registro y deshacer, 10/12/2026)
- [ ] El Responsable de equipo no tiene entrada a «Nueva reunión» desde Calendario ni Inicio, solo desde Cronograma: decidir si se agrega. (Textos largos, 03/12/2026)
- [x] ~~Textos sin decidir: «Usá la cobertura por equipo» (nombra una vista que no existe) y «Ver actividades» → «Ver».~~ **Hecho 21/12/2026:** dice «Usá la pestaña Puestos» (ya no aplica: esa pantalla se retiró con la unión de Cobertura, #567); «Ver actividades» ya no estaba. (La reunión y Puestos, 04/12/2026)
- [ ] Título de la tarjeta destacada: mide 20 px (nivel de tarjeta) y §3 pedía 28; sin cambiar, a decidir. (Inicio y Avisos, 04/12/2026)
- [ ] Quien sirve no ve las canciones de la actividad en `/ver` (`block_songs` exige `read_content`): decidir si es correcto. (Pasada por el cronograma, 12/12/2026)
- [ ] Baja · En la hoja, un error al guardar letra o cifrado cierra la hoja y muestra el aviso en la lista (igual que antes, cuando se cerraba la ficha). Ver si conviene dejarla abierta. (hoja de la canción, 15/12/2026)
- [ ] Baja · Marca propia (logo, ícono; el nombre ya es «Crono US», 21/12/2026): la hace el propietario más adelante. Origen: opción 9 del lienzo de mejoras visuales, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] Baja · No se hicieron las Mezclas no elegidas: no construidas (h:890) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Baja · Un cifrado cargado por error no se puede borrar desde la app, solo reemplazar (antes se borraba desde el setlist). Decidir si hace falta «Quitar cifrado». (ficha de canción, 14/12/2026)
- [ ] Si al propietario le funciona la prueba de Canciones y Catálogo, llevar el borde de acento, la respuesta al apretar, los esqueletos y las animaciones al resto de la app. Plan pantalla por pantalla en `docs/PLAN-FLUIDEZ.md` (tandas 1 y 2 publicadas, tanda 3 de animaciones construida; falta mirar esqueletos y fundidos en un celular real). (prueba de fluidez, 15/12/2026)
- [ ] Baja · Reportes de administración: la carga por persona cuenta como dos asignaciones a quien tiene un puesto y una parte del programa en la misma reunión. Es lo que dice el informe («carga = asignaciones»); decidir si se quiere contar por reunión. (revisión del doble conteo, 15/12/2026)
- [ ] Reportar un problema o sugerir una mejora desde la app: decidir el alcance antes de construir. Propuesta en [REPORTES-DE-LA-APP.md](producto/REPORTES-DE-LA-APP.md). _(origen: propuesta del 14/12/2026, rescatada de la carpeta principal)_
- [x] Códigos de error: `isDbError(error, "forbidden")` toma como «sin permiso» cualquier 42501, también el `permission denied` nativo de Postgres (un GRANT que falta) y los rechazos de RLS. Riesgo: una lectura con un GRANT faltante se muestra como «no encontrado» o «sin permiso» en vez de «falla». Sin probar en `main`. Decidir si se limita a los textos de la tabla (los tests de `dbErrorVariants("forbidden")` exigen hoy lo contrario). (PR C de códigos de error, 17/12/2026) **Decidido el 17/12/2026: se deja así** (ver DECISIONS › Códigos de error estables).

### Asignar por rol: lo que quedó afuera (19/12/2026)

- [x] Acceso «Pedir puestos» (A1): decidido el 19/12/2026 dejarlo solo en la ficha de la actividad, con texto según el permiso (no en cada fila: el puesto es del equipo y de la reunión, y el editor ya avisa arriba). Si se ve que Coordinación no lo encuentra, sumar el atajo en la tarjeta «Falta…» de arriba. (Asignar por rol, T2) (antes también en «Esperan una decisión del propietario»: falta decidir cuándo medir si Coordinación encuentra el enlace de la ficha)
- [x] «Sin responsable» del resumen pasó a «Falta quién lidere» (igual que en Personas). El «Sin responsable · Elegir ›» del editor es de la actividad, no del equipo, y se queda. (T4, 19/12/2026)
- [ ] `list_my_open_posts` no filtra ensayos hijos y `requestedBy` es aproximado (último pedido pendiente). (T3)
- [x] Un Integrante de Programa que abre «Personas» de un borrador ve el título y las pestañas pero el cuerpo vacío, sin mensaje. Encontrado en el recorrido con `iprog` (19/12/2026); no comparado con la versión anterior (`personas/page.tsx` no cambió desde el 17/12). Decidir qué debe decirle. **Hecho 20/12/2026: la pantalla dice quiénes ven los puestos y las respuestas; también pasaba en reuniones publicadas.**

**Esperan una decisión del propietario (19/12/2026, cierre de asignar por rol):**

- [ ] **«De antes» y la lista de personas de la ficha.** ¿«De antes» reemplaza a «Asignación existente» en la ficha de una actividad? ¿La lista de personas se oculta cuando el equipo tiene puestos (hoy se mantiene)? Sin tu respuesta no se toca. (T5) (antes también en «Asignar por rol: lo que quedó afuera»)
- [ ] **Colaborador de Programa y pedir puestos.** Hoy no pasa `can_edit_roles_in` y no ve «Pedir a {equipo}». Si debe poder, es cambio de permisos: migración, revisión de `rls-reviewer` y tanda aparte. (T2) (antes también en «Asignar por rol: lo que quedó afuera»)
- [ ] **Opción C: ligar un puesto a una actividad.** Es cambio de esquema y no se hace salvo que lo pidas; «en esta reunión» ya cubre el uso actual. (T5) (antes también en «Asignar por rol: lo que quedó afuera»)
- [x] **Cuerpo vacío de Personas para un Integrante de Programa** en un borrador (`iprog`): decidir qué debe decirle (mensaje, redirección o ocultar la pestaña). No se comparó con la versión anterior. **Resuelto el 20/12/2026 con un mensaje (se puede cambiar por ocultar la pestaña).**

**Sin comprobar (no es decisión, falta correrlo):**

- [ ] 17 e2e quedaron omitidos en la corrida de los siete archivos que tocan asignar por rol; no se analizó por qué.
- [ ] No se vio la ficha ni «Falta {rol}» con `rmus` (Responsable de Música) ni con `iprog` dentro del editor: el Programa no les abre.
- [ ] No se midió aire a 360 px del enlace nuevo de la ficha ni de la pastilla «Falta quién lidere» del resumen (cambio de texto más largo).
- [ ] Las tres migraciones (`…0700`, `…0800`, `…0900`) están aplicadas al Supabase real, pero no se probó en producción con cuentas reales: conviene que Coordinación y un Responsable lo prueben una vez.

### Recorrido como usuario y lector de pantalla (20/12/2026)

- [x] En vivo de Coordinación: lista las indicaciones de todos los equipos sin decir de cuál es cada una y empuja «Te toca» y «Abrir el control» fuera de la primera pantalla. **Hecho 20/12/2026 sobre boceto aprobado: plegadas y un recuadro por equipo.**
- [ ] La misma reunión muestra números distintos: «11 de 13» en la lista, «11 de 14» en Personas y «34 de 42» en Respuestas (cuentan cosas distintas).
- [ ] Responder: ocho tarjetas ya contestadas con tres botones grandes cada una, aunque dice «Estás al día».
- [ ] Inicio durante el vivo sigue diciendo «Sin empezar» y «Completar equipos pendientes».
- [ ] «Choques de horario» marca 38 por revisar en la reunión de prueba: demasiado ruido para que sirva.
- [ ] Lector de pantalla: botones con el mismo nombre repetido en una pantalla («No puedo», «Deshacer», «Reemplazar») y saltos de nivel en títulos (h1 a h3) en el editor, Personas, Ver y Material.
- [ ] Los pedidos de puesto anteriores al 20/12/2026 que ya están cubiertos siguen en «Esperando»: se cierran respondiéndolos a mano.
- [ ] Probar con VoiceOver o TalkBack reales los anuncios del vivo y el foco: solo se comprobó en el navegador.

## Por construir o arreglar (código)

- [ ] Dos migraciones con el número `20270218123400`: `team_notice_kinds` (en `main`) y `set_my_days` (#582, sin fusionar, ya aplicada al Supabase real). Antes de fusionar el #582, renombrar su archivo a un número libre y corregir las dos filas en `supabase_migrations.schema_migrations`. (publicación de avisos tanda 3, 21/12/2026)
- [ ] Bandeja: la pestaña elegida («Leer») tiene el texto pegado al borde izquierdo de la pastilla, a 360 px, claro y oscuro. (prueba de avisos tanda 3, 21/12/2026)
- [ ] Bandeja › Leer mezcla lo que pide decisión con lo informativo y muestra avisos repetidos: separar y agrupar. (jueces de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~Inicio cuenta doble: la tarjeta grande ya es un pendiente y debajo dice «N cosas esperan tu respuesta».~~ Hecho en la copia (20/12/2026). (jueces de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~La hoja «¿Confirmás que no podés?» no dice qué se anula (puesto, actividades).~~ Hecho en la copia (20/12/2026). (jueces de la copia «Simplificar por rol», 20/12/2026)
- [ ] «Lo mío» dice «No tenés actividades asignadas» a quien tiene un puesto. Pasa también en la app publicada. (jueces de la copia «Simplificar por rol», 20/12/2026)
- [ ] Los pedidos se leen en primera persona («Pedí 1 puesto…») también para quien los resuelve. Pasa también en la app publicada. (jueces de la copia «Simplificar por rol», 20/12/2026)
- [ ] «Se avisará a N personas» al publicar no dice a quiénes. Desde el 21/12/2026 nombra también a los Responsables de equipo y, al terminar, dice a cuántos se avisó; falta la lista de nombres. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Al crear una reunión, «Ejemplo “Culto dominical”» lleva a crear una plantilla y desvía: ofrecer primero «Copiar una reunión», que ahorra la mayoría de los toques. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Una reunión publicada se abre en edición para quien no puede publicar y le dice «No tenés permiso para publicar»: abrirla en «Ver» con un botón «Editar» (`src/lib/meeting-nav.ts`). (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Publicar un borrador que cambió después de enviarse a revisión: el motivo queda abajo de todo y «Reintentar» no sirve; avisarlo antes y ofrecer devolverlo. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Compartir el setlist no dice qué equipos ni cuántas personas reciben el aviso. (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [ ] Baja · Avisos: la lectura no filtra por iglesia; quien esté en dos vería los suyos de ambas. (Revisión de permisos del lote) (recorrido de la copia «Simplificar por rol», 20/12/2026)
- [x] ~~Media · Preguntar disponibilidad por varios días le llega a cada persona como una consulta por día: con tres días son tres tarjetas en Responder y el número de la Bandeja sube tres. Juntarlas en una sola respuesta.~~ Arreglado en la copia (21/12/2026): una tarjeta por equipo con un renglón por día; cuenta 1 en la Bandeja, la barra, Inicio y Mi servicio. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [x] ~~Media · La consulta de disponibilidad le llega también a quien la manda (el Responsable se pregunta a sí mismo) y cuenta a las personas «Sin cuenta», que no pueden contestar ni recibir el recordatorio: «Faltan responder 9 personas» cuando pueden contestar 4.~~ Arreglado en la copia (21/12/2026): quien pregunta no se pregunta (`20270218121800`); «Faltan responder» cuenta solo personas con cuenta y aparte dice cuántas no tienen. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [x] ~~Media · Inicio cuenta doble con consultas: «Sonido te pregunta · Ver las 5 consultas» y debajo «5 cosas más esperan tu respuesta». También son cuatro bloques, no tres.~~ Arreglado en la copia (21/12/2026): las consultas van primero dentro de «Para hacer»; sin bloque aparte ni «Ver las N consultas». (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [x] ~~Media · El Pastor cambia el título de «Tu mensaje» y el programa sigue mostrando el nombre viejo de la actividad («Mensaje: Raíces profundas»).~~ Arreglado en la copia (21/12/2026): guardar el mensaje renombra la actividad de esa reunión (`20270218121900`). (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [x] ~~«Recordatorio enviado.» no dice a quiénes ni a cuántas personas.~~ Arreglado en la copia (21/12/2026): «Recordatorio enviado a N personas.» (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] «¿Qué dejás?» muestra dos renglones casi iguales («Operador FOH · Sonido» y «… · Prueba de sonido»): agregar la hora o el nombre de la actividad al puesto general. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Responder: la tarjeta de una invitación ocupa más de una pantalla (tres botones, «Deshacer» sobre «Aún no lo sé» y dos párrafos), y el título se parte en cinco renglones por la pastilla de estado. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Textos distintos para lo mismo: «Aún no lo sé» en Inicio y «Aún no sé» en la reunión; «+ Nota» y «+ Nuevo» en la Bandeja según el rol. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Inicio del Responsable pone en «Ahora» un puesto por cubrir aunque tiene tres respuestas propias pendientes; lo decidido el 25/11/2026 es lo propio primero. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [ ] Lector de pantalla: las pastillas de días se leen solo como el número («27»), sin mes ni día de la semana. (prueba en celular de la copia «Simplificar por rol», 21/12/2026)
- [x] ~~Nota: quien la recibe ve «Solo la leen Tomás Benítez»; falta la autora («Solo la leen vos y Carla Domínguez»).~~ Arreglado en la copia (21/12/2026): «Solo la leen Carla Domínguez y vos». (prueba de notas entre el celular y Playwright, copia «Simplificar por rol», 21/12/2026)
- [x] ~~Bandeja › Leer: después de una respuesta, el renglón de la nota sigue diciendo «Carla Domínguez dejó una nota» con la hora original; debería mostrar la última respuesta y su hora.~~ Arreglado en la copia (21/12/2026): «Carla Domínguez respondió» con la hora de la última respuesta. (prueba de notas entre el celular y Playwright, copia «Simplificar por rol», 21/12/2026)
- [x] ~~Mencionar en una nota: «Juan Pérez» aparece dos veces sin forma de distinguirlos (agregar equipo o función).~~ Arreglado en la copia (21/12/2026): si el nombre se repite, va con su equipo («Juan Pérez · Música»). (prueba de notas entre el celular y Playwright, copia «Simplificar por rol», 21/12/2026)
- [x] ~~Hilo de una nota: el espacio entre respuestas no es parejo.~~ Arreglado en la copia (21/12/2026): 8 entre la nota, las respuestas, la caja de respuesta y los botones. (prueba de notas entre el celular y Playwright, copia «Simplificar por rol», 21/12/2026)

### Reunión y editor (25)

- [ ] Asignar desde Calendario › Personas lleva a otra pantalla, sin vuelta al mes. (La reunión y Puestos, 04/12/2026)
- [ ] H1: el atrás no protege el editor con cambios sin guardar: `use-unsaved-changes` solo escucha `beforeunload`, sin `popstate` (`use-editor-backup` ya está hecho). (h:572) (Auditoría de sensación nativa, 18/11/2026; antes también en «Auditoría de sensación nativa (H1 a H6)»)
- [ ] Formularios sin aviso de cambios sin guardar: ya avisan meeting-editor, person-create-panel y, con `UnsavedFields`, change-password, team-request, song-chords, lyrics, profile, cross-team-request, `material/[id]` y `notas/[id]`; revisar cuáles faltan. (h:584) (Auditoría de sensación nativa, 18/11/2026)
- [ ] El aviso de faltantes del editor puede repetir el nombre («PRUEBA Operador y PRUEBA Operador») y no se distingue cuál es cuál; mostrar también el equipo. (prueba en producción, 12/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] La pregunta de cancelar una reunión no dice a cuántas personas se avisa. (repaso en celular, 14/12/2026)
- [ ] «Se va a crear» no descuenta a quien ya está en otra reunión a esa hora al copiar. (etapa 5; UX por rol, 13/12/2026)
  - Repetido en otra sección: Además: al copiar una reunión, quien ya está ocupado queda fuera de los puestos pero sigue en las partes del programa. (repaso en celular, 14/12/2026)
- [x] ~~Crear en un día y hora ya ocupados pregunta dos veces («Crear otra» y «Crear igual»). (repaso en celular, 14/12/2026)~~ (hecho: 79a3f9b (17/12/2026): «aviso de choque una sola vez» con próxima fecha libre)
- [ ] Editor: fecha, hora y duración repetidas tres veces. (Pasada por el cronograma, 12/12/2026)
- [ ] Editor para quien no publica: la primera pantalla no muestra actividades («Publicar» deshabilitado sobra). (Pasada por el cronograma, 12/12/2026, 360 px)
- [ ] Los ensayos de equipo pueden quedar creados a medias. (UX por rol, 13/12/2026)
- [ ] H7–H10 (C): botón Publicar sin permiso, orden de Repertorio, pantallas largas, texto de «Completá tus datos». (Auditoría de flujos por rol, 03/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: dos habituales idénticas guardadas a la vez, o antes del arreglo, siguen siendo posibles: la regla la controla la app, no la base (origen: arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Un mes sin reuniones no ofrece ninguna acción. (La reunión y Puestos, 04/12/2026)
- [ ] «Mis reuniones» de Admin no incluye una reunión de equipo donde su equipo es solo invitado (salvo que tenga puesto). Origen: revisión de datos de `dbf0afe`. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] 9. Paralelo, plantilla y duplicar (E4): «Duplicar reunión» ya pide fecha y hora (2d52d63, `src/components/editor/duplicate-sheet.tsx:128`); falta el aviso al crear el programa paralelo y la pregunta «¿copiar personas?». (h:367) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Partes en la hoja para imprimir o compartir: no incluidas. (Pasada por el cronograma, 12/12/2026)
- [ ] Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros; sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`). (h:434) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] **Respaldo local del editor, lo que sigue abierto (avisos de la revisión nativa, no bloqueantes)** — Copia local hecha; restaurar pisa ediciones (h:642). (Arreglos antes de seguir con el teléfono, 18/11/2026)
- [ ] Sin puestos requeridos, el resumen del mes puede decir a la vez «Sin puestos requeridos» y «Todo confirmado». (La reunión y Puestos, 04/12/2026)
- [ ] **Pedido** · Revisión completa de la pantalla de armado del programa (`/cronograma/[id]`): cómo funciona hoy, cómo se arman bloques y subbloques, y los circulitos con dibujo de la línea del cronograma (a veces se superponen); flujo + textos + roles, hallazgos antes de tocar. «Subir» y «Bajar» ya existen en el menú «···» de la actividad (b2234e2, 17/12/2026); queda confirmar que sean lo que se pidió el 10/12/2026. (propietario, 09/12/2026, después de la pasada)
- [ ] Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado. (La reunión y Puestos, 04/12/2026)
- [ ] La vuelta «‹ Calendario» / «‹ Inicio» se pierde al pasar a otra pestaña de la reunión. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [x] Baja · **Advertir al publicar** — hecho el 18/12/2026: «Para revisar» suma actividades sin responsable y equipos sin puestos (DESIGN.md › Publicar, responsable y guardado). Antes: Hacer después (29/11/2026). describepublish sin campo; solo Reintentar carga (h:139). (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)
- [ ] Baja · «Cancelar reunión» no está en los tres puntos de la reunión abierta; una reunión cerrada sigue diciendo «Publicada»; al publicar otra fecha, «Te toca» conserva la vieja hasta recargar; «Equipo › Cambiar» muestra solo 6 reuniones. (repaso en celular, 14/12/2026)
- [ ] Baja · «Preguntar»: contestar dos veces (pestaña vieja) dice «Esa fecha ya no está en tus consultas» aunque la respuesta se guardó, y «Pregunta enviada.» sale también si no quedaba nadie. (revisión de código, 14/12/2026)

### En vivo (16)

- [ ] Avisos de asignación: agrupar en un solo aviso por reunión que liste sus actividades (hoy llega uno por actividad, ya nombrada: decidido 19/12/2026 «aceptar así»; esto es solo una mejora futura posible). (Recorrido por equipo, hallazgo 7)
- [ ] Material de Sonido (hallazgo 4 del recorrido por equipo 19/12/2026, **sin decidir**): una nota como «Ver la lista de canales en el material» manda a un Material que Sonido y streaming no ven; falta un lugar para el material de Sonido. Informe: docs/auditoria-flujos/recorrido-equipos-19-12.md.
- [x] Vivo, textos de sistema del recorrido por equipo 19/12/2026, hallazgos 10-12: hechos y aprobados el 19/12/2026 (ver DECISIONS).
- [ ] Personas de una reunión (`/cronograma/<id>/personas`), fila de «Choques de horario»: la página mide 372 px a 360 px de pantalla (12 px de desborde horizontal; la lista `.member-list` y la ayuda «Cómo se detectan»). Ya pasaba antes de renombrar los textos. Comprobado el 19/12/2026 con la reunión de prueba del recorrido por equipos.
- [ ] Vivo, «Persona asignada» sin nombre en «Quiénes intervienen» (hallazgo 13): poner «Vos» en la propia fila exige que `get_live_snapshot` marque cuál es la de quien lee (migración y revisión de permisos).
- [x] Vivo, prueba de permisos en `tests/integration/live-snapshot-details.test.ts`: una tarea de área abre solo ese equipo (`has_task_access`) y deja de abrirlo si queda pendiente de revisión (19/12/2026; comprobado que falla si `has_task_access` devuelve siempre verdadero). Las otras siete sugeridas por la revisión de `get_live_snapshot` ya están. (Revisión de permisos, 19/12/2026)
- [ ] Vivo, seguimiento: entre tarjetas hay 16 px y el Estándar pide 8, y los títulos «Ahora» y «Te toca» miden 20 px/700 contra 18/800 de la regla de títulos (`scripts/auditar-diseno.mjs`); ya estaba antes de la tanda de indicaciones. (Medición 19/12/2026)

- [ ] E15 T6/T7, límites conocidos: Aplicar sube meetings.version; Jornada interrumpida sin cubrir (h:86) (primera carga 12/11/2026, §2 Defectos y pulido ya identificados)
- [ ] H9: el atrás del sistema ya cierra el selector de actividad (#300), `BlockPicker`, la consola en vivo, `live-dialog` y los diálogos de confirmación (`useBackDismiss`); falta `TeamRequestForm` (su confirmación redirige; necesita e2e). (h:580) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Reemplazo en vivo: Puestos y Confirmaciones sí; sin aviso en consola ni al original (h:137). Avance 14/12/2026: la consola En vivo ya muestra el estado del reemplazo; falta el aviso a quien fue reemplazado. (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)
- [ ] E15 T8, límites conocidos: el control se pierde a los 30 s sin señal; autoconfirmación posible (h:84) (primera carga 12/11/2026, §2 Defectos y pulido ya identificados)
- [ ] E15 T9, límites conocidos: cuenta regresiva por sondeo y correo enmascarado en consola (h:83) (primera carga 12/11/2026, §2 Defectos y pulido ya identificados)
- [ ] H3 (B): repetir el resumen de respuestas al confirmar el inicio; separar «Cerrar reunión». (Auditoría de flujos por rol, 03/12/2026)
- [ ] Entrada de historial huérfana si el vivo se desmonta con la vista escenario abierta, y `popstate` que tarda más: use-back-dismiss.ts `retire()` conserva timeout 500 ms. (h:769) (Hallazgos menores de la revisión de la ola 2, 19/11/2026)
- [ ] Al terminar el vivo, el seguimiento `/en-vivo/[id]` ya tiene el enlace «Ver cierre ›» (`src/components/live/live-follow.tsx:66`); falta en la consola en vivo; no estaba en lo aprobado. (Después de la revisión de Cierre, 07/12/2026)
- [ ] `/mi-servicio` a 360 px corta «diciembre» a mitad de palabra (B1b) y `/actualizar-clave` con objetivos táctiles de 22–24 px: hecho 09/12/2026 en `fix/errores-celular-09-12`. Falta: escala de títulos del vivo (B1). (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
- [x] ~~Revisar y fusionar #498: el enlace «‹ Cronograma» del estado de error de `/en-vivo/[id]` va al editor solo para quien edita y a `/ver` para el resto (test por rol incluido; verificado con `verify:push`, sin E2E ni build). (diagnóstico de JS, 16/12/2026)~~ (hecho: f7196fd (17/12/2026), fusión de #498 con el arreglo a31c7a8)
- [ ] Dos canales de tiempo real para lo mismo en el modo en vivo: unificarlos; es complejidad y riesgo de que diverjan. (revisión de código, 16/12/2026)
- [ ] Telemetría del vivo: ya se envían `realtime_fallback` y `realtime_recovered` (`src/components/live/use-live-sync.ts`) y se listan en Administración › Diagnóstico; faltan los fallos de la lectura periódica y confirmar que ahí se ven datos suficientes. (revisión de código, 16/12/2026)

### Personas, equipos y permisos (25)

- [ ] Auditoría de E12 (12/11/2026, subagente de solo lectura): `redeem_member_link` sin distinct (20261120090000:60-70); carrera por correo sin test. (h:45) (primera carga 12/11/2026, §1)
- [ ] El control de cruce no ve borradores ajenos si quien dispara la carga no planifica (borrar una ausencia, publicar un ensayo movido): puede cargar o confirmar a alguien ocupado en un borrador. `respond_availability` ya se comportaba así. (revisión de permisos de la tanda 2, 12/12/2026)
  - Repetido en otra sección: Además: el aviso antes de consultar no ve reuniones en borrador para quien no planifica, ni más allá de unos seis meses; las lecturas actuales no lo permiten sin ampliar permisos. (tanda 1, 14/12/2026)
- [ ] «Mi área (`/mi-area`)»: Media: el Colaborador de Programa no puede proponer tareas a otros equipos (segunda pasada de Mi área, 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Concurrencia mínima: al guardar el rol de un equipo, `special` se lee antes del guardado y `save_member_access_checked` solo compara `area_roles`; una revocación simultánea de Admin podría revertirse. Pide migración. (Ficha de persona unificada, 03/12/2026)
- [ ] Disponibilidad ofrece dos formas de marcar días (casillas de domingos y calendario): revisar el flujo. (Hallazgos de la pasada por rol, 03/12/2026)
- [ ] E16 · lo que queda anotado (rama `claude/v2-e16-invitaciones-mixtas-acc5ed`): carrera aceptar/cancelar cubierta; (c) granted_by y (e) subida directa siguen (h:58) (primera carga 12/11/2026, §1 Próximo a terminar; anotado 13/11/2026)
- [ ] E17 T3: sin expiración (expires_at); unicidad de nombramiento (h:115) (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)
- [ ] E17 T7: la marca para revisión solo es un aviso, no aparece en Cobertura (antes «Puestos», unidas en #567) (h:116) (primera carga 12/11/2026, §3)
- [ ] E17 T9–T10: notas previas, team_id por UPDATE y evento de confirmación siguen (h:118) (primera carga 12/11/2026, §3)
- [ ] Personas de la reunión: la foto de cada persona (la lectura `get_meeting_staffing` no la trae; hoy inicial) — team-faces.tsx:25-26 (h:839) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Función principal: Form conectado; sin persona activa; auto-asigna borradores (h:138) (primera carga 12/11/2026, §3)
- [ ] H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea). (Auditoría de flujos por rol, 03/12/2026)
- [ ] «Manejar integrantes» en `/mi-area/equipo` para el Integrante (necesita wireframe). Los botones de `/personas` ya siguen la regla de la base (`can_edit_team_list`, 10/12/2026). Siguen con la regla vieja de «asignar»: la ficha `/personas/[id]` (`src/app/(interno)/personas/[id]/actions.ts`, `src/components/personas/person-teams.tsx`) y `remove_area_member` de `/mi-area/equipo`, que pide «asignar» del equipo antes de quitar la fila de la nómina. (verificación independiente del 10/12/2026) La pantalla `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`): quien tiene la facultad no tiene dónde usarla. (antes también en «Manejar integrantes del equipo», auditoría de permisos del 10/12/2026)
  - Repetido en otra sección: **F5.1** · Wireframes de «Manejar integrantes» en `/mi-area/equipo`, para aprobación (P12). La pantalla de deshacer ya está: wireframe aprobado (variante A) y fusionada en #405 el 12/12/2026. (faltafinal 11/12)
- [ ] Multimedia: el Responsable lee archivos de la biblioteca de recursos solo en bloques de su equipo (el resto da 404). (Lo del nombre del predicador quedó resuelto con `20270105090000`.) (auditoría de permisos del 10/12/2026)
- [ ] Confirmaciones: tras «No disponible», enlazar el reemplazo: no se encontró el enlace de reemplazo en la tarjeta tras «No puedo»; el «Reemplazar» de `respuestas/confirm-tab.tsx` es otro flujo; sin confirmar. (h:375) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Permisos: la nómina admite alta directa en `team_memberships` (la parte de la persona inactiva se cerró con `20270106100000`, #369; sigue abierto el caso de una cuenta sin acceso); la migración `20270103110000` no tuvo segunda revisión de RLS. La guarda de `role_code` ya cubre borrar y desactivar (`20270106110000`, #369). (Cierre del 10/12/2026)
- [ ] **Ordenar roles y permisos:** quedan de [PLAN-PERMISOS.md](PLAN-PERMISOS.md) la etapa 6 (el predicador oculto se puede reemplazar a ciegas) y partes de la 4 y la 9; las demás están publicadas y las decisiones, respondidas (estado del plan, 14/12/2026). (auditoría de roles del 10/12/2026)
- [ ] «Persona del directorio» sigue siendo un selector de 32 opciones (ahora en «Avanzado»). (Ficha de persona unificada, 03/12/2026)
- [ ] «Ficha de persona › Equipos»: un Responsable suspendido sale de la lista y conserva el rol; la pantalla solo lo avisa a Admin. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: «Retirar la propuesta» quita el cargo sin preguntar si la persona aceptó con la pantalla ya abierta (revisión de permisos del 05/12/2026). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] «Mi área (`/mi-area`)»: se puede asignar una tarea de ensayo a alguien que no puede abrirla; la ve en sus pendientes (revisión de permisos del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Baja · Bajas del informe sin ítem propio: sigue un «Guardar» por bloque en Mi área (`mi-area/page.tsx:978`). El resto sin verificar. (h:455) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · Notas: hecho «Sacar de archivadas» en la lista (`notas/page.tsx:165`). Sigue sin evidencia: filtrar «Mencionar a» por equipos y distinguir homónimos. (h:453) (Pendientes de la pasada en Android, 14/11/2026)
  - Repetido en otra sección: (distinguir homónimos). Ficha de persona: hecho el 03/12/2026 el bloque «Equipos» único y «Quitar del equipo». (h:454) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · «Mi área (`/mi-area`)»: `my_feedback_requests` muestra el título del ensayo a quien salió del equipo y tiene un pedido propio (baja). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Baja · Retirar la redirección de `/disponibilidad/equipo`: sigue enlazado en availability-view.tsx:301 y actions.ts. Nota 29/11: sin urgencia; solo limpieza de una dirección vieja. (h:914) (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)

### Música y canciones (12)

- [ ] 12. Biblioteca de canciones (pedido del propietario): sugerencias al escribir el título hechas (`suggest_library_songs` en `songs-library.tsx`, 15/12/2026); los indicadores (BPM, letra, acordes) ya están en `src/components/songs/songs-library.tsx:419-428`; falta confirmarlos en pantalla. (h:370) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Canciones: conservar la búsqueda y la posición al volver de una ficha. (wireframes del plan externo, 13/12/2026)
- [ ] Confirmar una letra «en todas» no comprueba que la corrección sea la que se vio (igual que la confirmación por reunión). (rls-reviewer, 11/12/2026)
- [ ] Descargar todas las letras de una reunión en un solo paso (hoy es una por canción). (revisión de flujo de letras, 11/12/2026)
- [ ] Ficha de canción en 3 tramos: tramos 1 y 2 hechos, el 3 queda fuera (h:383) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Guardar una letra desde el panel de salida — actions.ts:57 (h:1010) (Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra, 27/11/2026)
- [ ] **Pedido** · Materiales, cambio más grande: poder agregar el enlace o la letra desde el bloque en el programa («Pasar material a Multimedia», sin salir de ahí), y desde «Material de Multimedia» un botón «Pedir algo a…» que abra un Pedido con la reunión y el bloque ya cargados. Hoy llegar al material son cuatro toques desde «Más» y Multimedia no puede enviar nada a otro equipo (los Pedidos son de texto, sin adjuntos). Los dos cambios chicos (pestaña «Material» también para Programa y Admin, y estado por reunión en la lista) ya están hechos (10/12/2026). (pregunta del propietario sobre el flujo de Materiales, 10/12/2026)
  - Repetido en otra sección: **F5.2** · «Material desde el bloque del programa» (P15): diseño primero, después documento ODD propio. (faltafinal 11/12)
- [ ] «Qué cambió» compara solo con la última corrección: si hubo dos antes de revisar, se ve la más reciente. (revisión de flujo de letras, 11/12/2026)
- [ ] Baja · Mientras la canción carga, «atrás» sale de Canciones en vez de cerrar la hoja. (prueba de fluidez, 15/12/2026)
- [ ] Baja · El cambio de etiqueta de una canción no queda en el registro de cambios. (revisión de permisos, 14/12/2026)
- [ ] Baja · Saltos de dirección al guardar — canciones/actions.ts:22-57 y upload.ts. Nota 29/11: sin urgencia; las rutas viejas ya redirigen a Recursos. (h:930) (Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material, 27/11/2026)
- [ ] Baja · Setlist: el buscador de «Agregar canción» es blanco y sin ejemplo y los demás campos son grises; «Escribí el título…» y las etiquetas en letra más chica; «Salir del repertorio» no dice qué hace. (verificación con celular 09/12/2026)

### Inicio y avisos (10)

- [ ] «Aún no lo sé» queda como pendiente en Inicio (es lo buscado, 13/12/2026); falta el contador en Entre equipos (estado de contenido por equipo y autor de la nota ya hechos, #306). (h:792) (Verificación contra el código, 20/11/2026)
- [ ] Canciones y Confirmaciones: «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo (h:791) (Verificación contra el código, 20/11/2026)
- [ ] Revisar: Inicio de Coordinación pone la reunión de hoy antes que la propia asignación pendiente (regla del 25/11: lo mío primero). (repaso en celular, 14/12/2026)
- [ ] Inicio del Responsable no dice que un cambio espera aprobación; solo está en Avisos. (repaso en celular, 14/12/2026) _(«alguien se bajó» ya se muestra con nombre y puesto en la tarjeta del equipo, 15/12/2026; aire medido a 360 px, en regla)_
- [ ] Revisar: el Pastor a cargo de partes del programa no las ve en Inicio ni en «Mis reuniones». (repaso en celular, 14/12/2026)
- [ ] Responder desde la reunión no muestra «Respuesta guardada»: la tarjeta «Te toca» desaparece (modal del 04/12/2026). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] Tarjeta de Respuestas: la nota del encargado no dice quién la dejó — hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé (h:544) (Recorrido por rol 18/11/2026)
- [ ] Tanda 5: «Terminar después» usa la misma marca que «Ocultar» de «Primeros pasos»: a Coordinación también le oculta ese pliegue. (construcción de la tanda 5, 13/12/2026)
- [ ] Baja · «Mi área (`/mi-area`)»: menores de la segunda pasada: borrador en espera no se ve en Inicio y Admin no recibe notificación; reunión terminada «No encontramos esa reunión»; fecha límite que parece fecha de la reunión en la notificación de tarea vencida. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Calendario: el botón «Calendario de Apple» y el bloque «Ver en el calendario del teléfono» ya existen (`calendario/page.tsx:260`, b9d1199); queda decidir si se borra la ruta `api/calendario/mis-asignaciones` (sin llamadores en `src`). (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)

### Diseño, textos y pantallas (74)

- [x] Plan UI/UX 17/12 · Parte B: el tono se cambia desde la fila del Setlist (selector en la fila; 3 tonos y compartir = 1 toque + 3 elecciones, antes 7 toques). PR de la rama `claude/ui-ux-setlist-tono-fila`.
- [x] ~~Plan UI/UX 17/12 · Setlist (`/repertorio/[id]`) y Nueva reunión: hechos en la rama `claude/ui-ux-setlist-nueva-reunion-59d7dc` (equipo del día en una fila, una fila por canción con hoja, «Copiar una reunión» en hoja con Pasadas y Próximas, aviso de choque una sola vez con próxima fecha libre). Línea de base de toques en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`. Se tacha al fusionar el PR. (Plan UI/UX, 17/12/2026)~~ Publicado en #519 (17/12/2026). Plan completo en `docs/PLAN-UI-UX.md`.
- [x] Plan UI/UX 17/12 · Parte A: Te toca en una fila, números de Personas que suman (requeridos) y accesos como filas (PR de la rama `claude/ui-ux-te-toca-personas-87edc4`).
- [x] ~~Plan UI/UX 17/12 · Parte B: cambiar el tono desde la fila de canción del Setlist (control compacto en la fila) para volver a ≤4 toques con 3 tonos y compartir; depende de fusionar #519 (Setlist en hoja). Medir con `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`.~~ (hecho: la misma Parte B ya está hecha en la fila anterior; selector en `src/components/music/song-key-select.tsx`)
- [ ] Plan UI/UX 17/12 · Setlist: arrastrar para reordenar con el asa (hoy el orden se cambia con «Subir» y «Bajar» en la hoja de la canción; el asa de la maqueta pide dnd-kit y una acción que guarde el orden completo). (Plan UI/UX, 17/12/2026)
- [x] ~~Plan UI/UX 17/12 · En vivo: «Pasar a…» abajo, al alcance del pulgar, y «Después» plegado; quedan la barra de progreso y el punto verde. (Plan UI/UX, 17/12/2026) **Hecho 17/12/2026 en PR (tanda 4): «Después» plegado, «Vista escenario» en «Más»; el botón ya estaba abajo.**~~
- [x] ~~Plan UI/UX 17/12 · Editor › Canciones (repertorio primero con tono y voz por fila, catálogo a pedido, Subir/Bajar en «···») y Editor › Datos (cada fila muestra su valor actual; se mantiene «Cancelar»).~~ **Hecho 17/12/2026 en PR (tanda 5, rama `claude/ui-ux-editor-actividad-204264`):** Subir/Bajar en «···», Nombre y Minutos en una fila con «−»/«+» de a 5, «+ Nota privada», canciones con su selector de tono y catálogo a pedido. Datos no se pliega (criterio del propietario). Las voces no entran al editor (se eligen en el Setlist). (Plan UI/UX, 17/12/2026)
- [ ] Plan UI/UX 17/12 · Editor de actividad, sin decidir: «Indicación para en vivo» y su ayuda (el boceto no la mostraba; se conserva) podrían ir también «a pedido»; y el selector de tono del Setlist corta «Tono Do#m» en 96 px (en el editor se ensanchó a 128 px).
- [x] ~~Plan UI/UX 17/12 · Material de Multimedia (el boceto del informe, tal cual) y Biblioteca (marcar solo lo excepcional: si casi todo dice «Sin letra», la etiqueta no avisa). (Plan UI/UX, 17/12/2026)~~ **Hecho 18/12/2026 en PR (tanda 6): «‹ Materiales» arriba, estado a la derecha, «Marcar» de contorno, letra en tipo normal; chips «Sin letra N» / «Sin enlaces N», filas de 64 px, «usada el…» en la ficha. Pide la migración `20270218120600` (filtro «sin enlaces» y los números de los chips).**
- [x] ~~Plan UI/UX 17/12 · Material de Multimedia, sin decidir: nombre de la reunión bajo el título y fila de enlace en una línea.~~ Hecho el 18/12/2026 (aprobado por el propietario sobre boceto): el nombre de la reunión va bajo el título (la fecha ya la dice la cabecera de la reunión, no se repite) y la fila de enlace es una sola línea con «Quitar» de 44 px; «Enlace externo» no se repite en la fila (solo se nombra Canva o Google Drive). (Plan UI/UX tanda 6, 18/12/2026)
- [x] ~~Plan UI/UX 17/12 · Reuniones, Inicio y Cierre.~~ Construido en la rama `claude/ui-ux-reuniones-inicio-cierre-b3defc` (18/12/2026), fusionado en #541. Anuncios y Editor › Personas no se toman (dos «guardar» y cinco radios abiertos). (Plan UI/UX, 17/12/2026)
- [x] E2E rotos en `main` (`tests/e2e-auth/flows.spec.ts`, comprobado el 18/12/2026 en `a37de0a`; 5 ejecuciones) — arreglados el 18/12/2026, solo pruebas desactualizadas, sin cambios en la app: «Sprint 3» buscaba el encabezado «Solapamientos», que desde la tanda 3 es una fila plegable; «new meeting: usual meeting» usaba «Crear otra», que ahora es «Crear borrador igual» y, después, «Crear otra reunión» para el duplicado; «edición parcial» escribía la nota en la primera actividad porque la nueva ya no queda seleccionada y la pestaña «Más» seguía activa. Las 6 ejecuciones pasan contra el Supabase estándar. (Tanda 6, 18/12/2026)
- [ ] Acento: pantallas que todavía mezclan familias (por ejemplo `/cronograma/[id]/personas`; `/confirmaciones` ya redirige a la Bandeja); volver a medir. (Correcciones de la auditoría de pantallas)
- [ ] Fase 2 · línea base del largo de cada pantalla (`archivo/auditoria-pantallas/03-largo-pantallas.md`, `scripts/medir-largo.mjs`): anotar las que pasan de 3 pantallas a 360 px y revisarlas una a una; después de corregir, volver a medir y comparar contra la línea base. Re-medido el 06/12/2026 con datos del tamaño de Pasada: no se corrigió ninguna (`personas` 14737 px, `puestos` 9473, `confirmaciones` 9075, `recursos` 5025). Plan propuesto, sin aplicar: `docs/auditoria-pantallas/16-plan-acortar-pantallas.md` (origen: `15-prueba-roles.md §4.1`); espera la aprobación del propietario, pantalla por pantalla. Personas hecha el 06/12/2026 (T4a, 3 945 px); línea de estado «Qué falta» hecha (T4b); Confirmaciones hecha (T5a, 1 970 px); sigue Recursos (Puestos y Confirmaciones ya no son pantallas propias: `/cronograma/[id]/puestos` redirige a Personas y `/confirmaciones` a la Bandeja, `next.config.ts`). Pendiente de la línea: «Recomendados» y reemplazos en la hoja. Rutas (`docs/auditoria-pantallas/17-rutas-candidatas-a-retirar.md`, 4 páginas retirables): HECHO, cerrado al 13/12/2026, las cuatro páginas ya no existen en `src/app` (`participacion` y `participantes` el 06/12/2026; [#317](https://github.com/damianjure/cronounidos/pull/317)). Pasada final de lo no probado (acortar pantallas), al cerrar T6: acciones de En vivo irreversibles, reemplazos y conflictos, 768/1280 px, modo oscuro y medición, roles consulta/colabora/solo-ve, residuos de la base local; lista completa en `odd/tasks/acortar-pantallas.md › Pendiente de probar`. (Auditoría de pantallas, 02/12/2026; L415-L417 fundidas)
- [ ] Fase 2 · medición con evidencia cruda (`archivo/auditoria-pantallas/02-medicion.md`, `auditoria-pantallas/evidencia/f2/`), en curso. (Auditoría de pantallas, 02/12/2026)
- [ ] Fase 3b · mirada a lo que el chequeo marque + muestra de las que pasen. (Auditoría de pantallas, 02/12/2026)
- [ ] Ayuda y manual de uso para personas nuevas: escribir la ayuda de la app y un manual por rol a partir de los flujos reales anotados en [Crono-Docu: https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md). (pedido del propietario en la revisión con celular, 09/12/2026)
- [ ] Calendario a 768/1280: leyenda de 180 caracteres a la vista y selector de día con 31 opciones (dudas del chequeo). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Campos sin caja visible. (Correcciones de la auditoría de pantallas)
- [ ] «Equipo (`/mi-area/equipo`)»: al cancelar una invitación no se muestra confirmación: la fila cambia de estado (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Cierre con asistencia: los formularios por persona están todos abiertos (hasta 4 iguales en un equipo; `repetido-con-form`), «Feedback» tiene tarjeta dentro de tarjeta y dos vacíos van fuera de `EmptyState`. Origen: T7 de acortar pantallas, 06/12/2026 (`evidencia/f17/t7-pasada-final.md`). (Correcciones de la auditoría de pantallas) (antes también en «Tarjeta dentro de tarjeta», Correcciones de la auditoría de pantallas)
- [ ] Revisar los toasts (avisos que aparecen y desaparecen: «Borrador creado», «Actividad agregada…», errores): ya usan solo tokens (`src/components/ui/sonner.tsx:31-34`); falta comprobar el contraste y el color por tipo (éxito, aviso, error), en claro y oscuro. Pedido del propietario el 12/12/2026. (Lista de Reuniones, 11/12/2026)
- [ ] «Contenido por equipo» dice «bloques» y lista equipos con 0. (Pasada por el cronograma, 12/12/2026)
- [ ] Construir Crono reordenada: 8 etapas, varias hechas (h:420) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] `/cronograma`: el aire alrededor de «Cómo funciona» y de «Mis reuniones / Todas», y entre esas pastillas y «Próximas», se ve demasiado grande. Medir con `scripts/medir-aire.mjs` y ajustar al Estándar. (Observaciones del propietario sobre las capturas, 03/12/2026)
- [ ] La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma»; y el equipo se nombra «Programa» y «Coordinación»: el renombre a «Coordinación» es parcial, solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`) y `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026). (La reunión y Puestos, 04/12/2026; antes también en «Renombrar «Programa» a «Coordinación»», h:393, y en «Visual o de texto», 14/12/2026)
- [ ] E20-e: no se encontró el campo «actividad» en la acción ni en el componente de observación; sin verificar. (h:283) (Pendientes nuevos de E20, 13/11/2026)
- [ ] Enlaces subrayados sueltos. (Correcciones de la auditoría de pantallas)
- [ ] 7. Cronograma como tabla compacta (fecha, reunión, estado, confirmados, ⋯) con la Table de shadcn. Por qué primero: rediseño de escritorio aprobado y en pausa: se retoma por el 7 sin volver a preguntar. (Rediseño de escritorio, 07/12/2026)
- [ ] 8. Recursos: búsqueda, Filtros y Agregar en una barra; canciones en tabla. Los formularios ya se montan al abrir la ficha en la copia local (14/12/2026, ver [STATUS](STATUS.md#rendimiento-de-la-ficha-de-canciones-14122026)). Por qué primero: sigue al 7; está aprobado y medido (4.001 elementos en Recursos). (Rediseño de escritorio, 07/12/2026)
- [ ] Etapa 1: estados «No tenés acceso» / «No se pudo cargar»: «No tenés acceso» hecho en algunas (h:425) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] «Ficha de persona › Equipos»: al guardar el rol de un Responsable (con confirmación) la hoja queda abierta y el aviso queda detrás (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Ficha de persona › «Avanzado» (permisos finos): revisar los textos y si la sección queda muy larga. (Observaciones del propietario sobre las capturas, 03/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: Formaciones: el «Formación guardada.» anterior sigue arriba cuando el intento siguiente se rechaza (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Llevar la foto con aro de color a las demás pantallas con foto y nombre: Equipos (`team-positions`), Personas (`directory-view`), Historial (`history-days`), `team-faces` y la lista de Respuestas; hace falta una lectura central de fotos que respete `photo_shared`. (propietario, 11/12/2026)
- [ ] `/administracion/historial` (3082) es una lista de datos, no una explicación (`/avisos` ya redirige a la Bandeja): van con el largo de pantallas. (Textos largos, 03/12/2026)
- [ ] «Equipo (`/mi-area/equipo`)»: después de «Agregar al equipo» desde «Invitar por correo» sigue «Podés invitarla ahora» aunque ya se invitó (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Manija de arrastre de 28 px de ancho (regla: 44). (Pasada por el cronograma, 12/12/2026)
- [ ] Sin migrar: `/cronograma/[id]/*` (resumen, cierre, personas; `puestos` ya redirige a Personas), `/notas/[id]`, `/material/[id]`, `/reuniones/[id]`. (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] Migrar de uno en uno, midiendo cada pantalla: `directory/person-create-panel` (equipos; todavía 2 `<select>`). `editor/new-meeting-form` ya usa `PillPicker` y `directory/add-members` ya no tiene `<select>` (verificado 05/12/2026). (Elegir personas y equipos con pills, 02/12/2026) (antes también en «Selectores largos de personas (`PillPicker`)», Correcciones de la auditoría de pantallas)
- [ ] Migrar los `<select>` de una persona: `program-invitations`, `participant-target`, `meeting/positions-team`, `positions-replacements`, `positions-leaders`, `respuestas/availability-view`, `editor/team-responsibles`, `cross-team-request`, `mi-area` (3 sitios), `personas/access-block`. (Elegir personas y equipos con pills, 02/12/2026) (`notice-inbox` ya no existe, 21/12/2026)
- [ ] `/mi-area/equipo`, «Nombrar Responsable»: explicación larga a la vista y el botón queda pegado al selector. (Observaciones del propietario sobre las capturas, 03/12/2026)
- [ ] «Nueva reunión»: el aviso «Ese día ya tiene un borrador» queda apretado al lado del botón (visto a 360 px, previo). (Textos largos, 03/12/2026)
- [x] ~~«Para completar» y «9 de 9 con responsable» cuentan lo mismo con otras palabras.~~ (Pasada por el cronograma, 12/12/2026) Hecho el 21/12/2026: las dos dicen «Faltan N responsables».
- [ ] 10. Persona en uso (M9): «Eliminar» da un error genérico; decir dónde se usa. El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026). (h:368) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] «Puestos»: en el celular las flechas de «Para atender» también quedan desparejas (fuera de lo aprobado para escritorio; visto el 08/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] Una reunión con puestos solo opcionales dice «Sin puestos» y debajo los lista. (La reunión y Puestos, 04/12/2026)
- [ ] «Mi área (`/mi-area`)»: después de editar o cerrar una tarea la pantalla vuelve arriba (la 7 se corrigió solo para indicaciones). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Avisos: sin agrupar (h:873) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Cerrar sesión: src/app/salida existe (h:867) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Cierre (recap): sin botones (h:876) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Contenidos: sin cálculo (h:860) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Invitaciones: sin Hola (h:874) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Aplicar la regla, una por una y con antes/después, en este orden (`/mi-area/equipo` hecho el 03/12; medido como Admin, pliegues cerrados, datos de prueba, frases de más de 60 caracteres): `/mi-area/equipo` (6 frases, 827 caracteres) · `/cronograma/catalogos` (416) · `/respuestas` (376) · `/repertorio/[id]` (325) · `/cronograma/[id]/observacion` (204) y `/participacion` (191) · `/administracion/reportes` (207) · `/disponibilidad` de una persona (177). (Textos largos, 03/12/2026)
- [ ] En cada una de esas pantallas, hacer primero la `DESIGN.md › Revisión de flujo` (aprobada el 03/12). Origen: pedido del propietario. (Textos largos, 03/12/2026)
- [ ] Más: more-counts.ts roleLine (h:849) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Mi cuenta: sin coincidencias (h:848) (UI en el celular: lo elegido el 24/11/2026)
- [ ] No encontrado / sin acceso: sin botón (h:866) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Notas, «De Música»: sin equipo (h:857) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Pedidos, «De Multimedia»: pedidos/page.tsx:119 (h:856) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Pedidos, «Me piden / Pedí yo»: entre-equipos.ts:96 (h:854) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Pedidos, «Ya está»: sin acción (h:855) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Plantillas: sin acciones (h:875) (UI en el celular: lo elegido el 24/11/2026)
- [ ] 11. Avisos breves (toasts) en toda la aplicación (pedido del propietario): que cada acción con efecto — cobertura incompleta (h:369) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Lo que ocupa todo el ancho y se achica al apretar (botones a lo ancho, filas de «Más», pliegues) puede perder toques en el borde, como le pasó a la canción. (falla de la flecha, 15/12/2026)
- [ ] Parte 1: quedan detalles (h:825) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Parte 2: pantallas 5 y 12 con recortes (h:827) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Parte 3: recortes de Avisos/Invitaciones/Cierre (h:828) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Parte 4: dos recortes (h:829) (UI en el celular: lo elegido el 24/11/2026)
- [ ] Móvil y editor: 2 `window.confirm` (`person-create-panel.tsx:69`, `meeting-editor.tsx:274`; verificado 15/12/2026; el `viewportFit` está en H3). (h:793) (Verificación contra el código, 20/11/2026)
- [ ] Baja · **Bajas** de todos los bloques: listadas por bloque en el informe. (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
- [ ] Baja · El chequeo automático solo reconoce «volver» con «←»; el decidido es «‹». (Correcciones de la auditoría de pantallas)
- [ ] Baja · Revisar en `/cronograma` los puntos de estado que quedan sueltos bajo las caras. (Correcciones de la auditoría de pantallas)
- [ ] Baja · «Sin asignar» y «Vacante» juntos en un puesto; «Volver al calendario» en el ensayo sin acceso; pestañas al borde en Cobertura y Personas. (revisión independiente, 14/12/2026)
- [ ] Baja · 9. Inicio en dos columnas: Ahora y Para vos a la izquierda, Después a la derecha. Por qué primero: último punto aprobado del rediseño de escritorio. Nota 15/12/2026: es V06, que el propietario dejó para después (14/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] Baja · Historial y diagnóstico: «p95» y «ms» siguen en `administracion/diagnostico/page.tsx`; «Instalar app» ya depende de `beforeinstallprompt` (verificado 05/12/2026). (h:451) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · `:hover` sin guarda `@media (hover: hover)`: hay guardas hover; las líneas citadas no están verificadas. (h:587) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Baja · `medir-aire.mjs` marca dos huecos en el editor por la barra de acciones pegajosa; salen también sin la tanda. (tanda 1, 14/12/2026)
- [ ] Baja · Revisar los `<select>` de equipo solo si la lista crece de 12. (Elegir personas y equipos con pills, 02/12/2026)
- [x] ~~Baja · R-14 · «Equipo del área» · sev. 1: parte (b) hecha («Todavía no hay personas en el equipo», `mi-area/equipo/page.tsx:775`). Parte (a) sigue: la línea 912 de `mi-area/equipo/page.tsx` dice «eso lo hace Admin» en vez de «Administración» (verificado 15/12/2026). (h:304) (Defectos del recorrido en navegador, 13/11/2026)~~ **Ya no aplica:** la revisión de textos del 21/12/2026 fijó «Admin» como nombre del rol, así que «eso lo hace Admin» queda. (revisión 21/12/2026)
- [ ] Baja · R-16 · Mi equipo · sev. 1: hecho: el formulario avisa que la tarea va a quedar «Vencida» (`area-prep.ts:223`). Falta comprobar si «Vencida» se distingue de «Necesaria» (sin clase propia en `globals.css`) (verificado 05/12/2026). (h:306) (Defectos del recorrido en navegador, 13/11/2026)
- [ ] Baja · Visual o de texto: en Responder la fecha se parte en 4 líneas con «Aún no lo sé»; «Program 0/1» cortado; «Por aprobar» y su número cortados en Personas; «Crono Unidos» al ingresar y «Crono US» adentro. (repaso en celular, 14/12/2026)
- [ ] Baja · Textos a revisar en Disponibilidad: el párrafo de «Consultar a esta formación» pasa los 100 caracteres, y el aviso nuevo los pasa con nombres de función largos. (tanda 1, 14/12/2026)
- [ ] Baja · El título de las hojas mide 20/700 y el auditor pide 18/800; es del componente común. (auditor de diseño, 15/12/2026)

### Rendimiento y sensación nativa (5)

- [ ] Por decidir: `/cronograma` y la Bandeja (`src/lib/respuestas.ts`; `/respuestas` redirige a la Bandeja desde el 20/12/2026, ddb7b61) leen las confirmaciones reunión por reunión; probar una consulta liviana de «quién respondió qué» y medirla antes de construir (lleva migración y revisión de permisos; el lote con historial midió más lento). (diagnóstico de velocidad, 16/12/2026)
- [ ] Baja · La Bandeja (`src/lib/respuestas.ts`, que reemplazó a `/respuestas` el 20/12/2026) también pedía confirmaciones de reuniones donde la persona no tiene nada y vuelven «Forbidden». (diagnóstico de velocidad, 16/12/2026) Sin confirmar en la Bandeja: `respuestas.ts` ya no menciona «Forbidden»; revisar si se repite.
- [ ] Auditoría de sensación nativa (H1 a H6): ya están `enterKeyHint` en algunos campos, el cierre con «atrás» de menús (`src/components/menu-dismiss.tsx:108`), 34 `loading.tsx` y el manifest con colores oscuros (`src/app/manifest.ts:13-14`); `--touch-min` se descartó a propósito (PENDIENTES-HISTORIAL › H6). Lo demás ya tiene ítem propio (`popstate` del editor en H1, H9, `:hover`, toasts bajo `<dialog>`); sin verificar `:active` y `tap-highlight`. (h:794) (Verificación contra el código, 20/11/2026)
- [ ] Contenido de un equipo con muchos momentos sigue largo: 40 momentos miden 4,2 pantallas cerrados (reunión de prueba del límite). Origen: prueba del 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] ~300 KB comprimidos de JS por página; Supabase (53 KB) y zod (27 KB) entran en todas. Zod se usa en muchos componentes del navegador, así que sacarlo no es un cambio chico. (Revisión del escritorio, 07/12/2026)
  - Diagnóstico del 16/12/2026 (medido en local, CPU ×4, 9 Mbps/70 ms): 324–396 KB en la primera visita; base 224 KB (zod ≈27, sonner ≈10, tailwind-merge ≈9); ~72 KB son chunks lazy de Supabase tras hidratar. En pantallas normales el JS casi no mueve el LCP (con y sin JS, dentro del ruido): bajar KB rinde poco. Sin probar: rol «consulta»/Pastor y `program_managed`.
- [x] ~~Cada precarga pasa por `src/proxy.ts`, que llama a `auth.getUser()`; evaluar `auth.getClaims()`.~~ Hecho el 16/12/2026 (#492): el proxy deja el resultado en la cabecera `x-crono-session` y `sessionUser()` usa `getClaims()` (verifica la firma ES256 en local) con respaldo a `getUser()`. Medido: `auth/v1/user` 104→52 ms. (Revisión del escritorio, 07/12/2026)

### Correos y cuenta (17)

- [ ] La cola de correo del feedback guarda direcciones sin límite de tiempo. (UX por rol, 13/12/2026)
- [ ] Confirmar correo no muestra el correo: `/auth/confirm`. (h:887) (UI en el celular: lo elegido el 24/11/2026)
- [x] ~~Correos con el estilo de la app y voseo argentino en los textos~~: las 14 plantillas aprobadas el 21/12/2026 (DESIGN.md › Correos, bocetos en `docs/correos/`); las 4 de cuenta ya están en `supabase/templates/`. (UX por rol, 13/12/2026)
- [ ] Pasar al diseño HTML aprobado los correos que todavía no tienen envío: recordatorio, resumen, pedido, cuenta aprobada, sin respuesta, días, invitación por vencer y Google conectado. Ya hecho el 21/12/2026: los 6 avisos de equipo y el de feedback que salen por Brevo llevan HTML con solo los datos que tiene el aviso (`src/lib/notifications/mail-html.ts`), con el texto plano de respaldo. Los botones de respuesta abren la app, nunca confirman solos. Plan por tandas y decisiones abiertas: `docs/PLAN-CORREOS.md`. (plantillas de correo, 21/12/2026)
- [ ] Apagar el seguimiento de aperturas y clics de Brevo para los correos de la app y repetir la prueba: hoy Gmail los pone en Promociones. Lo hace el propietario o el asistente con su navegador. (prueba real, 21/12/2026)
- [x] ~~Mi cuenta › Notificaciones: pasar de la lista por tipo a tres interruptores («Lo que me toca», «Pedidos y respuestas», «Resúmenes»). (PLAN-AVISOS, decisión 5, 21/12/2026)~~ Hecho el 21/12/2026, avisos tanda 2.
- [x] ~~«Enviar a revisión» y «Devuelto» también por correo. (PLAN-AVISOS, decisión 3, 21/12/2026)~~ Hecho el 21/12/2026, avisos tanda 2.
- [x] ~~Los cuatro huecos de avisos: «Se avisó a N personas», «No puedo» de un equipo sin Responsable, «Faltan responder» dos días antes y cancelación a los Responsables. (PLAN-AVISOS, 21/12/2026)~~ Hecho el 21/12/2026, avisos tanda 3 (#586).
- [ ] «Cuenta nueva por revisar» no tiene aviso dentro de la app. (tanda 4 de correos, 21/12/2026)
- [ ] «Pedir días»: el mensaje de éxito o de error sale arriba de la página, lejos del botón. (tanda 6 de correos, 21/12/2026)
- [ ] El mensaje «En espera de aprobación del Coordinador de reunión» no dice a quién le llegó: también les llega a Admin y a quien puede publicar. (PLAN-AVISOS, 21/12/2026)
- [ ] Decidir cuánto tiempo se guardan los correos ya enviados en `private.mail_outbox`. (21/12/2026)
- [ ] Probar el primer aviso real que manda la app desde «Crono US <avisos@unidos.digital>» (por ejemplo, publicar una reunión con alguien asignado) y que llegue a la bandeja de entrada. `cuenta@unidos.digital` ya se probó el 21/12/2026 con «Olvidé mi contraseña». (remitentes en unidos.digital, 21/12/2026)
- [ ] Correo «Tu semana»: el resumen de los lunes y el «Días» del día 20 comparten el tope de 250 masivos por día; lo que no sale ese día vence a las 24 h sin avisar a nadie. Contar los `expired` de `private.mail_outbox` (kind `week`) y escalonar el envío si el uso crece. (revisión tanda 6b 21/12)
- [ ] E17 T8: sigue el «Account deleted» genérico; no hay mensaje al ingresar (h:117) (primera carga 12/11/2026, §3)
- [ ] Mensajes que faltan: cuenta eliminada y oferta repetida (h:790) (Verificación contra el código, 20/11/2026)
- [ ] Baja · Si se reenvía una invitación y la persona crea la cuenta con el primer correo, puede tener que aceptar el equipo en Inicio. Sin reproducir. (revisión de código, 14/12/2026)
- [ ] Pasar a elemento del servidor los ~35 `notFound()`/`redirect()` que se lanzan bajo el esqueleto de `loading.tsx`: tardan ~+1 s con CPU ×4 porque el navegador tiene que hidratar para pintarlos; se arreglan pantalla por pantalla al tocarlas. (#500, 16/12/2026)
- [ ] Baja · Investigar por qué un 404 real sin `loading.tsx` llega con el `<body>` vacío (TTFB 72 ms, FCP 1364 ms); sospecha sin verificar: el `dynamic(..., {ssr:false})` de `shell.tsx` sin `Suspense` encima. (#500, 16/12/2026)
- [ ] Correo «Días»: el envío mensual del día 20 puede pasar el tope diario de masivos compartido (250) si hay muchas personas, y los correos retenidos vencen a las 24 h; escalonarlo si el uso crece. (revisión tanda 6a 21/12)
- [ ] Baja · La pestaña dice «Editor de reunión» también para quien ve la vista de consulta en `/cronograma/[id]`; cambiarlo suma una consulta de permiso al `generateMetadata`. (#500, 16/12/2026)

## Por probar en celular o con cuenta real

Agrupados por dónde se prueba, para hacer cada recorrido de una sola vez.


### En el Android (Samsung S23) (28)

- [ ] A7: requiere celular. A7b y A7c ya pasaron; queda la barra de Puestos del editor, el error de validación de «Nueva reunión» y «mensaje + predicador». (h:505) (Pasada en Android físico del 16/11/2026)
- [ ] Acordeón del bloque abierto frente al arrastre de filas (parte 1, pantalla 5): comprobar que reordenar siga siendo posible. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Probar en el teléfono: Atrás de Android con una hoja de Mi cuenta abierta (el `<dialog>` nativo lo cierra en Chrome reciente), y las hojas del integrante en Equipo abierto. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Censo de modales, toasts y `?error=`: se hace en el recorrido del celular, no como spec. Decisión 29/11. (Falta comprobar a mano, 29/11/2026)
- [ ] Cuenta suspendida, «Pedir que revisen mi caso» (#304): falta verlo en el celular. (UI en el celular: lo elegido el 24/11/2026)
- [ ] 4. Datos sin conexión y cierres de sesión (E9, subido a seguridad): hecho al salir: `logout-cleanup.tsx` borra la base offline y se revocan las cookies. Falta comprobar cuenta suspendida o eliminada y cambio de usuario en un teléfono compartido (verificado 05/12/2026). (h:355) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Desborde horizontal en el editor y en la ficha de actividad (celular). (Pendientes nuevos del 14/11/2026)
- [ ] Revisar el diseño en pantalla (claro y oscuro, 390 px y escritorio). El diseño ya está registrado en `DESIGN.md` («Ficha de canción, tramo 2: acordes y tono — etapa 7.4 (27/11/2026)», añadido al final). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] E17, verlo en navegador y en móvil: sin evidencia de recorrido. (primera carga 12/11/2026, §3 Lo que el acta pide)
- [ ] Editor: probar el campo rápido con el teclado abierto en un celular real (la barra fija «Guardado / Publicar» puede taparlo); en local solo se probó a 360 px sin teclado. (Lista de Reuniones, 11/12/2026)
- [ ] En vivo, Fase 4 (lo usa el domingo): requiere dispositivo. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Probar en pantalla: alta del ensayo desde Nueva reunión, modo simple, invitaciones en Personas e Inicio; falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Probar la hoja de la canción en el celular real, sobre todo con el teclado abierto. (hoja de la canción, 15/12/2026)
- [ ] «Mi área (`/mi-area`)»: Mi área en celular real (necesita el Samsung del propietario). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- [ ] Probar en el celular con sesión: cargar el primer puesto de un equipo, tocar un día vacío del calendario de escritorio y los permisos de Música y Multimedia. (Cierre del 10/12/2026, PR #352–#358)
- [ ] Comprobar en un celular que la app se pueda instalar: en el navegador integrado el service worker no se registra aunque `sw.js` se sirve bien. (prueba en producción, 12/12/2026)
- [ ] Probar en pantalla y con un teléfono real: abrir el QR, escanearlo, crear la cuenta, aceptar la oferta en Inicio y ver el rol puesto; después, que el mismo código no sirva de nuevo ni al cerrar la pantalla. Falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Recorrido de comprobación R2–R9 en el celular: actividad que se pierde al cerrar, invitación, permisos sueltos, «Equipo listo» y vivo con relevo (unas 4 horas). (revisión independiente, 14/12/2026)
- [ ] Relevamiento de UI (capturas). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Cuenta: probar en el celular real la pantalla «Revisá tu correo» y el reenvío al pasar los 60 s (no se esperó la cuenta regresiva); probar con sesión de una cuenta aprobada que `/recuperar` redirige a Inicio. (Pasada por el cronograma, 12/12/2026)
- [ ] Sin globo nativo: falta mirar en teléfono. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Sin probar todavía: envío de formularios de alta, invitaciones/QR, cesión y suplente del vivo, sin conexión. (Auditoría de flujos por rol, 03/12/2026)
- [ ] Sin probar: gesto de Android en el Samsung, «Me encargo» y «Terminar», PDF y WhatsApp, En vivo y Cierre, asignar desde Cobertura (antes Puestos, #567), «Ver las N» con más de 5. (La reunión y Puestos, 04/12/2026)
- [ ] Ver Cierre en el celular real. (Después de la revisión de Cierre, 07/12/2026)
- [ ] Ver en pantalla real: sin evidencia de navegador. (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] Ver en pantalla real: sin evidencia. (Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material, 27/11/2026)
- [ ] Ver en pantalla real: sin evidencia. (Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra, 27/11/2026)
- [ ] Control del vivo sin red: sin prueba. (primera carga 12/11/2026, §4)

### En un iPhone (3)

- [ ] iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio. (Segunda pasada corta en el celular, 19/11/2026)
- [ ] H3: falta `viewportFit: "cover"` en src/app/layout.tsx mientras `env(safe-area-inset-*)` se usa en 10+ sitios. Nota 29/11: no conviene sin un iPhone real (hay que ajustar el área segura de arriba). (h:574) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Calendario: probar la suscripción con Google real y en iPhone. (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)

### Lector de pantalla, TalkBack y letra grande (7)

- [ ] «Cargando la agenda»: loading-region ok; falta lector real. (primera carga 12/11/2026, §2 Defectos y pulido)
- [ ] Formaciones como Responsable y pantalla como Integrante, Coordinación y Pastor: sin medir. (Equipo simplificado, 03/12/2026)
- [ ] Lector de pantalla: sin lector real. (primera carga 12/11/2026, §4)
- [ ] Sin red, confirmar una respuesta tiraba toda la pantalla a «No pudimos cargar esta página» y «Reintentar» recuperaba al tercer toque (B10): hecho 09/12/2026 en `fix/errores-celular-09-12`. Falta: letra grande del sistema no agranda la página (B10, a verificar). (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
- [ ] Segunda pasada corta: TalkBack, letra grande y rotación reales, aceptación de invitación, feedback tras 10 min, instalación y sin red en iOS (`https` local), suplente y vista escenario del vivo. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.2: «Te toca» vuelve a Respuestas: probablemente resuelto (hoy `disponibilidad/actions.ts` y `respuestas/confirm-tab.tsx` manejan `volver=personas`, `aqui` y `respuestas`). Falta verlo en pantalla a 375 px, en oscuro y con letra grande. (h:435) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · R-23 · Personas con aviso · sev. 1: solo comprobable con lector de pantalla o navegador; el nodo viene de `loading-region.tsx` y `page-skeleton.tsx`. (h:313) (Defectos del recorrido en navegador, 13/11/2026)

### En producción o con cuenta real (22)

- [x] ~~Alta con aprobación: verificador independiente, aceptar y rechazar desde la pantalla, escritorio y celular real. (publicación #410, 12/12/2026)~~ **Unido** al ítem siguiente («Probar en producción el alta con aprobación»), que pide lo mismo. (revisión 21/12/2026)
- [ ] Probar en producción el alta con aprobación (#410) de punta a punta: que un Responsable (no admin) pida una persona y Administración la apruebe y la rechace. El 12/12/2026 ya se comprobó sin guardar nada: ingreso, vista de lectura (responsables y canciones) y editor sobre un borrador; no había pedidos pendientes. (cierre y prueba en producción, 12/12/2026)
- [ ] Autor de las 326 canciones importadas con «Crédito pendiente»: completar desde `Creditos.csv` cuando se verifique. (importación del repertorio, 11/12/2026)
- [ ] Probar con una casilla real «cambió la fecha», «te sacaron» y «alguien se bajó». (UX por rol, 13/12/2026)
- [ ] Ver en pantalla un cifrado real cargado por Música: que se vea por secciones, que transponga al tono de la reunión y que el aviso salga cuando falta el tono escrito o hay un acorde que no se entiende. Falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Hacer las cinco tareas de UX con personas (E11 parte b; hoja en `pasada-android-E11-tareas.md`). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] En «Por aprobar» queda una cuenta sin persona vinculada («Matias»): revisarla. (prueba en producción, 12/12/2026)
- [ ] Datos reales en el directorio: sin evidencia de carga; depende de quién carga. (primera carga 12/11/2026, §1 Próximo a terminar)
- [ ] Datos y volumen reales de producción: no verificable acá. (primera carga 12/11/2026, §4)
- [ ] Revisar el estado en vivo real (reunión publicada y en curso) del seguimiento y del control: solo se vieron en borrador. Alineados el 10/12: cabecera del editor con punto, `back-link`, hueco bajo el título y «Programas paralelos». (Documentos y limpieza de código)
- [ ] **F1.2** · Recorrido autenticado en `/crono` sin crear datos: `/respuestas` (próximas primero y contador), `/personas` y `/mi-area/equipo` (botones según permiso), «Eliminar canción» solo para Responsable de Música y Administración, Administración › Solicitudes con el rol correcto. (faltafinal 11/12)
- [ ] Google real: no verificable acá. (primera carga 12/11/2026, §4)
- [ ] `/mi-area` (revisada entera el 02/12/2026): falta probarla con roles Colaborador y Solo ve en una reunión con tareas. (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] Nada se verificó con datos reales de Supabase ni en un teléfono: sin evidencia. (UI en el celular: lo elegido el 24/11/2026)
- [ ] No verificado en este recorrido: Google, correo, pg_cron, PWA; requiere proveedor real o celular. (Recorrido por rol 18/11/2026)
- [ ] **Permisos 3b:** «Editar funciones» de un Integrante de Programa ya no alcanza a otros equipos, ni en funciones ni en posiciones de una reunión (publicado el 12/12/2026, [#413](https://github.com/damianjure/cronounidos/pull/413)). Migraciones `20270121100000` a `20270121104000` aplicadas en producción. Falta probar con sesiones reales de cada rol. (auditoría de permisos del 10/12/2026; retomado el 12/12/2026)
- [ ] Producción: sin sesión real registrada. (primera carga 12/11/2026, §4 Verificación que falta)
- [ ] Recorridos con datos de prueba: sin segunda cuenta, sin red, sin VoiceOver. (primera carga 12/11/2026, §4)
- [ ] Sin verificar de verdad (requiere una cuenta real, no hay Supabase en esta rama). (UI en el celular: lo elegido el 24/11/2026)
- [ ] Ver en navegador lo de E13: faltan segunda cuenta, avisos, escritorio. (primera carga 12/11/2026, §2)
- [ ] Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`): T4 y directorio vacío solo comprobables en navegador/cuentas reales. (primera carga 12/11/2026, §1)
- [ ] Probar en la app la variante «Cerrar sesión» de `/salida` (con sesión iniciada); hoy ningún enlace lleva a ella. (revisión de tres reglas, 12/12/2026)

### En paneles externos (Supabase, Brevo, Google) (4)

- [x] Correo de invitaciones: el SMTP de Brevo ya se configuró el 19/10/2026 (`docs/EMAIL.md`); revisado el 21/12/2026: el panel pasó de 30 a 100 correos por hora, igual que `config.toml`. (Pasada en el celular, versión eficiente, 18/11/2026)
- [x] Hecho el 21/12/2026, verificado al recargar; «Password changed» encendido. Pegar en el panel de Supabase real las 4 plantillas de cuenta nuevas (`supabase/templates/`) y sus asuntos de `supabase/config.toml`: `config push` no se usa. (plantillas de correo, 21/12/2026)
- [x] Remitentes en `unidos.digital`, hecho el 21/12/2026: dominio autenticado en Brevo; la app manda desde `avisos@unidos.digital` (Vercel `FEEDBACK_FROM_EMAIL`, redesplegado) y Supabase Auth desde `cuenta@unidos.digital`, los dos como «Crono US». Las respuestas llegan al Gmail del propietario por Cloudflare Email Routing, y el propietario responde desde esas direcciones con Gmail «Enviar como». Probado: «Olvidé mi contraseña» llegó a la bandeja de entrada desde `cuenta@`. Detalle en `docs/EMAIL.md`. (remitentes en unidos.digital, 21/12/2026)
- [ ] Activar «protección contra contraseñas filtradas»: solo panel de Supabase. (primera carga 12/11/2026, §4)

## Pruebas y deuda técnica

- [x] Códigos de error: retirar el respaldo por texto de `isDbError` (`messages` en `src/lib/db-errors.ts`). Ya se puede: las migraciones `20270218120200`, `…0300` y `…0400` están en producción; falta confirmar que ningún otro entorno quede atrás. Después, `tests/db-errors.test.ts` y `dbErrorVariants` dejan de probar el texto viejo. «Base team is locked» sigue por texto (sin clave, decidido). (PR C de códigos de error, 17/12/2026) **Hecho el 17/12/2026 (#518)**; la `…0400` se verificó en el Supabase real y la `…0200`/`…0300` las dio por aplicadas el propietario.
- [ ] Ajustes de reuniones: la hoja de «Guardar como plantilla» desde el editor se probó por E2E, y Contenidos solo como Admin. (Sin verificar, 03/12/2026)
- [ ] Auditoría de diseño antes de empujar y desplegar: revisión antes del push. (Puerta antes del push y del deploy, 19/11/2026)
- [ ] Fase 3a · chequeo automático del DOM (`scripts/auditar-diseno.mjs`): probado en 5 pantallas; falta correrlo en las 60 y probar `/notas/[id]` y las tres subrutas de cronograma que ahora usan el chip «volver». (Auditoría de pantallas, 02/12/2026)
- [ ] Corrida automática pendiente: pruebas del vivo no hechas. (Pasada F7, 19/11/2026)
- [ ] `DECISIONS.md`: sin entrada en DECISIONS.md (también: DECISIONS 21.4 sin anotar). (h:185) (primera carga 12/11/2026, §5)
  - Repetido en otra sección: (DECISIONS 21.4 sin anotar). (h:796) (Verificación contra el código, 20/11/2026)
- [ ] E17, carreras reales: `tests/concurrency/real-postgres.test.ts` ya cubre vivo, tarea, canje, oferta, guardado del editor, aprobar contra cancelar un cambio, respuestas y la cesión del control (revisado 21/12/2026); falta «dos personas con “puedo” sobre un puesto». (h:122) (primera carga 12/11/2026, §3)
  - Repetido en otra sección: (Pruebas que faltan: carreras no cubiertas; recorrido en navegador pendiente) (h:140) (primera carga 12/11/2026, §3)
- [ ] E17 T11: sin pantalla ni pruebas de ensayos privados o reuniones terminadas (h:119) (primera carga 12/11/2026, §3)
- [ ] E17, verificación independiente: registro de proceso. (primera carga 12/11/2026, §3)
- [ ] E20-c: sin e2e de observación en ningún spec de `tests/e2e-auth`; sigue abierto (verificado en `main` 05/12/2026). (h:281) (Pendientes nuevos de E20, 13/11/2026)
- [ ] E20-d: existe `sendFeedbackEmail` (`src/lib/feedback/email.ts`); no se pudo verificar el reenvío al reabrir; sin verificar. (h:282) (Pendientes nuevos de E20, 13/11/2026)
- [ ] E2E de la carga de Alabanza desde Música y de la oferta del borrador: se hará más adelante, dentro de un recorrido completo de la aplicación (decisión del 29/11/2026); no se hace como spec suelto. (h:1003) (Pedido del propietario: «Alabanza» se arma desde Música, 27/11/2026)
- [ ] Recorrido en navegador y E2E de E15 a E20 y P11: sin evidencia. (primera carga 12/11/2026, §4)
- [ ] Ver en navegador y E2E de E15 (T3 a T10): sin specs E2E de interrupción/cesión. (primera carga 12/11/2026, §2)
- [ ] Correr los E2E `tests/e2e-auth/home.spec.ts` y `tests/e2e-basepath/prefix.spec.ts` (ahora confirman en el diálogo; no se corrieron): `home.spec.ts` pasa (14/12/2026); falta `prefix.spec.ts`. (UI en el celular: lo elegido el 24/11/2026)
- [ ] Ingreso en un solo paso: correr los e2e de ingreso uno por uno (`tests/e2e-auth/flows.spec.ts`, `tests/e2e/foundation.spec.ts`, `tests/helpers/demo-login.ts` y el resto): se quitó el clic en «Continuar con mi correo» de 33 archivos sin poder ejecutarlos. Probar también el error de contraseña y el ojo en el navegador real con un login verdadero. `npm run build` ya pasó (12/12). (Pasada por el cronograma, 12/12/2026)
- [ ] E2E y navegador real: sin evidencia de corrida. (primera carga 12/11/2026, §4)
- [ ] E2E: `tests/e2e-auth/v2-axe.spec.ts` usaba una dirección vieja; la línea 85 ya es «/cronograma» y no se pudo confirmar cuál quedó (la lista incluye `/disponibilidad/equipo`, que redirige, en la línea 84): revisar. (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] Historial: faltan pruebas del deshacer y el historial de acordes no se poda (detalle en la sección que trae #355). (Cierre del 10/12/2026)
- [ ] Sin probar: lo listado en §7 y un integrante sin ningún cargo. (Inicio y Avisos, 04/12/2026)
- [ ] Integración: un no Admin con `assign` no lee roles ajenos ni los guarda; `remove_team_member` sobre un Responsable. (Ficha de persona unificada, 03/12/2026)
- [ ] Limpieza local: copias `crono-integracion`, `crono-main-e2e` y las de cada rama fusionada, rama `test/integracion-10-12` y la base local con las 9 migraciones aplicadas. (Cierre del 10/12/2026)
- [ ] Limpieza de la pasada. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Medir a 360 px, claro y oscuro: el formulario «Datos de la canción» (#354) y el borde de atención (#356). (Cierre del 10/12/2026)
- [ ] Medir con `scripts/medir-aire.mjs` (ahora con regla de sangría) el resto de las pantallas del Estándar: en 10/12/2026 marcaba 16 en vez de 12 bajo la cabecera en Calendario (`coverage-tabs` no está en la lista de pestañas del medidor) y Más. (Revisión de Cronograma, 10/12/2026)
- [ ] «Nueva reunión (`/cronograma/nueva`)»: sin probar en pantalla: «Equipo» de «Nueva reunión de equipo» tras un error, con más de un equipo propio. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Nueva reunión» general: sin medir como Coordinación con reuniones habituales y plantillas cargadas. (Textos largos, 03/12/2026)
- [ ] Etapa 3.6 (sin equipo): aviso de la revisión: `participation_excluded` se definió en `20261126110000` y se redefine en `20261216110000_non_team_participation.sql:94`; falta confirmar que la revisión nativa cubre la versión vigente (verificado 21/12/2026). (h:442) (Pendientes de la pasada en Android, 14/11/2026)
- [x] ~~`pasada-android.mjs --limpiar` falla si queda otro usuario `@pasada.invalid` de otra iglesia. (tanda 6, 13/12/2026)~~ (hecho: `scripts/fixtures/pasada-android.mjs:82-83` y `pasada-limpiar.mjs` borran solo las cuentas `@pasada.invalid` que no pertenecen a otra iglesia; 21/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: sin probar en pantalla «Renombrar» y «Crear borradores» dentro de una plantilla con error (cubierto por pruebas de la acción). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: sin probar aplicar una plantilla sin actividades (el código vacía la reunión) y eliminar un tipo de actividad en uso. (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] Pruebas que faltan del deshacer (sin bloqueantes en la revisión RLS): ensayo de equipo sin invitación, vivo iniciado, deshacer después de compartir, `anon` en las funciones de acordes, otra organización y borrado de reunión o canción con historial. Además, el historial de acordes no se poda (el de repertorio guarda 10): decidir si hace falta un tope. (revisión RLS del 10/12/2026)
- [ ] Pruebas que faltan: parcial; `tests/concurrency/real-postgres.test.ts` cubre aceptar contra cancelar la cesión. Falta dos personas con «puedo» sobre un puesto y el recorrido en navegador (verificado 05/12/2026). (h:457) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Pruebas de navegador que faltan de este bloque. (Arreglos antes de seguir con el teléfono, 18/11/2026)
- [ ] Pruebas RLS que faltan (#409; ya cubiertos Admin, integrante, Admin de otra organización, cuenta pendiente y `anon` en `tests/integration/editor.test.ts`): `get_program_people` con editor no admin y con permisos incompletos; revisión publicada ya reemplazada; otra organización contra una publicada; ensayo de equipo y programa paralelo; `get_program_parts` con persona fuera del directorio. (revisión RLS, 12/12/2026)
- [ ] R12 (queda): revisión de migraciones. (Revisión de código del 16/11/2026)
- [ ] Recordatorios de pg_cron cortos para las pruebas: prueba en base local con cron. (Pasada en el celular, versión eficiente, 18/11/2026)
- [ ] Revisar en oscuro, escritorio, En vivo, Personas y Material. (Pasada por el cronograma, 12/12/2026)
- [ ] Revisión independiente, lo que sigue: Cobertura y Confirmar, cuando haya pendientes reales. (revisión independiente, 14/12/2026)
- [ ] Revisión nativa: sin evidencia. (Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra, 27/11/2026)
- [ ] Revisión nativa de la migración y del cambio de permisos: sin evidencia. (Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo», 27/11/2026)
- [ ] Revisión nativa del trabajo del 03/12: hecha el 04/12 solo para `cb47308`, `dd2db65` y `b66ba15` (aprobados). El resto de los commits sigue sin revisión. (Sin verificar, 03/12/2026)
- [ ] 5. Pruebas RLS del directorio de personas: existe `tests/integration/collaborator-people-directory.test.ts` (cubre `person_contacts`). Falta confirmar `person_birthdays`, `person_notes` y «ver personas» encendido y apagado (verificado 05/12/2026). (h:356) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [x] ~~`rls-reviewer` y `STATUS.md` sobre el commit `754f434`: pasar el agente `rls-reviewer` por la migración `20261201090000` (ya aplicada y con test) y actualizar `docs/STATUS.md`, que `CLAUDE.md` exige. (Pendientes de la pasada en Android, 14/11/2026)~~ **Hecho:** `rls-reviewer` aprobó `20261201090000` sin bloqueos y quedó anotado en `STATUS-HISTORIAL.md` (15/11/2026). (revisión 21/12/2026)
- [ ] Sin probar: aviso de permiso denegado del Calendario y el contenido de Puestos y Personas. (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [x] ~~`STATUS.md`: sigue «Pendiente para después» (STATUS.md:651). (h:188) (primera carga 12/11/2026, §5)~~ **Ya no aplica:** `STATUS.md` se reescribió y esa línea pasó a `STATUS-HISTORIAL.md`. (revisión 21/12/2026)
- [ ] Tanda 5: sin pruebas de las acciones nuevas (roles, personas, plantilla) ni del lector de la tarjeta; hoy se cubren las funciones puras y un recorrido a mano (R3-004 de la revisión de la tanda 5). (revisión de la tanda 5, 13/12/2026)
- [ ] Etapa 3.6: dos avisos de la revisión: los tests cubren membresía pendiente; falta el caso sin `approved_at` y el de revisión viva contra publicada (verificado 05/12/2026). (h:440) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.5: dos avisos de la revisión: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026). (h:437) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 4.1: cuatro avisos de la revisión: `meeting-teams.test.ts` prueba «Invalid team» pero no hay caso de 201 UUID (verificado 05/12/2026). (h:446) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Medir los textos también como Integrante, Responsable, Coordinación y Pastor. (Textos largos, 03/12/2026)
- [ ] Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`: hecho para los 2 avisos del panel de detalle (salen dentro del panel si hay un diálogo abierto); falta verlo en navegador. Los demás avisos ya escriben dentro del diálogo. (h:583) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Baja · Spec `tests/e2e-auth/demo/editor-desktop.spec.ts:184` omitido sin condición: el `test.skip` incondicional está ahora en la línea 200 (verificado 21/12/2026). (h:448) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · Cuatro casos de `editor-queue.spec.ts` fallan también sin los cambios de «Preguntar a N personas», según la subsesión; falta confirmarlo y corregirlos. (14/12/2026)
- [x] ~~Baja · Limpieza sin UX: ui/calendar.tsx sin importadores. Nota 29/11: borrarlo implica sacar `tests/ui-bootstrap.test.ts` y la dependencia `react-day-picker` (package.json y lockfile). (h:590) (Auditoría de sensación nativa, 18/11/2026)~~ (hecho: c1f2490 (17/12/2026, #558) borró `ui/calendar.tsx`; `react-day-picker` ya no está en `package.json`)
  - Repetido en otra sección: ~~(calendar.tsx sin uso); además `mi-area/equipo/page.tsx:337` y el config.toml de la pasada. (h:795) (Verificación contra el código, 20/11/2026)~~ (hecho: c1f2490 (17/12/2026) borró `calendar.tsx`; queda `mi-area/equipo/page.tsx:337` y el `config.toml` de la pasada sin verificar)
- [ ] Baja · Falta probar el texto final de dos correos (segunda pregunta y cancelación con programas paralelos) y una oferta que falla al aceptar la invitación. Inicio hace una consulta en serie que podría ir en paralelo. (revisión de código, 14/12/2026)
- [ ] Baja · Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Probar `saveTeamMeetingBase` al editar con `id`. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Un QR de Responsable sigue canjeándose si a quien lo creó le quitaron Administración dentro de sus 10 minutos de vida; `redeem_member_link` debería volver a llamar a `private.may_make_qr` con el nivel del QR (se frena igual al aceptar la oferta). (revisión de seguridad, 15/12/2026)
- [ ] Baja · Mirar si hay filas de `repertoire_items` con `musical_key` fuera de la lista de 26 tonos: el trigger nuevo haría fallar cualquier actualización de esa fila. (revisión de seguridad, 15/12/2026)
- [ ] Baja · No se pueden borrar los acordes de una canción (`chords_format_ok('')` da falso), aunque el comentario del código sugiere que sí. (revisión de seguridad, 15/12/2026)
- [ ] Baja · Tests de seguridad que el revisor no confirmó que existan: Responsable de otro equipo sin permiso de ensayo, `chords_key` oculto para quien no es de Música y `undo_song_chords` sin cruzar organizaciones. (revisión de seguridad, 15/12/2026)
- [ ] Diagramas C4 de contexto y contenedores ([c4-context.md](architecture/c4-context.md), [c4-containers.md](architecture/c4-containers.md)): tienen `owner: TBD`; asignar responsable y revisarlos contra el código actual. _(origen: 14/12/2026, rescatados de la carpeta principal)_
- [ ] Baja · El test de contrato de códigos solo ve `raise exception '<texto literal>'`; un texto armado con `%` no lo detectaría (hoy no hay ninguno). «Base team is locked» se distingue por texto (ya sale con `42501`). (códigos de error, 17/12/2026)
- [ ] Test E2E intermitente: `replacements.spec.ts:81` falló una vez de 187 en la corrida completa sobre `main` (móvil: esperaba «Pendiente» y la fila decía «Guardando…»); repetido solo, pasa en escritorio y móvil. Esperar a que termine «Guardando…» antes de comprobar. (E2E sobre `main`, 16/12/2026)
- [ ] Partir `meeting-editor.tsx`, `inicio` y `mi-area` (archivos muy grandes; mantenimiento, sin riesgo inmediato). (revisión de código, 16/12/2026)
- [ ] Baja · Tests lentos: `verify:push` tarda 7–10 min; `isolate: false` ahorraría ~23 s por corrida. (revisión de código, 16/12/2026)
- [ ] Retirar los restos de la función de intercambios entre integrantes: `src/lib/member-swap-proposals.ts` se borró el 20/12/2026 (ddb7b61); quedan el `test.skip` de `tests/e2e-auth/swaps.spec.ts:26` y `swap_candidates` en la migración `20261022150100`. (#495, 16/12/2026)

## Fuera de alcance por ahora (tercera etapa: varias iglesias)

Decidido el 15/12/2026: lo que solo importa al sumar una segunda iglesia queda para una tercera etapa y no se hace ahora.

- [ ] Baja · `accessContext.membership` no filtra por organización (baja, aviso de la revisión): sin acotar a ACCESS_REQUEST_ORG_SLUG. (h:640) (Arreglos antes de seguir con el teléfono, 18/11/2026)
  - Repetido en otra sección: (ownMembership sin org; baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, aplicada en producción). (h:788) (Verificación contra el código, 20/11/2026)
- [ ] Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14): ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace antes de sumar una segunda iglesia; con una sola no protege a nadie. (h:168) (primera carga 12/11/2026, §4)

## Notas vigentes

- **«Letras» (29/11/2026):** al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso); migración `20261217110000_roles_code_letras.sql`, aplicada a producción.
- **Producción (29/11/2026):** `supabase migration list --remote` mostraba todas las migraciones locales aplicadas hasta `20261220090000`; al 21/12/2026 la última del repo es `20270218122000` (las seis de «Simplificar por rol» están aplicadas). Lo que sigue pendiente de esas migraciones es su revisión nativa de permisos y verlas en pantalla real. Falta además la revisión nativa independiente de la migración de dirección de la iglesia (`20261219090000_church_address.sql`).
- **Turnos (29/11/2026):** no se hace «turnos de equipo»: se extiende lo existente (calendario con nombres desde `team_offered_days` y, en Puestos, «· ofreció este día» en el selector de «Persona del equipo», #283). Respaldo de la rama vieja: `~/Documents/ChatGPT/Crono Unidos/.archivo/respaldos/team-shift-plan-2026-11-29.bundle`.
- **Escrituras al mostrar una pantalla (16/12/2026, decisión del propietario):** Inicio ya no escribe al renderizarse (#485). Dos lugares siguen escribiendo al mostrarse y **se dejan así a propósito**: no son tareas. `/pendiente` reclama la invitación (`claim_my_invitation`) porque el resultado decide la pantalla; moverlo haría ver un instante «Estamos revisando tu cuenta» en la primera entrada de quien llega por invitación, o exigiría tocar contraseña, Google y el enlace de confirmación. Disponibilidad crea la persona (`ensure_my_person`) solo si la cuenta todavía no tiene; como Inicio ya la crea al entrar, casi nunca ocurre y queda como red de seguridad. (PR #485, 16/12/2026)
- **Nuevos pendientes:** se agregan en el tema que corresponda, con su origen y fecha entre paréntesis; lo terminado se mueve a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

