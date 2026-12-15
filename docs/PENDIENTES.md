# Pendientes — Crono US

Lista única de lo que falta construir, decidir o comprobar. Ordenada por prioridad («Ahora») y luego por tema. Lo ya hecho está en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md) (lo movido el 08/12 y el 14/12/2026 está al final; lo anterior conserva la línea original `h:N`). El estado de lo construido está en [STATUS.md](STATUS.md).

**Resumen (15/12/2026):** 402 abiertos, recontados sobre este archivo después de cotejar unos 45 contra el código y tachar 13 (hechos o duplicados); el 14/12/2026 eran 398 según el resumen, pero el recuento real daba 415. Ese día se habían cerrado 51 contra el código, la base real y las pruebas (PR #441 y #442). Lo que pide celular, iPhone o cuentas reales no se volvió a comprobar. Cada ítem lleva su origen y fecha entre paréntesis. Las 43 decisiones del propietario se respondieron el 29/11/2026 (ver [DECISIONS.md](DECISIONS.md)); no hay decisiones esperando al propietario: las dudas que sí necesitan su palabra dicen «decidir» o «confirmar» dentro de cada tema.

## Tanda 1 de la auditoría por rol (14/12/2026)

- [x] ~~Aviso antes de consultar, resultado primero, fila sin puesto, equipo propio sin puestos, «todavía sin puesto», hora publicada en el editor, «Equipo listo» vacío y motivo del setlist bloqueado.~~ (14/12/2026; sin migraciones)
- [x] ~~Probar la tanda en un celular real.~~ (15/12/2026, Galaxy S23 contra la app local: 12 pasos bien, sin desborde) _(origen: tanda 1, 14/12/2026)_
- [x] ~~Media · Personas de la reunión dice «Sin puestos requeridos» a quien no ve los puestos de otros equipos.~~ (15/12/2026, #464) _(origen: prueba local de la tanda 1, 14/12/2026)_
- [ ] Baja · Textos a revisar en Disponibilidad: el párrafo de «Consultar a esta formación» pasa los 100 caracteres, y el aviso nuevo los pasa con nombres de función largos. _(origen: tanda 1, 14/12/2026)_
- [ ] Baja · `medir-aire.mjs` marca dos huecos en el editor por la barra de acciones pegajosa; salen también sin la tanda. _(origen: tanda 1, 14/12/2026)_
- [ ] Baja · El aviso antes de consultar no ve reuniones en borrador para quien no planifica, ni más allá de unos seis meses. _(origen: tanda 1, 14/12/2026; las lecturas actuales no lo permiten sin ampliar permisos)_
- [x] ~~Baja · Consultar a todo el equipo en una reunión sin puestos muestra un aviso por función y por fecha; ver si conviene juntarlos.~~ (15/12/2026, #464: una caja, una línea por fecha) _(origen: tanda 1, 14/12/2026)_
- [x] ~~Media · Con una vacante a meses de distancia, el Inicio del Responsable dice «Estás al día».~~ (15/12/2026; sin publicar: no era la distancia, la tarjeta miraba solo la próxima reunión; ahora mira las próximas cuatro) _(origen: comprobación local de la auditoría, 14/12/2026)_

- [x] ~~Nueva reunión sin equipos sin enlace, pedido de Inicio sin el equipo y título en «Después» de la agenda pública.~~ (15/12/2026; sin publicar) _(origen: revisión independiente de la auditoría, 14/12/2026)_
- [x] ~~Recortes de «Te toca» en el editor, «Equipos completos» en Personas y fecha corta en Materiales.~~ (15/12/2026; sin publicar)
- [x] ~~Medir el aire a 360 px (claro y oscuro) de «Te toca», «Equipos completos» y Materiales.~~ (15/12/2026; huecos dentro de regla, con reunión de prueba local; sin probar en celular)
- [ ] Media · Revisión independiente, lo que sigue: Cobertura y Confirmar, cuando haya pendientes reales.
- [ ] Media · Recorrido de comprobación R2–R9: actividad que se pierde al cerrar, invitación, permisos sueltos, «Equipo listo» y vivo con relevo en el celular (unas 4 horas). _(origen: revisión independiente, 14/12/2026)_
- [ ] Baja · «Sin asignar» y «Vacante» juntos en un puesto; «Volver al calendario» en el ensayo sin acceso; pestañas al borde en Cobertura y Personas. _(origen: revisión independiente, 14/12/2026)_

## Ficha de canción (14/12/2026)

- [ ] Media · Si al propietario le funciona la prueba de Canciones y Catálogo, llevar el borde de acento, la respuesta al apretar, los esqueletos y las animaciones al resto de la app. Plan pantalla por pantalla en `docs/PLAN-FLUIDEZ.md` (tandas 1 y 2 publicadas, tanda 3 de animaciones construida; falta mirar esqueletos y fundidos en un celular real). _(origen: prueba de fluidez, 15/12/2026)_
- [x] ~~Alta · La fila de canción no abría al tocar cerca del borde; la flecha se quitó.~~ _(origen: aviso del propietario, 15/12/2026)_
- [x] ~~Media · Mi cuenta sin jerarquía y orden de canciones con botones sueltos.~~ _(origen: capturas del propietario, 15/12/2026)_
- [ ] Media · Ordenar dónde se muestra la cobertura (Puestos, Personas, equipos): propuesta de dónde sacarla y dónde ponerla en `docs/PLAN-COBERTURA.md`, sin aprobar; la lámina «Reuniones» del lienzo de wireframes muestra el primer paso. _(origen: revisión de Reuniones, 15/12/2026)_
- [ ] Media · Lo que ocupa todo el ancho y se achica al apretar (botones a lo ancho, filas de «Más», pliegues) puede perder toques en el borde, como le pasó a la canción. _(origen: falla de la flecha, 15/12/2026)_
- [ ] Baja · Mientras la canción carga, «atrás» sale de Canciones en vez de cerrar la hoja. _(origen: prueba de fluidez, 15/12/2026)_
- [ ] Media · Probar la hoja de la canción en el celular real, sobre todo con el teclado abierto. _(origen: hoja de la canción, 15/12/2026)_
- [ ] Baja · En la hoja, un error al guardar letra o cifrado cierra la hoja y muestra el aviso en la lista (igual que antes, cuando se cerraba la ficha). Ver si conviene dejarla abierta. _(origen: hoja de la canción, 15/12/2026)_
- [ ] Baja · El título de las hojas mide 20/700 y el auditor pide 18/800; es del componente común. _(origen: auditor de diseño, 15/12/2026)_
- [x] ~~Aplicar al Supabase real `20270217100000_song_tag_and_note` antes de publicar la ficha nueva.~~ (aplicada el 14/12/2026)
- [ ] Baja · Un cifrado cargado por error no se puede borrar desde la app, solo reemplazar (antes se borraba desde el setlist). Decidir si hace falta «Quitar cifrado». _(origen: ficha de canción, 14/12/2026)_
- [ ] Baja · El cambio de etiqueta de una canción no queda en el registro de cambios. _(origen: revisión de permisos, 14/12/2026)_
- [x] ~~Media, carga · Cada pantalla pide además la copia sin conexión (`/api/offline/snapshot`), unas 50 consultas por detrás. Ver si se puede pedir menos seguido. _(origen: medición de la ficha, 14/12/2026)_~~ (cerrado al 15/12/2026: resuelto en el PR #473 (borrador, sin fusionar): tres consultas y se pide cada 15 minutos como máximo)

## Auditoría externa de UX contrastada con el código (14/12/2026)

La auditoría corrió sobre `3317dd0` (11/12/2026); sus hallazgos se contrastaron con `main` el 14/12/2026.

- [x] ~~Aplicar al Supabase real `20270207100000_live_counts_and_public_scope` (conteo de En vivo sin el borrador y agenda pública sin ensayos ni programas paralelos), con OK del propietario. Construida y probada en local. _(origen: auditoría externa, V02 y F14)_~~ (aplicada y verificada en Supabase real; fusionada en #444, 14/12/2026)
- [ ] Reportes de administración: la carga y los rechazos por persona (`admin_report`) pueden sumar dos veces a quien está en el programa publicado y en su borrador; `account_deletion_preview` puede contar doble las asignaciones futuras. Visto en el código, sin reproducir. _(origen: revisión de permisos de `20270207100000`, 14/12/2026)_
- [x] ~~V01 · El reloj casi no se ve en «Tiempo libre» (En vivo).~~ (14/12/2026)
- [x] ~~F16 · La casilla del cierre definitivo queda marcada y la comparten dos lugares.~~ (14/12/2026)
- [x] ~~V08 · «Guardado ✓» junto a un error de guardado en el editor.~~ (14/12/2026)
- [x] ~~V03 · Inicio confunde cuándo te toca servir.~~ (aprobado y hecho el 14/12/2026)
- [x] ~~Textos del cierre y del guardado fallido según «Cómo compactar un texto largo».~~ (14/12/2026)
- [x] ~~Responsables de actividad: elegir con la misma lista de los puestos (escribir, tocar a la persona).~~ Hecho el 14/12/2026. _(origen: propietario, 14/12/2026)_
- [x] ~~«Preguntar a N personas» antes de publicar, con un solo mensaje por persona que dice solo la fecha.~~ Hecho el 14/12/2026 (`20270208100000` y `20270208100100`, aplicada al Supabase real el 14/12/2026). _(origen: propietario, 14/12/2026)_
- [x] ~~Media · Un «Puedo» dado a una pregunta en borrador no se puede cambiar hasta que se publique la reunión.~~ Hecho el 14/12/2026 (`20270216100000` y `20270216100100`). _(origen: construcción de «Preguntar a N personas», 14/12/2026)_
- [ ] Baja · «Preguntar»: contestar dos veces (pestaña vieja) dice «Esa fecha ya no está en tus consultas» aunque la respuesta se guardó, y «Pregunta enviada.» sale también si no quedaba nadie. _(origen: revisión de código, 14/12/2026)_
- [ ] Baja · Si se reenvía una invitación y la persona crea la cuenta con el primer correo, puede tener que aceptar el equipo en Inicio. Sin reproducir. _(origen: revisión de código, 14/12/2026)_
- [ ] Baja, pruebas · Falta probar el texto final de dos correos (segunda pregunta y cancelación con programas paralelos) y una oferta que falla al aceptar la invitación. Inicio hace una consulta en serie que podría ir en paralelo. _(origen: revisión de código, 14/12/2026)_
- [ ] Baja, pruebas · Cuatro casos de `editor-queue.spec.ts` fallan también sin los cambios de «Preguntar a N personas», según la subsesión; falta confirmarlo y corregirlos. _(origen: 14/12/2026)_

### Tandas para cerrar la auditoría (propuestas el 14/12/2026)

Arrancan cuando estén en `main` «Elegir, preguntar y publicar» y Puestos. El detalle de cada hallazgo sigue en su línea.

1. ~~**Funcionamiento:** F18, F15B (ceder con «Enviar oferta»), F12B, F13 y cambiar un «Puedo» dado en borrador.~~ Aprobada y hecha el 14/12/2026.
2. ~~**Diseño:** S02, S01, S08, S09, S07 y S06.~~ Aprobada y hecha el 14/12/2026.
3. **Cierre:** ~~S10~~ (hecha) y el recorrido en el celular real. **V06 (Inicio en dos columnas, escritorio) queda para después, por decisión del propietario (14/12/2026).**

## UX por rol, lo que quedó al juntar (13/12/2026)

- [ ] Etapa 7 de [PLAN-UX-POR-ROL](PLAN-UX-POR-ROL.md). Es lo próximo: un Integrante, un Responsable y alguien de Coordinación, en sus celulares. Guía: [GUIA-TESTERS](GUIA-TESTERS.md).
- [ ] «Se va a crear» no descuenta a quien ya está en otra reunión a esa hora al copiar. _(origen: etapa 5)_
- [ ] Probar con una casilla real «cambió la fecha», «te sacaron» y «alguien se bajó».
- [x] ~~Al cancelar una reunión con programas paralelos, quien sirve en varios recibe un solo correo.~~ Hecho el 14/12/2026 (`20270208100300`, aplicada al Supabase real el 14/12/2026).
- [ ] Correos con el estilo de la app y voseo argentino en los textos (propietario, 14/12/2026; los textos de hoy sirven por ahora).
- [ ] Los ensayos de equipo pueden quedar creados a medias.
- [ ] La cola de correo del feedback guarda direcciones sin límite de tiempo.

## Auditoría UX externa (14/12/2026)

Los seis ítems tachados de esta sección (V01, F16, V08, V03, textos del cierre, V02/F14) están en «Auditoría externa de UX contrastada con el código».

Lo que sigue, contrastado con `main` el 14/12/2026 (la auditoría miró `3317dd0`; F19A, F19B, V04, S03, S04, F02A y V07 ya estaban resueltos; S05 choca con la decisión del 13/12 de llamarlo «Avisos»). Informe: `~/Downloads/Crono-Unidos-Auditoria-Final.md`.

Etapa 1 · seguridad operativa (hecha):

- [x] ~~F12A · Publicar sigue si no se pudo cargar la versión pública para comparar (`meeting-editor.tsx`); decirlo y ofrecer reintento.~~ (14/12/2026)
- [x] ~~F15A · «Confirmar inicio» de En vivo deja los pendientes fuera de la decisión y dice «no disponible» en vez de «No puede» (`live-console.tsx`).~~ (14/12/2026)
- [x] ~~F17 · Un error al leer menciones de Feedback se ve como bandeja vacía (`feedback-view.tsx`).~~ (14/12/2026)

Etapa 2 · sistema de diseño:

- [x] ~~S02 · P2 · El auditor de diseño clasifica títulos por etiqueta y no por función (`scripts/lib/auditar-diseno-reglas.mjs`); corregirlo antes que S01.~~ (14/12/2026)
- [x] ~~S01 · P2 · `.main.estandar h2` (20/700) le gana a `.section-heading` (18/800): secciones y estados vacíos pierden jerarquía.~~ (14/12/2026)
- [x] ~~S08 · P3 · `DESIGN.md` da valores incompatibles para títulos de sección (18/800 y 20/700) y otros dos patrones; dejar una sola regla vigente.~~ (14/12/2026)
- [x] ~~S09 · P3 · Parcial: quedan pesos 400/600 escritos a mano en `globals.css`.~~ (14/12/2026)
- [x] ~~S06 · P3 · El lateral de escritorio mide 40 px: subir a 44 o documentar la excepción.~~ (14/12/2026)
- [x] ~~S07 · P3 · Margen negativo en Observación y `padding: 2px 10px` repetido en `globals.css`.~~ (14/12/2026)

Etapa 3 · armar y editar la reunión:

- [x] ~~F02B · Nueva reunión oculta el selector sin aviso si fallan las reuniones habituales.~~ (14/12/2026)
- [x] ~~F03 · La serie no copia las tareas de equipo de la plantilla y el formulario dice que «se copian siempre» (`new-meeting-form.tsx`).~~ (14/12/2026)
- [x] ~~F04 · Parcial: Duplicar ya pide fecha, pero no hora, y la casilla «Responsables» no explica qué copia.~~ (14/12/2026)
- [x] ~~F05 · El aviso de duración no dice qué subactividad se pasa del bloque (`lib/editor/model.ts`).~~ (14/12/2026)
- [x] ~~F06A · «Comienza a los (segundos)»: nombrar el inicio del bloque como referencia.~~ (14/12/2026)
- [x] ~~F06B · El formulario de programa paralelo pierde los datos si falla.~~ (14/12/2026)
- [x] ~~F08 · P2 · Las filas de cruce no llevan al puesto; `otherMeeting` ya llega y no se usa (`positions-overlaps.tsx`).~~ (14/12/2026)
- [x] F10 · P2 · La consola En vivo muestra si falta reemplazo, hay propuesta pendiente o ya fue aceptada. Solo aparecen puestos de equipos que la persona puede gestionar.
- [x] ~~F12B · P3 · Se ve «Publicar» deshabilitado en vez de priorizar «Enviar a revisión».~~ (14/12/2026)
- [x] ~~F13 · P3 · Después de publicar no se ofrece el siguiente paso.~~ (14/12/2026)
- [x] ~~F07 · P3 · Un puesto vacío dice «Sin asignar» y «Vacante» a la vez (`positions-team.tsx`).~~ (14/12/2026)
- [x] ~~V05 · P2 · Parcial: el grupo de responsables queda vacío con la reunión cerrada.~~ (14/12/2026)

Etapa 4 · textos y pruebas en dispositivo:

- [x] ~~F01 · P3 · Completar perfil dice que Admin revisa la cuenta también a una cuenta aprobada (`profile-form.tsx`).~~ (hecho, 14/12/2026)
- [x] ~~S10 · P3 · La barra del navegador quedaba clara al entrar a En vivo.~~ Reproducido y corregido el 14/12/2026; falta verlo en la PWA del teléfono, con el recorrido en celular real.

Ya anotados en otra sección: F15B, F18 y V06.

## Repaso en celular con todos los roles (14/12/2026)

Informe: [REPASO-CELULAR-ROLES-2026-12-14](informes/REPASO-CELULAR-ROLES-2026-12-14.md). Lo que frenaba ya está arreglado.

- [x] ~~Media · «¿Podés el dom 27/12?» se pregunta a quien ya tiene una asignación ese día, y la pregunta no se va (Inicio y Responder).~~ Hecho el 14/12/2026 (`20270208100200`, aplicada al Supabase real el 14/12/2026). _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Inicio del Responsable no dice que alguien se bajó ni que un cambio espera aprobación; solo está en Avisos. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · Al copiar una reunión, quien ya está ocupado queda fuera de los puestos pero sigue en las partes del programa. _(origen: repaso en celular, 14/12/2026)_
- [ ] Media · La pregunta de cancelar una reunión no dice a cuántas personas se avisa. _(origen: repaso en celular, 14/12/2026)_
- [x] ~~Media · En vivo, «Aceptar el control» y «Tomar el control» quedan debajo del programa; la oferta vence en 2 minutos.~~ Hecho el 14/12/2026: van arriba. «Ceder el control» se manda con «Enviar oferta» (F15B). _(origen: repaso en celular, 14/12/2026)_
- [x] ~~Media · Al aprobar una cuenta, la pantalla dice «Cuenta sin persona vinculada» y el correo, no el nombre que cargó la persona.~~ Hecho el 14/12/2026. _(origen: repaso en celular, 14/12/2026)_
- [x] ~~Media · En «Invitar a alguien», «Guardar e invitar…» está apagado sin decir qué falta.~~ Hecho el 14/12/2026. _(origen: repaso en celular, 14/12/2026)_
- [x] ~~Media · Quien acepta la invitación por correo tiene que volver a aceptarla en Inicio.~~ Hecho el 14/12/2026 (`20270215100000`, aplicada al Supabase real el 14/12/2026). _(origen: repaso en celular, 14/12/2026)_
- [x] ~~Media · Quitar el rol de un equipo desde la ficha no saca a la persona de la lista del equipo, y cambiar la persona de una cuenta deja a la anterior en la lista. «Quitar del equipo» sí saca las dos cosas.~~ Cerrado el 14/12/2026: se mantiene; la ficha lo aclara. _(origen: revisión de permisos, 14/12/2026)_
- [ ] Media · Crear en un día y hora ya ocupados pregunta dos veces («Crear otra» y «Crear igual»). _(origen: repaso en celular, 14/12/2026)_
- [ ] Revisar · El Pastor a cargo de partes del programa no las ve en Inicio ni en «Mis reuniones». _(origen: repaso en celular, 14/12/2026)_
- [ ] Revisar · Inicio de Coordinación pone la reunión de hoy antes que la propia asignación pendiente (regla del 25/11: lo mío primero). _(origen: repaso en celular, 14/12/2026)_
- [ ] Decidir · El correo «alguien se bajó» llegó a 7 personas: definir a quién va. _(origen: repaso en celular, 14/12/2026)_
- [ ] Baja · «Cancelar reunión» no está en los tres puntos de la reunión abierta; una reunión cerrada sigue diciendo «Publicada»; al publicar otra fecha, «Te toca» conserva la vieja hasta recargar; «Equipo › Cambiar» muestra solo 6 reuniones. _(origen: repaso en celular, 14/12/2026)_
- [ ] Baja, visual o de texto · En Responder la fecha se parte en 4 líneas con «Aún no lo sé»; «Program 0/1» cortado; «Por aprobar» y su número cortados en Personas; «Coordinación» y «Programa» nombran al mismo equipo; «Crono Unidos» al ingresar y «Crono US» adentro. _(origen: repaso en celular, 14/12/2026)_

## Gestión de personas (13/12/2026)

- [ ] Más adelante, evaluar que el integrante vuelva a proponer quién lo cubre (`memberSwapProposals`). _(13/12/2026, pedido del propietario)_
- [x] ~~En el aviso, «Responder» queda con sangría respecto de «Ver reunión». _(visto en la captura del 13/12)_~~ (hecho, 14/12/2026)

## Revisión de UX por rol (13/12/2026)

Origen de todos: informe externo contrastado con el código de `main` (`82f8066`) y opinión pedida por el propietario, 13/12/2026. Sin probar con cuentas reales. Orden de trabajo y pruebas: [PLAN-UX-POR-ROL.md](PLAN-UX-POR-ROL.md). Bocetos, **aprobados el 13/12/2026**: [ux-por-rol](wireframes/ux-por-rol/README.md).

**5. Después**

- [ ] Canciones: conservar la búsqueda y la posición al volver de una ficha. _(origen: wireframes del plan externo, 13/12/2026)_

## Armar la reunión con menos toques (12/12/2026)

- [ ] Decidir: en «Cargar personas», avisar «ya está cargada» mientras se escribe (hoy se marca recién al «Revisar»). _(origen: pregunta del propietario, 13/12/2026)_
- [x] ~~Inicio: 20 px entre grupos, fuera de la regla de aire (medido con `medir-aire.mjs`).~~ 20 px entre grupos es la regla vigente (DESIGN.md, aire compacto opción B, 10/12/2026); lo que estaba fuera era el hueco de 32 antes de «Equipo», arreglado en la rama `claude/blissful-satoshi-09ae79` (14/12/2026). _(origen: prueba de los seis pendientes, 13/12/2026)_
- [ ] `pasada-android.mjs --limpiar` falla si queda otro usuario `@pasada.invalid` de otra iglesia. _(origen: tanda 6, 13/12/2026)_
- [x] ~~El E2E de sesión no limpia `first_steps_dismissals` de cuentas descartables: una prueba que toque «Terminar después» u «Ocultar» hace fallar el cierre (`tests/e2e-auth/cleanup.ts`). _(origen: recorrido de la tanda 5, 13/12/2026)_~~ (cerrado al 15/12/2026: `tests/e2e-auth/cleanup.ts:67` ya la borra)
- [ ] Tanda 5: sin pruebas de las acciones nuevas (roles, personas, plantilla) ni del lector de la tarjeta; hoy se cubren las funciones puras y un recorrido a mano (R3-004 de la revisión de la tanda 5). _(origen: revisión de la tanda 5, 13/12/2026)_
- [ ] Tanda 5: «Terminar después» usa la misma marca que «Ocultar» de «Primeros pasos»: a Coordinación también le oculta ese pliegue. _(origen: construcción de la tanda 5, 13/12/2026)_
- [ ] El control de cruce no ve borradores ajenos si quien dispara la carga no planifica (borrar una ausencia, publicar un ensayo movido): puede cargar o confirmar a alguien ocupado en un borrador. `respond_availability` ya se comportaba así. _(origen: revisión de permisos de la tanda 2, 12/12/2026)_
- [ ] Decidir qué pasa al mover la fecha con las invitaciones de ensayo aceptadas y con los programas paralelos. _(origen: verificación de la etapa 1, 12/12/2026)_

## «Sesión cerrada» (12/12/2026, #407)

- [ ] Probar en la app la variante «Cerrar sesión» de `/salida` (con sesión iniciada); hoy ningún enlace lleva a ella. _(origen: revisión de tres reglas, 12/12/2026)_
- [x] ~~La confirmación de cerrar sesión dice «en este celular» y «entrás con tu correo» aunque se use computadora o Google (`src/components/logout-form.tsx`). _(origen: revisión de tres reglas, 12/12/2026)_~~ (hecho, 14/12/2026)

## Cierre del 10/12/2026 (PR #352–#358)

Publicado el 10/12/2026: PR #352–#358 fusionados en `main`, las 9 migraciones aplicadas en producción y el despliegue de Vercel correcto. Antes de fusionar, la rama unida pasó `npm run verify`; las pruebas E2E autenticadas dieron 183 pasan, 2 fallan, 21 saltadas. En producción solo se comprobó que las páginas cargan.

Publicación:

- [ ] Probar en el celular con sesión: cargar el primer puesto de un equipo, tocar un día vacío del calendario de escritorio y los permisos de Música y Multimedia.

Decisiones y pantallas sin construir:

- [ ] **Ordenar roles y permisos:** quedan de [PLAN-PERMISOS.md](PLAN-PERMISOS.md) la etapa 6 (el predicador oculto se puede reemplazar a ciegas) y partes de la 4 y la 9; las demás están publicadas y las decisiones, respondidas (estado del plan, 14/12/2026). _(origen: auditoría de roles del 10/12/2026)_
- [ ] **Permisos 3b:** «Editar funciones» de un Integrante de Programa ya no alcanza a otros equipos, ni en funciones ni en posiciones de una reunión (publicado el 12/12/2026, [#413](https://github.com/damianjure/cronounidos/pull/413)). Migraciones `20270121100000` a `20270121104000` aplicadas en producción. Falta probar con sesiones reales de cada rol. _(origen: auditoría de permisos del 10/12/2026; retomado el 12/12/2026)_
- [ ] «Manejar integrantes» en `/mi-area/equipo` para el Integrante (necesita wireframe). Los botones de `/personas` ya siguen la regla de la base (`can_edit_team_list`, 10/12/2026). Siguen con la regla vieja de «asignar»: la ficha `/personas/[id]` (`src/app/(interno)/personas/[id]/actions.ts`, `src/components/personas/person-teams.tsx`) y `remove_area_member` de `/mi-area/equipo`, que pide «asignar» del equipo antes de quitar la fila de la nómina. _(origen: verificación independiente del 10/12/2026)_

Comprobaciones y deudas de las ramas:

- [ ] Medir a 360 px, claro y oscuro: el formulario «Datos de la canción» (#354) y el borde de atención (#356).
- [ ] Permisos: la nómina admite alta directa en `team_memberships` (la parte de la persona inactiva se cerró con `20270106100000`, #369; sigue abierto el caso de una cuenta sin acceso); la migración `20270103110000` no tuvo segunda revisión de RLS. La guarda de `role_code` ya cubre borrar y desactivar (`20270106110000`, #369).
- [ ] Historial: faltan pruebas del deshacer y el historial de acordes no se poda (detalle en la sección que trae #355).
- [ ] Limpieza local: copias `crono-integracion`, `crono-main-e2e` y las de cada rama fusionada, rama `test/integracion-10-12` y la base local con las 9 migraciones aplicadas.
- [ ] Ramas viejas, revisadas el 13/12: `feat/escritorio-flujo` trae tablas de escritorio de cronograma y contenidos sin publicar (decidir si se rehacen); `docs/revision-celular` son capturas y notas; las de permisos y `fix/personas-create-rls-error` quedaron reemplazadas; `fix/editor-hallazgos-3-11` entró por #424. Falta borrar las que ya no sirven, con OK del propietario. _(origen: 10/12)_

## Lista de Reuniones, íconos y foto compartida (11/12/2026)

Hecho en la rama `claude/docs-informe-cronograma-294349`, fusionada en #401: tarjeta resumida (conteo, barra, chips de equipos que faltan y hoja del equipo), píldora de estado junto al título, íconos de menú (tres líneas) y de mover (dos líneas) como token, «+» entre actividades y «Subir / Bajar» en el detalle del editor, y permiso de foto compartida (`profiles.photo_shared`).

- [ ] Llevar la foto con aro de color a las demás pantallas con foto y nombre: Equipos (`team-positions`), Personas (`directory-view`), Historial (`history-days`), `team-faces` y la lista de Respuestas; hace falta una lectura central de fotos que respete `photo_shared`. (propietario, 11/12/2026)
- [ ] Revisar los colores de los toasts (avisos que aparecen y desaparecen: «Borrador creado», «Actividad agregada…», errores): contraste, color por tipo (éxito, aviso, error) y que usen solo los tokens de `src/app/tokens.css`, en claro y oscuro. Pedido del propietario el 12/12/2026.
- [ ] Revisar los colores de todo el diseño contra `DESIGN.md` y `tokens.css`: paleta, estados (verde, ámbar, rojo), acento, contraste AA en claro y oscuro, y los colores sueltos fuera de los tokens. Recordar que la paleta Everforest/carbón le resulta demasiado sobria al propietario. Pedido del 12/12/2026.
- [ ] Editor: probar el campo rápido con el teclado abierto en un celular real (la barra fija «Guardado / Publicar» puede taparlo); en local solo se probó a 360 px sin teclado.

## Falta final (11/12/2026)

Origen: plan `odd/tasks/faltafinal.md` («faltafinal 11/12») sobre `main` en `0e5ceeb`. Lo hecho de la auditoría del 10/12:

Falta:

- [ ] **F1.2** · Recorrido autenticado en `/crono` sin crear datos: `/respuestas` (próximas primero y contador), `/personas` y `/mi-area/equipo` (botones según permiso), «Eliminar canción» solo para Responsable de Música y Administración, Administración › Solicitudes con el rol correcto. _(origen: faltafinal 11/12)_
- [x] ~~**F1.4** · Prueba en celular real (primer puesto de un equipo, día vacío del calendario, permisos de Música y Multimedia); ya figura arriba en «Probar en el celular con sesión». _(origen: faltafinal 11/12)_~~ (cerrado al 15/12/2026: duplicado de «Probar en el celular con sesión» de «Cierre del 10/12/2026»)
- [ ] Alta con aprobación: verificador independiente, aceptar y rechazar desde la pantalla, escritorio y celular real. _(origen: publicación #410, 12/12/2026)_
- [ ] Probar en producción el alta con aprobación (#410) de punta a punta: que un Responsable (no admin) pida una persona y Administración la apruebe y la rechace. El 12/12/2026 ya se comprobó sin guardar nada: ingreso, vista de lectura (responsables y canciones) y editor sobre un borrador; no había pedidos pendientes. _(origen: cierre y prueba en producción, 12/12/2026)_
- [ ] Pruebas RLS que faltan (#409): `get_program_people` con editor no admin y con permisos incompletos; revisión publicada ya reemplazada; otra organización contra una publicada; ensayo de equipo y programa paralelo; `get_program_parts` con persona fuera del directorio. _(origen: revisión RLS, 12/12/2026)_
- [ ] El aviso de faltantes del editor puede repetir el nombre («PRUEBA Operador y PRUEBA Operador») y no se distingue cuál es cuál; mostrar también el equipo. _(origen: prueba en producción, 12/12/2026)_
- [ ] En «Por aprobar» queda una cuenta sin persona vinculada («Matias»): revisarla. _(origen: prueba en producción, 12/12/2026)_
- [ ] Comprobar en un celular que la app se pueda instalar: en el navegador integrado el service worker no se registra aunque `sw.js` se sirve bien. _(origen: prueba en producción, 12/12/2026)_
- [ ] **Alta con aprobación · decisiones y detalles** · El nombre rechazado queda en los avisos después de la purga de 90 días; el tope de 20 pendientes no es estricto ante envíos simultáneos. _(origen: construcción y revisión RLS, 12/12/2026)_
- [ ] **F5.1** · Wireframes de «Manejar integrantes» en `/mi-area/equipo`, para aprobación (P12). **La pantalla de deshacer ya está: wireframe aprobado (variante A) y fusionada en #405 el 12/12/2026.** _(origen: faltafinal 11/12)_
- [ ] **F5.2** · «Material desde el bloque del programa» (P15): diseño primero, después documento ODD propio. _(origen: faltafinal 11/12)_
- [ ] **F7** · Limpieza local: el 12/12/2026 se borraron con OK 23 worktrees y 22 ramas locales ya fusionadas o vacías, y después 8 ramas con PR fusionado (#297, #298, #314, #369, #379, #380, #382, #383) y el worktree `docs/handoff-12-12`. Falta decidir qué hacer con el grupo C (ramas con commits sin PR fusionado) y los worktrees con cambios sin commit; la lista está en `docs/HANDOFF-faltafinal-12-12.md`. _(origen: faltafinal 11/12)_

## Ahora

Los diez primeros, por prioridad (de las secciones más recientes, 07/12–08/12/2026).

1. [x] ~~Revisión final en el celular con todos los roles~~ (hecha 09/12/2026, B0–B11; ver [informe](informes/revision-celular-2026-12-09/INFORME.md) y la sección «Revisión con celular (09/12/2026)» abajo).
2. [x] «Editor de reunión»: El editor se arma como celular y después pasa a escritorio: salto de diseño de 0,08 a 1280 px (venía de antes con 0,025; visto el 08/12/2026) (medido el 08/12/2026: 0,000 a 1280 px en tres reuniones, Admin y Responsable de programa, también con CPU y red lentas; ya no ocurre). **Por qué primero:** es una regresión medida en la pantalla central (salto de diseño 0,08 a 1280 px, antes 0,025) y se nota al abrir cualquier reunión. _(origen: Rediseño de escritorio (07/12/2026))_
3. [x] «Editor de reunión»: «Agregar actividad» aparece dos veces en el panel de escritorio (visto el 08/12/2026, sin decidir) (hecho 08/12/2026). **Por qué primero:** es un defecto visible del mismo editor; hay que decidir cuál de los dos botones queda. _(origen: Rediseño de escritorio (07/12/2026))_
4. [x] Calendario: el mes completo todavía no entra a 1280×800 (grilla de 354 a 989 px) (hecho 08/12/2026, falta medir en el navegador). **Por qué primero:** es el último punto abierto de la revisión de Personas y Calendario del 08/12/2026. _(origen: Rediseño de escritorio (07/12/2026))_
5. [ ] 7. Cronograma como tabla compacta (fecha, reunión, estado, confirmados, ⋯) con la Table de shadcn. **Por qué primero:** rediseño de escritorio aprobado y en pausa: se retoma por el 7 sin volver a preguntar. _(origen: Rediseño de escritorio (07/12/2026))_
6. [ ] 8. Recursos: búsqueda, Filtros y Agregar en una barra; canciones en tabla; formularios de edición armados recién al abrir (hoy 4.001 elementos). **Por qué primero:** sigue al 7; está aprobado y medido (4.001 elementos en Recursos). _(origen: Rediseño de escritorio (07/12/2026))_
7. [ ] 9. Inicio en dos columnas: Ahora y Para vos a la izquierda, Después a la derecha. **Por qué primero:** último punto aprobado del rediseño de escritorio. **Nota 15/12/2026:** es V06, que el propietario dejó para después (14/12/2026). _(origen: Rediseño de escritorio (07/12/2026))_
8. [x] ~~Programa (`/cronograma/[id]/ver`): «Hay cambios sin publicar.» sale también en una reunión finalizada, donde nadie puede editar. Es un aviso sin acción posible. Origen: Revisión de flujo de la opción 3, 07/12/2026. **Por qué primero:** es un aviso sin acción posible en una reunión finalizada; arreglo chico y acotado. _(origen: Análisis después de publicar (07/12/2026))_~~ _(hecho 08/12/2026)_
9. [ ] Cada precarga pasa por `src/proxy.ts`, que llama a `auth.getUser()` (red a Supabase Auth). Evaluar `auth.getClaims()` de `@supabase/ssr` (necesita claves de firma asimétricas en el proyecto). Toca autenticación: revisión aparte. **Por qué primero:** es el mayor ahorro de red por precarga que queda (cada precarga espera la red de Supabase Auth); toca autenticación, por eso pide revisión aparte. _(origen: Revisión del escritorio (07/12/2026))_
10. [x] ~~Borrar código sin uso: `respondLiveReplacement` (queda una sola definición, en `src/lib/staffing-actions.ts`; confirmar que ya no se llama), `positionRows`, `TeamReadyStrip` y `linkPerson` (verificados con grep el 08/12/2026). `positions-coverage.tsx` ya se borró. **Por qué primero:** limpieza chica y ya verificada (quedan cuatro de los cinco nombres; `positions-coverage.tsx` ya se borró). _(origen: Análisis después de publicar (07/12/2026))_~~ _(hecho 08/12/2026)_

## Revisión con celular (09/12/2026)

Hallazgos de la revisión final en el S23; detalle, pasos y capturas en el [informe](informes/revision-celular-2026-12-09/INFORME.md). Las decisiones pendientes del propietario están al final del informe.

- [x] ~~**Media** · Avisos › «Necesitan tu decisión»: reuniones pasadas o terminadas siguen pidiendo «Confirmar»; el código solo aparta las canceladas. Además, si falla la lectura del estado de las reuniones, la pantalla sigue como si no hubiera ninguna cancelada. [#387](https://github.com/damianjure/cronounidos/pull/387) lo arregló en Responder, no en Avisos (revisado el 14/12/2026).~~ Hecho el 14/12/2026. _(origen: verificación con celular 09/12/2026 y auditoría externa, F18)_
- [ ] **Pedido** · Revisión completa de la pantalla de armado del programa (`/cronograma/[id]`): cómo funciona hoy, cómo se arman bloques y subbloques, y los circulitos con dibujo de la línea del cronograma (a veces se superponen); flujo + textos + roles, hallazgos antes de tocar. Incluye «Subir» y «Bajar» de bloques y subbloques (pedido del 10/12/2026; confirmar que «subirlo, bajarlo» sean esos botones) _(origen: propietario, 09/12/2026, después de la pasada)_
- [ ] **Pedido** · Materiales, cambio más grande: poder agregar el enlace o la letra **desde el bloque en el programa** («Pasar material a Multimedia», sin salir de ahí), y desde «Material de Multimedia» un botón «Pedir algo a…» que abra un Pedido con la reunión y el bloque ya cargados. Hoy llegar al material son cuatro toques desde «Más» y Multimedia no puede enviar nada a otro equipo (los Pedidos son de texto, sin adjuntos). Los dos cambios chicos (pestaña «Material» también para Programa y Admin, y estado por reunión en la lista) ya están hechos (10/12/2026) _(origen: pregunta del propietario sobre el flujo de Materiales, 10/12/2026)_
- [x] ~~**Media** · Recursos › Canciones, lo que faltó del 8: un solo control de paginación (hoy conviven «Ver las N restantes» y «Página 1 · Siguiente») y un contador con el total real («50 de 120»; hoy cuenta solo la página)~~ (cerrado al 13/12/2026: un solo control de páginas y total real, [#374](https://github.com/damianjure/cronounidos/pull/374); ver F4.2) _(origen: auditoría del recorrido en celular, 10/12/2026)_
- [ ] **Baja** · Setlist: el buscador de «Agregar canción» es blanco y sin ejemplo y los demás campos son grises; «Escribí el título…» y las etiquetas en letra más chica; «Salir del repertorio» no dice qué hace _(origen: verificación con celular 09/12/2026)_
- [ ] **Media** · ~~`/mi-servicio` a 360 px corta «diciembre» a mitad de palabra (B1b); `/actualizar-clave` con objetivos táctiles de 22–24 px~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`); falta: escala de títulos del vivo (B1) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [ ] **Media** · ~~Sin red, confirmar una respuesta tira toda la pantalla a «No pudimos cargar esta página» y «Reintentar» recupera al tercer toque (B10)~~ (hecho 09/12/2026 en `fix/errores-celular-09-12`); falta: letra grande del sistema no agranda la página (B10, a verificar) _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_
- [ ] **Bajas** de todos los bloques: listadas por bloque en el informe _(origen: revisión con celular 09/12/2026, [informe](informes/revision-celular-2026-12-09/INFORME.md))_

## Reunión y editor

Fuentes: [auditoría de flujos](auditoria-flujos/README.md), [la reunión](auditoria-pantallas/07-reunion.md), [Puestos](auditoria-pantallas/08-puestos.md), [análisis posterior a la publicación](auditoria-pantallas/18-analisis-post-publicacion.md). El alcance aprobado de las subrutas está en `DESIGN.md › Alcance y excepciones del Estándar`.

- [x] ~~Editor de reunión a 1280 px: los enlaces de «Contenido por equipo» (`a.team-content-link`) miden 32 px de alto, debajo de los 44 px de la regla.~~ (cerrado al 13/12/2026: `.team-content-link` mide 44 px, [#389](https://github.com/damianjure/cronounidos/pull/389)) _(origen: medición con `scripts/auditar-diseno.mjs`, 08/12/2026; ya estaba antes de este cambio)_
- [x] ~~«Ver» y «Equipos» de una reunión abiertos desde Canciones y Mi servicio no llevan `?volver=`, así que «‹» vuelve a Cronograma (hallazgos 1.1 a 1.7 de `docs/auditoria-pantallas/07-reunion.md`). Origen: Revisión de flujo de la opción 3, 07/12/2026.~~ (cerrado al 13/12/2026: se conserva el origen, [#388](https://github.com/damianjure/cronounidos/pull/388); ver F4.4) _(origen: Análisis después de publicar (07/12/2026))_
- [ ] Programa: un integrante no ve los responsables de las actividades de otros (la base no se los muestra), así que su vista «General» tampoco los muestra. Decidir si es lo buscado. Origen: medición de la opción 3, 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] Al terminar el vivo en `/en-vivo/[id]` no hay un enlace directo a Cierre (hoy: Reunión › En vivo › «Ver cierre») _(no estaba en lo aprobado)_ _(origen: Después de la revisión de Cierre (07/12/2026))_
- [ ] `/personas` — Personas (ya tiene diseño propio, fue el modelo) _(origen: Revisión a ojo de las subrutas de la reunión)_
- [ ] Sin probar: gesto de Android en el Samsung, «Me encargo» y «Terminar», PDF y WhatsApp, En vivo y Cierre, asignar desde Puestos, «Ver las N» con más de 5. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [x] ~~El editor muestra en desarrollo un aviso de hidratación (`DndDescribedBy`, arrastrar actividades), visto el 04/12/2026.~~ (cerrado al 13/12/2026: identificador de arrastre estable, [#409](https://github.com/damianjure/cronounidos/pull/409)) _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Asignar desde Calendario › Personas lleva a otra pantalla, sin vuelta al mes. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Sin puestos requeridos, el resumen del mes puede decir a la vez «Sin puestos requeridos» y «Todo confirmado». _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Un mes sin reuniones no ofrece ninguna acción. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Textos sin decidir: «Usá la cobertura por equipo» (nombra una vista que no existe) y «Ver actividades» → «Ver». _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Medir con `scripts/medir-aire.mjs` (ahora con regla de sangría) el resto de las pantallas del Estándar: en 10/12/2026 marcaba 16 en vez de 12 bajo la cabecera en Calendario (`coverage-tabs` no está en la lista de pestañas del medidor) y Más. _(origen: Revisión de Cronograma (10/12/2026))_
- [ ] La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma». _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] Una reunión con puestos solo opcionales dice «Sin puestos» y debajo los lista. _(origen: La reunión y Puestos: cambios aprobados, construidos (04/12/2026))_
- [ ] **Advertir al publicar** — **Hacer después (29/11/2026).** describepublish sin campo; solo Reintentar carga _(h:139)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Cerrar «Agregar actividad» con la «X» usa un `confirm` nativo del navegador** — meeting-editor.tsx:274 _(h:776)_ _(origen: Hallazgos de la segunda pasada corta F10 (20/11/2026))_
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
- [ ] «Nueva reunión (`/cronograma/nueva`)»: Sin probar en pantalla: «Equipo» de «Nueva reunión de equipo» tras un error, con más de un equipo propio. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Textos propuestos en el informe (sin decidir). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Dos habituales idénticas guardadas a la vez, o antes del arreglo, siguen siendo posibles: la regla la controla la app, no la base (origen: arreglo del 05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Sin probar en pantalla: «Renombrar» y «Crear borradores» dentro de una plantilla con error (cubierto por pruebas de la acción). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [ ] «Ajustes de reuniones (`/cronograma/catalogos`)»: Sin probar: aplicar una plantilla sin actividades (el código vacía la reunión) y eliminar un tipo de actividad en uso. _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
- [x] ~~**Revisar la pantalla de bloques y subbloques del editor (`/cronograma/[id]`, pestaña Programa): subir y bajar.** Ver cómo se muestran los bloques y sus subbloques, cómo funcionan «Subir» y «Bajar» (orden, subbloques que se mueven con su bloque, límites arriba y abajo, mensaje al no poder), el aire y el tamaño de los botones a 360 px, y hacer la «Revisión de flujo» de `DESIGN.md` antes de cambiar código. Se pidió con las demás tareas de esta sesión; se supone que «subirlo, bajarlo» son esos botones: confirmar con el propietario si se refería a otra cosa. _(origen: pedido del propietario, 10/12/2026)_~~ (cerrado al 15/12/2026: incluido en «Revisión completa de la pantalla de armado del programa»)

## En vivo

- [ ] **E15 T9, límites conocidos** — Cuenta regresiva por sondeo y correo enmascarado en consola _(h:83)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **E15 T8, límites conocidos** — Control se pierde a los 30 s sin señal; autoconfirmación posible _(h:84)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **E15 T6/T7, límites conocidos** — Aplicar sube meetings.version; Jornada interrumpida sin cubrir _(h:86)_ _(origen: primera carga 12/11/2026, §2 Defectos y pulido ya identificados)_
- [ ] **Reemplazo en vivo** — Puestos y Confirmaciones sí; sin aviso en consola ni al original _(h:137)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_ **Avance 14/12/2026:** la consola En vivo ya muestra el estado del reemplazo; falta el aviso a quien fue reemplazado.

## Personas y equipos

- [ ] **Personas de la reunión: la **foto** de cada persona (la lectura `get_meeting_staffing` no la trae; hoy inicial** — team-faces.tsx:25-26 _(h:839)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Retirar la redirección de `/disponibilidad/equipo`** — sigue enlazado en availability-view.tsx:301 y actions.ts **Nota 29/11:** sin urgencia; solo limpieza de una dirección vieja. _(h:914)_ _(origen: Etapa 6.1 de la Crono reordenada: Formaciones y «Equipo listo» (27/11/2026))_
- [ ] **E16 · lo que queda anotado (13/11/2026, rama `claude/v2-e16-invitaciones-mixtas-acc5ed`)** — Carrera aceptar/cancelar cubierta; (c) granted_by y (e) subida directa siguen _(h:58)_ _(origen: primera carga 12/11/2026, §1 Próximo a terminar: dejar usable lo que ya está en producción)_
- [ ] **E17 T3** — Sin expiración (expires_at); unicidad de nombramiento _(h:115)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T7** — Marca para revisión solo como aviso, no en Puestos _(h:116)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T8** — Sigue Account deleted genérico; no hay mensaje al ingresar _(h:117)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T9–T10** — Notas previas, team_id por UPDATE y evento de confirmación siguen _(h:118)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **E17 T11** — Sin pantalla ni pruebas de ensayos privados o reuniones terminadas _(h:119)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Función principal** — Form conectado; sin persona activa; auto-asigna borradores _(h:138)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [x] ~~**QR para sumar en persona** — QR construido; sin aplicar _(h:402)_~~ (cerrado al 13/12/2026: migración aplicada: el 07/12/2026 la base real tenía las mismas 356 migraciones que el repositorio, STATUS.md; `20261216180000_qr_invitation`) _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] `/mi-area/equipo`, «Nombrar Responsable»: explicación larga a la vista y el botón queda pegado al selector. _(origen: Observaciones del propietario sobre las capturas (03/12/2026))_
- [ ] Ficha de persona › «Avanzado» (permisos finos): revisar los textos y si la sección queda muy larga. _(origen: Observaciones del propietario sobre las capturas (03/12/2026))_
- [ ] H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea). _(origen: Auditoría de flujos por rol (03/12/2026))_
- [x] ~~H6 (B): «hacelo desde Accesos» apunta a una sección que no existe.~~ (cerrado al 13/12/2026: el texto «desde Accesos» ya no está en `src/`) _(origen: Auditoría de flujos por rol (03/12/2026))_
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
- [x] ~~«Ficha de persona › Equipos»: «Solo participa» sigue dejando a alguien en la lista y sin acceso: decidir si se mantiene.~~ Decidido el 14/12/2026: se mantiene (DECISIONS.md). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_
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

- [ ] «Qué cambió» compara solo con la última corrección: si hubo dos antes de revisar, se ve la más reciente. _(origen: revisión de flujo de letras, 11/12/2026)_
- [ ] Confirmar una letra «en todas» no comprueba que la corrección sea la que se vio (igual que la confirmación por reunión). _(origen: rls-reviewer, 11/12/2026)_
- [ ] Descargar todas las letras de una reunión en un solo paso (hoy es una por canción). _(origen: revisión de flujo de letras, 11/12/2026)_
- [ ] Autor de las 326 canciones importadas con «Crédito pendiente»: completar desde `Creditos.csv` cuando se verifique. _(origen: importación del repertorio, 11/12/2026)_

- [ ] Pruebas que faltan del deshacer (sin bloqueantes en la revisión RLS): ensayo de equipo sin invitación, vivo iniciado, deshacer después de compartir, `anon` en las funciones de acordes, otra organización y borrado de reunión o canción con historial. Además, el historial de acordes no se poda (el de repertorio guarda 10): decidir si hace falta un tope. _(origen: revisión RLS del 10/12/2026)_
- [ ] **Revisión nativa de las cuatro migraciones `20270104090000` a `20270104120000`.** Ya están aplicadas al Supabase real (registradas `…090000`, `…100000`, `…110000` y `…120000`; verificado el 10/12/2026 en sólo lectura): solo falta la revisión. (pedir OK; corregir la versión de `apply_migration` a la del archivo) y revisión nativa. _(origen: registro y deshacer, 10/12/2026)_
- [ ] **Registro de lo que hoy no se cubre:** la eliminación de la canción y la nota de materiales de Multimedia (`add_material_note`). Decidir si entran. _(origen: registro y deshacer, 10/12/2026)_

- [ ] Contenido de un equipo con muchos momentos sigue largo: 40 momentos miden 4,2 pantallas cerrados (reunión de prueba del límite). Origen: prueba del 07/12/2026. _(origen: Análisis después de publicar (07/12/2026))_
- [ ] **Saltos de dirección al guardar** — canciones/actions.ts:22-57 y upload.ts **Nota 29/11:** sin urgencia; las rutas viejas ya redirigen a Recursos. _(h:930)_ _(origen: Etapa 7.1–7.3 de la Crono reordenada: Recursos, Música y Material (27/11/2026))_
- [ ] **Guardar una letra desde el panel de salida** — actions.ts:57 _(h:1010)_ _(origen: Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026))_
- [x] ~~**Canciones: sugerencias al escribir el título** — suggest_library_songs existe; íconos/BPM/letra no verificados _(h:344)_ _(origen: Pendientes nuevos del 14/11/2026)_~~ (cerrado al 15/12/2026: `suggest_library_songs` se usa en `songs-library.tsx`; los indicadores siguen en la línea de «Biblioteca de canciones»)
- [ ] **12. [ ] **Biblioteca de canciones** (pedido del propietario): sugerencias al escribir el título e indicadores** — Sugerencias hechas (`suggest_library_songs` en `songs-library.tsx`, 15/12/2026); quedan los indicadores (ícono, BPM, letra), sin comprobar _(h:370)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Ficha de canción en 3 tramos** — Ficha canción tramos 1 y 2 hechos, 3 fuera _(h:383)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [x] ~~**Canciones: letra, íconos y «Cargar letra»** — Cargar letra existe; ícono unificado hecho el 29/11/2026 (`SongProviderIcon`) _(h:514)_~~ (cerrado al 13/12/2026: «Cargar letra» e ícono unificado (`SongProviderIcon`) hechos) _(origen: Agrupación y navegación (16/11/2026))_
- [x] ~~**Canciones** — buscador sigue con botón _(h:859)_~~ (cerrado al 13/12/2026: el botón «Buscar» ya no se ve (`sr-only` en `songs-library.tsx`)) _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] Recordatorio de letras: decidir si se repite (hoy avisa una sola vez, a quien guardó el repertorio; migración `20261222100200`). _(origen: Estándar de pantalla · tanda 3 (02/12/2026))_

## Inicio y avisos

Fuente: [06-inicio-avisos.md](auditoria-pantallas/06-inicio-avisos.md) (los seis fallos de esa revisión ya están arreglados).

- [ ] Boceto y tabla de textos sin aprobar; repetidos y nombres (§2) sin tocar. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Inicio: «Próximas reuniones» sin ninguna igual se muestra y abre «No hay más reuniones próximas» (el informe proponía ocultarlo); a decidir. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Calendario: probar la suscripción con Google real y en iPhone; sumar el botón de Apple a «Ver en el calendario del teléfono»; la ruta de descarga `api/calendario/mis-asignaciones` quedó sin uso (¿se borra?). (04/12/2026) _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Título de la tarjeta destacada: mide 20 px (nivel de tarjeta) y §3 pedía 28; sin cambiar, a decidir. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] Sin probar: lo listado en §7 y un integrante sin ningún cargo. _(origen: Inicio y Avisos: lo que quedó de la revisión (04/12/2026))_
- [ ] **Canciones y Confirmaciones** — «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo _(h:791)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Tarjeta de Respuestas: la nota del encargado no dice quién la dejó** — Hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé _(h:544)_ _(origen: Recorrido por rol 18/11/2026)_
- [x] ~~**Inicio enlaza a las rutas viejas** — Inicio apunta a /respuestas; confirmaciones/page.tsx:102 redirige solo a quien no gestiona otros _(h:546)_ **Avance 30/11/2026:** Inicio ya enlaza a /respuestas; quedan enlaces a /confirmaciones desde otras pantallas y decidir si la ruta vieja se borra.~~ (cerrado al 13/12/2026: no quedan enlaces a `/confirmaciones` en `src/` y la ruta vieja ya no tiene carpeta y redirige en `next.config`) _(origen: Recorrido por rol 18/11/2026)_
- [ ] «Aún no lo sé» queda como pendiente en Inicio (es lo buscado, 13/12/2026); falta el contador en Entre equipos (estado de contenido por equipo y autor de la nota ya hechos, #306). _(h:792)_ _(origen: Verificación contra el código (20/11/2026))_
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
- [x] ~~**Historial** — Hecho el 30/11/2026: frases con autor (#288) y 4 pastillas (#289, migración `20261220090000` aplicada a producción). Hecho el 30/11/2026: el Admin ve la fila «Historial» en «Más»; Reportes, Diagnóstico e Iglesia quedan dentro de Administración y Accesos dentro de Personas (decisión del propietario). _(h:864)_~~ (cerrado al 13/12/2026: frases con autor y pastillas, [#288](https://github.com/damianjure/cronounidos/pull/288) y [#289](https://github.com/damianjure/cronounidos/pull/289); el propio ítem lo declara hecho) _(origen: UI en el celular: lo elegido el 24/11/2026)_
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
  - [x] ~~Rutas: `docs/auditoria-pantallas/17-rutas-candidatas-a-retirar.md` (4 páginas retirables: `participacion` y `participantes` (hechas 06/12/2026), `puestos` y `confirmaciones` tras migrar sus enlaces; antes, mover las acciones compartidas fuera de las carpetas de rutas).~~ (cerrado al 13/12/2026: las cuatro páginas ya no existen en `src/app`, [#317](https://github.com/damianjure/cronounidos/pull/317))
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
- [x] ~~**18 carpetas de `(interno)` sin `loading.tsx` propio** — Solo 3 loading.tsx en (interno) _(h:586)_ **Avance 30/11/2026:** 12 pantallas con esqueleto propio (#297); recuento del 05/12/2026: 14 `loading.tsx` en `(interno)`; `cronograma/[id]` queda sin él a propósito (lo prohíbe `editor-skeleton.test.ts`). _(origen: Auditoría de sensación nativa (18/11/2026))_~~ (cerrado al 15/12/2026: hay 31 `loading.tsx`; sin él quedan 5 carpetas (`administracion`, `canciones`, `en-vivo`, `feedback`, `material`), cubiertas por las tandas de esqueletos #471)
- [ ] **Limpieza sin UX** — ui/calendar.tsx sin importadores **Nota 29/11:** borrarlo implica sacar `tests/ui-bootstrap.test.ts` y la dependencia `react-day-picker` (package.json y lockfile). _(h:590)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Tercera pasada de lectura del informe (§9)** — Lectura pendiente sin entregable _(h:591)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **Contraste (axe, grave): 20 hallazgos `color-contrast`** — Hecho: botones deshabilitados y ocupados sin `opacity` (eran 3,1:1 y 3,6:1); todos los pares de tokens miden 4,5:1 o más. Falta repetir axe en el celular para ver si queda algo _(h:599)_ _(origen: Preparación de la pasada sin celular (18/11/2026))_
- [x] ~~**`viewport-fit=cover` (H3)** — Sin viewportFit; requiere iPhone **Nota 29/11:** no conviene sin un iPhone real. _(h:637)_ _(origen: Arreglos antes de seguir con el teléfono (18/11/2026))_~~ (cerrado al 15/12/2026: duplicado de H3 (línea de «Auditoría de sensación nativa»))
- [ ] **Sin red al enviar un formulario (media; F6-08)** — Sin mensaje de sin conexión en editor _(h:663)_ _(origen: Pasada F5+F6 (19/11/2026))_
- [ ] **Agenda pública `/` sin red sin aviso de copia (info; F7-19)** — Sin aviso de copia en agenda pública sin red _(h:681)_ _(origen: Pasada F7 (19/11/2026))_
- [ ] **Objetivos táctiles chicos (media; F9-11, S29/S32)** — En el código los 4 casos ya miden 44 px (el 21–25 px era el dibujo); medir con el inspector en el celular. `--touch-min` descartado: 178 repeticiones sin cambio visible _(h:692)_ _(origen: Pasada F8 y F9 (19/11/2026))_
- [ ] **Entrada de historial huérfana si el vivo se desmonta con la vista escenario abierta, y `popstate` que tarda má** — use-back-dismiss.ts retire() conserva timeout 500 ms _(h:769)_ _(origen: Hallazgos menores de la revisión de la ola 2 (19/11/2026))_
- [ ] **Móvil y editor** — 2 window.confirm (`person-create-panel.tsx:69`, `meeting-editor.tsx:274`; verificado 15/12/2026; el `viewportFit` está en H3) _(h:793)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **H1. El atrás y `beforeunload` no protegen el editor con cambios sin guardar** — use-editor-backup hecho; use-unsaved-changes sin popstate _(h:572)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **H9. El atrás del sistema no cierra `AlertDialog`, `BlockPicker`, `TeamRequestForm` ni la consola en vivo** — use-back-dismiss en varios; block-picker y team-request-form sin verificar _(h:580)_ **Avance 30/11/2026:** selector de actividad resuelto (#300); falta `TeamRequestForm` (su confirmación redirige; necesita e2e). _(origen: Auditoría de sensación nativa (18/11/2026))_
- [ ] **`:hover` sin guarda `@media (hover: hover)`** — Hay guardas hover; líneas citadas no verificadas _(h:587)_ _(origen: Auditoría de sensación nativa (18/11/2026))_
- [x] ~~**Atrás del sistema con un diálogo abierto (media; F3-10, F4-06, F4-11, S2/S18)** — use-back-dismiss cubre varios diálogos _(h:647)_ **Avance 30/11/2026:** selector de actividad resuelto (#300); falta `TeamRequestForm`. _(origen: Pasada F3+F4 (19/11/2026))_~~ (cerrado al 15/12/2026: duplicado de H9 (mismo avance, falta `TeamRequestForm`))
- [ ] **Atrás en la vista escenario del vivo (media; F7-12, S19)** — useBackDismiss(stage); sin prueba celular _(h:677)_ _(origen: Pasada F7 (19/11/2026))_
- [x] ~~**Vista escenario del vivo (baja; F9-12)** — useBackDismiss; sin prueba _(h:694)_ _(origen: Pasada F8 y F9 (19/11/2026))_~~ (cerrado al 15/12/2026: duplicado de «Atrás en la vista escenario del vivo»)
- [ ] **Auditoría de sensación nativa (H1 a H6) casi sin tocar** — faltan --touch-min enterKeyHint popstate loading.tsx manifest oscuro _(h:794)_ _(origen: Verificación contra el código (20/11/2026))_

## Pruebas y E2E

- [ ] **E17, carreras reales** — tests/concurrency solo cubre vivo/tarea/canje/oferta _(h:122)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Revertir `supabase/config.toml` al terminar la pasada** — config.toml:158,196,205,208 con comentarios PASADA **Nota 29/11:** la suite E2E local depende de esos límites altos; decidir si quedan fijos para tests antes de revertir. _(h:597)_ _(origen: Preparación de la pasada sin celular (18/11/2026))_
- [ ] **Dos pasos del fixture siguen «omitidos»** — Sin revisión del fixture _(h:600)_ _(origen: Preparación de la pasada sin celular (18/11/2026))_
- [ ] **Fixture: participante con cuenta en «Reunión cerrada hace 10 min»** — Sin cambio en fixture _(h:671)_ _(origen: Pasada F5+F6 (19/11/2026))_
- [ ] **E2E de la carga de Alabanza desde Música y de la oferta del borrador** — Se hará más adelante, dentro de un recorrido completo de la aplicación (decisión del 29/11/2026); no se hace como spec suelto. _(h:1003)_ _(origen: Pedido del propietario: «Alabanza» se arma desde Música y el programa solo la muestra (27/11/2026))_
- [ ] **Pruebas que faltan** — Carreras no cubiertas; recorrido en navegador pendiente _(h:140)_ _(origen: primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias)_
- [ ] **Tests débiles: `connectivity.test.ts` (solo regex del efecto `wasReachable`) y `confirmations-page.test.ts` (n** — confirmations-page.test.ts no verifica p_meeting _(h:771)_ **Avance 30/11/2026:** `confirmations-page.test.ts` fortalecido (#298); falta `connectivity.test.ts` (requiere refactor del latido). _(origen: Hallazgos menores de la revisión de la ola 2 (19/11/2026))_
- [ ] Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base. _(origen: Cobertura menor señalada por la revisión nativa (04/12/2026))_
- [ ] Probar `saveTeamMeetingBase` al editar con `id`. _(origen: Cobertura menor señalada por la revisión nativa (04/12/2026))_
- [ ] Prueba intermitente: `offline-theme.spec.ts` «system light» falló una vez en la suite completa (ya había datos sin conexión guardados) y pasó sola, 8 de 8 (05/12/2026). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Seguridad, datos y permisos

- [ ] Alta directa en `team_memberships` (sin la función): la parte de la persona **inactiva** quedó cerrada el 10/12/2026 (`20270106100000`, política con persona activa). Sigue abierto sumar por la tabla a alguien **con cuenta** sin darle acceso a «area_roles»: no se puede expresar en una política y deja a la persona con menos acceso, no más. _(origen: revisión RLS del 10/12/2026)_
- [ ] **«Manejar integrantes del equipo»: falta la pantalla del Integrante.** La base ya le deja sumar y quitar gente con esa facultad, pero `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`); quien tiene la facultad no tiene dónde usarla. _(origen: auditoría de permisos del 10/12/2026)_
- [ ] Multimedia: el Responsable lee archivos de la biblioteca de recursos solo en bloques de su equipo (el resto da 404). (Lo del nombre del predicador quedó resuelto con `20270105090000`.) _(origen: auditoría de permisos del 10/12/2026)_
- [ ] **Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14)** — Ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace **antes de sumar una segunda iglesia**; con una sola no protege a nadie _(h:168)_ _(origen: primera carga 12/11/2026, §4 Verificación que falta)_
- [ ] **`accessContext.membership` no filtra por organización (baja, aviso de la revisión)** — Sin acotar a ACCESS_REQUEST_ORG_SLUG _(h:640)_ _(origen: Arreglos antes de seguir con el teléfono (18/11/2026))_
- [ ] **Datos y permisos** — ownMembership sin org (baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, aplicada en producción) _(h:788)_ _(origen: Verificación contra el código (20/11/2026))_
- [ ] **Auditoría de E12 (12/11/2026, subagente de solo lectura): inconsistencias a resolver** — redeem_member_link sin distinct (20261120090000:60-70); carrera por correo sin test _(h:45)_ _(origen: primera carga 12/11/2026, §1 Próximo a terminar: dejar usable lo que ya está en producción)_
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida). _(origen: Cronograma y Calendario: revisión de flujo (04/12/2026))_

## Producción y cuenta real

- [ ] **Reestructurar la página de entrada** — Sin evidencia de cambio en / ni /ingresar _(h:563)_ _(origen: Pasada en el celular, versión eficiente (18/11/2026))_
- [ ] **Cuenta pendiente atrapada (media)** — Hecho: `/completar-perfil` ofrece «Cambiar la clave» a quien no está aprobado (misma acción que Mi cuenta). Falta verlo en el celular _(h:610)_ _(origen: Pasada F1 (18/11/2026))_
- [ ] **Detalles de formularios de clave (baja)** — Sin evidencia de cambio _(h:612)_ _(origen: Pasada F1 (18/11/2026))_
- [ ] **Correo de aprobación de cuenta** — **Hacer al final (decisión del 30/11/2026).** Antes hay que elegir el servicio de correo: hoy solo existe Brevo, usado para el feedback. Nunca enviar el correo del propietario a ningún servicio sin pedirlo. _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Confirmar correo no muestra el correo** — /auth/confirm _(h:887)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Aprobar una cuenta no envía correo** — sin proveedor _(h:888)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_

## Documentos y limpieza de código

- [ ] Revisar el estado en vivo real (reunión publicada y en curso) del seguimiento y del control: solo se vieron en borrador. Alineados el 10/12: cabecera del editor con punto, `back-link`, hueco bajo el título y «Programas paralelos».
- [x] ~~Decidir si el editor `/cronograma/[id]`, `/cronograma/[id]/en-vivo` y `/en-vivo/[id]` migran al Estándar o siguen con layout propio~~ (cerrado al 13/12/2026: decidido el 12/12: el editor y En vivo siguen con medidas propias (`DECISIONS.md` F2.1, [#391](https://github.com/damianjure/cronounidos/pull/391))) _(origen: migración de las 7 pantallas, 10/12/2026)_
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
- [ ] **R-14 · «Equipo del área» · sev. 1** — Parte (b) hecha («Todavía no hay personas en el equipo», `mi-area/equipo/page.tsx:775`). Parte (a) sigue: la línea 912 de `mi-area/equipo/page.tsx` dice «eso lo hace Admin» en vez de «Administración» (verificado 15/12/2026) _(h:304)_ _(origen: Defectos del recorrido en navegador (13/11/2026))_
- [ ] **R-16 · Mi equipo · sev. 1** — Hecho: el formulario avisa que la tarea va a quedar «Vencida» (`area-prep.ts:223`). Falta comprobar si «Vencida» se distingue de «Necesaria» (sin clase propia en `globals.css`) (verificado 05/12/2026) _(h:306)_ _(origen: Defectos del recorrido en navegador (13/11/2026))_
- [ ] **R-23 · Personas con aviso · sev. 1** — Solo comprobable con lector de pantalla o navegador: el nodo viene de `loading-region.tsx` y `page-skeleton.tsx` _(h:313)_ _(origen: Defectos del recorrido en navegador (13/11/2026))_
- [ ] **4. [ ] **Datos sin conexión y cierres de sesión** (E9, subido a seguridad): auditar qué guarda `src/lib/offlin** — Hecho al salir: `logout-cleanup.tsx` borra la base offline y se revocan las cookies. Falta comprobar cuenta suspendida o eliminada y cambio de usuario en un teléfono compartido (verificado 05/12/2026) _(h:355)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **5. [ ] **Pruebas RLS del directorio de personas**: para un Integrante, con «ver personas» encendido y apagado,** — Existe `tests/integration/collaborator-people-directory.test.ts` (cubre `person_contacts`). Falta confirmar `person_birthdays`, `person_notes` y «ver personas» encendido y apagado (verificado 05/12/2026) _(h:356)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [x] ~~**6. [ ] **Vivo robusto** (un solo paquete, E7)** — Texto vacío en el historial («un solo paquete, E7:» sin detalle): reescribir con su alcance o quitar (05/12/2026) _(h:357)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_~~ (cerrado al 15/12/2026: texto vacío, sin alcance que comprobar; quitado)
- [ ] **9. [ ] **Paralelo, plantilla y duplicar** (E4): avisar al crear programa paralelo, preguntar si copiar persona** — Existen «Agregar programa paralelo» y «Duplicar reunión»; no hay aviso al crear el programa paralelo, ni pregunta de copiar personas, ni pedido de fecha al duplicar (verificado 05/12/2026; el 14/12/2026 Duplicar ya pide fecha, falta la hora: ver F04) _(h:367)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **10. [ ] **Persona en uso** (M9): «Eliminar» da un error genérico; decir dónde se usa** — El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026) _(h:368)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Confirmaciones: tras «No disponible», enlazar el reemplazo** — No encontré el enlace de reemplazo en la tarjeta tras «No puedo»; el «Reemplazar» de `respuestas/confirm-tab.tsx` es otro flujo; sin confirmar _(h:375)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Renombrar «Programa» a «Coordinación»** — Parcial: solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`); `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026) _(h:393)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [x] ~~**Etapa 2: menciones de Feedback** — No encontré «Menciones» en `src`; sin verificar _(h:426)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_~~ (cerrado al 15/12/2026: «Menciones» existe en `notas/page.tsx` y `lib/feedback/model.ts`)
- [x] ~~**Etapa 3.1: borrar las rutas viejas** — Obsoleto probable: `puestos`, `participantes`, `equipos/[teamId]` y `confirmaciones` siguen existiendo y hoy son pantallas vigentes (ver «Revisión a ojo de las subrutas»). Confirmar con el propietario si se cierra este ítem _(h:433)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_~~ (cerrado al 15/12/2026: `puestos`, `participantes` y `confirmaciones` ya no existen en `src/app`)
- [ ] **Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros** — Sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`) _(h:434)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.2: «Te toca» vuelve a Respuestas** — Probablemente resuelto: `confirmaciones/actions.ts` maneja `volver=personas`, `aqui` y `respuestas`. Falta verlo en pantalla a 375 px, en oscuro y con letra grande _(h:435)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.5: dos avisos de la revisión** — Sigue: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026) _(h:437)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.6: dos avisos de la revisión** — Sigue: los tests cubren membresía pendiente; no vi el caso sin `approved_at` ni el de revisión viva contra publicada (verificado 05/12/2026) _(h:440)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Etapa 3.6 (sin equipo): aviso de la revisión** — Sigue: `participation_excluded` solo se define en `20261126110000`, sin migración posterior (verificado 05/12/2026) _(h:442)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [x] ~~**Etapa 3.4: borrar las rutas viejas** — Obsoleto probable: `resumen`, `participacion`, `observacion` y `feedback/admin` siguen existiendo y hoy son pantallas vigentes. Confirmar con el propietario si se cierra este ítem _(h:443)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_~~ (cerrado al 15/12/2026: `resumen` y `observacion` son subrutas vigentes de `cronograma/[id]`; ítem obsoleto)
- [ ] **Etapa 4.1: cuatro avisos de la revisión** — Sigue: `meeting-teams.test.ts` prueba «Invalid team» pero no hay caso de 201 UUID (verificado 05/12/2026) _(h:446)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Specs `tests/e2e-auth/demo/editor-desktop.spec.ts:184` omitido sin condición** — Sigue: el `test.skip` incondicional está ahora en la línea 198 (verificado 05/12/2026) _(h:448)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Historial y diagnóstico** — Sigue: «p95» y «ms» siguen en `administracion/diagnostico/page.tsx`; «Instalar app» ya depende de `beforeinstallprompt` (verificado 05/12/2026) _(h:451)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [x] ~~**Accesibilidad** — Sin verificar: no hallé un nombre accesible propio de la campana de avisos _(h:452)_~~ (cerrado al 13/12/2026: la campana tiene nombre accesible «Avisos» (`notice-bell.tsx`)) _(origen: Pendientes de la pasada en Android (14/11/2026))_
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
- [ ] **Relevamiento de UI** — Relevamiento UI capturas _(h:456)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **Limpieza de la pasada** — Limpieza de la pasada _(h:460)_ _(origen: Pendientes de la pasada en Android (14/11/2026))_
- [ ] **R12 (queda)** — R12 revisión migraciones _(h:484)_ _(origen: Revisión de código del 16/11/2026)_
- [ ] **No verificado en este recorrido** — Google, correo, pg_cron, PWA: requiere proveedor real o celular _(h:548)_ _(origen: Recorrido por rol 18/11/2026)_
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
- [ ] **Plantilla de invitación corregida en local (`invite.html`) y canje de la invitación (F1-01), después de pegarl** — Pegar en Supabase real _(h:733)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **TalkBack (S31) sobre el menú «⋯» vertical, `/inicio` y el editor** — TalkBack _(h:736)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Rotación con el sensor (la primera pasada solo forzó `user_rotation`); atrás real con las apps de Spotify y Yo** — Celular _(h:737)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio** — iPhone real _(h:738)_ _(origen: Segunda pasada corta en el celular (19/11/2026))_
- [ ] **Sospecha sin reproducir** — falta DOM real en celular _(h:772)_ _(origen: Hallazgos menores de la revisión de la ola 2 (19/11/2026))_
- [ ] **Letra grande aún sin probar en el celular** — sin evidencia _(h:779)_ _(origen: Hallazgos de la segunda pasada corta F10 (20/11/2026))_
- [ ] **En vivo, Fase 4 (lo usa el domingo)** — requiere dispositivo _(h:832)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Acordeón del bloque abierto frente al arrastre de filas (parte 1, pantalla 5): comprobar que reordenar siga si** — comprobar en pantalla _(h:835)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Probar en el teléfono: Atrás de Android con una hoja de Mi cuenta abierta (el `<dialog>` nativo lo cierra en C** — requiere teléfono _(h:850)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
- [ ] **Correr los **E2E** `tests/e2e-auth/home.spec.ts` y `tests/e2e-basepath/prefix.spec.ts` (ahora confirman en el** — `home.spec.ts` pasa (14/12/2026); falta `prefix.spec.ts` _(h:868)_ _(origen: UI en el celular: lo elegido el 24/11/2026)_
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
- [ ] Revisión nativa del trabajo del 03/12: hecha el 04/12 solo para `cb47308`, `dd2db65` y `b66ba15` (aprobados). El resto de los commits sigue sin revisión. _(origen: Sin verificar (03/12/2026))_
- [ ] Ajustes de reuniones: la hoja de «Guardar como plantilla» desde el editor se probó por E2E, y Contenidos solo como Admin. _(origen: Sin verificar (03/12/2026))_
- [ ] «Mi área (`/mi-area`)»: Mi área en celular real (necesita el Samsung del propietario). _(origen: Prueba de funcionamiento por rol en pantallas ya reestructuradas (04/12/2026))_

## Notas vigentes

- **«Letras» (29/11/2026):** al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso); migración `20261217110000_roles_code_letras.sql`, aplicada a producción.
- **Producción (29/11/2026):** `supabase migration list --remote` mostraba todas las migraciones locales aplicadas hasta `20261220090000`. Lo que sigue pendiente de esas migraciones es su revisión nativa de permisos y verlas en pantalla real. Falta además la revisión nativa independiente de la migración de dirección de la iglesia (`20261219090000_church_address.sql`).
- **Turnos (29/11/2026):** no se hace «turnos de equipo»: se extiende lo existente (calendario con nombres desde `team_offered_days` y, en Puestos, «· ofreció este día» en el selector de «Persona del equipo», #283). Respaldo de la rama vieja: `~/Documents/ChatGPT/respaldos/team-shift-plan-2026-11-29.bundle`.
- **Nuevos pendientes:** se agregan en el tema que corresponda, con su origen y fecha entre paréntesis; lo terminado se mueve a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

## Pasada por el cronograma (12/12/2026, 360 px)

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
