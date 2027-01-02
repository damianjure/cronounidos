# Pendientes — Crono US

Lista única de lo que falta construir, decidir o comprobar, **ordenada por lo que hace falta para cerrar cada ítem**: primero lo que sigue, después lo que espera una decisión tuya, lo que se arregla en código (por área), lo que solo se comprueba con celular o cuenta real, y las pruebas. Lo ya hecho está en [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md). El estado de lo construido está en [STATUS.md](STATUS.md).

**Resumen (01/01/2027):** 237 abiertos: 9 en «Ahora», 7 por decidir, 143 de código, 54 para probar en celular o con cuenta real, 22 de pruebas y deuda técnica y 2 fuera de alcance por ahora (tercera etapa). El 30/12/2026 se cotejaron con el código publicado los 160 de código: cuatro ya estaban hechos y siete se sacaron por decisión del propietario; todos están en el historial, y el resto se ordenó en tandas. Cómo se fue depurando la lista: [PENDIENTES-HISTORIAL](PENDIENTES-HISTORIAL.md#movido-el-29122026-desde-pendientesmd-orden-de-la-lista).

**Cómo agregar uno:** buscá antes con `grep -n` por palabras clave (si ya está, sumá el dato al ítem existente); ponelo en el grupo que corresponda (los de código, en la tanda que toque la misma pantalla y con el número siguiente); una línea por ítem, prioridad solo si es «Alta» o «Baja» (sin prefijo = media) y el origen con fecha al final entre paréntesis. Al terminarlo, tachalo con la fecha y movelo a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).

## Ahora

- [ ] Correos corregidos (las cuatro plantillas ya las cargó el propietario en Supabase el 31/12/2026): ver en Gmail, claro y oscuro, un correo de la app y uno de cuenta. Mirar ahí cuánto dura el enlace por correo («Email OTP Expiration»): el de contraseña dice 1 hora. (repaso de mensajes, 31/12/2026)
- [ ] Presentación `/conoce` e invitación nueva (publicadas, con la plantilla del correo ya cargada en Supabase, 31/12/2026): borrar `HELP_GUIDE_URL` de Vercel (ya no se usa) y mirar en un celular real la tarjetita de WhatsApp y el botón «Compartir». (propietario, 31/12/2026)
- [ ] Presentación `/conoce` en la computadora: que la primera pantalla pregunte «¿Dónde la vas a usar?», con «En el celular» y «En la computadora», y que la segunda opción muestre capturas anchas con sus textos. En un celular no pregunta. El diseño nuevo de computadora ya está (31/12/2026): se puede empezar, primero con boceto. (propietario, 31/12/2026)
- [ ] Reunión de prueba para los testers (domingo 10/1/2027, 10:00, publicada en la app real; movida el 30/12/2026 desde el 3/1). Falta asignarle un puesto a cada uno, porque un integrante sin puesto no la ve. Al terminar, cancelarla y decidir si se borran los ejemplos que se cargaron: siete funciones de equipo, dos canciones, un mensaje y un anuncio. (testers, 27/12/2026)
- [ ] Marca propia: el logo ya está en la app (30/12/2026). Falta buscar marcas parecidas (en Argentina, en el INPI) antes de imprimir o pagar algo, y decidir si se registra. (opción 9 del lienzo de mejoras visuales, 07/12/2026; logo, 30/12/2026)
- [ ] Logo en las cuentas de afuera: cambiar a mano la foto del WhatsApp de soporte y la del ingreso con Google. Hecho el 30/12/2026: las fotos de `avisos@` y `cuenta@unidos.digital`, vistas en Gmail en la computadora. Decidir además el «Logo» del PDF del programa: dice «Logo de la organización» y muestra el ícono de la app. (revisión de íconos pedida por el propietario, 30/12/2026)
- [ ] Velocidad: medir en el celular, con sesión, la entrada a Inicio después de publicar la comprobación de sesión en paralelo. Antes de ese cambio: 2,1 a 2,5 s tras unos 5 minutos sin uso. Desde el 30/12/2026 Supabase tampoco se duerme: la medida incluye las dos mejoras. (velocidad, 27/12/2026)
- [ ] Etapa 7 de [PLAN-UX-POR-ROL](PLAN-UX-POR-ROL.md): un Integrante, un Responsable y alguien de Coordinación, en sus celulares. Guía: [GUIA-TESTERS](GUIA-TESTERS.md). (UX por rol, 13/12/2026)
- [ ] Seguir con lo que encontró la pasada en el celular: los cinco puntos de prioridad alta están hechos (25/12/2026) y quedan los de prioridad media y baja, repartidos en las tandas (C15 a C22). Falta ver los cinco en un teléfono real, sobre todo el teclado. Resultado: [PLAN-PASADA-CELULAR-25-12](archivo/PLAN-PASADA-CELULAR-25-12.md#7-resultado). (pasada en el celular, 25/12/2026)

## Por decidir (tuyo)

Las de código están agrupadas por la tanda que frenan: conviene responderlas justo antes de empezarla.

### De producto

- [ ] Repositorio público o privado: se pasó a privado el 23/10/2026 y hoy está público. Si queda público, conviene activar en GitHub los avisos de dependencias vulnerables, el informe privado de fallas de seguridad y la protección de `main`. (orden del repositorio, 31/12/2026)
- [ ] Baja · Setlist: mostrar el equipo del día propuesto también a los integrantes comunes de Música. Hoy no leen los puestos: requiere una migración de lectura. Decidido el 24/12/2026: esperar qué dicen los testers. (menos toques, tanda 3, 24/12/2026)
- [ ] Portada de `unidos.digital` para Media US: una página del equipo con el acceso a Crono US, otras aplicaciones, Canva y Notion. Hoy la portada lleva a la app. Decidir quién la ve (abierta o con ingreso) y si va en un proyecto aparte. Direcciones: [DOMINIO-UNIDOS-DIGITAL](DOMINIO-UNIDOS-DIGITAL.md). (idea del propietario, 30/12/2026) **30/12/2026:** queda para más adelante; la portada sigue llevando a la app.
- [ ] Páginas públicas para Google (presentación, privacidad y condiciones): el borrador está en [PAGINAS-PUBLICAS-GOOGLE](producto/PAGINAS-PUBLICAS-GOOGLE-2026-12-30.md). Falta decidir el nombre legal y el domicilio del responsable, la regla para menores de 18 y el borrado completo a pedido. Sin ellas Google no muestra a todos el nombre ni el logo; no frena a los testers. (panel de Google, 30/12/2026)

Los 45 puntos anteriores se revisaron y respondieron el 23/12/2026 ([DECISIONS](DECISIONS.md), «Decisiones pendientes», tandas 1 a 6).

### Antes de la tanda 1 (Inicio)

- [ ] **C31 · Falta** · Baja · Al confirmar en Inicio no hay un «Listo, confirmaste»; aparece otra tarjeta igual. Es lo decidido el 14/12/2026: ver qué dicen los testers. (recorrido final por rol, 23/12/2026)
- [ ] **C107 · Medir antes** · Baja · Con lo que digan los testers, ver si confunde que Inicio muestre por separado la tarjeta del equipo y la lista «Falta» a quien ve las dos. (decisión del propietario, 23/12/2026)

### Sin apuro

- [ ] **C106 · Falta** · Baja · Avisos por WhatsApp, optativos por persona: elegir el proveedor cuando se encaren; ver antes si alcanza con Brevo ([PLAN-AVISOS](PLAN-AVISOS.md)). (Plan de avisos, 21/12/2026) **30/12/2026:** el propietario quiere mirar otros proveedores además de Brevo, en una investigación aparte, otro día. Precios de ese día en [PLAN-AVISOS](PLAN-AVISOS.md).

## Por construir o arreglar (código)

Cotejado con el código publicado el 30/12/2026 y ordenado en tandas: cada una toca las mismas pantallas o la misma parte de la base, para pasar una sola vez por cada lugar. El orden es una propuesta. El cotejo fue de lectura, sin recorrer la app: antes de construir, reproducir el caso.

- **Falta:** no está en el código. **A medias:** una parte ya está; el cotejo dice qué queda. **Medir antes:** no se puede saber leyendo; reproducirlo o medirlo primero.
- **Base:** necesita una migración. Dentro de una tanda van aparte de los cambios de pantalla, y las que cambian permisos pasan por `rls-reviewer`.
- El número (C1 a C165) es fijo, aunque el punto cambie de lugar. Los nuevos siguen desde C166.

| Tanda | Puntos | Con base |
| --- | --- | --- |
| Tanda 1 · Inicio: que diga lo que pasa | 11 | 1 |
| Tanda 2 · Editor y publicar | 16 | 1 |
| Tanda 3 · Volver y hojas | 9 | 0 |
| Tanda 4 · Avisar cómo salió | 9 | 0 |
| Tanda 5 · Personas de la reunión y disponibilidad | 16 | 6 |
| Tanda 6 · Bandeja y avisos | 10 | 7 |
| Tanda 7 · En vivo | 7 | 2 |
| Tanda 8 · Equipos, personas y permisos | 14 | 13 |
| Tanda 9 · Privacidad: predicador oculto y reuniones privadas | 7 | 7 |
| Tanda 10 · Música y Setlist | 7 | 4 |
| Tanda 11 · Reuniones, calendario y escritorio | 5 | 0 |
| Tanda 12 · Correo, cuenta y detalles sueltos | 15 | 0 |
| Pedidos grandes: primero el diseño | 6 | 1 |

### Tanda 1 · Inicio: que diga lo que pasa

Es lo primero que ven los testers. Inicio ya separa «Sin nadie» de «Sin responder» (31/12/2026); Equipo todavía cuenta distinto (C18). Toca: `home-view.ts`, `home-team.ts`, `home-next.ts`, `src/components/inicio/`.

- [ ] **C23 · Falta** · Baja · Quien no tiene equipo lee «Estás al día» en Inicio, sin decir qué falta. (prueba completa por rol, 24/12/2026) **Se cruza con** C68.
- [ ] **C49 · Falta** · «En vivo» abre pantallas distintas según de dónde se toque: la barra y el aviso abren la consola para todos; Inicio manda a quien no edita a la vista de seguimiento (`nav.ts`, `inicio/meeting-cards.tsx`). (auditoría general, 22/12/2026) **Se cruza con** C14, C52.
- [ ] **C52 · Falta** · En vivo: una jornada interrumpida no se muestra como tal en Inicio. (E15 T6/T7, primera carga 12/11/2026) **Cotejo 30/12/2026:** En vivo y Escenario ya lo dicen; falta Inicio (`home-next.ts`).
- [ ] **C100 · A medias** · Inicio del Responsable no dice que un cambio espera aprobación; solo está en Avisos. (repaso en celular, 14/12/2026) _(«alguien se bajó» ya se muestra con nombre y puesto en la tarjeta del equipo, 15/12/2026; aire medido a 360 px, en regla)_ **Cotejo 30/12/2026:** El cambio ya suma en «esperan tu respuesta», sin decir que es un cambio. **Se cruza con** C1, C124.
- [ ] **C6 · Falta** · «¿Qué dejás?» muestra dos renglones casi iguales («Operador FOH · Sonido» y «… · Prueba de sonido»): agregar la hora o el nombre de la actividad al puesto general. (prueba en celular de la copia «Simplificar por rol», 21/12/2026) **Se cruza con** C37.
- [ ] **C125 · Falta** · El total junto al título de sección se escribe de dos maneras: «Para hacer · 4» (Inicio de Admin) y una pastilla con el número (Inicio de Integrante y Responsable). (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] **C155 · Falta** · Baja · Inicio, aviso de correo frenado: «Ver diagnóstico» es un enlace dentro del texto, de menos de 44 px de alto; pasarlo a fila entera o botón, como pide el estándar para Inicio. (captura a 360 px, 22/12/2026)
- [ ] **C149 · Falta** · Baja · «Te toca»: mientras guarda, «Guardando…» no entra en el botón y el indicador se ve cortado. (recorrido antes de los testers, 26/12/2026)
- [ ] **C101 · Falta · base (quizás)** · Revisar: el Pastor a cargo de partes del programa no las ve en Inicio ni en «Mis reuniones». (repaso en celular, 14/12/2026) **Se cruza con** C41.
- [ ] **C41 · Falta** · «Mis reuniones» de Admin no incluye una reunión de equipo donde su equipo es solo invitado (salvo que tenga puesto). Origen: revisión de datos de `dbf0afe`. (Cronograma y Calendario: revisión de flujo, 04/12/2026) **Se cruza con** C101.
- [ ] **C103 · Falta · base** · Tanda 5: «Terminar después» usa la misma marca que «Ocultar» de «Primeros pasos»: a Coordinación también le oculta ese pliegue. (construcción de la tanda 5, 13/12/2026) **Cotejo 30/12/2026:** Las dos acciones llaman a `dismissFirstSteps`.

### Tanda 2 · Editor y publicar

Un solo pase por el editor. Al publicar y al compartir el setlist hace falta lo mismo, decir a quién le llega: hacerlo una vez y usarlo en los dos lados (C2 y C5). C32 y C34 son el mismo guardado automático. Toca: `src/components/editor/`, `publish-preview.ts`, `use-editor-persistence.ts`.

- [ ] **C2 · A medias · base** · «Se avisará a N personas» al publicar no dice a quiénes. Desde el 21/12/2026 nombra también a los Responsables de equipo y, al terminar, dice a cuántos se avisó; falta la lista de nombres. (recorrido de la copia «Simplificar por rol», 20/12/2026) **Se cruza con** C5.
- [ ] **C5 · A medias · base (quizás)** · Compartir el setlist no dice qué equipos ni cuántas personas reciben el aviso. (recorrido de la copia «Simplificar por rol», 20/12/2026) **Cotejo 30/12/2026:** Hoy dice «Multimedia y el resto de la reunión». **Se cruza con** C2, C87.
- [ ] **C4 · A medias** · Publicar un borrador que cambió después de enviarse a revisión: el motivo queda abajo de todo y «Reintentar» no sirve; avisarlo antes y ofrecer devolverlo. (recorrido de la copia «Simplificar por rol», 20/12/2026) **Cotejo 30/12/2026:** Ya hay nota de «se editó después» y error claro; falta avisarlo antes de tocar «Publicar».
- [ ] **C35 · Falta** · Después de publicar se ofrece «Ver publicado» y «Compartir», no las respuestas (`published-next.tsx`): sumar «Ver quién confirmó» hacia Personas. (auditoría general, 22/12/2026)
- [ ] **C37 · Falta** · El aviso de faltantes del editor puede repetir el nombre («PRUEBA Operador y PRUEBA Operador») y no se distingue cuál es cuál; mostrar también el equipo. (prueba en producción, 12/12/2026) **Se cruza con** C6.
- [ ] **C34 · Falta** · Editor: el autoguardado deshabilita los campos mientras guarda (`meeting-editor.tsx`, `fieldset disabled={busy}`); quien retoma la escritura justo ahí pierde el foco. Sin probar en navegador. (auditoría general, 22/12/2026) Medido el 25/12/2026: a los 4 s bloquea 29 controles y un toque en ese momento se ignora sin aviso; no se pierde nada ya cargado. **Se cruza con** C32, C33.
- [ ] **C32 · Medir antes** · Ensayo en celular: después de «Agregar actividad» el guardado automático podría quedar frenado. Sin confirmar en la app. (división de archivos grandes, 24/12/2026) **Se cruza con** C34.
- [ ] **C150 · Falta** · Baja · El aviso «Poné un nombre.» sigue a la vista después de volver a escribirlo, hasta el próximo guardado. (recorrido antes de los testers, 26/12/2026) **Se cruza con** C135.
- [ ] **C15 · Falta** · Baja · Ensayo › «Equipos invitados» ofrece el equipo propio y responde «No se pudo completar la acción.» Visto una vez. (pasada en el celular, 25/12/2026) **Cotejo 30/12/2026:** El selector descarta a los ya invitados, pero no al equipo dueño del ensayo (`ensayo-invitations.tsx`).
- [ ] **C122 · Falta** · Hoja de actividad › Personas: «Pedir puestos» mide 44 px pero se ve como texto común; no parece un enlace. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] **C123 · Falta** · Nueva reunión: la flecha de la fila de una reunión habitual es mucho más chica que las demás flechas de fila. (segunda tanda de las reglas únicas, 22/12/2026)
- [ ] **C3 · Medir antes** · Para quien no publica, la primera pantalla del editor no muestra actividades. (pasada por el cronograma, 12/12/2026) **Se cruza con** C43.
- [ ] **C16 · Medir antes** · Baja · Actividad › Canciones: el buscador fijo tapa a medias las filas al desplazar. (pasada en el celular, 25/12/2026) **Cotejo 30/12/2026:** No se encontró un buscador fijo en esa pestaña: reproducirlo antes de tocar.
- [ ] **C33 · Falta** · Editor en celular: sin la barra fija, «Publicar», el estado de guardado y «Reintentar» se van con el scroll. Probar un fallo de guardado estando abajo en el programa y decidir si el aviso de error queda fijo. (rediseño de cinco pantallas, 22/12/2026) **Decidido 30/12/2026:** Sí: solo cuando falla el guardado, un aviso fijo abajo con «Reintentar». Si todo va bien no aparece nada.
- [ ] **C127 · A medias** · Plan UI/UX 17/12 · Editor de actividad, sin decidir: «Indicación para en vivo» y su ayuda (el boceto no la mostraba; se conserva) podrían ir también «a pedido»; y el selector de tono del Setlist corta «Tono Do#m» en 96 px (en el editor se ensanchó a 128 px). **Cotejo 30/12/2026:** El tono ya no debería cortarse (`width: auto`); queda decidir la indicación. **Decidido 30/12/2026:** Sí: «+ Indicación» a pedido, igual que la nota; si ya tiene texto, el campo se muestra siempre.

### Tanda 3 · Volver y hojas

Todo es «guardé o volví y perdí el lugar». Se resuelve con la misma forma de volver, no pantalla por pantalla. Toca: `meeting-nav.tsx`, `use-guarded-stack.ts`, acciones de Programa y Mi área.

- [ ] **C19 · Falta** · Baja · Reunión › «Tus tareas»: después de «Me encargo» la página vuelve arriba y el pliegue se cierra; el número del título cuenta una tarea ajena. (pasada en el celular, 25/12/2026) **Se cruza con** C141.
- [ ] **C141 · Falta** · «Mi área (`/mi-area`)»: después de editar o cerrar una tarea la pantalla vuelve arriba (la 7 se corrigió solo para indicaciones). (Prueba de funcionamiento por rol, 04/12/2026) **Se cruza con** C19, C45.
- [ ] **C45 · Medir antes** · Después de guardar en Personas, el gesto de volver puede mostrar primero la pantalla anterior al guardado. (La reunión y Puestos, 04/12/2026) **Se cruza con** C46.
- [ ] **C46 · A medias** · La vuelta «‹ Calendario» / «‹ Inicio» se pierde al pasar a otra pestaña de la reunión. (Cronograma y Calendario: revisión de flujo, 04/12/2026) **Cotejo 30/12/2026:** Programa, Personas y contenidos ya la conservan; la pierden En vivo, el resumen y la observación.
- [ ] **C42 · Falta** · Etapa 3.1: la pestaña «Personas» del encabezado no aparece para quien solo confirma por terceros; sin verificar: `loadMeetingNav` existe (`meeting-nav.ts:39`). (h:434) (Pendientes de la pasada en Android, 14/11/2026) **Cotejo 30/12/2026:** Confirmado: la pestaña mira asignar o planificar, no confirmar por terceros (`meeting-nav.tsx`).
- [ ] **C47 · A medias** · Baja · «Cancelar reunión» no está en los tres puntos de la reunión abierta; una reunión cerrada sigue diciendo «Publicada»; al publicar otra fecha, «Te toca» conserva la vieja hasta recargar; «Equipo › Cambiar» muestra solo 6 reuniones. (repaso en celular, 14/12/2026) **Cotejo 30/12/2026:** «Finalizada» ya se ve en la reunión cerrada; faltan «Cancelar reunión» en los tres puntos, el límite de 6 y revisar «Te toca».
- [ ] **C95 · Falta** · Baja · Mientras la canción carga, «atrás» sale de Canciones en vez de cerrar la hoja. (prueba de fluidez, 15/12/2026) **Se cruza con** C114.
- [ ] **C114 · Medir antes** · Hojas de dos niveles que siguen abiertas después de guardar (las demás que usan `useDetailStack`: ficha y alta de persona, filas del equipo, editor, agenda): revisar si la X deja de cerrar tras varios guardados, como pasaba en Setlist y «Agregar persona»; ahí se corrigió con la opción `stays`. (menos toques, tandas 1 y 2, 23/12/2026) **Se cruza con** C95, C121.
- [ ] **C121 · Medir antes** · Hojas: hueco en blanco desparejo bajo el título («Este dispositivo», «Agregar persona»). (segunda tanda de las reglas únicas, 22/12/2026)

### Tanda 4 · Avisar cómo salió

Empezar por la lista que pide C142: los demás son casos de esa lista. C131, C134 y C135 son la misma falla: el aviso queda tapado, viejo o no aparece. Toca: `flash-toast.tsx`, `unsaved-fields.tsx`, equipo y ficha de persona.

- [ ] **C142 · A medias** · **Pedido** · Que cada acción con efecto confirme con un aviso breve cuando sale bien: recorrer la app y listar las que todavía no lo hacen. (propietario, pasada en Android, 14/11/2026)
- [ ] **C131 · Falta** · «Equipo (`/mi-area/equipo`)»: al cancelar una invitación no se muestra confirmación: la fila cambia de estado (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026) **Se cruza con** C142.
- [ ] **C134 · Falta** · «Ficha de persona › Equipos»: al guardar el rol de un Responsable (con confirmación) la hoja queda abierta y el aviso queda detrás (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026) **Se cruza con** C142.
- [ ] **C135 · Falta** · «Equipo (`/mi-area/equipo`)»: Formaciones: el «Formación guardada.» anterior sigue arriba cuando el intento siguiente se rechaza (arreglo del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026) **Se cruza con** C131, C134, C150.
- [ ] **C36 · A medias** · Formularios sin aviso de cambios sin guardar: ya avisan meeting-editor, person-create-panel y, con `UnsavedFields`, change-password, team-request, song-chords, lyrics, profile, cross-team-request, `material/[id]` y `notas/[id]`; revisar cuáles faltan. (h:584) (Auditoría de sensación nativa, 18/11/2026) **Cotejo 30/12/2026:** Siguen sin avisar, a la vista: tarea, carga de varias personas, datos privados y observación. **Se cruza con** C95.
- [ ] **C72 · A medias** · H5 (B): acciones sin confirmación (suspender, quitar Responsable, quitar participante/enlace/tarea). (Auditoría de flujos por rol, 03/12/2026) **Cotejo 30/12/2026:** Suspender y quitar Responsable ya confirman; faltan «Quitar» un participante y «Quitar» un enlace (Material y Setlist).
- [ ] **C65 · Falta** · Baja · «Enlace para esta persona»: si la base no responde al crearlo, el aviso dice que no tenés permiso en vez de «Probá de nuevo»; y si falla la lectura de los enlaces abiertos, la ficha no muestra ninguno ni avisa. (revisión de permisos, 24/12/2026)
- [ ] **C138 · Falta** · 10. Persona en uso (M9): «Eliminar» da un error genérico; decir dónde se usa. El mensaje mejoró («El registro está en uso o no se puede eliminar», `delete-form.tsx`) pero no dice dónde se usa (verificado 05/12/2026). (h:368) (Pendientes de la pasada en Android, 14/11/2026) **Cotejo 30/12/2026:** Para canciones ya se resolvió con `where-used.ts`: usar lo mismo. **Se cruza con** C72.
- [ ] **C17 · Falta** · Baja · Bandeja: aceptar una propuesta ya retirada dice «Probá de nuevo». Visto una vez, solo en la computadora. (pasada en el celular, 25/12/2026) **Cotejo 30/12/2026:** Todo rechazo que no sea por límite cae en el mismo error genérico (`responsible-proposal-actions.ts`).

### Tanda 5 · Personas de la reunión y disponibilidad

Primero la regla de a quién se puede asignar (C82, C83 y C84, en la base y en la lista); después, lo que muestran las hojas. Toca: `src/lib/staffing/`, `positions-missing.tsx`, `team-availability.tsx`.

- [ ] **C84 · Falta · base** · La base no rechaza asignar a una cuenta suspendida o eliminada: las listas ya no la ofrecen, pero una pantalla vieja o una lectura fallida todavía podría asignarla. Ya pasaba antes de ocultarlas. (revisión de la parte de base de datos, 26/12/2026) **Se cruza con** C82, C83.
- [ ] **C82 · Falta** · Baja · Al buscar en una actividad a alguien con la cuenta suspendida o eliminada, la lista no lo muestra y ofrece crear otra persona con ese nombre: podría avisar que su cuenta está bloqueada. (arreglos antes de los testers, 26/12/2026) **Se cruza con** C83, C84.
- [ ] **C83 · Falta · base** · Baja · Una cuenta todavía sin aprobar se puede asignar sin que la pantalla diga que no va a recibir el aviso. (revisión de permisos, 26/12/2026) **Se cruza con** C82, C84.
- [ ] **C18 · Falta** · Baja · Equipo: «1 de 1 confirmó» con la barra llena al lado de «Falta 1 respuesta»; una cuenta los necesarios y la otra también los opcionales (`positions-missing.tsx:170`). (pasada en el celular, 25/12/2026)
- [ ] **C25 · A medias · base (quizás)** · Asignar: la hoja no avisa si la persona ya sirve en otro equipo en la misma reunión. (Lo de marcar a quien ya dijo «No puedo» a un puesto se hizo el 23/12/2026.) (recorrido final por rol, 23/12/2026) **Cotejo 30/12/2026:** La hoja ya dice «Ya tiene X en esta reunión»; falta el equipo y lo que quien asigna no alcanza a ver. **Se cruza con** C97, C38.
- [ ] **C97 · Falta** · Baja · Usar una formación: que la hoja diga, antes de enviar, quiénes ya tienen puesto. La base ya no les pregunta. (entrega 4, 29/12/2026) **Se cruza con** C25.
- [ ] **C38 · Falta · base** · «Se va a crear» no descuenta a quien ya está en otra reunión a esa hora al copiar. (etapa 5; UX por rol, 13/12/2026) **Cotejo 30/12/2026:** La vista previa descuenta ausencias y «No puedo», pero no a quien está ocupado a esa hora. **Se cruza con** C25.
  - Repetido en otra sección: Además: al copiar una reunión, quien ya está ocupado queda fuera de los puestos pero sigue en las partes del programa. (repaso en celular, 14/12/2026)
- [ ] **C96 · Falta · base** · Baja · Disponibilidad: con la reunión de hoy ya terminada, el día sigue contando «Sin responder» y ofrece «Recordarles», que no le llega a nadie. (revisión de permisos de la entrega 4, 29/12/2026) **Se cruza con** C48, C126.
- [ ] **C48 · Falta · base** · Baja · «Preguntar»: contestar dos veces (pestaña vieja) dice «Esa fecha ya no está en tus consultas» aunque la respuesta se guardó, y «Pregunta enviada.» sale también si no quedaba nadie. (revisión de código, 14/12/2026) **Se cruza con** C96.
- [ ] **C156 · Falta** · Baja · «Pedir días»: después de enviar, el mes elegido vuelve al siguiente; si se pidió otro, «ese mes» queda junto a un mes que no es. (prueba en pantalla, 22/12/2026) **Se cruza con** C126.
- [ ] **C24 · Falta · base** · Disponibilidad de otra persona (`/disponibilidad?persona=`): lo que respondió «Puedo» en Inicio o Bandeja sigue saliendo «sin avisar»; la base solo le dice a cada uno lo suyo y haría falta una migración. (leído en el código, 23/12/2026)
- [ ] **C51 · Medir antes** · Personas de una reunión (`/cronograma/<id>/personas`), fila de «Choques de horario»: la página mide 372 px a 360 px de pantalla (12 px de desborde horizontal; la lista `.member-list` y la ayuda «Cómo se detectan»). Ya pasaba antes de renombrar los textos. Comprobado el 19/12/2026 con la reunión de prueba del recorrido por equipos.
- [ ] **C112 · Falta** · Baja · Reunión › Personas: «Te toca…» se ve más fino que en las otras pestañas, porque `.vista-personas-reunion strong` afina todas las negritas de la pantalla. Ya estaba. (ficha de la reunión, 25/12/2026) **Se cruza con** C128.
- [ ] **C128 · Medir antes** · Acento: pantallas que todavía mezclan familias (por ejemplo `/cronograma/[id]/personas`; `/confirmaciones` ya redirige a la Bandeja); volver a medir. (Correcciones de la auditoría de pantallas)
- [ ] **C139 · Medir antes** · «Puestos»: en el celular las flechas de «Para atender» también quedan desparejas (fuera de lo aprobado para escritorio; visto el 08/12/2026). (Rediseño de escritorio, 07/12/2026)
- [ ] **C126 · Falta** · Equipo › Disponibilidad: sin el relleno de «Preguntar por más días» la pantalla quedó sin acción principal destacada; decidir si lleva un botón relleno. (segunda tanda de las reglas únicas, 22/12/2026) **Decidido 30/12/2026:** Sí: «Recordarles» va relleno mientras falte responder alguien.

### Tanda 6 · Bandeja y avisos

Los avisos comparten los mismos dos lugares (la base y `notifications/model.ts`): conviene tocarlos juntos. C53 y C99 se cierran con un solo aviso al reemplazado. Toca: `src/components/bandeja/`, `src/lib/notifications/model.ts`.

- [ ] **C1 · A medias** · Bandeja › Leer mezcla lo que pide decisión con lo informativo y muestra avisos repetidos: separar y agrupar. (jueces de la copia «Simplificar por rol», 20/12/2026) **Cotejo 30/12/2026:** «Leer» ya está separado de «Responder»; falta agrupar los repetidos, hoy solo agrupa por día.
- [ ] **C124 · Falta** · Bandeja: «Aprobar cambio» va relleno en cada pedido de cambio, aunque la pantalla ya tenga otro botón relleno (`bandeja/cambio.tsx`). La regla 4 pide uno por pantalla. En Inicio ya está: «Crear reunión» cede el relleno a la invitación (medido el 29/12/2026). (segunda tanda de las reglas únicas, 22/12/2026) **Se cruza con** C1.
- [ ] **C53 · Falta · base** · Reemplazo en vivo: Puestos y Confirmaciones sí; sin aviso en consola ni al original (h:137). Avance 14/12/2026: la consola En vivo ya muestra el estado del reemplazo; falta el aviso a quien fue reemplazado. (primera carga 12/11/2026, §3 Lo que el acta pide y hoy falta o está a medias) **Se cruza con** C99, C27.
- [ ] **C99 · A medias · base** · Canciones y Confirmaciones: «Sacar de archivadas» ya está en la lista de notas (carpeta Archivadas, vuelve a la misma carpeta); el historial de Puestos ahora dice por quién fue reemplazado, con enlace a la ficha (migración 20261221130000, aplicada). Falta la tarjeta «Te reemplazó X» en Respuestas para la persona reemplazada: hoy esa lectura devuelve Forbidden cuando no queda nada vigente, hay que decidir cómo cambiarlo (h:791) (Verificación contra el código, 20/11/2026) **Cotejo 30/12/2026:** Falta solo el aviso y la tarjeta a la persona reemplazada; es lo mismo que C53. **Se cruza con** C53.
- [ ] **C27 · Falta · base** · Coordinación no recibe un aviso cuando un Responsable deja un reemplazo de actividad en borrador: lo ve en Personas de la reunión. (recorrido final por rol, 23/12/2026)
- [ ] **C28 · Falta · base** · Comprobar: quien está solo en una parte del programa no recibe aviso ni correo; a quien se vincula después de publicar no le llega «Te asignaron». (planteado por un juez, sin repetir) (recorrido final por rol, 23/12/2026) **Se cruza con** C83.
- [ ] **C11 · Falta · base** · Baja · Si un Responsable pidió sumar a alguien y esa persona manda su propia lista de equipos sin ese, el pedido se cancela y quien lo hizo no se entera (`submit_my_team_requests`). (recorrido de las nueve fichas, 29/12/2026) **Se cruza con** C10.
- [ ] **C98 · Falta · base** · Baja · Al sacar a un equipo de un ensayo (`take_team_off_rehearsal`) todavía sale un aviso por puesto, no uno por persona. (entrega 5, 29/12/2026)
- [ ] **C102 · A medias · base** · Tarjeta de Respuestas: la nota del encargado no dice quién la dejó — hecho y aplicado (migración 20261221110000): la nota guarda autor y fecha («Lucas, encargado, 20 nov»; cuenta eliminada = «Cuenta eliminada»; notas viejas sin autor siguen como antes). Falta: quién respondió por un tercero (`responded_by`, decisión 5 del bloque D, aparte) y que Inicio diga Aún no lo sé (h:544) (Recorrido por rol 18/11/2026) **Cotejo 30/12/2026:** «Aún no lo sé» ya está en Inicio; falta quién respondió por otra persona.
- [ ] **C104 · A medias** · Baja · «Mi área (`/mi-area`)»: menores de la segunda pasada: borrador en espera no se ve en Inicio y Admin no recibe notificación; reunión terminada «No encontramos esa reunión»; fecha límite que parece fecha de la reunión en la notificación de tarea vencida. (Prueba de funcionamiento por rol, 04/12/2026) **Cotejo 30/12/2026:** Confirmados la reunión terminada y la fecha límite; lo del borrador no se verificó.

### Tanda 7 · En vivo

Se prueba con dos sesiones abiertas. C20 es corto: la función para ceder el control ya descarta a quien inicia. Toca: `src/components/live/`, funciones del control en la base.

- [ ] **C14 · Falta** · Baja · Avisar cuando un vivo queda abierto de un día para otro: la reunión del 07/11/2026 quedó 53 días «en vivo» sin que nada lo dijera. La reunión ya se cerró (30/12/2026); queda decidir si se avisa y a quién. (publicación, 30/12/2026) **Se cruza con** C49.
- [ ] **C20 · Falta · base** · Baja · En vivo: «Suplente del control» ofrece a la misma persona que inicia (`live_substitute_candidates`). (pasada en el celular, 25/12/2026) **Se cruza con** C21.
- [ ] **C12 · Falta · base** · Baja · En vivo: si Admin ofrece un control que no tiene nadie, no ve si lo rechazaron; si lo tiene otra persona, la respuesta le llega a esa persona. (recorrido de las nueve fichas, 29/12/2026) **Se cruza con** C55.
- [ ] **C54 · Falta** · Pedir la interrupción cuando uno mismo tiene el control pregunta dos veces qué pasó con la actividad («Terminó / Se interrumpió» y «Qué pasa con la actividad en curso»), y el recuadro queda pegado a «Planificado vs. real»; lo mismo «Jornada interrumpida» con la barra de botones. Falta mostrar antes y después. (recorrido, 27/12/2026) **Se cruza con** C12.
- [ ] **C22 · Medir antes · base (quizás)** · Baja · En vivo: una integrante de Música sin puesto en la reunión no vio la lista de canciones, y quien conduce y la suplente sí. Sin investigar. (pasada en el celular, 25/12/2026) **Cotejo 30/12/2026:** Si la lectura de canciones falla, la pantalla lo oculta sin avisar (`use-worship-songs.ts`): empezar por ahí.
- [ ] **C55 · Medir antes · base (quizás)** · Baja · La oferta de «Ceder el control» tardó 5,4 s en llegarle a la otra persona (una medición local); vence a los 2 minutos. Las respuestas de control sí avisan al instante. (recorrido, 27/12/2026)
- [ ] **C21 · Falta · base (quizás)** · Baja · Cierre: quien condujo sin tener un puesto figura como «Trabajó», y arriba dice «Servidores 1» con 2 personas debajo. Sospecha: falta confirmar la regla. (pasada en el celular, 25/12/2026) **Decidido 30/12/2026:** Quien condujo cuenta, aunque no tenga puesto: el número de arriba coincide con la lista.

### Tanda 8 · Equipos, personas y permisos

Cambia permisos: va sola, con `rls-reviewer`. C80 y C81 son la misma marca de Responsable que queda vieja. Toca: migraciones, `add-person-sheet.tsx`, `/mi-area/equipo`.

- [ ] **C80 · Falta · base** · Media · Un Responsable que baja a Integrante sigue marcado (`by_lead_role`): el nuevo Responsable no ve su teléfono ni puede cargarle ausencias, y volver a agregarlo falla por repetido (`add_team_members`). Hoy se arregla si Administración vuelve a guardar su acceso. Falta que agregarlo quite la marca y ofrecerlo en pantalla. (Revisión de permisos, 24/12/2026) **Se cruza con** C81, C75.
- [ ] **C81 · Falta · base** · Baja · Si un Responsable estaba suspendido o su equipo inactivo al aplicar `20270218124900`, no entra en la lista al reactivarse. Falta sincronizar al reactivar la cuenta o el equipo. (Revisión de permisos, 24/12/2026) **Se cruza con** C80.
- [ ] **C73 · A medias · base** · «Manejar integrantes» en `/mi-area/equipo` para el Integrante (necesita wireframe). Los botones de `/personas` ya siguen la regla de la base (`can_edit_team_list`, 10/12/2026). Siguen con la regla vieja de «asignar»: la ficha `/personas/[id]` (`src/app/(interno)/personas/[id]/actions.ts`, `src/components/personas/person-teams.tsx`) y `remove_area_member` de `/mi-area/equipo`, que pide «asignar» del equipo antes de quitar la fila de la nómina. (verificación independiente del 10/12/2026) La pantalla `/mi-area/equipo` solo muestra «Sumar» y «Quitar del equipo» al Responsable (`canManageMembers`): quien tiene la facultad no tiene dónde usarla. (antes también en «Manejar integrantes del equipo», auditoría de permisos del 10/12/2026) **Cotejo 30/12/2026:** La ficha ya usa la regla nueva; faltan la pantalla para el Integrante y `remove_area_member`. **Se cruza con** C76.
  - Repetido en otra sección: **F5.1** · Wireframes de «Manejar integrantes» en `/mi-area/equipo`, para aprobación (P12). La pantalla de deshacer ya está: wireframe aprobado (variante A) y fusionada en #405 el 12/12/2026. (faltafinal 11/12)
- [ ] **C76 · A medias · base** · **Ordenar roles y permisos:** quedan de [PLAN-PERMISOS.md](PLAN-PERMISOS.md) la etapa 6 (el predicador oculto se puede reemplazar a ciegas) y partes de la 4 y la 9; las demás están publicadas y las decisiones, respondidas (estado del plan, 14/12/2026). (auditoría de roles del 10/12/2026) **Cotejo 30/12/2026:** La etapa 6 ya está cerrada (`20270218141700`). Queda la 4, que es C73, y la 9: pasar las consultas del plan a pruebas.
- [ ] **C75 · Falta · base** · Permisos: la nómina admite alta directa en `team_memberships` (la parte de la persona inactiva se cerró con `20270106100000`, #369; sigue abierto el caso de una cuenta sin acceso); la migración `20270103110000` no tuvo segunda revisión de RLS. La guarda de `role_code` ya cubre borrar y desactivar (`20270106110000`, #369). (Cierre del 10/12/2026)
- [ ] **C67 · Falta · base** · «Agregar persona»: si la persona ya está cargada en otro equipo y no tiene cuenta, el aviso de repetida muestra solo a esa persona, con su equipo y «Sumar a {equipo}»; nunca la lista de otros equipos. Decidido el 24/12/2026. Requiere migración: va en una tanda aparte. (menos toques, tandas 1 y 2, 23/12/2026) **Se cruza con** C80, C82.
- [ ] **C68 · A medias · base** · Una cuenta aprobada sin equipo ve «Todavía no estás en ningún equipo» en Mi cuenta y no puede pedir uno (`cuenta/page.tsx`). (auditoría general, 22/12/2026) **Cotejo 30/12/2026:** Mi cuenta ya ofrece «Tus equipos», pero solo a quien tiene una invitación vigente. **Se cruza con** C23.
- [ ] **C10 · Falta · base** · Baja · Permisos: quien es Responsable de un equipo podría aprobar por la base el pedido que otro hizo para sumarlo a él. La Bandeja no se lo ofrece; `resolve_team_request` no lo rechaza. Ya era así antes de esta tanda. (recorrido de las nueve fichas, 29/12/2026) **Se cruza con** C11.
- [ ] **C78 · Falta · base** · «Mi área (`/mi-area`)»: se puede asignar una tarea de ensayo a alguien que no puede abrirla; la ve en sus pendientes (revisión de permisos del 05/12/2026). (Prueba de funcionamiento por rol, 04/12/2026) **Se cruza con** C79.
- [ ] **C79 · Falta · base** · Baja · «Mi área (`/mi-area`)»: `my_feedback_requests` muestra el título del ensayo a quien salió del equipo y tiene un pedido propio (baja). (Prueba de funcionamiento por rol, 04/12/2026)
- [ ] **C70 · Falta · base** · Baja · `offer_days` y `remove_offered_day` quedaron sin uso en la app: retirarles el permiso en una migración; ya se puede, #582 se publicó el 22/12/2026. (Mi servicio, 21/12/2026) **Cotejo 30/12/2026:** Confirmado sin uso en la app; hay pruebas que las llaman.
- [ ] **C66 · Falta · base** · Baja · «Enlace para esta persona» no compara el correo de la cuenta que entra con el correo guardado en la ficha: si son distintos, entra igual. Decidir si avisa o lo rechaza. (deudas de permisos, 24/12/2026) **Decidido 30/12/2026:** Entra igual, y se avisa a quien invitó que el correo es distinto al de la ficha.
- [ ] **C74 · Falta · base** · Multimedia: el Responsable lee archivos de la biblioteca de recursos solo en bloques de su equipo (el resto da 404). (Lo del nombre del predicador quedó resuelto con `20270105090000`.) (auditoría de permisos del 10/12/2026) **Decidido 30/12/2026:** Sí: el Responsable de Multimedia abre los archivos de todas las actividades de una reunión en la que sirve su equipo. No los de otras reuniones ni los de ensayos privados.
- [ ] **C165 · Falta** · «Personas › Equipos» consulta los permisos equipo por equipo, todos a la vez (`personas/page.tsx`). En la base de prueba, con más de 40 equipos, dos veces la página mostró «No pudimos cargar esta página» al crear uno; al repetirlo cuatro veces no volvió a pasar. Falta confirmar si es por la carga y pedirlos en una sola consulta. (suite de navegador, 31/12/2026)

### Tanda 9 · Privacidad: predicador oculto y reuniones privadas

También va sola, con `rls-reviewer`. Son dos grupos: una sola regla para el nombre oculto (C56, C57 y C58) y una para los avisos al perder el acceso (C60, C62 y C63). Toca: migraciones.

- [ ] **C56 · Falta · base** · Media · `get_draft_snapshot` sigue abierta por API para un Responsable de equipo: devuelve notas y el identificador de un predicador oculto. La pantalla nueva usa `led_draft`, que no los trae. Limitarla a quien edita, revisando antes quién más la usa. Es anterior a los siete ajustes. (revisión de permisos, 30/12/2026) **Cotejo 30/12/2026:** La app no la usa; solo quedan pruebas que la llaman. **Se cruza con** C57, C58, C59.
- [ ] **C57 · Falta · base** · Baja · Predicador oculto en la reunión publicada: `get_agenda_relevance` todavía marca «Mi equipo» en su actividad y `get_program_parts` lo nombra a quien puede verlo en el directorio. Es anterior a los siete ajustes. (revisión de permisos, 30/12/2026) **Se cruza con** C58.
- [ ] **C58 · Falta · base** · Baja · En Personas, `get_block_staffing` nombra a un predicador oculto ante el Responsable del equipo con el que fue asignado. Es anterior a los siete ajustes. (revisión de permisos, 30/12/2026)
- [ ] **C60 · Falta · base** · Baja · Si un pedido se manda o se responde en el mismo instante en que se retira al equipo invitado, su aviso puede quedar: `create_request` y `answer_request` leen la reunión sin bloquearla. (revisión de permisos, 30/12/2026) **Se cruza con** C62, C63.
- [ ] **C62 · Falta · base** · Baja · Las otras respuestas sobre una reunión privada (invitación a un ensayo, tarea o reemplazo aceptados o rechazados, `private.notify_answer`) también llevan título y fecha, y se conservan si quien las recibió pierde después el acceso. (avisos de pedidos de reuniones privadas, 30/12/2026) **Se cruza con** C63.
- [ ] **C63 · Falta · base** · Baja · Si la cuenta de quien pidió está suspendida cuando le responden sobre una reunión privada, no recibe ese aviso al volver; la respuesta queda en Pedidos. (avisos de pedidos de reuniones privadas, 30/12/2026)
- [ ] **C59 · Falta · base** · Media · Un Integrante de Coordinación no puede reemplazar a un predicador oculto, pero sí borrar su mensaje si todavía no se usó, o elegir otro mensaje en el borrador: el predicador se pierde sin que sepa quién era. Decidir si se cierra. Es anterior a los siete ajustes. (revisión de permisos, 30/12/2026) **Decidido 30/12/2026:** Se cierra: borrar o cambiar el mensaje de un predicador oculto queda para quien puede ver el nombre.

### Tanda 10 · Música y Setlist

C90 sale de leer las canciones del Setlist y no las de cada actividad. C85, C86 y C87 tocan la misma lectura: van juntos. Toca: `get_repertoire`, `song-history.ts`, `/repertorio/[id]`.

- [ ] **C90 · Falta · base** · Baja · ProDeck muestra una sola vez la canción que se toca en dos actividades. (revisión de la entrega 8, 29/12/2026)
- [ ] **C93 · Falta · base** · Confirmar una letra «en todas» no comprueba que la corrección sea la que se vio (igual que la confirmación por reunión). (rls-reviewer, 11/12/2026)
- [ ] **C108 · Medir antes** · Baja · Setlist para quien solo lee: hay 32 entre las tarjetas de canción y el Estándar pide 8. Es anterior a los siete ajustes. (siete ajustes de roles, 30/12/2026) **Se cruza con** C115.
- [ ] **C115 · Falta** · Baja · Hoja de una canción del Setlist: hueco de más entre «Guardar», «Letra» y «Nota interna» (cerca de 32 px a la vista; medir). (menos toques, tanda 3, 24/12/2026)
- [ ] **C85 · Falta · base** · Baja · Decidir: con el setlist ya compartido y al día, Coordinación no ve los enlaces de Spotify y YouTube, que sí ve mientras se prepara. Quien está en Transmisión y Coordinación también los pierde al compartirse. (siete ajustes de roles, 30/12/2026) **Se cruza con** C86, C87. **Decidido 30/12/2026:** Sí: Coordinación sigue viendo los enlaces después de compartido, también quien además está en Transmisión.
- [ ] **C86 · Falta · base** · Baja · Decidir: quien está en Multimedia y Coordinación no ve el tono, y quien está en Transmisión y Coordinación sí. Lo de Multimedia es anterior a los siete ajustes. (siete ajustes de roles, 30/12/2026) **Decidido 30/12/2026:** Sí: quien está en Multimedia y Coordinación ve el tono.
- [ ] **C87 · Falta** · Baja · Coordinación ya lee el setlist en preparación, pero la lista de reuniones y la copia sin conexión siguen diciendo «Setlist sin compartir». Decidir el texto. (siete ajustes de roles, 30/12/2026) **Decidido 30/12/2026:** Para quien puede leerlo, «4 canciones · en preparación»; el resto sigue leyendo «Setlist sin compartir».

### Tanda 11 · Reuniones, calendario y escritorio

Todas las pantallas en computadora ya están (31/12/2026), salvo lo de C119. Toca: `cronograma/page.tsx`, `calendar-month.tsx`, `songs-library.tsx`.

- [ ] **C109 · Falta** · Baja · Reuniones con un filtro puesto, a 360 px: el botón «Buscar» se corta al lado de «Filtros» y «Limpiar filtros». (siete ajustes de roles, 30/12/2026)
  - Unido el 26/12/2026: Recursos es la pantalla larga que falta acortar (5025 px a 360 px el 06/12/2026), y `/administracion/historial` mide 3082 px. El detalle de la fase está en el historial.
- [ ] **C40 · Falta** · Un mes sin reuniones no ofrece ninguna acción. (La reunión y Puestos, 04/12/2026)
- [ ] **C140 · Falta** · Calendario: una reunión con puestos solo opcionales dice «Sin puestos» (`calendar-month.tsx`). En Personas ya se aclara cuántos opcionales hay. (La reunión y Puestos, 04/12/2026)
- [ ] **C111 · Medir antes** · Baja · Calendario en tablet parada (820 px): dentro del día el nombre queda en «10:00 ·…» y «Sin puestos» se parte. Ya estaba. (el mes y lo que sigue, 26/12/2026) **Se cruza con** C140.
- [ ] **C119 · A medias** · Escritorio: quedan el editor con las pestañas arriba del título, al revés que sus pantallas hermanas; Nueva reunión con el título a la izquierda y el contenido centrado; y migas y resaltado del menú distintos en las cuatro pestañas de Administración. El resto se resolvió con las pantallas en computadora (31/12/2026). (pasada visual de las reglas únicas, 22/12/2026)

### Tanda 12 · Correo, cuenta y detalles sueltos

No se cruzan con las demás: sirven para completar una tanda corta. Toca: estilos, correo, Diagnóstico.

- [ ] **C163 · Falta** · Quien ya fue invitado y crea su cuenta en `/registro` con contraseña entra una vez, pero esa contraseña no queda guardada: Supabase la descarta porque la cuenta ya existe sin confirmar, y después tiene que usar «Olvidé mi contraseña». Con Google no pasa. «Tu invitación vence» manda a esa pantalla. Probado con Supabase Auth 2.186 local. (repaso de mensajes, 31/12/2026)
- [ ] **C160 · Falta** · Baja · Sin sesión, las pantallas de cuenta piden igual los números de la Bandeja y reciben un 401: un pedido de más, que no se ve. (ingreso nuevo, 28/12/2026)
- [ ] **C147 · Falta** · Lector de pantalla: botones con el mismo nombre repetido en una pantalla («No puedo», «Deshacer», «Reemplazar») y saltos de nivel en títulos (h1 a h3) en el editor, Personas, Ver y Material. (Recorrido como usuario, 20/12/2026)
- [ ] **C132 · A medias** · La misma cosa se llama «Cronograma», «Programa» y «Vista del cronograma»; y el equipo se nombra «Programa» y «Coordinación»: el renombre a «Coordinación» es parcial, solo cambia la etiqueta en algunos lugares (`program-invites.ts:25`) y `teams.name` sigue «Programa» en las migraciones (verificado 05/12/2026). La pantalla ya se llama «Reuniones», pero «Cronograma» sigue en el título de la pestaña del navegador y en «Buscala en Cronograma.» (29/12/2026). (La reunión y Puestos, 04/12/2026; antes también en «Renombrar «Programa» a «Coordinación»», h:393, y en «Visual o de texto», 14/12/2026) **Cotejo 30/12/2026:** El título de la pestaña y «Buscala en Reuniones» ya están; queda «Programa» o «Coordinación» como nombre del equipo.
  - Unido el 26/12/2026: el mismo rol aparece como «Responsable · Programa», «Coordinador de reunión» y «Coordinación» según la pantalla. (recorrido final, 23/12/2026)
- [ ] **C143 · A medias** · Lo que ocupa todo el ancho y se achica al apretar (botones a lo ancho, filas de «Más», pliegues) puede perder toques en el borde, como le pasó a la canción. (falla de la flecha, 15/12/2026) **Cotejo 30/12/2026:** Muchas filas ya no se achican; quedan `.button` y las filas de «Más».
- [ ] **C148 · Falta** · Baja · La flecha de las filas plegables gira igual con «reducir movimiento» activado: la regla de `globals.css` que lo apaga pierde por especificidad. (deuda técnica, 24/12/2026)
- [ ] **C117 · A medias** · Borde de tarjeta: con Tinta las tarjetas no llevan línea, pero todavía la llevan los filtros de Recursos, «Primeros pasos» en Inicio, la invitación a un ensayo en la Bandeja y la pantalla «No encontramos…». (reglas únicas de interfaz, 22/12/2026; medido a 360 px con cuatro roles, 29/12/2026) **Cotejo 30/12/2026:** Seguro queda la de «No encontramos…»; medir las otras tres.
- [ ] **C113 · Falta** · Baja · Administración › Reportes a 360 px: con un período inválido, el aviso de error queda pegado al botón «Actualizar» y el de Puntualidad, a su texto. Ya estaba. (carteles y textos, 25/12/2026)
- [ ] **C146 · Medir antes** · Baja · Visual o de texto: en Responder la fecha se parte en 4 líneas con «Aún no lo sé»; «Por aprobar» y su número cortados en Personas. (repaso en celular, 14/12/2026) El 25/12/2026, «Invitaciones» tampoco entra en la tira de pestañas. **Cotejo 30/12/2026:** Que la última pestaña asome cortada es norma de DESIGN; queda solo la fecha partida.
- [ ] **C9 · Medir antes** · Baja · Completar perfil: «Tus equipos» queda pegado al botón «Guardar y continuar». (recorrido de las nueve fichas, 29/12/2026)
- [ ] **C13 · Medir antes** · Baja · Espacios fuera de regla a 360 px, de antes de esta tanda: 32 px después de las pestañas de Contenidos (`section-tabs`), 16 px en las pestañas de la reunión (`reunion-moments`) y 16 px en En vivo (`live-layout`). (recorrido de las nueve fichas, 29/12/2026)
- [ ] **C30 · Medir antes** · Baja · «Estamos revisando tu cuenta»: contenido fuera de la tarjeta a 360 px. (recorrido final por rol, 23/12/2026)
- [ ] **C161 · Por decidir** · Baja · Diagnóstico lista los correos con problema, pero no permite reenviar uno. Decidir si hace falta: un reenvío puede duplicar un correo que sí salió. (lista de correos con problema, 30/12/2026)
- [ ] **C105 · A medias** · Calendario: el botón «Calendario de Apple» y el bloque «Ver en el calendario del teléfono» ya existen (`calendario/page.tsx:260`, b9d1199); queda decidir si se borra la ruta `api/calendario/mis-asignaciones` (sin llamadores en `src`). (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión) **Cotejo 30/12/2026:** Solo la usa una prueba.
- [ ] **C152 · Falta** · Baja · «Sonido» y «Sonido Stream» llevan el mismo ícono (`team-dot.tsx`): se distinguen por el color y el nombre. (diseño Tinta, 29/12/2026) **Decidido 30/12/2026:** Sonido pasa a perillas de consola (`SlidersVertical`) y Sonido Stream a auricular con micrófono (`Headset`). Elegidos sobre boceto.

### Tanda 13 · Prueba final del 31/12/2026

Lo que encontró el recorrido completo antes de los testers y quedó sin arreglar. Toca: varias pantallas; repartir según lo que se trabaje.

- [ ] **C167 · Falta** · Media · Dos personas con el mismo nombre no se distinguen al reemplazar ni en Equipo › Personas; se puede asignar a la equivocada. `DESIGN.md` ya pide «Juan Pérez · Alabanza». (prueba final, 31/12/2026)
- [ ] **C168 · Falta** · Media · «Publicar cambios» no dice que cambió la hora de inicio de la reunión: solo compara actividades (`lib/editor/block-diff.ts`). Los avisos sí salen bien. (prueba final, 31/12/2026)
- [ ] **C169 · Falta** · Media · Recursos › Materiales muestra como «Próxima reunión» una ya cerrada ese mismo día. (prueba final, 31/12/2026)
- [ ] **C170 · Falta** · Media · Equipo › «Invitar a varios» trae ya elegida a una persona cuya cuenta Admin acaba de eliminar. (prueba final, 31/12/2026)
- [ ] **C171 · Falta** · Media · El teléfono que la persona carga al registrarse no pasa a su ficha del directorio. (prueba final, 31/12/2026)
- [ ] **C172 · Falta · base** · Media · `list_my_asks` es la consulta que más tiempo de base usa: 223 ms de promedio en 6.897 llamadas, casi siempre para devolver cero filas. (prueba final, 31/12/2026)
- [ ] **C173 · Falta** · Media · En vivo interrumpida, en computadora: «Reanudar la reunión» queda debajo de todo el programa y no se ve sin bajar. (prueba final, 31/12/2026)
- [ ] **C178 · Falta · base** · Baja · `claim_my_invitation` no rechaza una cuenta eliminada con una invitación pendiente: responde «aprobada» aunque `is_member` le sigue negando el acceso. Leído en el código, sin reproducir. (revisión de permisos, 31/12/2026)
- [ ] **C174 · Falta** · Baja · Detalles de Personas y Equipo: la × pide dos toques después de «Guardar rol»; «Operación completada.» no dice qué pasó; «Activa · Cuenta suspendida»; «Rita quiere entrar» repite la fila al abrirla. (prueba final, 31/12/2026)
- [ ] **C180 · Falta** · Baja · «Contenido · {equipo}» en computadora: el botón de volver muestra un texto cortado («‹ Pru») y las pestañas no entran. En celular, esa pantalla y las notas usan una flecha de volver más chica, y «Enviar una observación» no tiene «Volver». (repaso de pantallas 01/01/2027)
- [ ] **C181 · Falta** · Baja · Historial muestra «En vivo: next_part» y «En vivo: next» en vez de una frase. (repaso de pantallas 01/01/2027)
- [ ] **C182 · Falta** · Baja · Aspecto: «+ Plantilla en blanco» corrido a la derecha en Ajustes de reuniones; en computadora, Equipo de un Admin aprieta el título contra el borde, y Cargar personas y Funciones dejan el botón en una columna aparte. (repaso de pantallas 01/01/2027)
- [ ] **C175 · Falta** · Baja · Detalles de En vivo: el aviso «Otra persona ya tomó el control.» sale dos veces; «Sin responsables asignados.» en una actividad cuyas partes sí tienen; «Libre» y «Tiempo libre» para lo mismo; un 403 escondido en `live_lyrics_updates`. (prueba final, 31/12/2026)
- [ ] **C176 · Falta** · Baja · Una nota sin equipo cierra el cuadro y muestra el error detrás; una plantilla acepta un nombre repetido sin avisar; 0 px entre las tarjetas del editor en computadora; Cobertura abre en el mes que termina el último día del mes; un texto con poco contraste en Inicio de escritorio. (prueba final, 31/12/2026)

### Pedidos grandes: primero el diseño

No entran en una tanda: cada uno necesita boceto y tu aprobación antes de escribir código. Toca: a definir.

- [ ] **C177 · Probar** · **Pedido** · Agenda pública elegida al publicar, con plantilla y textos propios (construida el 31/12/2026): falta publicar una reunión desde un celular real y con una cuenta real. (pedido del propietario, 31/12/2026)
- [ ] **C183 · Falta** · **Pedido** · Después de los testers · Consultar y armar una reunión desde Claude, escribiendo o hablando: primero las consultas, después crear el borrador copiando una reunión y al final los cambios dentro del programa. Nunca publica ni avisa. Falta el boceto final y confirmar si el modo de voz de Claude funciona con un conector propio. Reglas: [DECISIONS](DECISIONS.md), «Pedir una reunión por voz». (propietario, 02/01/2027)
- [ ] **C184 · Falta · base (quizás)** · **Pedido** · Después de C183 · Lo mismo con un bot de Telegram, por audio, por escrito o reenviando un mensaje con el programa; boceto del chat aprobado. Usa la misma parte que convierte el pedido en borrador. Lo delicado: el bot no tiene la sesión de la persona, así que la vinculación y los permisos pasan por `rls-reviewer`. Falta elegir el modelo y quién transcribe el audio, y medir el costo. Reglas: [DECISIONS](DECISIONS.md), «Pedir una reunión por voz». (propietario, 02/01/2027)
- [ ] **C162 · Falta** · Después de los testers · Al armar el programa, sugerir la duración real de En vivo: «Pusiste 20 min; las últimas 4 veces duró 28». Necesita reuniones reales terminadas. (escritorio, aprobado por el propietario el 31/12/2026)
- [ ] **C43 · Falta** · **Pedido** · Revisión completa de la pantalla de armado del programa (`/cronograma/[id]`): cómo funciona hoy, cómo se arman bloques y subbloques, y cómo se lee la línea de actividades (los circulitos que se superponían ya no están: desde el 28/12/2026 es la cápsula del color de cada equipo); flujo + textos + roles, hallazgos antes de tocar. «Subir» y «Bajar» ya existen en el menú «···» de la actividad (b2234e2, 17/12/2026); queda confirmar que sean lo que se pidió el 10/12/2026. (propietario, 09/12/2026, después de la pasada)
- [ ] **C44 · Falta · base** · Programa: símbolo de atención por actividad. Para «tu actividad sin confirmar» hace falta que `get_agenda_relevance` devuelva el estado de la asignación. Para «cambió desde la última vez» hace falta una tabla de visitas, o leer los avisos `schedule_changed`. Las dos cosas necesitan migración. Origen: pedido del propietario, 07/12/2026. (Análisis después de publicar, 07/12/2026)
- [ ] **C94 · Falta** · **Pedido** · Materiales, cambio más grande: poder agregar el enlace o la letra desde el bloque en el programa («Pasar material a Multimedia», sin salir de ahí), y desde «Material de Multimedia» un botón «Pedir algo a…» que abra un Pedido con la reunión y el bloque ya cargados. Hoy llegar al material son cuatro toques desde «Más» y Multimedia no puede enviar nada a otro equipo (los Pedidos son de texto, sin adjuntos). Los dos cambios chicos (pestaña «Material» también para Programa y Admin, y estado por reunión en la lista) ya están hechos (10/12/2026). (pregunta del propietario sobre el flujo de Materiales, 10/12/2026) **Se cruza con** C50, C74.
  - Repetido en otra sección: **F5.2** · «Material desde el bloque del programa» (P15): diseño primero, después documento ODD propio. (faltafinal 11/12)
- [ ] **C136 · Falta · base (quizás)** · Llevar la foto con aro de color a las demás pantallas con foto y nombre: Equipos (`team-positions`), Personas (`directory-view`), Historial (`history-days`); hace falta una lectura central de fotos que respete `photo_shared`. Las iniciales ya llevan el color del equipo en Personas y en las filas del equipo (28/12/2026). (propietario, 11/12/2026)
- [ ] **C50 · Falta** · Material de Sonido (hallazgo 4 del recorrido por equipo 19/12/2026, **sin decidir**): una nota como «Ver la lista de canales en el material» manda a un Material que Sonido y streaming no ven; falta un lugar para el material de Sonido. Informe: docs/auditoria-flujos/recorrido-equipos-19-12.md. **Se cruza con** C74, C94. **Decidido 30/12/2026:** Sí: un lugar en la reunión para enlaces de Sonido, que ven Sonido y Sonido Stream. Sin subir archivos. Primero, boceto.

## Por probar en celular o con cuenta real

Agrupados por dónde se prueba, para hacer cada recorrido de una sola vez.

### En el Android (Samsung S23) (16)

- [ ] Seguir un vivo real y mirar la foto de perfil: que la pantalla avance sola, que una nota corregida llegue y que la foto aparezca (arreglos del 01/01/2027).
- [ ] Recorridos «Crear una reunión», «Cargar equipos» y «Preparar mi equipo»: hacerlos enteros con el teclado abierto, y cortarlos a la mitad. (recorridos guiados, 30/12/2026)
- [ ] «Invitar a varios»: tocar «Compartir», elegir WhatsApp y ver que el mensaje llega con un solo enlace y con la tarjetita («Te invitaron a un equipo en Crono US»); y que los correos lleguen a varias personas. (invitar a varios, 29/12/2026)
- [ ] Escenario con el celular acostado de verdad y en una sala a oscuras, y el ícono de un equipo listo en Inicio. El propietario ya vio el resto del diseño Tinta en su S23, en la app publicada (29/12/2026). (diseño Tinta, 28/12/2026)
- [ ] En vivo: iniciar una reunión, ceder el control, volver a la actividad anterior e interrumpir. La consola, Escenario y el mensaje ya se vieron en el S23 con la app local (28 y 29/12/2026). (velocidad y En vivo, 27/12/2026)
- [ ] Repaso corto de lo publicado del 21 al 26/12/2026 que quedó «sin probar en un teléfono real»: calendario del mes (#634), «Quitar del puesto» (#641), equipo nuevo en una sola hoja (#619), carteles y pantalla sin conexión (#627). Lo de cada uno, en [STATUS-HISTORIAL](STATUS-HISTORIAL.md#movido-desde-statusmd-el-29122026). (orden de los documentos, 29/12/2026)
- [ ] En vivo con la pantalla apagada o con Chrome en segundo plano: ver si el reloj y el control siguen bien al volver. Necesita una persona con el teléfono. (pasada en el celular, 25/12/2026)
- [ ] Escanear el QR de invitación con la cámara. El 25/12/2026 se leyó el código con un programa y se abrió esa misma dirección en el teléfono: funcionó. (pasada en el celular, 25/12/2026)
- [ ] «Completá este campo.» en rojo debajo del campo: verlo en un teléfono real con el teclado abierto. (antes de los testers, tanda 2, 26/12/2026)
- [ ] Aceptar «Instalar app» en Chrome. El chequeo de Chrome en el teléfono no dio ningún impedimento (25/12/2026). (pasada en el celular, 25/12/2026)
- [ ] Arrastrar una fila del editor con el pulgar, con una actividad abierta. Con el arrastre por cable funcionó (25/12/2026). (pasada en el celular, 25/12/2026)
- [ ] Lo que no llegó a probarse el 25/12/2026: enlace de invitación vencido, «mensaje + predicador» con el teclado, invitar a un equipo a un ensayo y aceptar desde ese equipo, «Consultar a esta formación», «Guardar e invitar», y en vivo «Interrumpir jornada», enviar un mensaje, la vista escenario, Imprimir y Descargar. (pasada en el celular, 25/12/2026) En la copia local, con el navegador a 360 px, ya se probaron consultar una formación, el mensaje a un equipo y el mensaje a escenario; en el teléfono siguen sin probar. (prueba por rol de quién ve qué, copia local, 29/12/2026)
- [ ] Tocar un día vacío del calendario de escritorio y ver los acordes en escritorio: en el teléfono no aplica. (Cierre del 10/12/2026, PR #352–#358)
- [ ] Relevamiento de UI (capturas). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Mirar esqueletos y fundidos de la tanda de fluidez ([PLAN-FLUIDEZ](PLAN-FLUIDEZ.md)). (prueba de fluidez, 15/12/2026) El 25/12/2026 no se pudo juzgar con capturas: hay que mirarlo en la mano.
- [ ] «Compartir programa»: mandar el PDF por WhatsApp y ver si llega con «reunión · día, hora»; WhatsApp puede descartar el texto. Y ver un correo en Tinta en Gmail, claro y oscuro, y que la app instalada muestre el logo nuevo en el ícono y al abrir (Android puede tardar). (un solo estilo para los mensajes, 30/12/2026)

### En un iPhone (4)

- [ ] iPhone/Safari (E12): S14, S17, S22, S24, S28 y PWA en pantalla de inicio. (Segunda pasada corta en el celular, 19/11/2026)
- [ ] Letra grande en iPhone: el texto de la app no sigue la letra del sistema (en Android sí, desde el 26/12/2026). Hay que probarlo en un iPhone real antes de decidir. (Letra grande, 26/12/2026)
- [ ] H3: falta `viewportFit: "cover"` en src/app/layout.tsx mientras `env(safe-area-inset-*)` se usa en 10+ sitios. Nota 29/11: no conviene sin un iPhone real (hay que ajustar el área segura de arriba). (h:574) (Auditoría de sensación nativa, 18/11/2026)
- [ ] Calendario: probar la suscripción con Google real y en iPhone. (04/12/2026) (Inicio y Avisos: lo que quedó de la revisión)

### Lector de pantalla, TalkBack y letra grande (6)

- [ ] Formaciones como Responsable y pantalla como Integrante, Coordinación y Pastor: sin medir. (Equipo simplificado, 03/12/2026)
  - Unido el 26/12/2026: medir también los textos con esos roles.
- [ ] Sin red, confirmar una respuesta tiraba toda la pantalla a «No pudimos cargar esta página» y «Reintentar» recuperaba al tercer toque (B10): hecho 09/12/2026 en `fix/errores-celular-09-12`. Falta: letra grande del sistema no agranda la página (B10, a verificar). (revisión con celular 09/12/2026, [informe](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md))
  - Unido el 26/12/2026: en la Bandeja sin conexión, al responder saltaba a la página de error del navegador (en emulación, sin service worker): repetir en el celular. (prueba completa por rol, 24/12/2026)
- [ ] Segunda pasada corta: TalkBack, letra grande y rotación reales, aceptación de invitación, feedback tras 10 min, instalación y sin red en iOS (`https` local), suplente y vista escenario del vivo. (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.2: «Te toca» vuelve a Respuestas: probablemente resuelto (hoy `disponibilidad/actions.ts` y `respuestas/confirm-tab.tsx` manejan `volver=personas`, `aqui` y `respuestas`). Falta verlo en pantalla a 375 px, en oscuro y con letra grande. (h:435) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Baja · R-23 · Personas con aviso · sev. 1: solo comprobable con lector de pantalla o navegador; el nodo viene de `loading-region.tsx` y `page-skeleton.tsx`. (h:313) (Defectos del recorrido en navegador, 13/11/2026)
- [ ] Probar con VoiceOver o TalkBack reales los anuncios del vivo, el foco y «Cargando la agenda»: solo se comprobó en el navegador. (Recorrido como usuario, 20/12/2026; primera carga 12/11/2026) _(3 ítems unidos el 22/12/2026)_

### En producción o con cuenta real (25)

- [ ] Pantallas en computadora: recorrerlas con cuentas reales y mirar la tarjeta del equipo en Inicio de un Responsable («Sin nadie», «Sin responder») con una reunión publicada; esos dos textos solo tienen pruebas. (escritorio, 31/12/2026)
- [ ] Siete ajustes de roles: con cuentas reales, un Responsable abre un borrador, el Pastor ve el setlist compartido y un integrante entra a Recursos. (siete ajustes de roles, 30/12/2026)
- [ ] Ingreso «Tu lugar»: entrar con una cuenta real, con contraseña y con Google hasta el final, y verlo en el teléfono con la letra del sistema grande y el teclado abierto. Con Google ya entró el propietario (30/12/2026); falta una cuenta nueva y con contraseña. (ingreso nuevo, 28/12/2026)
- [ ] ProDeck: la lectura de Crono US ya está instalada en la Mac del propietario (28/12/2026); falta crear la clave en Administración › Iglesia, ver el orden y el bloque en vivo en la cabina y medir cuánto tarda en producción. (lectura para ProDeck, 28/12/2026)
- [ ] Probar en producción el alta con aprobación (#410) de punta a punta: que un Responsable (no admin) pida una persona y Administración la apruebe y la rechace. El 12/12/2026 ya se comprobó sin guardar nada: ingreso, vista de lectura (responsables y canciones) y editor sobre un borrador; no había pedidos pendientes. (cierre y prueba en producción, 12/12/2026)
- [ ] Autor de las 326 canciones importadas con «Crédito pendiente»: completar desde `Creditos.csv` cuando se verifique. (importación del repertorio, 11/12/2026)
- [ ] Probar con una casilla real «cambió la fecha», «te sacaron» y «alguien se bajó», y los que nadie vio llegar desde el 21/12/2026: programa enviado a revisión y devuelto, aviso al Responsable al publicar, «No puedo» de un equipo sin Responsable y «Tu invitación vence», con su botón «Aceptar invitación». (UX por rol, 13/12/2026; correos y avisos, 21/12/2026)
- [ ] Ver en pantalla un cifrado real cargado por Música: que se vea por secciones, que transponga al tono de la reunión y que el aviso salga cuando falta el tono escrito o hay un acorde que no se entiende. Falta a mano y E2E. (Pendientes de la pasada en Android, 14/11/2026) En el Samsung (25/12/2026) la transposición salió bien y las secciones no: ver «Pasada en el celular».
- [ ] Hacer las cinco tareas de UX con personas (E11 parte b; hoja en `pasada-android-E11-tareas.md`). (Pendientes de la pasada en Android, 14/11/2026)
- [ ] En «Por aprobar» queda una cuenta sin persona vinculada («Matias»): revisarla. (prueba en producción, 12/12/2026)
- [ ] Datos reales en el directorio: sin evidencia de carga; depende de quién carga. (primera carga 12/11/2026, §1 Próximo a terminar)
- [ ] Revisar el estado en vivo real (reunión publicada y en curso) del seguimiento y del control: solo se vieron en borrador. Alineados el 10/12: cabecera del editor con punto, `back-link`, hueco bajo el título y «Programas paralelos». (Documentos y limpieza de código)
- [ ] **F1.2** · Recorrido autenticado en `/crono` sin crear datos: `/respuestas` (próximas primero y contador), `/personas` y `/mi-area/equipo` (botones según permiso), «Eliminar canción» solo para Responsable de Música y Administración, Administración › Solicitudes con el rol correcto. (faltafinal 11/12)
- [ ] `/mi-area` (revisada entera el 02/12/2026): falta probarla con roles Colaborador y Solo ve en una reunión con tareas. (Estándar de pantalla · tanda 3, 02/12/2026)
- [ ] **Permisos 3b:** «Editar funciones» de un Integrante de Programa ya no alcanza a otros equipos, ni en funciones ni en posiciones de una reunión (publicado el 12/12/2026, [#413](https://github.com/damianjure/cronounidos/pull/413)). Migraciones `20270121100000` a `20270121104000` aplicadas en producción. Falta probar con sesiones reales de cada rol. (auditoría de permisos del 10/12/2026; retomado el 12/12/2026)
- [ ] Recorrido general en producción con cuentas reales, sin registrar todavía: ingreso con Google, correo, tareas programadas (`pg_cron`), app instalada, segunda cuenta, sin red y volumen real de datos. (primera carga 12/11/2026, recorrido por rol 18/11/2026 y UI en el celular 24/11/2026) _(7 ítems unidos el 22/12/2026)_
  - Unido el 26/12/2026: incluye los recordatorios de `pg_cron`, que no tienen prueba en la base local.
- [ ] Verificación de E12 que falta (repaso del 12/11/2026 sobre la rama `integ/v2-e12-e13`): T4 y directorio vacío solo comprobables en navegador/cuentas reales. (primera carga 12/11/2026, §1)
- [ ] Probar en la app la variante «Cerrar sesión» de `/salida` (con sesión iniciada); hoy ningún enlace lleva a ella. (revisión de tres reglas, 12/12/2026)
- [ ] Las tres migraciones (`…0700`, `…0800`, `…0900`) están aplicadas al Supabase real, pero no se probó en producción con cuentas reales: conviene que Coordinación y un Responsable lo prueben una vez. (Asignar por rol, 19/12/2026)
- [ ] «Enlace para esta persona» y su código QR: probarlos de punta a punta con una cuenta real. (deudas técnicas, 25/12/2026)
- [ ] Respaldo diario de la base real: comprobar que la copia también llega fuera de la Mac, explicar en [RECUPERACION](RECUPERACION.md) cómo se restaura y decidir si suma los archivos subidos (hoy guarda solo los datos). (respaldo, 26/12/2026)
- [ ] **C69** · Probar con dos o tres personas del equipo, sin explicarles nada, si entienden «1 toque: puedo · 2 toques: no puedo». Si se traban, volver a un selector. (Mi servicio, 21/12/2026)
- [ ] **C92** · 12. Biblioteca de canciones (pedido del propietario): sugerencias al escribir el título hechas (`suggest_library_songs` en `songs-library.tsx`, 15/12/2026); los indicadores (BPM, letra, acordes) ya están en `src/components/songs/songs-library.tsx:419-428`; falta confirmarlos en pantalla. (h:370) (Pendientes de la pasada en Android, 14/11/2026) **Cotejo 30/12/2026:** Las dos cosas están en el código.
- [ ] **C157** · Probar el primer aviso real que manda la app desde «Crono US <avisos@unidos.digital>» (por ejemplo, publicar una reunión con alguien asignado) y que llegue a la bandeja de entrada. `cuenta@unidos.digital` ya se probó el 21/12/2026 con «Olvidé mi contraseña». (remitentes en unidos.digital, 21/12/2026)
- [ ] **C29** · Carga de personas en escritorio dio 500 y 504 una vez con la Mac saturada: repetir. (recorrido final por rol, 23/12/2026)

### En paneles externos (Supabase, Brevo, Google) (4)

- [ ] Confirmar en Brevo qué código devuelve cuando se acaba el crédito: la app frena la cola con 401, 402 y 403 sin haberlo visto en un caso real. (arreglo del rechazo del proveedor, 22/12/2026)
- [ ] Supabase real, «Max rows» (Project Settings › API): confirmar que es 1000. Con un valor menor, las listas largas seguirían cortadas sin aviso (`PAGE_SIZE` en `src/lib/read-all.ts`). (deuda técnica, 24/12/2026)
- [ ] Baja · Brevo: borrar las dos plantillas inactivas «Prueba logo», que se usaron para probar los remitentes. (remitentes con logo, 30/12/2026)

## Pruebas y deuda técnica

- [ ] Baja · 30 funciones de la base las llaman solo las pruebas (por ejemplo `save_advance_repertoire`, `request_live_interruption`, `swap_candidates`; `offer_days` y `remove_offered_day` ya están en C70). Sus pruebas se quedan mientras las funciones existan; retirarlas pide una migración. (revisión de pruebas, 01/01/2027)
- [ ] Baja · `scripts/medir-aire.mjs` marca dos falsas fallas: espera 0 px entre el título y las pestañas de la reunión (la regla del CSS es 16) y mide el título oculto de Contenidos. (entrega 1, 29/12/2026)
- [ ] Falta una prueba de pantalla de «Enlace para esta persona»: que «Unirse» muestre el nombre antes de confirmar, y que el botón aparezca en el equipo y en la ficha. La base sí está probada. (revisión de permisos, 24/12/2026)
- [ ] Baja · Dos mensajes que no dan la causa exacta: a una cuenta que quedó por aprobar, En vivo y el editor le dicen «Tu sesión venció»; y un enlace con usuario y contraseña recibe «Pegá un enlace que empiece con https://» (origen: revisión del código de los textos, 30/12/2026).
- [ ] Integración: un no Admin con `assign` no lee roles ajenos ni los guarda; `remove_team_member` sobre un Responsable. (Ficha de persona unificada, 03/12/2026)
- [ ] Pruebas RLS que faltan (#409; ya cubiertos Admin, integrante, Admin de otra organización, cuenta pendiente y `anon` en `tests/integration/editor.test.ts`): `get_program_people` con editor no admin y con permisos incompletos; revisión publicada ya reemplazada; otra organización contra una publicada; ensayo de equipo y programa paralelo; `get_program_parts` con persona fuera del directorio. (revisión RLS, 12/12/2026)
- [ ] Falta la prueba RLS de una persona de otro equipo asignada a un borrador de equipo (el mismo filtro la cubre, no está reproducida). (Cronograma y Calendario: revisión de flujo, 04/12/2026)
- [ ] Etapa 3.6: dos avisos de la revisión: los tests cubren membresía pendiente; falta el caso sin `approved_at` y el de revisión viva contra publicada (verificado 05/12/2026). (h:440) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Etapa 3.5: dos avisos de la revisión: los tests de `meeting-summary-team` no cubren `meeting_live_state` ni `rehearsal_ok` (verificado 05/12/2026). (h:437) (Pendientes de la pasada en Android, 14/11/2026)
- [ ] Los toasts quedan debajo de cualquier `<dialog>` abierto con `showModal()`: hecho para los 2 avisos del panel de detalle (salen dentro del panel si hay un diálogo abierto); falta verlo en navegador. Los demás avisos ya escriben dentro del diálogo. (h:583) (Auditoría de sensación nativa, 18/11/2026)
- [ ] La copia sin conexión de la reunión no trae a los responsables de cada actividad para quien solo sirve. Las canciones ya son las del Setlist (25/12/2026). (Decisiones antes de los testers, 22/12/2026)
- [ ] Baja · Probar `setTeamMeetingBaseArchived` con dato inválido y con error de la base. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Probar `saveTeamMeetingBase` al editar con `id`. (Cobertura menor señalada por la revisión nativa, 04/12/2026)
- [ ] Baja · Mirar si hay filas de `repertoire_items` con `musical_key` fuera de la lista de 26 tonos: el trigger nuevo haría fallar cualquier actualización de esa fila. (revisión de seguridad, 15/12/2026)
- [ ] Baja · No se pueden borrar los acordes de una canción (`chords_format_ok('')` da falso), aunque el comentario del código sugiere que sí. (revisión de seguridad, 15/12/2026)
- [ ] Baja · Tests de seguridad que el revisor no confirmó que existan: Responsable de otro equipo sin permiso de ensayo, `chords_key` oculto para quien no es de Música y `undo_song_chords` sin cruzar organizaciones. (revisión de seguridad, 15/12/2026)
- [ ] Retirar los restos de la función de intercambios entre integrantes: `src/lib/member-swap-proposals.ts` se borró el 20/12/2026 (ddb7b61); `tests/e2e-auth/swaps.spec.ts`, el 24/12/2026; el 01/01/2027 salieron las dos acciones que ya nadie llamaba (proponer y cancelar). Quedan `swap_candidates` en la migración `20261022150100` y sus textos en `lib/bandeja-mensajes.ts` y `lib/bandeja-lectura.ts`. (#495, 16/12/2026)
- [ ] No se midió aire a 360 px del enlace nuevo de la ficha ni de la pastilla «Falta quién lidere» del resumen (cambio de texto más largo). (Asignar por rol, 19/12/2026)
- [ ] Baja · De la revisión de la parte de base de datos: registrar el error cuando falla `unreachable_people` en `src/lib/editor/server.ts` (hoy el editor vuelve a ofrecer a todos sin avisar), sumar el enlace cancelado a `tests/unirse-anonymous.test.ts` (visto en la app) y probar que ofrecer otra vez un día ya ofrecido levanta el «No puedo» (si no, solo se pregunta una vez más). (26/12/2026)
- [ ] Baja · Si alguien aprueba un cambio en el mismo instante en que sacan del equipo a esa persona, una de las dos acciones puede fallar y hay que repetirla: `decide_swap` y `remove_team_member` bloquean en distinto orden. (revisión de permisos, 26/12/2026)
- [ ] Baja · Quitar `public_meeting_header` y `public_meeting_place`: ya no las usa la app. Con una migración nueva, después de publicar el enlace de una reunión. (enlace de una reunión, 27/12/2026)
- [ ] Quedó sin recorrer de punta a punta: «Pedir para otro equipo» (solo se abrió la hoja), cerrar la reunión en vivo e interrumpir la jornada. (prueba por rol de quién ve qué, copia local, 29/12/2026)

## Fuera de alcance por ahora (tercera etapa: varias iglesias)

Decidido el 15/12/2026: lo que solo importa al sumar una segunda iglesia queda para una tercera etapa y no se hace ahora.

- [ ] Baja · `accessContext.membership` no filtra por organización (baja, aviso de la revisión): sin acotar a ACCESS_REQUEST_ORG_SLUG. (h:640) (Arreglos antes de seguir con el teléfono, 18/11/2026)
  - Unido el 26/12/2026: la lectura de avisos tampoco filtra por iglesia; quien esté en dos vería los suyos de ambas.
  - Unido el 31/12/2026: «Correos con problema» (Diagnóstico) tampoco separa por iglesia: el Admin de una vería los correos fallidos de alguien que está en dos, sin direcciones ni contenido. El propietario decidió no hacerlo ahora.
  - Repetido en otra sección: (ownMembership sin org; baja: hay una sola iglesia). Hecho: my-teams ya filtra `teams.active`; `set_primary_function` exige persona activa (migración 20261221090000, aplicada en producción). (h:788) (Verificación contra el código, 20/11/2026)
- [ ] Blindar las funciones RPC (hallazgo de `rls-reviewer`, E14): ningún test cross-org de SECURITY DEFINER. Decisión 30/11: se hace antes de sumar una segunda iglesia; con una sola no protege a nadie. (h:168) (primera carga 12/11/2026, §4)

## Notas vigentes

- **«Letras» (29/11/2026):** al crear «Letras» en Multimedia hay que ponerle `role_code = 'letras'` a mano (no hay pantalla para eso); migración `20261217110000_roles_code_letras.sql`, aplicada a producción.
- **Producción (29/11/2026):** `supabase migration list --remote` mostraba todas las migraciones locales aplicadas hasta `20261220090000`; al 30/12/2026 la última del repo y de la base real es `20270218141600` (ver [STATUS](STATUS.md)); al 21/12/2026 era `20270218122000` (las seis de «Simplificar por rol» están aplicadas). Lo que sigue pendiente de esas migraciones es su revisión nativa de permisos y verlas en pantalla real. Falta además la revisión nativa independiente de la migración de dirección de la iglesia (`20261219090000_church_address.sql`).
- **Turnos (29/11/2026):** no se hace «turnos de equipo»: se extiende lo existente (calendario con nombres desde `team_offered_days` y, en Puestos, «· ofreció este día» en el selector de «Persona del equipo», #283). Respaldo de la rama vieja: `~/Documents/ChatGPT/Crono Unidos/.archivo/respaldos/team-shift-plan-2026-11-29.bundle`.
- **Escrituras al mostrar una pantalla (16/12/2026, decisión del propietario):** Inicio ya no escribe al renderizarse (#485). Dos lugares siguen escribiendo al mostrarse y **se dejan así a propósito**: no son tareas. `/pendiente` reclama la invitación (`claim_my_invitation`) porque el resultado decide la pantalla; moverlo haría ver un instante «Estamos revisando tu cuenta» en la primera entrada de quien llega por invitación, o exigiría tocar contraseña, Google y el enlace de confirmación. Disponibilidad crea la persona (`ensure_my_person`) solo si la cuenta todavía no tiene; como Inicio ya la crea al entrar, casi nunca ocurre y queda como red de seguridad. (PR #485, 16/12/2026)
- **Nuevos pendientes:** se agregan en el tema que corresponda, con su origen y fecha entre paréntesis; lo terminado se mueve a [PENDIENTES-HISTORIAL.md](PENDIENTES-HISTORIAL.md).
