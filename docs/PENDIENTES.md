# Pendientes — Crono US

Lista única de lo que falta construir, decidir o comprobar. Ordenada por prioridad («Ahora») y luego por tema. Lo ya hecho está en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md) (lo movido el 08/12/2026 está al final, bajo «Movido el 08/12/2026»; lo anterior conserva la línea original `h:N`). El estado de lo construido está en [STATUS.md](STATUS.md).

**Resumen (08/12/2026):** 357 abiertos, recontados sobre este archivo. Revisado contra `main` el 08/12/2026 (PR #331). Cada ítem lleva su origen y fecha entre paréntesis. Las 43 decisiones del propietario se respondieron el 29/11/2026 (ver [DECISIONS.md](DECISIONS.md)); no hay decisiones esperando al propietario: las dudas que sí necesitan su palabra dicen «decidir» o «confirmar» dentro de cada tema.

## UX por rol, lo que quedó al juntar (13/12/2026)

- [ ] Etapa 7 de [PLAN-UX-POR-ROL](PLAN-UX-POR-ROL.md). Guía: [GUIA-TESTERS](GUIA-TESTERS.md).
- [ ] «Se va a crear» no descuenta a quien ya está en otra reunión a esa hora al copiar. _(origen: etapa 5)_
- [x] ~~Aplicar al Supabase real `20270202100000`, `20270205100000`, `20270205100100`, `20270206100000`, `20270206100100` y `20270206100200`, con OK del propietario.~~ (OK del propietario y publicación, 14/12/2026)
- [x] ~~Encender el correo de asignaciones.~~ (encendido en producción el 14/12/2026 con OK del propietario; probados «asignación» y «se canceló» con su casilla)
- [ ] Probar con una casilla real «cambió la fecha», «te sacaron» y «alguien se bajó».
- [ ] Decidir: al cancelar una reunión con programas paralelos, quien sirve en varios recibe un correo por cada uno (revisión del 14/12/2026).
- [ ] Correos con el estilo de la app y voseo argentino en los textos (propietario, 14/12/2026; los textos de hoy sirven por ahora).
- [ ] Los ensayos de equipo pueden quedar creados a medias.
- [ ] La cola de correo del feedback guarda direcciones sin límite de tiempo.

## Auditoría UX externa (14/12/2026)

- [x] ~~V01 · El reloj casi no se ve en «Tiempo libre» (En vivo).~~ (14/12/2026)
- [x] ~~F16 · La casilla del cierre definitivo queda marcada y la comparten dos lugares.~~ (14/12/2026)
- [x] ~~V08 · «Guardado ✓» junto a un error de guardado en el editor.~~ (14/12/2026)
- [x] ~~V03 · Inicio confunde cuándo te toca servir.~~ (aprobado y hecho el 14/12/2026)
- [x] ~~Textos del cierre y del guardado fallido según «Cómo compactar un texto largo».~~ (14/12/2026)
- [ ] V02 (conteo de En vivo) y F14 (agenda pública): van aparte, necesitan migración y OK del propietario.

## Repaso en celular con todos los roles (14/12/2026)

Informe: [REPASO-CELULAR-ROLES-2026-12-14](informes/REPASO-CELULAR-ROLES-2026-12-14.md). Lo que frenaba ya está arreglado.

- [ ] Media · «¿Podés el dom 27/12?» se pregunta a quien ya tiene una asignación ese día, y la pregunta no se va (Inicio y Responder). _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Inicio del Responsable no dice que alguien se bajó ni que un cambio espera aprobación; solo está en Avisos. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Al copiar una reunión, quien ya está ocupado queda fuera de los puestos pero sigue en las partes del programa. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · La pregunta de cancelar una reunión no dice a cuántas personas se avisa. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · En vivo, «Aceptar el control» y «Tomar el control» quedan debajo del programa; la oferta vence en 2 minutos. «Ceder el control» se ofrece al elegir el nombre, sin confirmar. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Al aprobar una cuenta, la pantalla dice «Cuenta sin persona vinculada» y el correo, no el nombre que cargó la persona. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · En «Invitar a alguien», «Guardar e invitar…» está apagado sin decir qué falta. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Quien acepta la invitación por correo tiene que volver a aceptarla en Inicio. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Quitar el rol de un equipo desde la ficha no saca a la persona de la lista del equipo, y cambiar la persona de una cuenta deja a la anterior en la lista. «Quitar del equipo» sí saca las dos cosas. _(origen: revisión de permisos, 14/12/2026)_
- [ ] Media · Crear en un día y hora ya ocupados pregunta dos veces («Crear otra» y «Crear igual»). _(origen: repaso en celular, 14/12/2026)_
- [ ] Revisar · El Pastor a cargo de partes del programa no las ve en Inicio ni en «Mis reuniones». _(origen: repaso en celular, 14/12/2026)_
- [ ] Revisar · Inicio de Coordinación pone la reunión de hoy antes que la propia asignación pendiente (regla del 25/11: lo mío primero). _(origen: repaso en celular, 14/12/2026)_
- [ ] Decidir · El correo «alguien se bajó» llegó a 7 personas: definir a quién va. _(origen: repaso en celular, 14/12/2026)_
- [ ] Baja · «Cancelar reunión» no está en los tres puntos de la reunión abierta; una reunión cerrada sigue diciendo «Publicada»; al publicar otra fecha, «Te toca» conserva la vieja hasta recargar; «Equipo › Cambiar» muestra solo 6 reuniones. _(origen: repaso en celular, 14/12/2026)_
- [ ] Baja, visual o de texto · En Responder la fecha se parte en 4 líneas con «Aún no lo sé»; «Program 0/1» cortado; «Por aprobar» y su número cortados en Personas; «Coordinación» y «Programa» nombran al mismo equipo; «Crono Unidos» al ingresar y «Crono US» adentro. _(origen: repaso en celular, 14/12/2026)_

## Gestión de personas (13/12/2026)

- [ ] **Prioridad** · Avisos fuera de la app, **primero por correo**: asignación nueva, cambio de fecha u hora, que te saquen, y para quien planifica, que alguien se baje. Hoy todo queda solo en la campana; el correo existe solo para el feedback (Brevo, `src/lib/feedback/email.ts`), reusar esa cola. Notificaciones del celular, después. _(origen: auditoría de gestión de personas y decisión del propietario, 13/12/2026)_
- [x] ~~Seguir [PLAN-GESTION-PERSONAS.md](PLAN-GESTION-PERSONAS.md), 7 tandas: reemplazo en dos toques, reparto, cruces a la vista, respuestas del integrante, días que no puede, Responsable y nombres.~~ (publicado 13/12/2026, [#437](https://github.com/damianjure/cronounidos/pull/437)) _(origen: auditoría de gestión de personas, 13/12/2026)_
- [x] ~~El aviso de cambio **rechazado** puede mostrar título, fecha u hora de un borrador sin publicar.~~ (corregido y publicado 13/12/2026, `20270131100000`, #437) _(origen: revisión RLS de la tanda 4)_
- [x] ~~Al aprobarse un cambio, quien lo pidió recibe dos avisos («te sacaron» y «aprobado»).~~ (corregido 13/12/2026, `20270201100000`, rama `fix/tanda-4-detalles`, sin publicar) _(origen: tanda 4)_
- [x] ~~Después de responder, el aviso queda leído y «Proponer reemplazo» solo se ve en «Todos».~~ (13/12/2026: el propietario sacó la propuesta del integrante en esta versión; queda cableada y apagada) _(origen: tanda 4)_
- [ ] Más adelante, evaluar que el integrante vuelva a proponer quién lo cubre (`memberSwapProposals`). _(13/12/2026, pedido del propietario)_
- [ ] En el aviso, «Responder» queda con sangría respecto de «Ver reunión». _(visto en la captura del 13/12)_
- [ ] Probar la gestión de personas publicada en celular real, con todos los roles (Coordinación y Responsable casi no se probaron a mano; en producción no se probó nada). _(origen: cierre de las 7 tandas, 13/12/2026)_

## Revisión de UX por rol (13/12/2026)

Origen de todos: informe externo contrastado con el código de `main` (`82f8066`) y opinión pedida por el propietario, 13/12/2026. Sin probar con cuentas reales. Orden de trabajo y pruebas: [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md). Bocetos, **aprobados el 13/12/2026**: [ux-por-rol](wireframes/ux-por-rol/README.md).

**1. Errores confirmados (primero)**

- [ ] Crear una reunión desde plantilla: si falla la copia de tareas, se abre el editor sin guardar los equipos elegidos y el aviso no lo dice (`cronograma/actions.ts`, después de `copy_template_area_prep`).
- [ ] «Cargar varias»: al guardar las filas válidas se borran también las que no entraron (`bulk-people-form.tsx`). Conservarlas y permitir corregir nombre y apellido (hoy «María del Carmen Pérez» queda con nombre «María»).
- [ ] Lista de asignar: «puedo» se junta entre todos los equipos que ve quien asigna (`canSaid` en `staffing/board.ts`). Quien dijo «puedo» en Música y no contestó en Multimedia sale en «Pueden» de Multimedia; con «no puedo», sale en «No pueden» con el texto «Dijo que puede». Mismo choque de texto con «Ofreció este día».

**2. Quien arma la reunión (Coordinación)**

- [ ] «¿Está lista la reunión?»: la pantalla Resumen ya reúne lo que falta, pero solo se llega desde Inicio. Ponerla a la vista dentro de la reunión.
- [ ] Inicio: cada asunto de la próxima reunión abre Resumen y desde ahí hay que volver a tocar. Llevar directo al puesto o a la tarea.
- [ ] Barra del Integrante de Coordinación: «Reuniones» en lugar de «Mi servicio», que pasa a «Más» (aprobado el 13/12/2026).
- [ ] «Reuniones», la palabra entera, en vez de «Reus» en la barra de abajo (aprobado el 13/12/2026).
- [ ] Antes de «Crear borrador», decir qué se va a crear: actividades, minutos, equipos y puestos.

**3. Responsable de equipo**

- [ ] Que «Equipo», en la barra, abra la próxima reunión y sus puestos. Hoy abre la lista de personas, y los puestos están en otra pantalla llamada «Mi equipo».
- [ ] Asignar y reemplazar sin salir de los puestos del equipo. Hoy «Completar puestos» lleva a «Mi equipo» y «Asignar» lleva a Personas de la reunión.

**4. Integrante**

- [ ] Inicio: el turno se contesta ahí mismo. `DESIGN.md` dice que la tarjeta conserva «Confirmar» y «No puedo», pero desde el #367 muestra «Responder» y lleva a otra pantalla (`assignment-card.tsx`).
- [ ] Inicio resuelve lo cotidiano (cuándo, qué, responder, preparar). Hoy los días propios se marcan en «Mi servicio» y las consultas se contestan en «Responder».
- [ ] Al preguntar «¿Podés?», avisar que «Puedo» puede dejar un puesto confirmado sin otra pregunta (`confirm_if_available`). Quien ofreció el día por su cuenta entra pendiente: ahí la tarjeta dice por qué se le pregunta («Ofreciste ese día. ¿Confirmás?»).

**5. Después**

- [ ] Aplicar la paleta «Grafito y Ciruela» ajustada (aprobada el 13/12/2026, etapa 2 del plan): `tokens.css`, `design-tokens.ts`, pruebas de contraste y `DESIGN.md` en el mismo cambio. Reemplaza a «Tinta y celeste». _(origen: sistema de diseño pasado por el propietario, 13/12/2026)_
- [ ] Canciones: conservar la búsqueda y la posición al volver de una ficha. _(origen: wireframes del plan externo, 13/12/2026)_
- [ ] Avisos por correo: ver «Gestión de personas», arriba.
- [ ] Probar con un Integrante, un Responsable y alguien de Coordinación, en sus celulares y sin ayuda.
- [ ] Preguntar a los equipos si necesitan hora de llegada y si arman los programas en WhatsApp o Docs, antes de construir algo de eso.

## Armar la reunión con menos toques (12/12/2026)

- [x] ~~Revisar las 9 observaciones de la revisión de la tanda 4.~~ Veredictos en [informes/ARMAR-REUNION-TANDA-6-2026-12-13.md](informes/ARMAR-REUNION-TANDA-6-2026-12-13.md); las reales quedan abajo. _(origen: tanda 6, 13/12/2026)_
- [x] ~~Al copiar o repetir desde una habitual no se avisa que ya está creada ese día (`cronograma/actions.ts`; R3-001, R3-002).~~ Ahora pregunta antes de crear. (13/12/2026) _(origen: tanda 6, 13/12/2026)_
- [x] ~~La hora de una habitual o copia elegida queda al pasar a «En blanco» o «Plantilla» (`new-meeting-form.tsx`; R3-004).~~ Vuelve a 10:00. (13/12/2026) _(origen: tanda 6, 13/12/2026)_
- [x] ~~«Copiar la anterior» lee solo 200 reuniones y pone primero las futuras (`cronograma/nueva/page.tsx`; R2-003).~~ Ofrece la última hasta hoy; las futuras quedan al final y se leen aparte. (13/12/2026) _(origen: tanda 6, 13/12/2026)_
- [x] ~~Decidir: aire fuera de regla en Nueva reunión, Cargar personas, Roles, Nueva plantilla y reunión publicada (tabla en el informe).~~ Aplicado (13/12/2026, PR #426). _(origen: tanda 6, 13/12/2026)_
- [x] ~~«¿Cuándo?» dice «No hay respuestas para esa fecha.» y después carga a quienes dijeron «puedo».~~ Texto cambiado (13/12/2026, PR #426). _(origen: tanda 6, 13/12/2026)_
- [ ] Decidir: en «Cargar personas», avisar «ya está cargada» mientras se escribe (hoy se marca recién al «Revisar»). _(origen: pregunta del propietario, 13/12/2026)_
- [x] ~~«Faltan Guitarra»: concordancia cuando falta un solo puesto.~~ Dice «Falta Guitarra». (13/12/2026) _(origen: tanda 6, 13/12/2026)_
- [x] ~~El aviso «Borrador creado» tapa el título.~~ Dura 3 s (elegido por el propietario). (13/12/2026) _(origen: tanda 6, 13/12/2026)_
- [x] ~~Roles guardados deja «Guardar 0 roles» apagado y sin camino al paso siguiente.~~ Ofrece «Cargar personas» (13/12/2026, PR #426). _(origen: tanda 6, 13/12/2026)_
- [x] ~~Iglesia vacía: el recorrido de la primera reunión no ofrece la plantilla de ejemplo.~~ Ofrece el ejemplo (13/12/2026, PR #426). _(origen: tanda 6, 13/12/2026)_
- [x] ~~Comprobar «Equipos listos 0 de 3» en Inicio cuando se eligió un solo equipo y la plantilla trae puestos de otro.~~ Se contaban todos los equipos activos; ahora cuentan los de la reunión. (13/12/2026) _(origen: tanda 6, 13/12/2026)_
- [ ] «Nueva reunión»: con el aviso de duplicado en pantalla, «Copiar» y «Crear borrador» siguen debajo y repiten el aviso. _(origen: prueba de los seis pendientes, 13/12/2026)_
- [ ] Inicio: 20 px entre grupos, fuera de la regla de aire (medido con `medir-aire.mjs`). _(origen: prueba de los seis pendientes, 13/12/2026)_
- [ ] `pasada-android.mjs --limpiar` falla si queda otro usuario `@pasada.invalid` de otra iglesia. _(origen: tanda 6, 13/12/2026)_
- [ ] El E2E de sesión no limpia `first_steps_dismissals` de cuentas descartables: una prueba que toque «Terminar después» u «Ocultar» hace fallar el cierre (`tests/e2e-auth/cleanup.ts`). _(origen: recorrido de la tanda 5, 13/12/2026)_
- [ ] Tanda 5: sin pruebas de las acciones nuevas (roles, personas, plantilla) ni del lector de la tarjeta; hoy se cubren las funciones puras y un recorrido a mano (R3-004 de la revisión de la tanda 5). _(origen: revisión de la tanda 5, 13/12/2026)_
- [ ] Tanda 5: «Terminar después» usa la misma marca que «Ocultar» de «Primeros pasos»: a Coordinación también le oculta ese pliegue. _(origen: construcción de la tanda 5, 13/12/2026)_
- [x] ~~E2E con sesión: 27 pruebas fallan igual en `main`~~ — Eran pruebas viejas tras cambios aprobados (#367 respuesta en Avisos y `?volver=`, #368 Reuniones con «Calendario / Lista» y mes conservado, #401 «Subir/Bajar» en el detalle, #407 texto de salida, #409 campo rápido, fila con duración en la primera línea); se actualizaron sin quitar comprobaciones. Corrida de los 11 specs: 83 pasan, 19 saltadas, 0 fallan (12/12/2026). _(origen: comparación de la etapa 3 contra `main`, 12/12/2026)_
- [ ] Seguir [PLAN-ARMAR-REUNION.md](PLAN-ARMAR-REUNION.md), 5 etapas (0 a 4): carga automática de quienes ya dijeron «puedo», «Duplicar» con fecha, reunión habitual completa, asignar en 2 toques y primer inicio. _(origen: auditoría de quien arma reuniones, 12/12/2026)_
- [x] ~~Aplicar en producción las migraciones `20270122100000`–`20270122120000`.~~ (12/12/2026, `supabase db push` con OK del propietario)
- [x] ~~Tras borrar una ausencia no había forma de volver a cargar.~~ Se carga solo (decisión 12/12/2026, `20270123100000`, sin aplicar en producción). _(origen: revisión de la etapa 1, 12/12/2026)_
- [x] ~~La carga automática ignoraba cualquier error al asignar.~~ Solo deja pasar ausencia y cruce (`20270123100000`). _(origen: revisión nativa de la etapa 1, 12/12/2026)_
- [x] ~~Copiada o movida con un cruce.~~ Al copiar a otra fecha el puesto queda libre; al mover la fecha no se confirma (`20270123100000`). _(origen: revisión nativa de la etapa 1, 12/12/2026)_
- [ ] El recordatorio de pendientes no vuelve a salir a quien ya lo recibió tras mover la fecha. _(origen: verificación de la etapa 1, 12/12/2026; el texto del aviso se arregló en la tanda 3)_
- [x] ~~Un «puedo» para la fecha de un borrador confirmaba la fecha publicada.~~ Queda pendiente hasta publicar esa fecha (`20270123100000`). _(origen: verificación de la etapa 1, 12/12/2026)_
- [ ] «Duplicar» copia con la fecha original, así que el control de cruce al copiar recién se nota cuando se pida la fecha antes de copiar (etapa 1 del plan); al publicar otra fecha, quien tiene un cruce queda pendiente en su puesto. _(origen: tanda 2, 12/12/2026)_
- [ ] El control de cruce no ve borradores ajenos si quien dispara la carga no planifica (borrar una ausencia, publicar un ensayo movido): puede cargar o confirmar a alguien ocupado en un borrador. `respond_availability` ya se comportaba así. _(origen: revisión de permisos de la tanda 2, 12/12/2026)_
- [ ] Decidir qué pasa al mover la fecha con las invitaciones de ensayo aceptadas y con los programas paralelos. _(origen: verificación de la etapa 1, 12/12/2026)_

## «Sesión cerrada» (12/12/2026, #407)

- [ ] Probar en la app la variante «Cerrar sesión» de `/salida` (con sesión iniciada); hoy ningún enlace lleva a ella. _(origen: revisión de tres reglas, 12/12/2026)_
- [ ] La confirmación de cerrar sesión dice «en este celular» y «entrás con tu correo» aunque se use computadora o Google (`src/components/logout-form.tsx`). _(origen: revisión de tres reglas, 12/12/2026)_

## Cierre del 10/12/2026 (PR #352–#358)

Publicado el 10/12/2026: PR #352–#358 fusionados en `main`, las 9 migraciones aplicadas en producción y el despliegue de Vercel correcto. Antes de fusionar, la rama unida pasó `npm run verify`; las pruebas E2E autenticadas dieron 183 pasan, 2 fallan, 21 saltadas. En producción solo se comprobó que las páginas cargan.

Publicación:

- [x] ~~Arreglar los dos defectos que ya estaban en `main` (equipo sin puestos en Personas; «+» sobre un día vacío en el calendario de escritorio) y las pruebas E2E viejas.~~ (#358, 10/12/2026)
- [x] «Permisos del Editor» (`tests/e2e-auth/editor-permissions.spec.ts`): la prueba ahora completa «Completá tus datos» y recién espera `/inicio` (`f82d0c4`, #367). Evidencia: lectura de la especificación en `origin/main`; no se corrió acá.
- [x] ~~Aplicar a producción las 9 migraciones `20270103090000`–`20270104120000`.~~ (10/12/2026, `supabase db push`)
- [x] Bloque de `npm run verify` por PR: **no se hizo**, se descartó: se verificó la rama unida (idéntica en código a `main`) y el propietario autorizó fusionar así.
- [x] ~~Fusionar #352–#358.~~ (10/12/2026)
- [ ] Probar en el celular con sesión: cargar el primer puesto de un equipo, tocar un día vacío del calendario de escritorio y los permisos de Música y Multimedia.
- [x] `docs/DATABASE.md` tenía dos líneas sueltas `||||||| a57c23b`: borradas el 11/12/2026 (rama `docs/estado-11-12`); `git grep -n '^[<>=|]\{7\}' -- docs/` ya no devuelve nada.

Decisiones y pantallas sin construir:

- [x] Nombre del pastor (decisión del propietario, 10/12/2026; hecho: migración `20270105090000_predicador_sin_multimedia.sql`, aplicada al Supabase real el 10/12/2026 y verificada): «El nombre del pastor solo lo pueden ver: Administración, el pastor y responsable del programa, nadie más, y lo pueden ocultar: Administración y responsable del programa.»

- [ ] **Ordenar roles y permisos:** seguir [PLAN-PERMISOS.md](PLAN-PERMISOS.md), 9 etapas. Comprobados: el Integrante de Programa escribe y borra canciones, la organización puede quedar sin admin, «Asignar puestos» de Programa maneja la nómina de todos los equipos y el directorio, y `/personas` valida otra regla que la base. Faltan 4 decisiones del propietario. _(origen: auditoría de roles del 10/12/2026)_
- [ ] **Permisos 3b:** «Editar funciones» de un Integrante de Programa ya no alcanza a otros equipos, ni en funciones ni en posiciones de una reunión (publicado el 12/12/2026, [#413](https://github.com/damianjure/cronounidos/pull/413)). Migraciones `20270121100000` a `20270121104000` aplicadas en producción. Falta probar con sesiones reales de cada rol. _(origen: auditoría de permisos del 10/12/2026; retomado el 12/12/2026)_
- [x] ~~**Permisos 3b · posiciones:** `configure_meeting_position`, `adjust_meeting_position` y la marca `configure` de la pantalla usan el mismo alcance (`20270121102000`).~~ Hecho el 12/12/2026, aprobado por el propietario; publicado (#413).
- [x] ~~**Decidir: posiciones por plantilla o copia.**~~ Decidido el 12/12/2026: se deja como está (`DECISIONS.md › Posiciones por plantilla o copia`). _(origen: revisión RLS de 3b)_
- [x] ~~**Permisos 3b · pantalla:** `/personas › Equipos` pregunta equipo por equipo con `can_edit_roles_in` (`20270121104000`).~~ Hecho el 12/12/2026; publicado (#413). _(origen: revisión RLS de 3b)_
- [x] Botón de deshacer para letras, repertorio y acordes: fusionado el 12/12/2026 en #405 (variante A: tarjeta de unos 100 px donde se hizo el cambio). Ver `DESIGN.md › Deshacer el último cambio`.
- [ ] «Manejar integrantes» en `/mi-area/equipo` para el Integrante (necesita wireframe). Los botones de `/personas` ya siguen la regla de la base (`can_edit_team_list`, 10/12/2026). Siguen con la regla vieja de «asignar»: la ficha `/personas/[id]` (`src/app/(interno)/personas/[id]/actions.ts`, `src/components/personas/person-teams.tsx`) y `remove_area_member` de `/mi-area/equipo`, que pide «asignar» del equipo antes de quitar la fila de la nómina. _(origen: verificación independiente del 10/12/2026)_

Comprobaciones y deudas de las ramas:

- [ ] Medir a 360 px, claro y oscuro: el formulario «Datos de la canción» (#354) y el borde de atención (#356).
- [ ] Permisos: la nómina admite alta directa en `team_memberships` (la parte de la persona inactiva se cerró con `20270106100000`, #369; sigue abierto el caso de una cuenta sin acceso); la migración `20270103110000` no tuvo segunda revisión de RLS. La guarda de `role_code` ya cubre borrar y desactivar (`20270106110000`, #369).
- [ ] Historial: faltan pruebas del deshacer y el historial de acordes no se poda (detalle en la sección que trae #355).
- [x] ~~Commits del 10/12 con `Co-Authored-By`, contra la regla del propietario: decidir si se reescriben.~~ Decidido el 11/12/2026: se dejan (F2.4, `docs/DECISIONS.md`).
- [ ] Limpieza local: copias `crono-integracion`, `crono-main-e2e` y las de cada rama fusionada, rama `test/integracion-10-12` y la base local con las 9 migraciones aplicadas.
- [ ] Ramas viejas, revisadas el 13/12: `feat/escritorio-flujo` trae tablas de escritorio de cronograma y contenidos sin publicar (decidir si se rehacen); `docs/revision-celular` son capturas y notas; las de permisos y `fix/personas-create-rls-error` quedaron reemplazadas; `fix/editor-hallazgos-3-11` entró por #424. Falta borrar las que ya no sirven, con OK del propietario. _(origen: 10/12)_

## Lista de Reuniones, íconos y foto compartida (11/12/2026)

Hecho en la rama `claude/docs-informe-cronograma-294349`, fusionada en #401: tarjeta resumida (conteo, barra, chips de equipos que faltan y hoja del equipo), píldora de estado junto al título, íconos de menú (tres líneas) y de mover (dos líneas) como token, «+» entre actividades y «Subir / Bajar» en el detalle del editor, y permiso de foto compartida (`profiles.photo_shared`).

- [x] ~~Aplicar a producción la migración `20270108100000_confirmation_photos.sql`.~~ (11/12/2026, autorizada por el propietario; aplicada con el conector de Supabase y la versión corregida a la del archivo; verificado: `photo_shared` en `false` para todos, `complete_my_profile` con 7 parámetros, `anon` sin ejecución, `get_meeting_confirmations` conserva las notas y suma `avatarPath`.)
- [ ] Llevar la foto con aro de color a las demás pantallas con foto y nombre: Equipos (`team-positions`), Personas (`directory-view`), Historial (`history-days`), `team-faces` y la lista de Respuestas; hace falta una lectura central de fotos que respete `photo_shared`. (propietario, 11/12/2026)
- [x] `npm run verify` de la rama (lint, tipos, formato, tests con cobertura, build, auditoría): todo en OK el 11/12/2026 (commit `c04b77a`). Lista de Reuniones con Admin, Responsable de Programa, Pastor, Responsable de Música e Integrante de Música: sin errores de consola ni desborde; Admin y Responsable de Programa ven el resumen y «Reemplazar» en los 5 «No puede» de Música; los otros tres no ven la cobertura.
- [x] Editor, etapa 1 de «armar en dos pasadas» (12/12/2026): campo rápido con chips, hoja «Agregar» (Parte, Paralela, tipo, tiempo libre, encabezado, predefinidas), sin los tres botones. Los E2E que manejaban los botones viejos se actualizaron con `tests/helpers/editor-add.ts` **y no se corrieron** (hace falta `npm run test:e2e-auth` y el de prefijo).
- [x] Editor, etapa 2 (12/12/2026): chips de duración en la fila (5, 10, 15, 25, 30 y «Otro…» con campo de minutos); probado a 360 px claro y oscuro, falta el celular real.
- [ ] Revisar los colores de los toasts (avisos que aparecen y desaparecen: «Borrador creado», «Actividad agregada…», errores): contraste, color por tipo (éxito, aviso, error) y que usen solo los tokens de `src/app/tokens.css`, en claro y oscuro. Pedido del propietario el 12/12/2026.
- [ ] Revisar los colores de todo el diseño contra `DESIGN.md` y `tokens.css`: paleta, estados (verde, ámbar, rojo), acento, contraste AA en claro y oscuro, y los colores sueltos fuera de los tokens. Recordar que la paleta Everforest/carbón le resulta demasiado sobria al propietario. Pedido del 12/12/2026.
- [x] Editor, etapa 3 (12/12/2026): tiempo y actividades en cada encabezado y aviso «Para completar: N sin responsables» que lleva a la siguiente en cada toque; probado a 360 px claro y oscuro, falta el celular real. Queda sin resolver: el aviso solo mira responsables, no «sin canción» ni otros datos faltantes.
- [x] Editor, etapa 4 (12/12/2026): canciones dentro de una parte con `block_songs.part_client_key` (migración `20270110100000_block_song_parts.sql`, aditiva), aplicada **solo en la base local**; probada en el editor a 360 px claro y oscuro y con un test de integración.
- [x] `20270110100000_block_song_parts.sql` aplicada en producción (12/12/2026, con OK del propietario) con la versión del archivo; verificado: columna creada, `editor_snapshot` y `write_editor_revision` parcheadas, siguen `security definer` con `search_path` vacío. Código publicado en #409.
- [ ] Editor: probar el campo rápido con el teclado abierto en un celular real (la barra fija «Guardado / Publicar» puede taparlo); en local solo se probó a 360 px sin teclado.
- [ ] Probar la lista de Reuniones y el editor en un celular real, al final de la tanda del cronograma (el propietario lo dejó para el cierre, 12/12/2026). Integrante de Programa, Coordinación y Suplente ya se probaron en local el 12/12/2026, a 360 px, sin errores de consola ni desborde. (revisión de flujo, 11/12/2026)
- [x] ~~Tarjeta de la lista de Reuniones: mide 183 px como mínimo con cobertura y 358–408 px con 14 equipos~~: 2 chips más «+N más» y «N equipos completos» en la misma fila; con 14 equipos pasó de 408 a 304 px a 360 px (12/12/2026, `4642bcf`). Sigue siendo la tarjeta más alta de la lista. (revisión, 12/12/2026)
- [x] ~~Aviso de consola «A tree hydrated but some attributes of the server rendered HTML didn't match» al cargar `/cronograma/[id]` en desarrollo~~: era el `aria-describedby="DndDescribedBy-N"` de `dnd-kit` (contador global distinto entre servidor y cliente); se arregló dándole `id="editor-blocks"` al `DndContext` del editor (12/12/2026). El editor carga con 0 errores de consola. (revisión, 12/12/2026)
- [x] ~~`/cronograma/[id]/ver`: `texto-titulo` (h1 de 28 px contra 30)~~: el propietario decidió el 12/12/2026 que el título de la reunión mide 28 px; `--text-title`, DESIGN.md, el auditor y su test quedaron en 28.
- [x] ~~Decidir si Administración reemplaza solo en equipos sin responsable~~: decidido el 12/12/2026, ve «Reemplazar» en todos, como hoy (`docs/DECISIONS.md`). (propietario)
- [x] ~~Hallazgos 3–11 del informe `docs/auditoria-pantallas/cronograma-id.md` (capas CSS de la línea de tiempo, estado vacío, textos visibles, «paralela», `canPublish`). **Tanda aparte, decidido por el propietario el 12/12/2026: no entra en la entrega de la lista de Reuniones y del editor.** (informe 11/12/2026)~~ Hecho: #424, rehecho sobre la tanda 4. Falta medir a 360 px.
- [x] ~~Cargar la reunión completa de prueba del propietario~~ (12/12/2026, base local: «Culto de prueba (Sonnet)», 11 bloques cargados con la misma operación que usa el editor, `save_editor_snapshot`). El modelo no admite tres niveles: «Especial › Coro» quedó como una actividad con partes (que deben sumar su duración) y la canción cuelga de la actividad; «Santa Cena» lleva una paralela. (propietario, 11/12/2026)

## Falta final (11/12/2026)

Origen: plan `odd/tasks/faltafinal.md` («faltafinal 11/12») sobre `main` en `0e5ceeb`. Lo hecho de la auditoría del 10/12:

- [x] P4 · escrituras de Música respetan `rehearsal_ok`: `20270106090000`, #369 (`8a7b6b2`).
- [x] P5 · alta directa en `team_memberships` exige persona activa: `20270106100000` y `20270106130000`, #369 (`8a7b6b2`). La parte «cuenta sin acceso» sigue abierta (ver Cierre del 10/12).
- [x] P6 · la guarda de `role_code` cubre borrar y desactivar y revisa la organización dueña: `20270106110000` y `20270106140000`, #369 (`8a7b6b2`).
- [x] P7 · `/personas` valida «Agregar» y «Quitar» con la misma regla que la base: `20270106120000` (`can_edit_team_list`, `982a8c6`).
- [x] P9 · «Asignar puestos» ya no desactiva ni borra personas: `20270106150000`, #375 (`318adb0`). El alcance de la nómina quedó decidido el 11/12/2026 (F2.3, implementación pendiente).
- [x] #378 · las confirmaciones listan primero las reuniones próximas dentro del tope de 100: `20270106180000` (`0e5ceeb`).
- [x] F1.1 · `public.directory_access_requests` tiene 0 filas en producción (consulta de solo lectura del 11/12/2026): no hay solicitudes viejas que mapear.

Falta:

- [ ] **F1.2** · Recorrido autenticado en `/crono` sin crear datos: `/respuestas` (próximas primero y contador), `/personas` y `/mi-area/equipo` (botones según permiso), «Eliminar canción» solo para Responsable de Música y Administración, Administración › Solicitudes con el rol correcto. _(origen: faltafinal 11/12)_
- [x] **F1.3** · Prueba de escritura controlada, solo en local (12/12/2026): `tests/integration/controlled-writes-non-admin.test.ts` (9 pruebas: `approve_member` solo para Administración, inserciones directas en `permission_grants`, editar o borrar un grant ajeno). Lo demás ya estaba cubierto por `approve-member-model`, `team-membership-access`, `member-removal` y `permission-grants-guard`. Sin defectos; `test:rls` 209 archivos / 2208 pruebas. Fusionado en #399. En producción no se hizo. _(origen: faltafinal 11/12)_
- [ ] **F1.4** · Prueba en celular real (primer puesto de un equipo, día vacío del calendario, permisos de Música y Multimedia); ya figura arriba en «Probar en el celular con sesión». _(origen: faltafinal 11/12)_
- [x] **F2.1 a F2.4** · Decisiones del propietario respondidas el 11/12/2026 y registradas en `docs/DECISIONS.md › Decisiones de la Fase 2 de faltafinal — 11/12/2026`: P10 (editor y En vivo siguen con medidas propias), P11 (el calendario de escritorio sigue con chips), P9 (ver F2.3 abajo) y los commits con `Co-Authored-By` (se dejan). _(origen: faltafinal 11/12)_
- [x] **F2.3 · implementación** · El Responsable de Programa maneja la nómina de **la gente de Programa y de los equipos que él crea** (`teams.program_managed`), mientras el equipo no tenga Responsable propio; con Responsable, la nómina pasa a él. _(origen: faltafinal F2.3, 11/12/2026)_ **12/12/2026:** construida y verificada: migración `20270108110000_program_roster_scope.sql` (`private.can_edit_team_roster`, usada por `can_edit_team_list` y por la política `insert_rows` de `team_memberships`), pruebas por rol en `tests/integration/program-roster-scope.test.ts`, `verify:push` en verde y `rls-reviewer` sin bloqueos. Fusionada en `main` por el PR #402 (`75f727a`). **Aplicada en producción el 12/12/2026** con el OK explícito del propietario (versión corregida a `20270108110000`; comprobados la función, sus permisos, `can_edit_team_list` y la política `insert_rows`; las 13 filas de nómina no cambiaron). **Falta:** probarla en producción con una sesión real de cada rol (hoy no hay equipos `program_managed`). Aparte, el alta con aprobación del Responsable cuando Coordinación crea una persona para un equipo cedido tiene diseño aprobado en la rama `docs/alta-con-aprobacion` y está sin construir.
- [x] **Alta con aprobación del Responsable (alternativa A)** · Publicada en #410 con sus 3 migraciones en producción (12/12/2026).
- [ ] Alta con aprobación: verificador independiente, aceptar y rechazar desde la pantalla, escritorio y celular real. _(origen: publicación #410, 12/12/2026)_
- [ ] Probar en producción el alta con aprobación (#410) de punta a punta: que un Responsable (no admin) pida una persona y Administración la apruebe y la rechace. El 12/12/2026 ya se comprobó sin guardar nada: ingreso, vista de lectura (responsables y canciones) y editor sobre un borrador; no había pedidos pendientes. _(origen: cierre y prueba en producción, 12/12/2026)_
- [ ] Pruebas RLS que faltan (#409): `get_program_people` con editor no admin y con permisos incompletos; revisión publicada ya reemplazada; otra organización contra una publicada; ensayo de equipo y programa paralelo; `get_program_parts` con persona fuera del directorio. _(origen: revisión RLS, 12/12/2026)_
- [ ] El aviso de faltantes del editor puede repetir el nombre («PRUEBA Operador y PRUEBA Operador») y no se distingue cuál es cuál; mostrar también el equipo. _(origen: prueba en producción, 12/12/2026)_
- [ ] En «Por aprobar» queda una cuenta sin persona vinculada («Matias»): revisarla. _(origen: prueba en producción, 12/12/2026)_
- [ ] Comprobar en un celular que la app se pueda instalar: en el navegador integrado el service worker no se registra aunque `sw.js` se sirve bien. _(origen: prueba en producción, 12/12/2026)_
- [ ] **Alta con aprobación · decisiones y detalles** · El nombre rechazado queda en los avisos después de la purga de 90 días; el tope de 20 pendientes no es estricto ante envíos simultáneos. _(origen: construcción y revisión RLS, 12/12/2026)_
- [x] **F2.1 · P10** · Se cierra sin migrar: el editor de reuniones y En vivo siguen fuera del Estándar de pantalla. _(origen: faltafinal 11/12)_
- [x] **F3.1** · Alta en `team_memberships` con `can(org,'assign')` derivado: fusionado en #380 (migración `20270106190000_roster_insert_policy_roster_rights`, aplicada en producción el 11/12/2026 con OK del propietario). Las pruebas se reforzaron el 12/12/2026 (controles positivos y el test en bucle partido): fusionado en #399. _(origen: faltafinal 11/12; revisión de #369)_
- [x] **F3.2** · Caso positivo del dueño del ensayo: fusionado en #381; era una prueba nueva y no hubo defecto. _(origen: faltafinal 11/12)_
- [x] **F3.3** · Ficha `/personas/[id]` con `can_edit_team_list`: fusionado en #384. `remove_area_member` no usaba la regla vieja y no se tocó. El mismo defecto en el listado `/personas`: fusionado en #385. _(origen: faltafinal 11/12)_
- [x] **Mensaje propio en el alta unificada:** `createPerson` responde «No tenés permiso para crear personas…» cuando la RPC falla con el código 42501 (RLS); los demás errores y los fallos de red mantienen «Revisá la conexión». Hecho el 12/12/2026 con dos pruebas en `tests/person-create-private-action.test.ts`; fusionado en #399. _(origen: revisión de F3.1, 11/12/2026)_
- [x] **F3.4** · `private.roster_person_active`: no se revoca el `grant` (12/12/2026). Revocarlo rompe el alta de integrantes y de personas: la política `insert_rows` de `team_memberships` la llama en su `with check` y `create_directory_person` es `security invoker`, así que ambas necesitan `execute` (comprobado en PGlite: «permission denied for function roster_person_active»). Un envoltorio ejecutable por `authenticated` deja la misma exposición, y poner el `exists` directo en la política lo evaluaría bajo la RLS de `people`. La exposición real es mínima: devuelve solo un booleano de si hay una persona activa en la organización, y la Data API no expone `private`. Queda como riesgo aceptado. _(origen: faltafinal 11/12)_
- [x] **F3.5** · Etapas de `docs/PLAN-PERMISOS.md` revisadas contra #361–#366 y #369: ver #382. _(origen: faltafinal 11/12)_
- [x] **F4.1** · `src/lib/respuestas.ts` avisa de lectura incompleta solo con 100 o más reuniones próximas: fusionado en #386. _(origen: faltafinal 11/12)_
- [x] **F4.2** · Canciones (P13): el control único «Anterior / Siguiente» y el total real ya están (#374). Cerrado sin cambios el 11/12/2026: medido a 360 px, claro y oscuro, sin huecos fuera de regla. _(origen: faltafinal 11/12)_
- [x] **F4.3** · `ROLES-V2.md` §5 y la línea de vista escenario de `docs/DECISIONS.md` ya coincidían con el código; cerrado sin cambios. _(origen: faltafinal 11/12)_
- [x] **F4.4** · «Ver» y «Equipos» con `?volver=`: los hallazgos 1.2 a 1.7 de `docs/auditoria-pantallas/07-reunion.md` ya estaban resueltos; el 1.1 (Canciones y Mi servicio) quedó fusionado en #388. _(origen: faltafinal 11/12)_
- [x] **F4.5** · Enlaces de «Contenido por equipo» de 32 a 44 px de alto: fusionado en #389. _(origen: faltafinal 11/12)_
- [x] **F4.6** · Avisos: las reuniones pasadas se muestran como informativas, sin botones de respuesta: fusionado en #387. _(origen: faltafinal 11/12)_
- [ ] **F5.1** · Wireframes de «Manejar integrantes» en `/mi-area/equipo`, para aprobación (P12). **La pantalla de deshacer ya está: wireframe aprobado (variante A) y fusionada en #405 el 12/12/2026.** _(origen: faltafinal 11/12)_
- [ ] **F5.2** · «Material desde el bloque del programa» (P15): diseño primero, después documento ODD propio. _(origen: faltafinal 11/12)_
- [x] **F5.3** · Informe de hallazgos de `/cronograma/[id]`: `docs/auditoria-pantallas/cronograma-id.md` (solo lectura). Lo que salió de ahí (Subir/Bajar, «+» entre actividades, tarjeta resumida) entró por el #401. _(origen: faltafinal 11/12)_
- [x] **F6.1** · #328 (Dependabot, 19 paquetes) dividido en siete PR, cada uno con `verify` y `verify:push` sobre su commit exacto: #390 herramientas, #392 stack de pruebas (Playwright, axe, PGlite), #393 Next, #394 Tailwind, #395 supabase-js, #396 lucide-react, #397 Radix. #328 cerrado el 12/12/2026 con un comentario que explica la división. Los E2E autenticados no se corrieron contra una base real y los componentes de Lucide y Radix no se miraron en pantalla. Playwright 1.65.2 necesita `npx playwright install chromium`, y los E2E sin sesión deben correrse con `E2E_PORT` libre si hay un `next dev` en el 3100 (Playwright reutiliza el servidor existente). _(origen: faltafinal 11/12)_
- [x] **F6.2** · Se publica con el hook del worktree: está en `AGENTS.md` (regla 7). Además, el hook exige un registro de `npm run verify:push` sobre el commit exacto; si se rebasa, el commit cambia y hay que repetirlo. _(origen: faltafinal 11/12)_
- [x] **F6.3** · Vigía: registro por PID hecho el 12/12/2026 en `~/.claude/hooks/heavy-gate.py` y `~/.claude/skills/vigia-tareas-largas/watchdog.sh` (fuera del repo, sin commit): escriben `pid`, `ppid`, CPU acumulada y comando en `~/.claude/vigia-pids.log` cuando avisan; sin cambiar umbrales. Probado a mano; falta ver un aviso real. _(origen: faltafinal 11/12)_
- [ ] **F7** · Limpieza local: el 12/12/2026 se borraron con OK 23 worktrees y 22 ramas locales ya fusionadas o vacías, y después 8 ramas con PR fusionado (#297, #298, #314, #369, #379, #380, #382, #383) y el worktree `docs/handoff-12-12`. Falta decidir qué hacer con el grupo C (ramas con commits sin PR fusionado) y los worktrees con cambios sin commit; la lista está en `docs/HANDOFF-faltafinal-12-12.md`. _(origen: faltafinal 11/12)_

## Ahora

- [x] **Nombre del pastor (decidido 10/12/2026; construido y aplicado al Supabase real el 10/12/2026, versión `20270105090000`):** «El nombre del pastor solo lo pueden ver: Administración, el pastor y responsable del programa, nadie más, y lo pueden ocultar: Administración y responsable del programa.» Hoy también lo ve el Responsable de Multimedia. _(origen: revisión de roles del 10/12/2026)_

Los diez primeros, por prioridad (de las secciones más recientes, 07/12–08/12/2026).

1. [x] ~~Revisión final en el celular con todos los roles~~ (hecha 09/12/2026, B0–B11; ver [informe](informes/revision-celular-2026-12-09/INFORME.md) y la sección «Revisión con celular (09/12/2026)» abajo).
2. [x] «Editor de reunión»: El editor se arma como celular y después pasa a escritorio: salto de diseño de 0,08 a 1280 px (venía de antes con 0,025; visto el 08/12/2026) (medido el 08/12/2026: 0,000 a 1280 px en tres reuniones, Admin y Responsable de programa, también con CPU y red lentas; ya no ocurre). **Por qué primero:** es una regresión medida en la pantalla central (salto de diseño 0,08 a 1280 px, antes 0,025) y se nota al abrir cualquier reunión. _(origen: Rediseño de escritorio (07/12/2026))_
3. [x] «Editor de reunión»: «Agregar actividad» aparece dos veces en el panel de escritorio (visto el 08/12/2026, sin decidir) (hecho 08/12/2026). **Por qué primero:** es un defecto visible del mismo editor; hay que decidir cuál de los dos botones queda. _(origen: Rediseño de escritorio (07/12/2026))_
4. [x] Calendario: el mes completo todavía no entra a 1280×800 (grilla de 354 a 989 px) (hecho 08/12/2026, falta medir en el navegador). **Por qué primero:** es el último punto abierto de la revisión de Personas y Calendario del 08/12/2026. _(origen: Rediseño de escritorio (07/12/2026))_
5. [ ] 7. Cronograma como tabla compacta (fecha, reunión, estado, confirmados, ⋯) con la Table de shadcn. **Por qué primero:** rediseño de escritorio aprobado y en pausa: se retoma por el 7 sin volver a preguntar. _(origen: Rediseño de escritorio (07/12/2026))_
6. [ ] 8. Recursos: búsqueda, Filtros y Agregar en una barra; canciones en tabla; formularios de edición armados recién al abrir (hoy 4.001 elementos). **Por qué primero:** sigue al 7; está aprobado y medido (4.001 elementos en Recursos). _(origen: Rediseño de escritorio (07/12/2026))_
7. [ ] 9. Inicio en dos columnas: Ahora y Para vos a la izquierda, Después a la derecha. **Por qué primero:** último punto aprobado del rediseño de escritorio. _(origen: Rediseño de escritorio (07/12/2026))_
8. [x] ~~Programa (`/cronograma/[id]/ver`): «Hay cambios sin publicar.» sale también en una reunión finalizada, donde nadie puede editar. Es un aviso sin acción posible. Origen: Revisión de flujo de la opción 3, 07/12/2026. **Por qué primero:** es un aviso sin acción posible en una reunión finalizada; arreglo chico y acotado. _(origen: Análisis después de publicar (07/12/2026))_~~ _(hecho 08/12/2026)_
9. [ ] Cada precarga pasa por `src/proxy.ts`, que llama a `auth.getUser()` (red a Supabase Auth). Evaluar `auth.getClaims()` de `@supabase/ssr` (necesita claves de firma asimétricas en el proyecto). Toca autenticación: revisión aparte. **Por qué primero:** es el mayor ahorro de red por precarga que queda (cada precarga espera la red de Supabase Auth); toca autenticación, por eso pide revisión aparte. _(origen: Revisión del escritorio (07/12/2026))_
10. [x] ~~Borrar código sin uso: `respondLiveReplacement` (queda una sola definición, en `src/lib/staffing-actions.ts`; confirmar que ya no se llama), `positionRows`, `TeamReadyStrip` y `linkPerson` (verificados con grep el 08/12/2026). `positions-coverage.tsx` ya se borró. **Por qué primero:** limpieza chica y ya verificada (quedan cuatro de los cinco nombres; `positions-coverage.tsx` ya se borró). _(origen: Análisis después de publicar (07/12/2026))_~~ _(hecho 08/12/2026)_

## Revisión con celular (09/12/2026)

Hallazgos de la revisión final en el S23; detalle, pasos y capturas en el [informe](informes/revision-celular-2026-12-09/INFORME.md). Las decisiones pendientes del propietario están al final del informe.

- [x] **Decidido** · Vivo: 9 arreglos de la revisión (botón «» {actividad}» cuando no entra «Siguiente:», cabecera del control, aire 12/24 → 16, reloj «quedan 7:59 de 8 min», sin «Sin voz» repetido, «Después» alineado, «Soltar el control» al ⋮, pastilla «+27 min» en escenario, aire 16 en la pantalla de quien sigue) según DESIGN.md › Vivo, revisión 09/12/2026 _(origen: propietario, verificación con celular 09/12/2026)_ — hecho 09/12/2026 (`1db56d9`, `149ec8f` y contraste/«ya»/recuadro), verificado a 360 px en la Mac; falta verlo en el celular
- [ ] **Media** · Avisos › «Necesitan tu decisión»: reuniones pasadas o terminadas («Reunión pasada» del 3/12, «Domingo completo») siguen pidiendo «Confirmar» _(origen: verificación con celular 09/12/2026)_
- [x] **Decidido** · Setlist, tarjeta de canción: campos y botones desalineados (selectores de 51 px y botones de 45 alineados al rótulo), aire de 0 y de 43 px, dos «Quitar» distintos, orden de la canción al fondo y tres guardados; se rehace según DESIGN.md › Tarjeta de canción del Setlist _(origen: propietario, verificación con celular 09/12/2026)_ — hecho 09/12/2026 (`c3f428a`), verificado en el celular
- [ ] **Pedido** · Revisión completa de la pantalla de armado del programa (`/cronograma/[id]`): cómo funciona hoy, cómo se arman bloques y subbloques, y los circulitos con dibujo de la línea del cronograma (a veces se superponen); flujo + textos + roles, hallazgos antes de tocar _(origen: propietario, 09/12/2026, después de la pasada)_
- [ ] **Pedido** · Materiales, cambio más grande: poder agregar el enlace o la letra **desde el bloque en el programa** («Pasar material a Multimedia», sin salir de ahí), y desde «Material de Multimedia» un botón «Pedir algo a…» que abra un Pedido con la reunión y el bloque ya cargados. Hoy llegar al material son cuatro toques desde «Más» y Multimedia no puede enviar nada a otro equipo (los Pedidos son de texto, sin adjuntos). Los dos cambios chicos (pestaña «Material» también para Programa y Admin, y estado por reunión en la lista) ya están hechos (10/12/2026) _(origen: pregunta del propietario sobre el flujo de Materiales, 10/12/2026)_
- [ ] **Media** · Recursos › Canciones, lo que faltó del 8: un solo control de paginación (hoy conviven «Ver las N restantes» y «Página 1 · Siguiente») y un contador con el total real («50 de 120»; hoy cuenta solo la página) _(origen: auditoría del recorrido en celular, 10/12/2026)_
- [x] **Decidido** · «Repertorio» pasa a «Setlist» en toda la app (la ruta `/repertorio/…` no cambia) y la pantalla usa la cabecera de subpantalla «‹ {reunión}» sin pestañas (DESIGN.md › Setlist) _(origen: propietario, verificación con celular 09/12/2026)_ — hecho 09/12/2026 (`e750122`), verificado en el celular
- [x] **Media** · Setlist sin canciones: «Revisar y compartir» dice «Todas las canciones tienen letra.» _(origen: verificación con celular 09/12/2026)_ — hecho 09/12/2026 (`e750122`), con pruebas; falta verlo en el celular
- [x] **Baja** · Setlist › «Revisar y compartir»: «Una aclaración (opcional)» pegado a la línea de arriba y «Playlist de Spotify o YouTube» pegado bajo «Guardar la aclaración»; el panel junta aclaración, playlist y compartir con dos «Guardar» _(origen: verificación con celular 09/12/2026)_ — hecho 09/12/2026 (`e750122`), con pruebas; falta verlo en el celular
- [ ] **Baja** · Setlist: el buscador de «Agregar canción» es blanco y sin ejemplo y los demás campos son grises; «Escribí el título…» y las etiquetas en letra más chica; «Salir del repertorio» no dice qué hace _(origen: verificación con celular 09/12/2026)_
- [x] ~~**Duda** · Avisos: las tarjetas de «Necesitan tu decisión» llevan un borde izquierdo de 3 px (`.notice-item.notice-decide`, de `7f8809e`), contra DESIGN.md «No se usan bordes laterales de color de más de 1 px»; recomendado quitarlo~~ (decidido 09/12/2026: sin borde lateral; la tarjeta entera lleva borde del color de acento; hecho en `feat/setlist-subpantalla`) _(origen: pregunta del propietario, 09/12/2026)_
- [x] **Alta** · ~~Repertorio: «+ voz» no agrega a nadie; no se puede asignar la voz por canción (`song-voices.tsx` llama a `addVoice(before, "")` y `worship.ts` descarta el id vacío) (B6)~~ (hecho 09/12/2026) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Alta** · ~~Vista escenario del vivo: el nombre de la actividad «Ahora», la etiqueta «AHORA» y la barra son oscuros sobre fondo oscuro, ilegibles (B8)~~ (hecho 09/12/2026) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Avisos de una reunión cancelada siguen en «Necesitan tu decisión» con «Confirmar» y su página dice «Participás» (B3, B4, B9)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~`/cronograma/[id]/personas`: contadores que se contradicen y «Participantes: ninguno» con un responsable asignado (B3, B4)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Aviso de cambio «Ahora 27 dic 10:00 (antes 27 dic 10:00)» cuando solo cambió la duración (B3)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Decidido** · ~~Compartir una reunión: todo junto en `/cronograma/[id]/compartir` (PDF, enlace y WhatsApp); el ⋮ de `/ver` lleva ahí; el PDF arranca en «Público» (B3)~~ (hecho 09/12/2026 en `feat/tres-decisiones-09-12`) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver [DECISIONS](DECISIONS.md))_
- [x] **Decidido** · ~~`/mi-area/equipo`: «Marcar listo» pasa a botón secundario en cada fila (B1)~~ (hecho 09/12/2026 en `feat/tres-decisiones-09-12`) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver [DECISIONS](DECISIONS.md))_
- [x] **Decidido** · ~~«Agregar a Ensayo de mañana» en Canciones, Recursos y Contenidos: botón chico «+» por canción y la reunión nombrada una vez arriba (B1)~~ (hecho 09/12/2026 en `feat/tres-decisiones-09-12`) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver [DECISIONS](DECISIONS.md))_
- [x] ~~**Duda** · Primario dentro de una fila en `/avisos`, `/pedidos`, `/notas`~~ (decidido 09/12/2026: se admite; excepción en DESIGN.md) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver [DECISIONS](DECISIONS.md))_
- [x] **Media** · ~~Abrir o responder una nota o un pedido no baja la campana (B5)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~`/pedidos` a 360 px: texto del pedido en columna angosta de 6–8 líneas (B5)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Feedback invita a mencionar con «@» pero no ofrece a nadie (B5)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) — el formulario ya no promete «@»; avisa al equipo o a su responsable _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Música no puede cargar BPM ni enlaces ni eliminar una canción, aunque la ficha le dice que «todavía no cargó» y DECISIONS:153 dice que los edita (B6)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) — Música edita BPM y enlaces; eliminar sigue con quien edita reuniones (DECISIONS no se lo da) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Recursos › Materiales: «Material de Multimedia» lleva a quien no es Multimedia a un texto sin acceso y sin volver (B7)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Errores que no dicen qué falló o mienten y pierden lo escrito: «Datos inválidos.» en contenido por equipo (B7), «Revisá la conexión» con equipo repetido (B9), «Too small: expected string…» en inglés con título vacío (B9), serie repetida que dice «Catálogo actualizado.» (B7), cambiar clave sin marcar el campo (B2)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Recurso en uso: el error no dice dónde y la serie dice «Sin usar todavía» (B7); Multimedia no puede quitar un enlace que agregó (B7)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Vivo: `/cronograma/[id]/en-vivo` no se actualiza solo; «Enviar mensaje» con título y desplegable repetidos y confirmación fuera de pantalla; el mensaje no queda en Avisos como promete (B8)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) — el texto ya no promete que queda en Notificaciones: el aviso sí se guarda, pero Avisos abre en «Sin leer» y queda leído al tocar «Entendido» _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Pastor: `/calendario` dice «Sin reuniones» en todos los días (B9)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~«Suspender acceso» actúa sin confirmar y responde «Operación completada.» (B9)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Media** · ~~Cuenta suspendida: `/cuenta` la manda a «Tus datos» sin salir ni volver (B2); unirse por enlace/QR pide cuatro confirmaciones (B2)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] ~~**Media** · Opción 15 distinta~~ (aceptada como quedó, 09/12/2026) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md); decidido por el propietario el 09/12/2026, ver DECISIONS.md)_
- [x] **Decidido** · ~~Opción 8: mostrar la nota de la próxima actividad en la tarjeta «Sigue» del vivo (hoy solo en «Ver indicación del bloque»)~~ (hecho 09/12/2026 en `feat/decididos-celular-09-12`) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md); decidido por el propietario el 09/12/2026, ver DECISIONS.md)_
- [x] **Decidido** · ~~Tonos de equipo de Multimedia (verde oliva) y Música (verde azulado): alejarlos del verde de estado; mostrar los tonos nuevos al propietario antes de aplicarlos~~ (hecho 09/12/2026 en `feat/decididos-celular-09-12`) — tonos B: Multimedia cian, Música rosa _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md); decidido por el propietario el 09/12/2026, ver DECISIONS.md)_
- [ ] **Media** · ~~`/mi-servicio` a 360 px corta «diciembre» a mitad de palabra (B1b); `/actualizar-clave` con objetivos táctiles de 22–24 px~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`); falta: escala de títulos del vivo (B1) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [ ] **Media** · ~~Sin red, confirmar una respuesta tira toda la pantalla a «No pudimos cargar esta página» y «Reintentar» recupera al tercer toque (B10)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`); falta: letra grande del sistema no agranda la página (B10, a verificar) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [x] **Decidido** · ~~Disponibilidad del equipo: mostrar marcados de entrada los días «no puedo» de cada persona (hoy solo aparecen al consultar la fecha)~~ (hecho 09/12/2026 en `feat/decididos-celular-09-12`) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver DECISIONS.md)_
- [x] **Decidido** · ~~Repertorio compartido: la playlist la ven todos los equipos que lo reciben, no solo Coordinación~~ (hecho 09/12/2026 en `feat/decididos-celular-09-12`) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver DECISIONS.md)_
- [x] **Decidido** · ~~«Equipo listo» con el equipo incompleto: dejar marcar con la advertencia «Te falta N, ¿marcar igual?»~~ (hecho 09/12/2026 en `feat/decididos-celular-09-12`) _(origen: decisión del propietario tras la revisión con celular, 09/12/2026; ver DECISIONS.md)_
- [ ] **Bajas** de todos los bloques: listadas por bloque en el informe _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_

## Defectos hallados por E2E (10/12/2026)

- [x] ~~**Alta** · Personas de la reunión (`/cronograma/[id]/personas`): un equipo sin puestos no aparece en la lista, así que no se puede cargar su primer puesto («Agregar puestos» queda inalcanzable). `teamCoverage` filtra `positions.length > 0` desde `804cef8`. Hace fallar `flows.spec.ts` «Sprint 3».~~ (hecho 10/12/2026) _(origen: arreglo de E2E, 10/12/2026)_
- [x] ~~**Media** · Calendario en escritorio (≥ 1200 px, puntero fino): en un día vacío el «+» tapa el centro de la celda (aun invisible), y el clic abre «Nueva reunión» en vez de seleccionar el día; DESIGN.md dice que la celda entera selecciona. Desde `4089e50`. Hace fallar `calendar-ux.spec.ts` y `flows.spec.ts` «confirmaciones» en escritorio.~~ (hecho 10/12/2026) _(origen: arreglo de E2E, 10/12/2026)_
- [x] **Baja** · `docs/DECISIONS.md` todavía dice que la vista escenario no muestra indicaciones (corregido el 10/12/2026 con una precisión en la misma línea); desde `e7b695f` (opción 8, 09/12) la tarjeta «Sigue» las muestra. _(origen: arreglo de E2E, 10/12/2026)_

## Reunión y editor

Fuentes: [auditoría de flujos](auditoria-flujos/README.md), [la reunión](auditoria-pantallas/07-reunion.md), [Puestos](auditoria-pantallas/08-puestos.md), [análisis posterior a la publicación](auditoria-pantallas/18-analisis-post-publicacion.md). El alcance aprobado de las subrutas está en `DESIGN.md › Alcance y excepciones del Estándar`.

- [ ] Editor de reunión a 1280 px: los enlaces de «Contenido por equipo» (`a.team-content-link`) miden 32 px de alto, debajo de los 44 px de la regla. _(origen: medición con `scripts/auditar-diseno.mjs`, 08/12/2026; ya estaba antes de este cambio)_
- [ ] «Ver» y «Equipos» de una reunión abiertos desde Canciones y Mi servicio no llevan `?volver=`, así que «‹» vuelve a Cronograma (hallazgos 1.1 a 1.7 de `docs/auditoria-pantallas/07-reunion.md`). Origen: Revisión de flujo de la opción 3, 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] Programa: un integrante no ve los responsables de las actividades de otros (la base no se los muestra), así que su vista «General» tampoco los muestra. Decidir si es lo buscado. Origen: medición de la opción 3, 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] Al terminar el vivo en `/en-vivo/[id]` no hay un enlace directo a Cierre (hoy: Reunión › En vivo › «Ver cierre») _(no estaba en lo aprobado)_ _(origen: Después de la revisión de Cierre (07/12/2026))_
- [ ] `/personas` — Personas (ya tiene diseño propio, fue el modelo) _(origen: Revisión a ojo de las subrutas de la reunión)_
- [ ] Sin probar: gesto de Android en el Samsung, «Me encargo» y «Terminar», PDF y WhatsApp, En vivo y Cierre, asignar desde Puestos, «Ver las N» con más de 5. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] El editor muestra en desarrollo un aviso de hidratación (`DndDescribedBy`, arrastrar actividades), visto el 04/12/2026. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Asignar desde Calendario › Personas lleva a otra pantalla, sin vuelta al mes. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Sin puestos requeridos, el resumen del mes puede decir a la vez «Sin puestos requeridos» y «Todo confirmado». _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Un mes sin reuniones no ofrece ninguna acción. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Textos sin decidir: «Usá la cobertura por equipo» (nombra una vista que no existe) y «Ver actividades» → «Ver». _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Medir con `scripts/medir-aire.mjs` (ahora con regla de sangría) el resto de las pantallas del Estándar: en 10/12/2026 marcaba 16 en vez de 12 bajo la cabecera en Calendario (`coverage-tabs` no está en la lista de pestañas del medidor) y Más. _(origen: Revisión de Cronograma (10/12/2026))_
- [ ] La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma». _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Una reunión con puestos solo opcionales dice «Sin puestos» y debajo los lista. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] **Advertir al publicar** — **Hacer después (29/11/2026).** describepublish sin campo; solo Reintentar carga _(h:139)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Cerrar «Agregar actividad» con la «X» usa un `confirm` nativo del navegador** — meeting-editor.tsx:248 _(h:776)_ _(origen: Hallazgos de la segunda pasada corta F10 (20/11/2026))_
- [ ] **Bloque «Te toca» en la reunión y resumen del equipo en Puestos** — te-toca.tsx existe; resumen en Puestos no verificado _(h:396)_ **Avance 30/11/2026:** «Te toca» ya estaba; el resumen por equipo en Puestos está hecho (#300). _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Respaldo local del editor, lo que sigue abierto (avisos de la revisión nativa, no bloqueantes)** — Copia local hecha; restaurar pisa ediciones _(h:642)_ _(origen: Arreglos antes de seguir con el teléfono (18/11/2026))_
- [ ] H3 (B): repetir el resumen de respuestas al confirmar el inicio; separar «Cerrar reunión». _(origen: Auditoría de flujos por rol (03/12/2026))_
- [ ] H7–H10 (C): botón Publicar sin permiso, orden de Repertorio, pantallas largas, texto de «Completá tus datos». _(origen: Auditoría de flujos por rol (03/12/2026))_
- [ ] «Nueva reunión»: el aviso «Ese día ya tiene un borrador» queda apretado al lado del botón (visto a 360 px, previo). _(origen: Textos largos (03/12/2026))_
- [ ] El Responsable de equipo no tiene entrada a «Nueva reunión» desde Calendario ni Inicio, solo desde Cronograma: decidir si se agrega. _(origen: Textos largos (03/12/2026))_
- [ ] «Nueva reunión» general: sin medir como Coordinación con reuniones habituales y plantillas cargadas. _(origen: Textos largos (03/12/2026))_
- [ ] La vuelta «‹ Calendario» / «‹ Inicio» se pierde al pasar a otra pestaña de la reunión. _(origen: Cronograma y Calendario: revisión de flujo (04/12/2026))_
- [ ] «Mis reuniones» de Admin no incluye una reunión de equipo donde su equipo es solo invitado (salvo que tenga puesto). Origen: revisión de datos de `dbf0afe`. _(origen: Cronograma y Calendario: revisión de flujo (04/12/2026))_
- [ ] Sin probar: aviso de permiso denegado del Calendario y el contenido de Puestos y Personas. _(origen: Cronograma y Calendario: revisión de flujo (04/12/2026))_
- [x] ~~«Nueva reunión»: que una serie semanal pueda salir de una reunión habitual.~~ (12/12/2026, tanda 4, `20270125100000`)
- [ ] «Nueva reunión (`/cronograma/nueva`)»: Sin probar en pantalla: «Equipo» de «Nueva reunión de equipo» tras un error, con más de un equipo propio. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Textos propuestos en el informe (sin decidir). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Dos habituales idénticas guardadas a la vez, o antes del arreglo, siguen siendo posibles: la regla la controla la app, no la base (origen: arreglo del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Sin probar en pantalla: «Renombrar» y «Crear borradores» dentro de una plantilla con error (cubierto por pruebas de la acción). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Sin probar: aplicar una plantilla sin actividades (el código vacía la reunión) y eliminar un tipo de actividad en uso. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] **Revisar la pantalla de bloques y subbloques del editor (`/cronograma/[id]`, pestaña Programa): subir y bajar.** Ver cómo se muestran los bloques y sus subbloques, cómo funcionan «Subir» y «Bajar» (orden, subbloques que se mueven con su bloque, límites arriba y abajo, mensaje al no poder), el aire y el tamaño de los botones a 360 px, y hacer la «Revisión de flujo» de `DESIGN.md` antes de cambiar código. Se pidió con las demás tareas de esta sesión; se supone que «subirlo, bajarlo» son esos botones: confirmar con el propietario si se refería a otra cosa. _(origen: pedido del propietario, 10/12/2026)_

## En vivo

- [ ] **E15 T9, límites conocidos** — Cuenta regresiva por sondeo y correo enmascarado en consola _(h:83)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **E15 T8, límites conocidos** — Control se pierde a los 30 s sin señal; autoconfirmación posible _(h:84)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **E15 T6/T7, límites conocidos** — Aplicar sube meetings.version; Jornada interrumpida sin cubrir _(h:86)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **Reemplazo en vivo** — Puestos y Confirmaciones sí; sin aviso en consola ni al original _(h:137)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_

## Personas y equipos

- [ ] **Tarea «en revisión» (persona que salió del equipo)** — **Hecho el 30/11/2026 (#293): «Reasignar» y «Quitar de la tarea» en Mi equipo; migración `20261220100000` aplicada a producción.** Corregido el 30/11/2026: el directorio del Integrante ya no cuenta esas tareas (migración `20261220110000`) _(h:136)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Personas de la reunión: la **foto** de cada persona (la lectura `get_meeting_staffing` no la trae; hoy inicial** — team-faces.tsx:25-26 _(h:839)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Equipo abierto, «Hacer responsable» en la hoja del integrante** — Hecho y aplicado (migración 20261221120000): botón en la hoja para Administración y, en equipos sin Responsable, para Programa; apagado con motivo si la persona no tiene cuenta activa; quitar con confirmación; sigue siendo propuesta con aceptación. _(h:847)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Retirar la redirección de `/disponibilidad/equipo`** — sigue enlazado en availability-view.tsx:301 y actions.ts **Nota 29/11:** sin urgencia; solo limpieza de una dirección vieja. _(h:914)_ _(origen: Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026))_
- [ ] **E16 · lo que queda anotado (13/11/2026, rama `claude/v2-e16-invitaciones-mixtas-acc5ed`)** — Carrera aceptar/cancelar cubierta; (c) granted_by y (e) subida directa siguen _(h:58)_ _(origen: primera carga 12/11/2026, §1 Próximo a terminar: dejar usable lo que ya está en producción)_
- [ ] **E17 T3** — Sin expiración (expires_at); unicidad de nombramiento _(h:115)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T7** — Marca para revisión solo como aviso, no en Puestos _(h:116)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T8** — Sigue Account deleted genérico; no hay mensaje al ingresar _(h:117)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T9–T10** — Notas previas, team_id por UPDATE y evento de confirmación siguen _(h:118)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T11** — Sin pantalla ni pruebas de ensayos privados o reuniones terminadas _(h:119)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Función principal** — Form conectado; sin persona activa; auto-asigna borradores _(h:138)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **QR para sumar en persona** — QR construido; sin aplicar _(h:402)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Personas y equipos en una pantalla** — Personas y equipos hecha _(h:527)_ _(origen: Agrupación y navegación (16/11/2026))_
- [ ] **Entre equipos en una pantalla** — Entre equipos hecha _(h:529)_ _(origen: Agrupación y navegación (16/11/2026))_
- [ ] `/mi-area/equipo`, «Nombrar Responsable»: explicación larga a la vista y el botón queda pegado al selector. _(origen: Observaciones del propietario sobre las capturas (03/12/2026))_
- [ ] Ficha de persona › «Avanzado» (permisos finos): revisar los textos y si la sección queda muy larga. _(origen: Observaciones del propietario sobre las capturas (03/12/2026))_
- [ ] H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea). _(origen: Auditoría de flujos por rol (03/12/2026))_
- [ ] H6 (B): «hacelo desde Accesos» apunta a una sección que no existe. _(origen: Auditoría de flujos por rol (03/12/2026))_
- [ ] Sin JavaScript, las acciones que ahora abren una hoja no se alcanzan: aceptado como el resto de las hojas; confirmar con el propietario. _(origen: Equipo simplificado (03/12/2026))_
- [ ] Formaciones como Responsable y pantalla como Integrante, Coordinación y Pastor: sin medir. _(origen: Equipo simplificado (03/12/2026))_
- [ ] Aprobación de cuentas pendientes y cuentas sin persona: siguen con la lista de equipos «Sin rol». Decidir si usan «Agregar equipo». _(origen: Ficha de persona unificada (03/12/2026))_
- [ ] «Persona del directorio» sigue siendo un selector de 32 opciones (ahora en «Avanzado»). _(origen: Ficha de persona unificada (03/12/2026))_
- [ ] Concurrencia mínima: al guardar el rol de un equipo, `special` se lee antes del guardado y `save_member_access_checked` solo compara `area_roles`; una revocación simultánea de Admin podría revertirse. Pide migración. _(origen: Ficha de persona unificada (03/12/2026))_
- [ ] Integración: un no Admin con `assign` no lee roles ajenos ni los guarda; `remove_team_member` sobre un Responsable. _(origen: Ficha de persona unificada (03/12/2026))_
- [ ] Disponibilidad ofrece dos formas de marcar días (casillas de domingos y calendario): revisar el flujo. _(origen: Hallazgos de la pasada por rol (03/12/2026))_
- [ ] «Equipo (`/mi-area/equipo`)»: «Retirar la propuesta» quita el cargo sin preguntar si la persona aceptó con la pantalla ya abierta (origen: revisión de permisos del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Equipo (`/mi-area/equipo`)»: Admin no tiene ningún enlace a Equipo (decidir si se agrega). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Equipo (`/mi-area/equipo`)»: Pantalla y textos del informe (sin decidir). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Equipo (`/mi-area/equipo`)»: Formaciones: el «Formación guardada.» anterior sigue arriba cuando el intento siguiente se rechaza (origen: arreglo del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Equipo (`/mi-area/equipo`)»: Al cancelar una invitación no se muestra confirmación: la fila cambia de estado (origen: arreglo del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Equipo (`/mi-area/equipo`)»: Después de «Agregar al equipo» desde «Invitar por correo» sigue «Podés invitarla ahora» aunque ya se invitó (origen: arreglo del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ficha de persona › Equipos»: Al guardar el rol de un Responsable (con confirmación) la hoja queda abierta y el aviso queda detrás (origen: arreglo del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ficha de persona › Equipos»: «Solo participa» sigue dejando a alguien en la lista y sin acceso: decidir si se mantiene. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ficha de persona › Equipos»: Un Responsable suspendido sale de la lista y conserva el rol; la pantalla solo lo avisa a Admin. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ficha de persona › Equipos»: Quien solo tiene «Asignar puestos», al quitar a alguien, también le quita facultades y la propuesta pendiente de Responsable: confirmar. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ficha de persona › Equipos»: Cuentas que hoy ya tienen lista y acceso desparejos: decidir si se emparejan. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Media: el Colaborador de Programa no puede proponer tareas a otros equipos (origen: segunda pasada de Mi área, 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Menores de la segunda pasada: borrador en espera no se ve en Inicio y Admin no recibe notificación; reunión terminada «No encontramos esa reunión»; fecha límite que parece fecha de la reunión en la notificación de tarea vencida. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Programas paralelos: en una reunión hija sin publicar, quien no tiene `plan` (p. ej. el líder de Música) deja de abrir tareas, notas y compartir; confirmar que es lo buscado. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Se puede asignar una tarea de ensayo a alguien que no puede abrirla; la ve en sus pendientes (origen: revisión de permisos del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: `my_feedback_requests` muestra el título del ensayo a quien salió del equipo y tiene un pedido propio (baja). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Después de editar o cerrar una tarea la pantalla vuelve arriba (la 7 se corrigió solo para indicaciones). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Música y recursos

- [x] ~~Letras (11/12/2026): comprobar con cada rol la ficha, el bloque y «Letras corregidas», y correr `npm run build`.~~ Hecho el 11/12/2026 con Música, Multimedia, Sonido y Programa (ver STATUS). Queda: contraste AA y repetir con Coordinación y Admin. _(origen: revisión de flujo de letras, 11/12/2026)_
- [ ] «Qué cambió» compara solo con la última corrección: si hubo dos antes de revisar, se ve la más reciente. _(origen: revisión de flujo de letras, 11/12/2026)_
- [ ] Confirmar una letra «en todas» no comprueba que la corrección sea la que se vio (igual que la confirmación por reunión). _(origen: rls-reviewer, 11/12/2026)_
- [ ] Descargar todas las letras de una reunión en un solo paso (hoy es una por canción). _(origen: revisión de flujo de letras, 11/12/2026)_
- [ ] Autor de las 326 canciones importadas con «Crédito pendiente»: completar desde `Creditos.csv` cuando se verifique. _(origen: importación del repertorio, 11/12/2026)_

- [x] **Pantalla para deshacer letras, repertorio y acordes:** wireframe aprobado por el propietario (variante A, el botón donde se hizo el cambio) y construida en #405 (12/12/2026). Verificada con `verify` completo y `verify:push`, y medida a 360 px en claro y oscuro; sin verificar: E2E, 768 y 1280 px, celular real y un nombre de unos 30 caracteres, que partiría la línea de estado. _(origen: registro y deshacer, 10/12/2026)_
- [ ] Pruebas que faltan del deshacer (sin bloqueantes en la revisión RLS): ensayo de equipo sin invitación, vivo iniciado, deshacer después de compartir, `anon` en las funciones de acordes, otra organización y borrado de reunión o canción con historial. Además, el historial de acordes no se poda (el de repertorio guarda 10): decidir si hace falta un tope. _(origen: revisión RLS del 10/12/2026)_
- [ ] **Revisión nativa de las cuatro migraciones `20270104090000` a `20270104120000`.** Ya están aplicadas al Supabase real (registradas `…090000`, `…100000`, `…110000` y `…120000`; verificado el 10/12/2026 en sólo lectura): solo falta la revisión. (pedir OK; corregir la versión de `apply_migration` a la del archivo) y revisión nativa. _(origen: registro y deshacer, 10/12/2026)_
- [ ] **Registro de lo que hoy no se cubre:** la eliminación de la canción y la nota de materiales de Multimedia (`add_material_note`). Decidir si entran. _(origen: registro y deshacer, 10/12/2026)_

- [ ] Contenido de un equipo con muchos momentos sigue largo: 40 momentos miden 4,2 pantallas cerrados (reunión de prueba del límite). Origen: prueba del 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] **Saltos de dirección al guardar** — canciones/actions.ts:22-57 y upload.ts **Nota 29/11:** sin urgencia; las rutas viejas ya redirigen a Recursos. _(h:930)_ _(origen: Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026))_
- [ ] **Guardar una letra desde el panel de salida** — actions.ts:57 _(h:1010)_ _(origen: Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026))_
- [ ] **Canciones: sugerencias al escribir el título** — suggest_library_songs existe; íconos/BPM/letra no verificados _(h:344)_ _(origen: Pendientes nuevos del 14/11/2026)_
- [ ] **12. [ ] **Biblioteca de canciones** (pedido del propietario): sugerencias al escribir el título e indicadores** — RPC sugerencias existe; indicadores no hallados _(h:370)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Ficha de canción en 3 tramos** — Ficha canción tramos 1 y 2 hechos, 3 fuera _(h:383)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Canciones: letra, íconos y «Cargar letra»** — Cargar letra existe; ícono unificado hecho el 29/11/2026 (`SongProviderIcon`) _(h:514)_ _(origen: Agrupación y navegación (16/11/2026))_
- [ ] **Canciones** — buscador sigue con botón _(h:859)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] Recordatorio de letras: decidir si se repite (hoy avisa una sola vez, a quien guardó el repertorio; migración `20261222100200`). _(origen: Estándar de pantalla · tanda 3 (02/12/2026))_

## Inicio y avisos

Fuente: [06-inicio-avisos.md](auditoria-pantallas/06-inicio-avisos.md) (los seis fallos de esa revisión ya están arreglados).

- [ ] Boceto y tabla de textos sin aprobar; repetidos y nombres (§2) sin tocar. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Inicio: «Próximas reuniones» sin ninguna igual se muestra y abre «No hay más reuniones próximas» (el informe proponía ocultarlo); a decidir. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Calendario: probar la suscripción con Google real y en iPhone; sumar el botón de Apple a «Ver en el calendario del teléfono»; la ruta de descarga `api/calendario/mis-asignaciones` quedó sin uso (¿se borra?). (04/12/2026) _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Título de la tarjeta destacada: mide 20 px (nivel de tarjeta) y §3 pedía 28; sin cambiar, a decidir. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Sin probar: lo listado en §7 y un integrante sin ningún cargo. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] **Canciones y Confirmaciones** — «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo _(h:791)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Pantalla «Respuestas»** — Respuestas tres pestañas hecha _(h:524)_ _(origen: Agrupación y navegación (16/11/2026))_
- [ ] **Tarjeta de Respuestas: la nota del encargado no dice quién la dejó** — Hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé _(h:544)_ _(origen: Recorrido por rol 18/11/2026)_
- [ ] **Inicio enlaza a las rutas viejas** — Inicio apunta a /respuestas; confirmaciones/page.tsx:102 redirige solo a quien no gestiona otros _(h:546)_ **Avance 30/11/2026:** Inicio ya enlaza a /respuestas; quedan enlaces a /confirmaciones desde otras pantallas y decidir si la ruta vieja se borra. _(origen: Recorrido por rol 18/11/2026)_
- [ ] «Aún no lo sé» queda como pendiente en Inicio y falta el contador en Entre equipos (estado de contenido por equipo y autor de la nota ya hechos, #306). _(h:792)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] Retirar del todo «Aún no lo sé» (origen: pedido del 04/12/2026): el botón ya no se ofrece, pero quedan el estado `unsure`, sus pastillas, recordatorios y textos para respuestas anteriores. Decidir si pasan a «Pendiente». _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] Responder desde la reunión no muestra «Respuesta guardada»: la tarjeta «Te toca» desaparece (origen: modal del 04/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Escritorio y rendimiento

**Para retomar el rediseño de escritorio** (en pausa desde el 07/12/2026): cuando el propietario diga «seguí con el rediseño de desktop», arrancar por el 7 sin volver a preguntar; todo está aprobado. Wireframes: `docs/informes/wireframes-escritorio/index.html`. Reglas: `DESIGN.md` › «Escritorio — 07/12/2026». Solo escritorio (≥1024 px con puntero fino); en el celular nada cambia. Medir a 1280 px y 360 px, claro y oscuro, con salto de diseño en 0. Puntos 1 a 6 publicados (PR #320 y #325; ver el historial).

- [ ] ~300 KB comprimidos de JS por página; Supabase (53 KB) y zod (27 KB) entran en todas. Zod se usa en muchos componentes del navegador, así que sacarlo no es un cambio chico. _(origen: Revisión del escritorio (07/12/2026))_
- [ ] «Puestos»: En el celular las flechas de «Para atender» también quedan desparejas (fuera de lo aprobado para escritorio; visto el 08/12/2026). _(origen: Rediseño de escritorio (07/12/2026))_
- [ ] **Mejorar la carga de páginas y el pedido de datos** — Sin evidencia; falta medir TTFB y LCP _(h:564)_ _(origen: Pasada en el celular, versión eficiente (18/11/2026))_
- [ ] Calendario a 768/1280: leyenda de 180 caracteres a la vista y selector de día con 31 opciones (dudas del chequeo). _(origen: Cronograma y Calendario: revisión de flujo (04/12/2026))_

## Textos y diseño de pantallas

Regla de pills: `DESIGN.md › Elegir personas y equipos` (componente `src/components/pick/pill-picker.tsx`). Plan de la auditoría de pantallas en 5 fases; informes y evidencia en `docs/auditoria-pantallas/`. Regla de textos largos: `DESIGN.md › Cómo compactar un texto largo`.

- [ ] Marca propia (logo, nombre único «Crono Unidos», ícono): la hace el propietario más adelante. Origen: opción 9 del lienzo de mejoras visuales, 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] **Mi cuenta** — sin coincidencias _(h:848)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Más** — more-counts.ts roleLine _(h:849)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Pedidos, «Me piden / Pedí yo»** — entre-equipos.ts:96 _(h:854)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Pedidos, «Ya está»** — sin acción _(h:855)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Pedidos, «De Multimedia»** — pedidos/page.tsx:119 _(h:856)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Notas, «De Música»** — sin equipo _(h:857)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Contenidos** — sin cálculo _(h:860)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Historial** — Hecho el 30/11/2026: frases con autor (#288) y 4 pastillas (#289, migración `20261220090000` aplicada a producción). Hecho el 30/11/2026: el Admin ve la fila «Historial» en «Más»; Reportes, Diagnóstico e Iglesia quedan dentro de Administración y Accesos dentro de Personas (decisión del propietario). _(h:864)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **No encontrado / sin acceso** — sin botón _(h:866)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Cerrar sesión** — src/app/salida existe _(h:867)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Avisos** — sin agrupar _(h:873)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Invitaciones** — sin Hola _(h:874)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Plantillas** — sin acciones _(h:875)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Cierre (recap)** — sin botones _(h:876)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **No se hicieron las Mezclas no elegidas** — no construidas _(h:890)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **11. [ ] **Avisos breves (toasts) en toda la aplicación** (pedido del propietario): que cada acción con efecto** — Toasts cobertura incompleta _(h:369)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Construir Crono reordenada** — Crono reordenada 8 etapas varias hechas _(h:420)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 1: estados «No tenés acceso» / «No se pudo cargar»** — No tenés acceso hecho en algunas _(h:425)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Mi cuenta en una pantalla** — Mi cuenta repuntado _(h:530)_ _(origen: Agrupación y navegación (16/11/2026))_
- [ ] **Mensajes que faltan** — faltan cuenta eliminada y oferta repetida _(h:790)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Parte 1** — quedan detalles _(h:825)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Parte 2** — pantallas 5 y 12 con recortes _(h:827)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Parte 3** — recortes de Avisos/Invitaciones/Cierre _(h:828)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Parte 4** — dos recortes _(h:829)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] Sin migrar: `/cronograma/[id]/*` (resumen, cierre, personas, puestos), `/notas/[id]`, `/material/[id]`, `/reuniones/[id]`. _(origen: Estándar de pantalla · tanda 3 (02/12/2026))_
- [ ] Migrar de uno en uno, midiendo cada pantalla: `directory/person-create-panel` (equipos; todavía 2 `<select>`). `editor/new-meeting-form` ya usa `PillPicker` y `directory/add-members` ya no tiene `<select>` (verificado 05/12/2026). _(origen: Elegir personas y equipos con pills (02/12/2026))_
- [ ] Migrar los `<select>` de una persona: `program-invitations`, `participant-target`, `notice-inbox`, `meeting/positions-team`, `positions-replacements`, `positions-leaders`, `respuestas/availability-view`, `editor/team-responsibles`, `cross-team-request`, `mi-area` (3 sitios), `personas/access-block`. _(origen: Elegir personas y equipos con pills (02/12/2026))_
- [ ] Revisar los `<select>` de equipo solo si la lista crece de 12. _(origen: Elegir personas y equipos con pills (02/12/2026))_
- [ ] Fase 2 · medición con evidencia cruda (`archivo/auditoria-pantallas/02-medicion.md`, `auditoria-pantallas/evidencia/f2/`), en curso. _(origen: Auditoría de pantallas (02/12/2026))_
- [ ] Fase 2 · **línea base del largo** de cada pantalla (`archivo/auditoria-pantallas/03-largo-pantallas.md`, `scripts/medir-largo.mjs`): anotar las que pasan de 3 pantallas a 360 px y **revisarlas una a una**; después de corregir, volver a medir y comparar contra la línea base. _(origen: Auditoría de pantallas (02/12/2026))_
  - [ ] Re-medido el 06/12/2026 con datos del tamaño de Pasada: **no se corrigió ninguna** (`personas` 14737 px, `puestos` 9473, `confirmaciones` 9075, `recursos` 5025). Plan propuesto, sin aplicar: `docs/auditoria-pantallas/16-plan-acortar-pantallas.md` (origen: `15-prueba-roles.md §4.1`). Espera la aprobación del propietario, pantalla por pantalla. **Personas hecha el 06/12/2026 (T4a, 3 945 px)**; línea de estado «Qué falta» hecha (T4b); Confirmaciones hecha (T5a, 1 970 px); sigue Recursos y Puestos. Pendiente de la línea: «Recomendados» y reemplazos en la hoja.
  - [ ] Rutas: `docs/auditoria-pantallas/17-rutas-candidatas-a-retirar.md` (4 páginas retirables: `participacion` y `participantes` (hechas 06/12/2026), `puestos` y `confirmaciones` tras migrar sus enlaces; antes, mover las acciones compartidas fuera de las carpetas de rutas).
  - [ ] Pasada final de lo no probado (acortar pantallas), al cerrar T6: acciones de En vivo irreversibles, reemplazos y conflictos, 768/1280 px, modo oscuro y medición, roles consulta/colabora/solo-ve, residuos de la base local. Lista completa en `odd/tasks/acortar-pantallas.md › Pendiente de probar`.
- [ ] Fase 3a · chequeo automático del DOM (`scripts/auditar-diseno.mjs`): probado en 5 pantallas; falta correrlo en las 60 y probar `/notas/[id]` y las tres subrutas de cronograma que ahora usan el chip «volver». _(origen: Auditoría de pantallas (02/12/2026))_
- [ ] Fase 3b · mirada a lo que el chequeo marque + muestra de las que pasen. _(origen: Auditoría de pantallas (02/12/2026))_
- [ ] Informe final con evidencia, dudas y pantallas de formato distinto (las de `archivo/auditoria-pantallas/01-inventario.md` sección 5); decisión del propietario sobre si entran al Estándar. _(origen: Auditoría de pantallas (02/12/2026))_
- [ ] Cierre con asistencia: los formularios por persona están todos abiertos (hasta 4 iguales en un equipo; `repetido-con-form`), «Feedback» tiene tarjeta dentro de tarjeta y dos vacíos van fuera de `EmptyState`. Origen: T7 de acortar pantallas, 06/12/2026 (`evidencia/f17/t7-pasada-final.md`). _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Acento: pantallas que todavía mezclan familias (por ejemplo `/cronograma/[id]/personas` y `/confirmaciones`); volver a medir. _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Campos sin caja visible. _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Enlaces subrayados sueltos. _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Tarjeta dentro de tarjeta. _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Selectores largos de personas (`PillPicker`). _(origen: Correcciones de la auditoría de pantallas)_
- [ ] El chequeo automático solo reconoce «volver» con «←»; el decidido es «‹». _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Verificar si es intencional que Coordinación vea «No encontramos esta reunión» en Puestos y Participantes. _(origen: Correcciones de la auditoría de pantallas)_
- [ ] Revisar en `/cronograma` los puntos de estado que quedan sueltos bajo las caras. _(origen: Correcciones de la auditoría de pantallas)_
- [ ] `/cronograma`: el aire alrededor de «Cómo funciona» y de «Mis reuniones / Todas», y entre esas pastillas y «Próximas», se ve demasiado grande. Medir con `scripts/medir-aire.mjs` y ajustar al Estándar. _(origen: Observaciones del propietario sobre las capturas (03/12/2026))_
- [ ] Aplicar la regla, una por una y con antes/después, en este orden (`/mi-area/equipo` hecho el 03/12; medido como Admin, pliegues cerrados, datos de prueba, frases de más de 60 caracteres): `/mi-area/equipo` (6 frases, 827 caracteres) · `/cronograma/catalogos` (416) · `/respuestas` (376) · `/repertorio/[id]` (325) · `/cronograma/[id]/observacion` (204) y `/participacion` (191) · `/administracion/reportes` (207) · `/disponibilidad` de una persona (177). _(origen: Textos largos (03/12/2026))_
- [ ] En cada una de esas pantallas, hacer primero la `DESIGN.md › Revisión de flujo` (aprobada el 03/12). Origen: pedido del propietario. _(origen: Textos largos (03/12/2026))_
- [ ] Medir los textos también como Integrante, Responsable, Coordinación y Pastor. _(origen: Textos largos (03/12/2026))_
- [ ] `/administracion/historial` (3082) y `/avisos` (436) son listas de datos, no explicaciones: van con el largo de pantallas. _(origen: Textos largos (03/12/2026))_

## Celular, PWA y sensación nativa

- [ ] **H3. Falta `viewportFit: "cover"`, mientras `env(safe-area-inset-*)` se usa en 10+ sitios** — Sin viewportFit en src/app/layout.tsx **Nota 29/11:** no conviene sin un iPhone real (hay que ajustar el área segura de arriba). _(h:574)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **H6. Objetivos táctiles: quedan separaciones de 4 px y enlaces de texto chicos** — Separaciones y enlaces chicos sin cambios verificados _(h:577)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`** — Hecho para los 2 avisos del panel de detalle (salen dentro del panel si hay un diálogo abierto); sin verlo en navegador. Los demás avisos ya escriben dentro del diálogo _(h:583)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Formularios sin aviso de cambios sin guardar** — Solo meeting-editor y person-create-panel avisan _(h:584)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **18 carpetas de `(interno)` sin `loading.tsx` propio** — Solo 3 loading.tsx en (interno) _(h:586)_ **Avance 30/11/2026:** 12 pantallas con esqueleto propio (#297); recuento del 05/12/2026: 14 `loading.tsx` en `(interno)`; `cronograma/[id]` queda sin él a propósito (lo prohíbe `editor-skeleton.test.ts`). _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Limpieza sin UX** — ui/calendar.tsx sin importadores **Nota 29/11:** borrarlo implica sacar `tests/ui-bootstrap.test.ts` y la dependencia `react-day-picker` (package.json y lockfile). _(h:590)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Tercera pasada de lectura del informe (§9)** — Lectura pendiente sin entregable _(h:591)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Contraste (axe, grave): 20 hallazgos `color-contrast`** — Hecho: botones deshabilitados y ocupados sin `opacity` (eran 3,1:1 y 3,6:1); todos los pares de tokens miden 4,5:1 o más. Falta repetir axe en el celular para ver si queda algo _(h:599)_ _(origen: Preparación de la pasada sin celular (18/11/2026))_
- [ ] **`viewport-fit=cover` (H3)** — Sin viewportFit; requiere iPhone **Nota 29/11:** no conviene sin un iPhone real. _(h:637)_ _(origen: Arreglos antes de seguir con el teléfono (18/11/2026))_
- [ ] **Sin red al enviar un formulario (media; F6-08)** — Sin mensaje de sin conexión en editor _(h:663)_ _(origen: Pasada F5+F6 (19/11/2026))_
- [ ] **Agenda pública `/` sin red sin aviso de copia (info; F7-19)** — Sin aviso de copia en agenda pública sin red _(h:681)_ _(origen: Pasada F7 (19/11/2026))_
- [ ] **Objetivos táctiles chicos (media; F9-11, S29/S32)** — En el código los 4 casos ya miden 44 px (el 21–25 px era el dibujo); medir con el inspector en el celular. `--touch-min` descartado: 178 repeticiones sin cambio visible _(h:692)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Entrada de historial huérfana si el vivo se desmonta con la vista escenario abierta, y `popstate` que tarda má** — use-back-dismiss.ts retire() conserva timeout 500 ms _(h:769)_ _(origen: Hallazgos menores de la revisión de la ola 2 (19/11/2026))_
- [ ] **Móvil y editor** — sin viewportFit; 2 window.confirm (`person-create-panel.tsx:65`, `meeting-editor.tsx:248`; verificado 05/12/2026) _(h:793)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **H1. El atrás y `beforeunload` no protegen el editor con cambios sin guardar** — use-editor-backup hecho; use-unsaved-changes sin popstate _(h:572)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **H9. El atrás del sistema no cierra `AlertDialog`, `BlockPicker`, `TeamRequestForm` ni la consola en vivo** — use-back-dismiss en varios; block-picker y team-request-form sin verificar _(h:580)_ **Avance 30/11/2026:** selector de actividad resuelto (#300); falta `TeamRequestForm` (su confirmación redirige; necesita e2e). _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **`:hover` sin guarda `@media (hover: hover)`** — Hay guardas hover; líneas citadas no verificadas _(h:587)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Atrás del sistema con un diálogo abierto (media; F3-10, F4-06, F4-11, S2/S18)** — use-back-dismiss cubre varios diálogos _(h:647)_ **Avance 30/11/2026:** selector de actividad resuelto (#300); falta `TeamRequestForm`. _(origen: Pasada F3+F4 (19/11/2026))_
- [ ] **Atrás en la vista escenario del vivo (media; F7-12, S19)** — useBackDismiss(stage); sin prueba celular _(h:677)_ _(origen: Pasada F7 (19/11/2026))_
- [ ] **Vista escenario del vivo (baja; F9-12)** — useBackDismiss; sin prueba _(h:694)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Auditoría de sensación nativa (H1 a H6) casi sin tocar** — faltan --touch-min enterKeyHint popstate loading.tsx manifest oscuro _(h:794)_ _(origen: Verificación contra el código (20/11/2026))_

## Pruebas y E2E

- [ ] **E17, carreras reales** — tests/concurrency solo cubre vivo/tarea/canje/oferta _(h:122)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Revertir `supabase/config.toml` al terminar la pasada** — config.toml:158,196,205,208 con comentarios PASADA **Nota 29/11:** la suite E2E local depende de esos límites altos; decidir si quedan fijos para tests antes de revertir. _(h:597)_ _(origen: Preparación de la pasada sin celular (18/11/2026))_
- [ ] **Dos pasos del fixture siguen «omitidos»** — Sin revisión del fixture _(h:600)_ _(origen: Preparación de la pasada sin celular (18/11/2026))_
- [ ] **Fixture: participante con cuenta en «Reunión cerrada hace 10 min»** — Sin cambio en fixture _(h:671)_ _(origen: Pasada F5+F6 (19/11/2026))_
- [ ] **E2E de la carga de Alabanza desde Música y de la oferta del borrador** — Se hará más adelante, dentro de un recorrido completo de la aplicación (decisión del 29/11/2026); no se hace como spec suelto. _(h:1003)_ _(origen: Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026))_
- [ ] **Pruebas que faltan** — Carreras no cubiertas; recorrido en navegador pendiente _(h:140)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Tests débiles: `connectivity.test.ts` (solo regex del efecto `wasReachable`) y `confirmations-page.test.ts` (n** — confirmations-page.test.ts no verifica p_meeting _(h:771)_ **Avance 30/11/2026:** `confirmations-page.test.ts` fortalecido (#298); falta `connectivity.test.ts` (requiere refactor del latido). _(origen: Hallazgos menores de la revisión de la ola 2 (19/11/2026))_
- [ ] `demo/editor-desktop.spec.ts:315` espera el control de arrastre de 44 px; desde `aeba081` mide 28 px de ancho. Actualizar la prueba o la regla. _(origen: E2E autenticado 03/12/2026: 172 pasan, 3 fallan, 21 saltadas)_
- [ ] `recorrido-roles.spec.ts` (Admin, escritorio y móvil): el menú trae `/administracion/historial` y la prueba no lo espera. Actualizar la prueba o el menú. _(origen: E2E autenticado 03/12/2026: 172 pasan, 3 fallan, 21 saltadas)_
- [ ] Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base. _(origen: Cobertura menor señalada por la revisión nativa (04/12/2026))_
- [ ] Probar `saveTeamMeetingBase` al editar con `id`. _(origen: Cobertura menor señalada por la revisión nativa (04/12/2026))_
- [ ] Prueba intermitente: `offline-theme.spec.ts` «system light» falló una vez en la suite completa (ya había datos sin conexión guardados) y pasó sola, 8 de 8 (05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Seguridad, datos y permisos

- [x] ~~**Decidir: el Integrante de Música y de Multimedia escribe sin ninguna facultad** (biblioteca, repertorio, letras, «Preparado»).~~ Cerrado el 10/12/2026: sigue escribiendo, con registro y deshacer (`DECISIONS.md › Registro y deshacer en Música y Multimedia`); `ROLES-V2.md` y `area-roles.ts` se corrigen en la etapa 8. _(origen: auditoría de permisos del 10/12/2026)_
- [x] ~~**Alinear `private.user_may_invite` con `set_team_responsible`:** Programa solo invita Responsables en equipos con `program_managed` (`20270121103000`, prueba `invite-responsible-scope.test.ts`).~~ Hecho el 12/12/2026; publicado (#413). _(origen: etapa 8 de `docs/PLAN-PERMISOS.md`)_
- [x] ~~**Invitaciones pendientes fuera de alcance:** revisar si alguna se rechazaría al aplicar `20270121103000`.~~ Consulta de solo lectura del 12/12/2026: 0 solicitudes y 0 ofertas en producción. _(origen: revisión RLS, 12/12/2026)_
- [x] `/personas` valida y muestra «Agregar» y «Quitar» con «asignar»: quien solo tiene «Asignar puestos» ve los botones y recibe un error, y quien solo tiene «Manejar integrantes» es rechazado antes de llegar a la base. **Hecho el 10/12/2026:** `public.can_edit_team_list` (migración `20270106120000`) le deja a la pantalla y a las acciones preguntarle a la base la misma regla que aplica al escribir. Las funciones de la persona siguen con «asignar». _(origen: revisión RLS del 10/12/2026)_
- [ ] Alta directa en `team_memberships` (sin la función): la parte de la persona **inactiva** quedó cerrada el 10/12/2026 (`20270106100000`, política con persona activa). Sigue abierto sumar por la tabla a alguien **con cuenta** sin darle acceso a «area_roles»: no se puede expresar en una política y deja a la persona con menos acceso, no más. _(origen: revisión RLS del 10/12/2026)_
- [x] `role_code`: la guarda no cubre borrar ni desactivar la función que lo lleva. **Hecho el 10/12/2026:** migración `20270106110000`; solo Administración borra o desactiva una función con código. _(origen: revisión RLS del 10/12/2026)_
- [ ] **«Manejar integrantes del equipo»: falta la pantalla del Integrante.** La base ya le deja sumar y quitar gente con esa facultad, pero `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`); quien tiene la facultad no tiene dónde usarla. _(origen: auditoría de permisos del 10/12/2026)_
- [x] Programa: un Integrante de Programa con «Asignar puestos» tiene «asignar» en toda la organización. **Resuelto el 10/12/2026:** sigue sumando y quitando gente de los equipos, pero ya no desactiva ni borra personas (solo Administración, `20270106150000`). Ver `docs/DECISIONS.md`.
- [x] Las funciones de escritura de Música (`save_repertoire`, `save_worship_day_team`, `save_worship_note`, `save_song_lead_voices`) no revisaban `rehearsal_ok`. **Hecho (P4):** migración `20270106090000_music_writes_respect_rehearsal_scope.sql` con prueba `tests/integration/music-rehearsal-scope.test.ts` (#369, `8a7b6b2`). Falta el caso positivo del dueño del ensayo (F3.2). _(origen: auditoría de permisos del 10/12/2026)_
- [ ] Multimedia: el Responsable lee archivos de la biblioteca de recursos solo en bloques de su equipo (el resto da 404). (Lo del nombre del predicador quedó resuelto con `20270105090000`.) _(origen: auditoría de permisos del 10/12/2026)_
- [x] `ROLES-V2.md`, sección 5 (aclarado el 10/12/2026 con una nota bajo la tabla): la fila «Responsable de otro equipo con la facultad» de vivo solo vale para quien además tenga `operate_live` en Programa; Música y Multimedia nunca lo reciben. _(origen: auditoría de permisos del 10/12/2026)_
- [ ] **Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14)** — Ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace **antes de sumar una segunda iglesia**; con una sola no protege a nadie _(h:168)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **`accessContext.membership` no filtra por organización (baja, aviso de la revisión)** — Sin acotar a ACCESS_REQUEST_ORG_SLUG _(h:640)_ _(origen: Arreglos antes de seguir con el teléfono (18/11/2026))_
- [ ] **Datos y permisos** — ownMembership sin org (baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, falta aplicar a producción) _(h:788)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Auditoría de E12 (12/11/2026, subagente de solo lectura): inconsistencias a resolver** — redeem_member_link sin distinct (20261120090000:60-70); carrera por correo sin test _(h:45)_ _(origen: primera carga 12/11/2026, §1 Próximo a terminar: dejar usable lo que ya está en producción)_
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida). _(origen: Cronograma y Calendario: revisión de flujo (04/12/2026))_

## Producción y cuenta real

- [ ] **Reestructurar la página de entrada** — Sin evidencia de cambio en / ni /ingresar _(h:563)_ _(origen: Pasada en el celular, versión eficiente (18/11/2026))_
- [ ] **Cuenta pendiente atrapada (media)** — Hecho: `/completar-perfil` ofrece «Cambiar la clave» a quien no está aprobado (misma acción que Mi cuenta). Falta verlo en el celular _(h:610)_ _(origen: Pasada F1 (18/11/2026))_
- [ ] **Detalles de formularios de clave (baja)** — Sin evidencia de cambio _(h:612)_ _(origen: Pasada F1 (18/11/2026))_
- [ ] **Correo de aprobación de cuenta** — **Hacer al final (decisión del 30/11/2026).** Antes hay que elegir el servicio de correo: hoy solo existe Brevo, usado para el feedback. Nunca enviar el correo del propietario a ningún servicio sin pedirlo. _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Confirmar correo no muestra el correo** — /auth/confirm _(h:887)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Aprobar una cuenta no envía correo** — sin proveedor _(h:888)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] «Equipo (`/mi-area/equipo`)»: Aplicar al Supabase real `20261227090000_responsible_stays_member.sql` (con OK del propietario); hasta entonces producción sigue sacando a la persona. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ficha de persona › Equipos»: Aplicar al Supabase real `20261228090000_team_list_and_access_together.sql` junto con el deploy (con OK del propietario). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Aplicar al Supabase real `20261229110000_ready_needs_required_done.sql` y `20261229120000_state_follows_released_and_copied_tasks.sql` junto con el deploy (con OK del propietario). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Aplicar al Supabase real `20261229100000_restore_rehearsal_gates.sql` (con OK del propietario): el hueco existe en producción (verificado el 05/12/2026, solo lectura); hoy sin datos expuestos porque no hay ensayos de equipo. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Aplicar al Supabase real `20261229090000_task_offers_and_close_match.sql` junto con el deploy (con OK del propietario). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Documentos y limpieza de código

- [x] **Migrar al Estándar de pantalla las que faltan y retirar la tabla «Aire» vieja** · hecho el 10/12/2026: Inicio y Personas de la reunión (opción B con sus clases), Cierre y Ver (en la lista de `pantalla-estandar.ts`); tabla «Aire» retirada. Quedan fuera a propósito el editor y en vivo (seguimiento y control), con medidas propias _(origen: segunda pasada del DESIGN.md, 10/12/2026)_
- [ ] Revisar el estado en vivo real (reunión publicada y en curso) del seguimiento y del control: solo se vieron en borrador. Alineados el 10/12: cabecera del editor con punto, `back-link`, hueco bajo el título y «Programas paralelos».
- [ ] Decidir si el editor `/cronograma/[id]`, `/cronograma/[id]/en-vivo` y `/en-vivo/[id]` migran al Estándar o siguen con layout propio _(origen: migración de las 7 pantallas, 10/12/2026)_
- [ ] **Revisar si «Mi servicio» (confirmaciones pendientes) y la tarjeta «Ahora» de Inicio deben llevar el borde de atención** · regla nueva del 10/12/2026 en DESIGN.md › Estándar › Acento; ya está en Notas, Pedidos y Avisos _(origen: propietario, 10/12/2026)_

- [ ] **Ayuda y manual de uso para personas nuevas** — Escribir la ayuda de la app y un manual por rol a partir de los flujos reales anotados en `docs/informes/revision-celular-2026-12-09/FLUJOS-MANUAL.md` _(origen: pedido del propietario en la revisión con celular, 09/12/2026)_
- [ ] **`DECISIONS.md`** — Sin entrada en DECISIONS.md _(h:185)_ _(origen: primera carga 12/11/2026, §5 Documentos que hay que poner al día)_
- [ ] **`STATUS.md`** — Sigue Pendiente para después (STATUS.md:651) _(h:188)_ _(origen: primera carga 12/11/2026, §5 Documentos que hay que poner al día)_
- [ ] **Confirmar las 19 rutas «a confirmar»** — Plan mantiene marcas a confirmar _(h:235)_ _(origen: primera carga 12/11/2026, §7 Cómo construirlo)_
- [ ] **Otros** — mi-area/equipo/page.tsx:337; calendar.tsx sin uso; config.toml de la pasada _(h:795)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Documentos** — DECISIONS 21.4 sin anotar _(h:796)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Enlaces viejos a `/ensayos*` (correos ya enviados, marcadores, `respond_rehearsal_invitation` desde Inicio ya** — Enlaces viejos /ensayos 404 aceptado _(h:412)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_

## Por verificar

Lo que no se pudo comprobar en el código (probablemente pendiente) o requiere celular, producción, cuenta real o migraciones. Se pasa a «hecho» solo con evidencia.

### Probablemente pendiente, sin confirmar en código (verificado contra `main` el 05/12/2026)

- [ ] **E20-c** — Sin e2e de observación en ningún spec de `tests/e2e-auth`; sigue abierto (verificado en `main` 05/12/2026) _(h:281)_ _(origen: Pendientes nuevos de E20 (13/11/2026))_
- [ ] **E20-d** — Existe `sendFeedbackEmail` (`src/lib/feedback/email.ts`); no pude verificar el reenvío al reabrir; sin verificar _(h:282)_ _(origen: Pendientes nuevos de E20 (13/11/2026))_
- [ ] **E20-e** — No encontré el campo «actividad» en la acción ni en el componente de observación; sin verificar _(h:283)_ _(origen: Pendientes nuevos de E20 (13/11/2026))_
- [ ] **R-14 · «Equipo del área» · sev. 1** — Parte (b) hecha («Todavía no hay personas en el equipo», `mi-area/equipo/page.tsx:775`). Parte (a) sigue: la línea 802 dice «eso lo hace Admin» en vez de «Administración» (verificado 05/12/2026) _(h:304)_ _(origen: Defectos del recorrido en navegador (13/11/2026))_
- [ ] **R-16 · Mi equipo · sev. 1** — Hecho: el formulario avisa que la tarea va a quedar «Vencida» (`area-prep.ts:223`). Falta comprobar si «Vencida» se distingue de «Necesaria» (sin clase propia en `globals.css`) (verificado 05/12/2026) _(h:306)_ _(origen: Defectos del recorrido en navegador (13/11/2026))_
- [ ] **R-23 · Personas con aviso · sev. 1** — Solo comprobable con lector de pantalla o navegador: el nodo viene de `loading-region.tsx` y `page-skeleton.tsx` _(h:313)_ _(origen: Defectos del recorrido en navegador (13/11/2026))_
- [ ] **4. [ ] **Datos sin conexión y cierres de sesión** (E9, subido a seguridad): auditar qué guarda `src/lib/offlin** — Hecho al salir: `logout-cleanup.tsx` borra la base offline y se revocan las cookies. Falta comprobar cuenta suspendida o eliminada y cambio de usuario en un teléfono compartido (verificado 05/12/2026) _(h:355)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **5. [ ] **Pruebas RLS del directorio de personas**: para un Integrante, con «ver personas» encendido y apagado,** — Existe `tests/integration/collaborator-people-directory.test.ts` (cubre `person_contacts`). Falta confirmar `person_birthdays`, `person_notes` y «ver personas» encendido y apagado (verificado 05/12/2026) _(h:356)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **6. [ ] **Vivo robusto** (un solo paquete, E7)** — Texto vacío en el historial («un solo paquete, E7:» sin detalle): reescribir con su alcance o quitar (05/12/2026) _(h:357)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **9. [ ] **Paralelo, plantilla y duplicar** (E4): avisar al crear programa paralelo, preguntar si copiar persona** — Existen «Agregar programa paralelo» y «Duplicar reunión»; no hay aviso al crear el programa paralelo, ni pregunta de copiar personas, ni pedido de fecha al duplicar (verificado 05/12/2026) _(h:367)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **10. [ ] **Persona en uso** (M9): «Eliminar» da un error genérico; decir dónde se usa** — El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026) _(h:368)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Confirmaciones: tras «No disponible», enlazar el reemplazo** — No encontré el enlace de reemplazo en la tarjeta tras «No puedo»; el «Reemplazar» de `respuestas/confirm-tab.tsx` es otro flujo; sin confirmar _(h:375)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Renombrar «Programa» a «Coordinación»** — Parcial: solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`); `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026) _(h:393)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 2: menciones de Feedback** — No encontré «Menciones» en `src`; sin verificar _(h:426)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.1: borrar las rutas viejas** — Obsoleto probable: `puestos`, `participantes`, `equipos/[teamId]` y `confirmaciones` siguen existiendo y hoy son pantallas vigentes (ver «Revisión a ojo de las subrutas»). Confirmar con el propietario si se cierra este ítem _(h:433)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros** — Sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`) _(h:434)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.2: «Te toca» vuelve a Respuestas** — Probablemente resuelto: `confirmaciones/actions.ts` maneja `volver=personas`, `aqui` y `respuestas`. Falta verlo en pantalla a 375 px, en oscuro y con letra grande _(h:435)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.5: dos avisos de la revisión** — Sigue: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026) _(h:437)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.6: dos avisos de la revisión** — Sigue: los tests cubren membresía pendiente; no vi el caso sin `approved_at` ni el de revisión viva contra publicada (verificado 05/12/2026) _(h:440)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.6 (sin equipo): aviso de la revisión** — Sigue: `participation_excluded` solo se define en `20261126110000`, sin migración posterior (verificado 05/12/2026) _(h:442)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.4: borrar las rutas viejas** — Obsoleto probable: `resumen`, `participacion`, `observacion` y `feedback/admin` siguen existiendo y hoy son pantallas vigentes. Confirmar con el propietario si se cierra este ítem _(h:443)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 4.1: cuatro avisos de la revisión** — Sigue: `meeting-teams.test.ts` prueba «Invalid team» pero no hay caso de 201 UUID (verificado 05/12/2026) _(h:446)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Specs `tests/e2e-auth/demo/editor-desktop.spec.ts:184` omitido sin condición** — Sigue: el `test.skip` incondicional está ahora en la línea 198 (verificado 05/12/2026) _(h:448)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Historial y diagnóstico** — Sigue: «p95» y «ms» siguen en `administracion/diagnostico/page.tsx`; «Instalar app» ya depende de `beforeinstallprompt` (verificado 05/12/2026) _(h:451)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Accesibilidad** — Sin verificar: no hallé un nombre accesible propio de la campana de avisos _(h:452)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Notas** — Hecho: «Sacar de archivadas» en la lista (`notas/page.tsx:165`). Sigue sin evidencia: filtrar «Mencionar a» por equipos y distinguir homónimos _(h:453)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Ficha de persona** — Hecho el 03/12/2026 (bloque «Equipos» único y «Quitar del equipo»). Falta distinguir homónimos _(h:454)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Bajas del informe sin ítem propio** — Sigue: un «Guardar» por bloque en Mi área (`mi-area/page.tsx:978`). El resto sin verificar _(h:455)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Pruebas que faltan** — Parcial: `tests/concurrency/real-postgres.test.ts` cubre aceptar contra cancelar la cesión. Falta dos personas con «puedo» sobre un puesto y el recorrido en navegador _(h:457)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **A7** — Requiere celular. A7b y A7c ya pasaron; queda la barra de Puestos del editor, el error de validación de «Nueva reunión» y «mensaje + predicador» _(h:505)_ _(origen: Pasada en Android físico del 16/11/2026)_

### Falta comprobar a mano (celular, producción, cuenta real, migraciones)

- [ ] **Censo de modales, toasts y `?error=`:** se hace en el recorrido del celular, no como spec. Decisión 29/11. _(h:601)_ _(origen: Falta comprobar a mano)_
- [ ] **Datos reales en el directorio** — Sin evidencia de carga; depende de quién carga _(h:40)_ _(origen: primera carga 12/11/2026, §1 Próximo a terminar: dejar usable lo que ya está en producción)_
- [ ] **Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`)** — T4 y directorio vacío solo comprobables en navegador/cuentas reales _(h:56)_ _(origen: primera carga 12/11/2026, §1 Próximo a terminar: dejar usable lo que ya está en producción)_
- [ ] **«Cargando la agenda»** — loading-region ok; falta lector real _(h:72)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **Ver en navegador lo de E13** — Faltan segunda cuenta, avisos, escritorio _(h:81)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **Ver en navegador y E2E de E15 (T3 a T10)** — Sin specs E2E de interrupción/cesión _(h:82)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **E17, verlo en navegador y en móvil** — Sin evidencia de recorrido _(h:121)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17, verificación independiente** — Registro de proceso _(h:123)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Producción** — Sin sesión real registrada _(h:148)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Recorridos con datos de prueba** — Sin segunda cuenta, sin red, sin VoiceOver _(h:164)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Activar «protección contra contraseñas filtradas»** — Solo panel de Supabase _(h:167)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **E2E y navegador real** — Sin evidencia de corrida _(h:171)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Recorrido en navegador y E2E de E15 a E20 y P11** — Sin evidencia _(h:172)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Google real** — No verificable acá _(h:174)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Datos y volumen reales de producción** — No verificable acá _(h:176)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Control del vivo sin red** — Sin prueba _(h:177)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Lector de pantalla** — Sin lector real _(h:178)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **Interruptores por equipo retirados sin conversión** — Limpieza 20261215090000 sin aplicar; sin registro _(h:187)_ _(origen: primera carga 12/11/2026, §5 Documentos que hay que poner al día)_
- [ ] **Desborde horizontal en el editor y en la ficha de actividad (celular)** — Desborde horizontal celular _(h:343)_ _(origen: Pendientes nuevos del 14/11/2026)_
- [ ] **2. [ ] **`rls-reviewer` y `STATUS.md`** sobre el commit `754f434`: pasar el agente `rls-reviewer` por la migra** — rls-reviewer 754f434 _(h:353)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **3. [ ] **Invitación por correo** (E2): confirmar en el panel de Supabase de producción que la plantilla de inv** — token_hash Supabase prod _(h:354)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **13. [ ] **Hacer las cinco tareas de UX con personas** (E11 parte b; hoja en [pasada-android-E11-tareas.md](inf** — Cinco tareas con personas _(h:371)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **14. [ ] **Segunda pasada corta**: TalkBack, letra grande y rotación reales, aceptación de invitación, feedback** — Pasada Android iOS _(h:372)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Revisión con `rls-reviewer` de `20261216190000_song_chords` (columna nueva en `song_private`, RPC `save_song_c** — rls-reviewer song_chords _(h:386)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Revisar el diseño en pantalla (claro y oscuro, 390 px y escritorio). El diseño ya está registrado en `DESIGN.m** — Diseño ficha visual _(h:387)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Ver en pantalla un cifrado real cargado por Música: que se vea por secciones, que transponga al tono de la reu** — Cifrado real _(h:388)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Revisión con `rls-reviewer` de `20261216180000_qr_invitation` (permisos nuevos: Administración entrega Respons** — rls-reviewer qr_invitation _(h:404)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Probar en pantalla y con un teléfono real: abrir el QR, escanearlo, crear la cuenta, aceptar la oferta en Inic** — QR teléfono _(h:405)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Revisión con `rls-reviewer` de `20261216130000_responsable_edita_ensayo` (permiso nuevo: el Responsable edita/** — rls-reviewer responsable_edita_ensayo _(h:410)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Probar en pantalla: alta del ensayo desde Nueva reunión, modo simple, invitaciones en Personas e Inicio; falta** — Ensayo pantalla _(h:411)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **E2E de la etapa 0** — E2E etapa 0 _(h:418)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 1: revisión visual de la paleta «Tinta y celeste»** — Paleta Tinta y celeste visual _(h:423)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 2: E2E sin correr** — E2E sin correr _(h:429)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 5.2: E2E sin correr** — E2E sin correr _(h:431)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Relevamiento de UI** — Relevamiento UI capturas _(h:456)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Limpieza de la pasada** — Limpieza de la pasada _(h:460)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **R12 (queda)** — R12 revisión migraciones _(h:484)_ _(origen: Revisión de código del 16/11/2026)_
- [ ] **No verificado en este recorrido** — Google, correo, pg_cron, PWA: requiere proveedor real o celular _(h:548)_ _(origen: Recorrido por rol 18/11/2026)_
- [ ] **Ejecutar la pasada** — Pasada en celular real _(h:561)_ _(origen: Pasada en el celular, versión eficiente (18/11/2026))_
- [ ] **Recordatorios de pg_cron cortos para las pruebas** — Prueba en base local con cron _(h:565)_ _(origen: Pasada en el celular, versión eficiente (18/11/2026))_
- [ ] **Correo de invitaciones (Brevo SMTP)** — Configuración en panel de Supabase _(h:566)_ _(origen: Pasada en el celular, versión eficiente (18/11/2026))_
- [ ] **H7. «Arrastrar actividades salta»: arreglado el 15/11 pero sin ver en el Samsung; sin `DragOverlay` ni `autoScroll` propios** — Requiere probar en Samsung _(h:578)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Otros riesgos de layout sin confirmar** — Layout en celular _(h:589)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Correo de invitación roto (alta), PENDIENTE DEL PROPIETARIO** — Plantilla corregida en repo; pegar en Supabase real _(h:608)_ _(origen: Pasada F1 (18/11/2026))_
- [ ] **Terminar F1** — Recorrido en celular _(h:613)_ _(origen: Pasada F1 (18/11/2026))_
- [ ] **Capturas del teléfono real para mejorar la UI, guardadas en `docs/informes/relevamiento-ui-celular-2026-11-18/** — Capturas del teléfono real _(h:617)_ _(origen: Relevamiento de UI en el celular (18/11/2026))_
- [ ] **Terminar F2** — Reportes con Admin y feedback en celular _(h:628)_ _(origen: Pasada F2 (18/11/2026))_
- [ ] **Pruebas de navegador que faltan de este bloque** — Pruebas de navegador _(h:638)_ _(origen: Arreglos antes de seguir con el teléfono (18/11/2026))_
- [ ] **Asa de arrastre con teclado abierto (baja; F3-20, S5)** — Celular _(h:651)_ _(origen: Pasada F3+F4 (19/11/2026))_
- [ ] **Respaldo local, ciclo «cerrar y volver» (F3-15)** — Celular con red cortada _(h:652)_ _(origen: Pasada F3+F4 (19/11/2026))_
- [ ] **Sin correr ese día** — Specs C1, C8, M6 sin correr _(h:658)_ _(origen: Pasada F3+F4 (19/11/2026))_
- [ ] **Cargar letra con el teclado abierto (info; F5-16)** — Celular _(h:669)_ _(origen: Pasada F5+F6 (19/11/2026))_
- [ ] **Vista escenario a 375 px (baja; F7-14)** — Medir en celular _(h:679)_ _(origen: Pasada F7 (19/11/2026))_
- [ ] **Medir Realtime frente al sondeo (info)** — Medición en celular _(h:682)_ _(origen: Pasada F7 (19/11/2026))_
- [ ] **Corrida automática pendiente** — Pruebas del vivo no hechas _(h:683)_ _(origen: Pasada F7 (19/11/2026))_
- [ ] **Barra inferior con letra grande (alta; F8-04)** — Zoom 200 % en celular _(h:688)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Editor a 200 % (media; F8-05) y a 133 % (media; F8-03)** — Navegador o celular _(h:690)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Menú de cuenta queda abierto tras navegar (media-baja; F9-05, S21)** — Celular _(h:693)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Sin probar** — Celular _(h:696)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Auditoría de diseño antes de empujar y desplegar** — Revisión antes del push _(h:707)_ _(origen: Puerta antes del push y del deploy (19/11/2026))_
- [ ] **Cancelar con texto en todos los diálogos de confirmar/eliminar (F5-11, F4-05, F9-15)** — Celular _(h:716)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Atrás con cada menú y modal: cierra el menú o el diálogo sin salir de la pantalla ni deshacer una navegación (** — Celular _(h:717)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Aviso de falta de conexión en formularios y en el vivo con el servidor caído (F6-08, F7-15)** — Celular _(h:718)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Editor: asa de arrastre intacta y alternativa de teclado de mover (el «Subir/Bajar» del detalle se retiró el 2** — Celular _(h:719)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Barra inferior de 5 columnas con letra grande, sin cortar «Más» (F8-04); editor a 133 % y 200 % con título com** — Celular _(h:720)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Borradores de notas y pedidos: se conservan tras un `?error=` y se barren al cerrar sesión; selector de pedido** — Celular _(h:721)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Menú «⋯» de reuniones en `/cronograma`: se abre hacia arriba cuando no entra por abajo** — Celular _(h:722)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **«Sesión venció» y volver a donde estaba; oferta repetida de equipo bloqueada; invitación rechazada que no diga** — Celular _(h:723)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Confirmar de verdad «Rechazar» una cuenta y «Devolver» desde Admin (F4); formularios de S15 que faltan (solo s** — Admin celular _(h:726)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **S26 (pestaña vieja tras un deploy); S6/S27 con Admin a 375 px (barra de 5 ítems); S7 con captura de apretado** — Tras deploy celular _(h:727)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Claro a 133 %/200 % y oscuro a 133 %; PWA instalada con letra grande y tema del sistema** — Celular _(h:728)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Vivo: cesión a Resp. Sonido, suplente del control, «Interrumpir jornada», «Cambios en vivo»; Realtime separado** — Celular _(h:729)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Repertorio: «Quitar» una canción (ahora con confirmación desde el 29/11); un `?ok=` real de ensayos (invitar equipo, pu** — Celular _(h:730)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **F3-15: cierre y regreso del editor con la red cortada hasta después de cerrar la pestaña, con un valor válido;** — Celular _(h:731)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **C1, C8 y M6 por spec (`confirm-delete.spec.ts`, `flows.spec.ts`, `live-stage.spec.ts`): correrlas y, si dan ve** — Specs no corridos _(h:732)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Plantilla de invitación corregida en local (`invite.html`) y canje de la invitación (F1-01), después de pegarl** — Pegar en Supabase real _(h:733)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **TalkBack (S31) sobre el menú «⋯» vertical, `/inicio` y el editor** — TalkBack _(h:736)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Rotación con el sensor (la primera pasada solo forzó `user_rotation`); atrás real con las apps de Spotify y Yo** — Celular _(h:737)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio** — iPhone real _(h:738)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Sospecha sin reproducir** — falta DOM real en celular _(h:772)_ _(origen: Hallazgos menores de la revisión de la ola 2 (19/11/2026))_
- [ ] **Letra grande aún sin probar en el celular** — sin evidencia _(h:779)_ _(origen: Hallazgos de la segunda pasada corta F10 (20/11/2026))_
- [ ] **En vivo, Fase 4 (lo usa el domingo)** — requiere dispositivo _(h:832)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Acordeón del bloque abierto frente al arrastre de filas (parte 1, pantalla 5): comprobar que reordenar siga si** — comprobar en pantalla _(h:835)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Pruebas de navegador (E2E) de editor y calendario ajustadas a mano por el cambio de la duración (ahora en el d** — sin evidencia _(h:841)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Probar en el teléfono: Atrás de Android con una hoja de Mi cuenta abierta (el `<dialog>` nativo lo cierra en C** — requiere teléfono _(h:850)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Ajustar y correr los **E2E con sesión** que tocan Personas (`flows`, `ux-hardening`): se editaron a mano por «** — sin evidencia _(h:851)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Correr los **E2E con sesión** que tocan Notas, Pedidos, Canciones y Contenidos (`flows`, `ux-hardening`, `pref** — sin evidencia _(h:861)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Correr los **E2E** `tests/e2e-auth/home.spec.ts` y `tests/e2e-basepath/prefix.spec.ts` (ahora confirman en el** — sin evidencia _(h:868)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Correr los **E2E con sesión** editados a mano y **no corridos**: `availability`, `invitation-offers`, `confirm** — sin evidencia _(h:877)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Nada se verificó con datos reales de Supabase ni en un teléfono** — sin evidencia _(h:878)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Sin verificar de verdad (requiere una cuenta real, no hay Supabase en esta rama)** — requiere cuenta real _(h:892)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Sin globo nativo** — falta mirar en teléfono _(h:893)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Revisión nativa de la migración y del cambio de permisos** — sin evidencia _(h:909)_ _(origen: Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026))_
- [ ] **Ver en pantalla real** — sin evidencia de navegador _(h:910)_ _(origen: Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026))_
- [ ] **E2E** — v2-axe.spec.ts:85 usa dirección vieja _(h:911)_ _(origen: Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026))_
- [ ] **Ver en pantalla real** — sin evidencia _(h:926)_ _(origen: Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026))_
- [ ] **Ver en pantalla real** — sin evidencia _(h:1002)_ _(origen: Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026))_
- [ ] **Revisión nativa** — sin evidencia _(h:1005)_ _(origen: Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026))_

### Otros ítems por comprobar (celular o pantalla real)

- [ ] Ver Cierre en el celular real _(origen: Después de la revisión de Cierre (07/12/2026))_
- [ ] Cuenta suspendida, «Pedir que revisen mi caso» (#304): falta verlo en el celular. _(h:886)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] Preparar → Personas: N de M confirmados en Puestos y estado de contenido por equipo (RPC `meeting_content_by_team`): falta verlo en el celular. _(h:543)_ _(origen: Recorrido por rol 18/11/2026)_
- [ ] `/mi-area` (revisada entera el 02/12/2026): falta probarla con roles Colaborador y Solo ve en una reunión con tareas. _(origen: Estándar de pantalla · tanda 3 (02/12/2026))_
- [ ] Sin probar todavía: envío de formularios de alta, invitaciones/QR, cesión y suplente del vivo, sin conexión. _(origen: Auditoría de flujos por rol (03/12/2026))_
- [ ] Las 3 fallas E2E del 03/12: atribuidas a pruebas desactualizadas, sin correrlas sobre la versión base. _(origen: Sin verificar (03/12/2026))_
- [ ] Revisión nativa del trabajo del 03/12: hecha el 04/12 solo para `cb47308`, `dd2db65` y `b66ba15` (aprobados). El resto de los commits sigue sin revisión. _(origen: Sin verificar (03/12/2026))_
- [ ] Ajustes de reuniones: la hoja de «Guardar como plantilla» desde el editor se probó por E2E, y Contenidos solo como Admin. _(origen: Sin verificar (03/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Mi área en celular real (necesita el Samsung del propietario). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Notas vigentes

- **«Letras» (29/11/2026):** al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso); migración `20261217110000_roles_code_letras.sql`, aplicada a producción.
- **Producción (29/11/2026):** `supabase migration list --remote` mostraba todas las migraciones locales aplicadas hasta `20261220090000`. Lo que sigue pendiente de esas migraciones es su revisión nativa de permisos y verlas en pantalla real. Falta además la revisión nativa independiente de la migración de dirección de la iglesia (`20261219090000_church_address.sql`).
- **Turnos (29/11/2026):** no se hace «turnos de equipo»: se extiende lo existente (calendario con nombres desde `team_offered_days` y, en Puestos, «· ofreció este día» en el selector de «Persona del equipo», #283). Respaldo de la rama vieja: `~/Documents/ChatGPT/respaldos/team-shift-plan-2026-11-29.bundle`.
- **Nuevos pendientes:** se agregan en el tema que corresponda, con su origen y fecha entre paréntesis; lo terminado se mueve a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

## Pasada por el cronograma (12/12/2026, 360 px)

- [x] Partes visibles en la vista de lectura (`/ver`), migración `20270111100000_program_parts_read.sql`.
- [x] `20270111100000_program_parts_read.sql` aplicada en producción (12/12/2026, con OK del propietario) con la versión del archivo; verificado: sin acceso `anon`, no lee notas. Código publicado en #409.
- [x] Integrante de Programa: `/ver` muestra los mismos responsables que el editor (`20270112100000_program_people_read.sql`), probado en local.
- [x] `20270112100000_program_people_read.sql` aplicada en producción (12/12/2026, con OK del propietario) con la versión del archivo.
- [ ] Editor para quien no publica: la primera pantalla no muestra actividades («Publicar» deshabilitado sobra).
- [ ] Editor: fecha, hora y duración repetidas tres veces.
- [ ] «Contenido por equipo» dice «bloques» y lista equipos con 0.
- [ ] «Para completar» y «9 de 9 con responsable» cuentan lo mismo con otras palabras.
- [ ] Manija de arrastre de 28 px de ancho (regla: 44).
- [ ] Quien sirve no ve las canciones de la actividad en `/ver` (`block_songs` exige `read_content`): decidir si es correcto.
- [ ] Partes en la hoja para imprimir o compartir: no incluidas.
- [ ] Revisar en oscuro, escritorio, En vivo, Personas y Material.

- [ ] **Ingreso en un solo paso (12/12/2026):** correr los e2e de ingreso uno por uno (`tests/e2e-auth/flows.spec.ts`, `tests/e2e/foundation.spec.ts`, `tests/helpers/demo-login.ts` y el resto): se quitó el clic en «Continuar con mi correo» de 33 archivos sin poder ejecutarlos. Probar también el error de contraseña y el ojo en el navegador real con un login verdadero. `npm run build` ya pasó (12/12).
- [ ] **Nombre visible (12/12/2026):** el encabezado sin sesión dice «Crono Unidos» y el resto de la app «Crono US». Decidir cuál queda en todos lados (hay `tests/brand.test.ts`).
- [ ] **Cuenta (12/12/2026):** probar en el celular real la pantalla «Revisá tu correo» y el reenvío al pasar los 60 s (no se esperó la cuenta regresiva); probar con sesión de una cuenta aprobada que `/recuperar` redirige a Inicio.
