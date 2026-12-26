# Arreglos antes de la prueba con tres personas (26/12/2026)

Objetivo: cerrar los 23 pendientes que un Integrante, un Responsable y alguien de Coordinación se van a cruzar. Rama `fix/antes-de-testers`; una sola tanda y un solo PR; lo que toca la base va aparte. Tests: `npx vitest run <archivos>`; E2E: `npm run test:e2e:auth:local -- <specs>`.

## Specs

Grupo A: no cambia textos ni aspecto. Grupo B: cambia algo a la vista, necesita antes y después aprobado por el propietario. Grupo C: toca la base, tanda aparte y con OK para aplicarla. Cada spec cita el pendiente tal como está en `docs/PENDIENTES.md`.

- **S1** (A): Baja · Hojas de persona, integrante, reunión y canción: si el guardado falla, lo escrito deja de contar como sin guardar hasta volver a escribir, y cerrar no pregunta (`use-dirty-forms.ts`). Visto al leer el código; falta provocarlo en la app. (carteles y textos, 25/12/2026)
- **S2** (A): «Ajustes de reuniones (`/cronograma/catalogos`)»: los campos propios de una actividad, en el editor: revisar si un campo escrito y no agregado también se pierde (origen: arreglo del 04/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- **S3** (A): Mi cuenta › Mis datos: cerrar con «Atrás» no pregunta y al reabrir sigue lo escrito sin guardar; al irse aparece el «¿Deseas abandonar el sitio?» de Chrome sin ningún cambio a la vista.
- **S4** (A): Editor: después de descartar el cambio de nombre de una actividad sigue el cartel «No se guardó · Poné un nombre · Reintentar».
- **S5** (A): «Atrás» del teléfono sale de la pantalla en vez de cerrar el panel abierto en Reuniones › Filtros (`cronograma/page.tsx:242`) y en los botones de duración del editor (`sortable-block.tsx`). Repetido 2 veces en cada uno.
- **S6** (A): H9: el atrás del sistema ya cierra el selector de actividad (#300), `BlockPicker`, la consola en vivo, `live-dialog` y los diálogos de confirmación (`useBackDismiss`); falta `TeamRequestForm` (su confirmación redirige; necesita e2e). (h:580) (Auditoría de sensación nativa, 18/11/2026)
- **S7** (B): `/unirse` sin sesión: un enlace ya usado o inexistente dice «Te invitaron a unirte a un equipo» y recién avisa que no sirve después de crear la cuenta (`src/app/unirse/page.tsx:48`; `peek_member_link` pide sesión).
- **S8** (B): Baja · Quien entra por el enlace de un equipo lee «Admin, que revisa tu cuenta» y entra directo (`profile-form.tsx:125` y `:224`). Visto una vez.
- **S9** (B): Los diálogos «¿Confirmás que vas?» y «¿Confirmás que no podés?» no nombran reunión, fecha ni puesto.
- **S10** (B): Bandeja › tarjeta de invitación: no muestra la hora de la reunión porque la tarjeta no recibe ese dato; sumarlo a la lectura. (rediseño de cinco pantallas, 22/12/2026)
- **S11** (B): Responder desde la reunión no muestra «Respuesta guardada»: la tarjeta «Te toca» desaparece (modal del 04/12/2026). (Prueba de funcionamiento por rol en pantallas ya reestructuradas, 04/12/2026)
- **S12** (A): «Cambiar respuesta» abre la Bandeja arriba, con otra reunión a la vista; la buscada queda unos 1300 px abajo.
- **S13** (C): Baja · Quien dijo «Puedo» para el día y después «No puedo» a un puesto queda confirmado solo si lo vuelven a asignar en ese equipo: la base mira solo la respuesta del día (`confirm_if_available`). (leído en el código, arreglos antes de testers, 23/12/2026)
- **S14** (A/B): Buscador de personas de la actividad: ofrece cuentas suspendidas y eliminadas, y deja asignarlas (`src/lib/editor/server.ts:149` solo mira `people.active`). Además, dos personas con el mismo nombre se ven idénticas; también en «Nombrar Responsable».
- **S15** (B): Asignar a alguien sin cuenta promete «se le avisa al asignar» (`positions-assign.tsx`).
- **S16** (B): «Preguntar quién puede» manda a «Responder por otras personas», que no existe si no hay asignaciones (`team-availability.tsx`).
- **S17** (B): Un pedido recibido no dice quién lo manda.
- **S18** (B): Los pedidos se leen en primera persona («Pedí 1 puesto…») también para quien los resuelve. Pasa también en la app publicada. (jueces de la copia «Simplificar por rol», 20/12/2026)
- **S19** (A): Una reunión publicada se abre en edición para quien no puede publicar y le dice «No tenés permiso para publicar»: abrirla en «Ver» con un botón «Editar» (`src/lib/meeting-nav.ts`). (recorrido de la copia «Simplificar por rol», 20/12/2026)
- **S20** (A): «Mi área (`/mi-area`)»: Media: el Colaborador de Programa no puede proponer tareas a otros equipos (segunda pasada de Mi área, 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026)
- **S21** (B): Baja · «Nueva nota»: el texto queda debajo de todos los equipos y personas para mencionar (unos 2600 px).
- **S22** (A): Acordes: las secciones escritas como «# Verso 1» salen con el «#» a la vista y sin separar (`src/lib/chords.ts:184` y `:258`): el formulario manda saltos `\r\n` y la expresión no los reconoce. Comprobado también con `node`.
- **S23** (B): Baja · Textos: «Mensaje agregada al final», «Sin confirmados 0 de 2 confirmados», «Asignarla igual» para un varón, «No es un borrador de Alabanza…» fuera de Alabanza y «Los campos marcados con * son obligatorios» en tarjetas sin campos. Al cancelar una reunión llegan dos avisos iguales por persona.

## Tasks

- [x] T1 · S1, S3, S5, S6 · delegado (en paralelo): hojas, «Atrás» y cambios sin guardar · 846a6f1
- [x] T2 · S2, S4, S19 · delegado (en paralelo): editor y acceso a una reunión publicada · fcb8ebe
- [x] T3 · S12, S20, S22 · delegado (en paralelo): Bandeja, Mi área y acordes · c98de58, d44df99
- [x] T4 · S7–S11, S14 (homónimos), S15–S18, S21, S23 · en línea: antes y después para aprobar
- [x] T5a · S9, S10, S11 · delegado (en paralelo): responder · ff36838
- [x] T5b · S8, S14 (homónimos), S15, S16, S17, S18, S21, S23 (textos) · delegado (en paralelo) · 30b337d, 6e92f5e, d44df99
- [x] T6 · S7, S13, S14 (cuentas suspendidas y eliminadas) y los avisos dobles de S23: tocan la base, tanda aparte
- [x] T7 · recorrido en la app local por rol, a 360 px

## Log

- L1 (26/12/2026), pedido del propietario: «Los veintitrés arreglos, decímelos cuáles son.» y, con la lista a la vista y la pregunta «¿Empiezo con los 23 en ese orden?»: «Sí, empezá». Acordado en ese mensaje: primero lo que no cambia lo que se ve; antes y después para textos y pantallas; lo que toca la base, aparte.
- L2: S20 cita una decisión vigente (`docs/DECISIONS.md`, «Slice 11»): proponen el Responsable o Colabora de Programa. La base ya lo permite; falta la pantalla.
- L3 (26/12/2026): antes y después de S7–S11, S14 (homónimos), S15–S18, S21 y S23 enviado al propietario en dos imágenes; espera respuesta.
- L4 (26/12/2026): S14, cuentas suspendidas y eliminadas: quien no es Admin no puede leer ese dato (`memberships`, `account_status_events`), así que pide una función en la base. Pasa a T6.
- L5 (26/12/2026): el freno `fail-stop` detuvo T2 porque contó juntas las pruebas en rojo esperado de T1 y T2 (00:35:47 y 00:35:55). No fue una falla repetida; T2 se retomó.
- L6 (26/12/2026), propietario, sobre las dos imágenes: «Sí, aprobados los cambios de las imágenes». Textos exactos aprobados:
  - S7: «Unirme a un equipo» / «Este enlace ya se usó. Pedí uno nuevo a quien te invitó.» / «Ver agenda pública» (va en T6).
  - S8: con enlace, «Podés cambiarlos después.» y «Sin marcar, la ve solo Admin; marcada, toda la organización.».
  - S9: bajo «¿Confirmás que vas?», «Culto dominical» y «Dom 3/1 · 10:00 · Cámara».
  - S10: «3/1 · 10:00 · Cámara · Multimedia».
  - S11: «Avisaste que no podés» con «Cambiar respuesta», la línea que ya usa Inicio.
  - S14: «Juan Pérez · Alabanza», solo si el nombre se repite.
  - S15: «La reunión está publicada: al asignar se avisa a quien tiene cuenta.» y, en la fila, «Cámara · Sin cuenta: avisale vos».
  - S16: «Sin cuenta, cargá vos sus días:» y una fila por persona que abre sus días.
  - S17 y S18: «De Ana López para Multimedia · Culto dominical» y «Hay 1 puesto nuevo de Cámara en Multimedia. Falta elegir quién.». Lo ya enviado conserva su texto.
  - S21: orden Nota, Para, Reunión (opcional), «Mencionar a (opcional)» plegado.
  - S23: «Se agregó «Mensaje» al final.»; «Nadie confirmó» con «0 de 2»; «Motivo para asignar igual»; «Podés asignar igual, con un motivo.»; «Se abre en el editor.»; sin la línea de obligatorios donde no hay campos obligatorios; un solo aviso al cancelar (T6).
- L7 (26/12/2026): T1 y T3 entregados, sin recorrido en la app. Se suma, por el mismo defecto de S3, la pregunta al cerrar las otras hojas de Mi cuenta.
- L8 (26/12/2026), propietario: «Sí, seguí» (terminar S9 y correcciones, detalles del lector de pantalla, pruebas y commit, recorrido por rol con capturas).
- L9 (26/12/2026), recorrido a 360 px en la app local: aparecieron tres fallas que las pruebas no mostraban y se arreglaron: S12 seguía abriendo la Bandeja arriba porque la pantalla de carga hace perder el ancla (d44df99); la lista de S16 salía aplastada dentro de la fila del recordatorio (d44df99); en S6, pedir equipos desde Mi cuenta dejaba la pantalla sin responder, también en la versión publicada (eb29340).
- L10 (26/12/2026): revisión independiente de permisos de T6: sin filtraciones. Un caso medio (cambio de fecha ida y vuelta después de un «No puedo») y dos bajos vuelven a T6 para corregirse.
- L11 (26/12/2026): la segunda revisión de permisos encontró que un «No puedo» no contaba si a la persona la había puesto otro equipo, y que las excepciones agregadas para reemplazos y ensayos podían tapar un «No puedo» real. El propietario respondió «Sí, seguí»: cuenta en los dos casos y se sacaron las excepciones (ed82ed5). Prueba en rojo primero; 221 pruebas relacionadas en verde.
- L12 (26/12/2026): S7, S13, S14, S15 y S23 comparados antes y después en la app y la base locales.
