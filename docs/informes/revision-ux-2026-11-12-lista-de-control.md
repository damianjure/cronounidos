# Lista de control: revisión de UX del 12/11/2026 (producción)

Origen: «Arreglar UX — datos de prueba y hallazgos» (12/11/2026, hecha en producción por la interfaz, 60 hallazgos). Se usa de dos maneras en la pasada en Android (14/11/2026): como **modelo del formato del informe** (qué se hizo · pendiente · fricciones por pantalla · arreglos numerados · no probado · datos a borrar) y como **lista de control**: cada ítem se vuelve a mirar en la etapa de su pantalla y se marca `sigue igual`, `corregido`, `no aplica en local` o `no se pudo ver`.

Estado inicial de toda la columna «Hoy»: sin verificar. Se completa durante la pasada.

| N.º | Pantalla | Qué marcó la revisión | Etapa | Hoy |
| --- | --- | --- | --- | --- |
| 1 | Alta de persona | La casilla de equipo marcada no se ve en tema oscuro | E3 | corregido en lo visto (en tema oscuro la casilla marcada se distingue) |
| 2 | Alta de persona | «Funciones en Música»: «Podés agregarlo como integrante» no explica qué hacer | E3 | no se pudo ver |
| 3 | Alta de persona | «Nivel de acceso por equipo» aparece en un alta que dice no dar permisos | E3 | corregido (el alta ya dice «No cambian sus permisos de acceso») |
| 4 | Nueva reunión | El selector «Tipo» queda vacío, sin enlace ni explicación; ninguna pantalla crea tipos de reunión | E4 | corregido (el selector lista tipos y hay enlace a catálogos) |
| 5 | Editor | Solo «Actividad personalizada»; nombre y 5 min por defecto; el detalle se abre solo tras crear | E4 | corregido (hay tipos; el detalle se abre al crear) |
| 6 | Editor | Tocar una actividad abre una vista de lectura; hay que pulsar «Editar actividad» | E4 | sigue igual (tras guardar queda una vista de lectura con «Editar actividad») |
| 7 | Editor | «Equipo del responsable» no filtra personas; «Rol» solo ofrece «Sin rol» | E4 | parcial: «Rol» ya filtra por equipo; la persona no |
| 8 | Editor | «Guardar actividad» deja el diálogo abierto; la confirmación es un aviso aparte | E4 | parcial: al crear aparece aviso «Actividad agregada al borrador»; al guardar el diálogo queda abierto sin aviso |
| 9 | Editor | A 1024 px usa el diseño móvil; «Programas paralelos» encima del título | E4 / E12 | no se probó (E12) |
| 10 | Editor / Historial | Cargas de 10–20 s con «Cargando la agenda» sin progreso | E4 | no se reproduce en local (200 bloques: 1,5 s) |
| 11 | Editor | «Publicar» se habilita con una actividad, junto a «Guardar ahora», sin confirmar | E4 | corregido (deshabilitado sin actividades; pide confirmar) |
| 12 | Editor | Publicación no intencionada de un borrador sin causa identificada | E4 | no aplica en local |
| 13 | Duplicar | La acción está al final del editor; no está en el menú ⋯ de la lista ni del pie | E4 | parcial: en el menú ⋯ del pie («Opciones para duplicar»); no en la lista |
| 14 | Duplicar | La copia conserva la fecha y solo agrega «(copia)»; no pide fecha nueva | E4 | sigue igual (misma fecha, «(copia)» y entra en la serie) |
| 15 | Menú ⋯ del pie (móvil) | La hoja tapa el contenido y no se cierra con Escape; mezcla destinos | E4 | corregido (Escape lo cierra; acciones agrupadas) |
| 16 | Menú ⋯ de la lista | Se corta en el borde derecho en móvil; «Cancelar» pegado a lo normal | E4 | corregido (cabe en 411 px) |
| 17 | Editor de publicada | «Borrador · hay versión publicada» y «Publicar» siempre activo | E4 | sigue igual («Publicar» activo con «sin cambios pendientes») |
| 18 | Invitar (Administración) | Solo nombre y correo; sin perfil ni equipo; dos caminos de invitar con distinto poder | E1 | — |
| 19 | Invitar | Al volver atrás se pierde lo escrito; tras confirmar vuelve al formulario vacío | E1 | — |
| 20 | Aprobar ficha | «Vincular con» sin buscador, sin equipo ni estado de cuenta, orden raro | E1 | — |
| 21 | Aprobar ficha | «Rol por área» son 6 selects; vocabulario distinto (rol por área / nivel de acceso / integrante / colabora) | E1 | — |
| 22 | Aprobar ficha | «Resumen de lo guardado» debajo del botón; aviso de «pendiente» al fondo; sin «Cancelar» | E1 | — |
| 23 | Aprobar ficha | Tras guardar se queda en la misma pantalla (pedido: toast y volver a Personas) | E1 | — |
| 24 | Inicio | Un borrador aparece como «Próxima reunión»; dos avisos del mismo asunto; chip cortado en móvil | E2 | corregido en lo visto: «Próxima reunión» es la publicada; el resto no se revisó |
| 25 | Títulos | «Dia» sin tilde en Inicio/Mi área/Calendario y «Día» en el editor | E2 | no se vio «Dia» sin tilde en Calendario |
| 26 | Mi área | Entra en un equipo donde la cuenta no tiene rol; un «Guardar» por bloque; estado del área sin explicar | E5 | sigue igual (un «Guardar» por bloque; Admin entra en la primera área aunque lo avisa) |
| 27 | Calendario | Subtítulo técnico; «+» sin etiqueta (30 iguales); días con reunión solo por color | E2 | no se probó |
| 28 | Confirmaciones | «Sin equipo, Sin rol» en asignaciones del editor; acciones repetidas; quien respondió sigue en «Pendientes» | E5 | sigue igual (quien respondió sigue en «Pendientes»; abre por defecto la reunión pasada) |
| 29 | Confirmaciones | «Avisar que no puedo» no se desactiva sin motivo; salto de scroll al responder | E5 | sigue igual («Avisar que no puedo» activo sin motivo) |
| 30 | Mi disponibilidad | Permite vincularse a cualquier persona del directorio sin confirmación | E5 | no se probó |
| 31 | Feedback | Texto largo pesa más que el formulario; sin toast; sin hora de envío | E9 | no se probó (el feedback abre 10 min después del cierre) |
| 32 | Canciones | «+ Agregar» lejos de «Gestionar canciones»; diferencia poco clara | E3 | sigue igual |
| 33 | Repertorio y material | Vacío sin llamada a la acción | E3 / E5 | corregido en repertorio («Agregá la primera desde el buscador») |
| 34 | Pedidos | Formulario ocupa el vacío; «Para» lista los 6 equipos; éxito como franja y no toast; no se ve quién respondió | E5 | parcial: se ve «respondió Andrés Molina» y el formulario está plegado; «Para» sigue listando el propio equipo; éxito como franja |
| 35 | Notas entre equipos | «Eliminar nota y respuestas» junto a «Archivar» sin confirmación; reunión no se preselecciona | E5 | sigue igual: «Eliminar nota y respuestas» borra sin pedir confirmación |
| 36 | Avisos | «Agregar a mi calendario» aparece sin nada que agregar | E5 | corregido (el botón solo aparece con asignaciones) |
| 37 | Personas › Equipos | «0 roles» en todos, «integrantes visibles» sin explicar; tres altas en una pantalla; carga lenta | E3 | corregido «0 roles»; sigue «integrantes visibles» y «1 integrantes» |
| 38 | Personas › Accesos | Casi solo texto; hay que pasar por una pantalla intermedia | E1 | — |
| 39 | Más (móvil) | «Administración» duplicado; «Próxima» suelto | E2 | no se probó |
| 40 | Agenda pública | Sin título de la reunión; no distingue canceladas/pasadas | E2 | sigue igual (la agenda pública no muestra el título; solo lista reuniones futuras) |
| 41 | Reportes | Vacío con todo en cero sin decir qué falta; campos sin valor visible | E10 | corregido (ya dice «Cobertura: sin puestos requeridos en el período» y muestra cifras con rango) |
| 42 | Diagnóstico | Jerga («p95», «ms»); sin gravedad ni qué hacer; grupos cerrados | E10 | sigue igual («p95», «ms», sin gravedad ni qué hacer; grupos ahora abiertos) |
| 43 | Puestos | Página aparte sin indicador de carga; faltan roles por equipo y no lo dice; formulario repetido 6 veces; «Asignar» confuso | E4 | parcial: carga 1,1 s; roles por equipo no revisados |
| 44 | Roles generales | Sin aviso de éxito; el rol aparece fuera de vista | E3 | corregido («Directorio actualizado.») |
| 45 | Vivo | «Cortar ya» junto a mensajes; «Mostrar en escenario» se desactiva sin aviso; mensaje no se limpia al cerrar | E7 | sigue igual («Cortar ya» entre los mensajes rápidos; «Mostrar en escenario» desactivado sin explicar; el mensaje sigue en pantalla tras cerrar) |
| 46 | Vivo | Inicio fuera de fecha sin advertencia; «75 h adelantado» | E7 | parcial: ahora avisa «Programada para otro día»; el cierre sigue diciendo «23 h 19 min adelantado» |
| 47 | Vivo | «Quiénes intervienen» omite a quien dijo «No puedo»; panel de cierre tapa contenido; «Salir» sin confirmar | E7 | parcial: el panel de cierre pide casilla de confirmación pero tapa contenido; «Salir» no se probó |
| 48 | Vista escenario | Botón sin cambio visible al inicio; icono de salir sin etiqueta | E7 | no se probó |
| 49 | Tipo de actividad | Crear uno redirige a 404 (falta el prefijo `/crono`); sin forma de agregar campos | E3 | corregido (redirige a `?tipo=1` y permite agregar campos) |
| 50 | Editor | Diálogo «Nueva sección» en blanco tras crear un encabezado | E4 | corregido (pide el nombre del encabezado) |
| 51 | Programa paralelo | Crea una reunión aparte sin avisarlo | E4 | sigue igual (crea otra reunión y navega sin avisar) |
| 52 | Plantillas | Crear desde plantilla copia también las personas sin preguntar | E4 | sigue igual (la copia desde plantilla trae a las personas) |
| 53 | Cancelar reunión | Diálogo con estilo distinto al resto | E4 | corregido en estilo (igual que Publicar); el botón de confirmar es verde, no de peligro |
| 54 | Participantes vs responsables | La diferencia no se explica | E4 | no se probó |
| 55 | Mi equipo | `/mi-equipo` da 404 aunque el menú dice «Mi equipo»; «Agregar tarea» colapsado sin pista; propuesta enviada no se ve | E5 | parcial: `/mi-equipo` da 404 pero el menú lleva a `/mi-area`; «Agregar tarea» ya se ve |
| 56 | Ficha de persona | Al desactivar, la casilla «Activo» queda tildada; «Eliminar» da error sin decir dónde se usa | E3 | sigue igual (error genérico «El registro está en uso…»); casilla «Activo» no verificada |
| 57 | Ficha de equipo | «0 roles del equipo» vs funciones; chips que no parecen botones | E3 | no se pudo ver |
| 58 | Asignación | Una persona asignada en el editor debería traer su equipo por defecto | E4 | no se probó |
| 59 | Cuentas | Cuentas aprobadas sin persona propia (rama `fix/vinculo-cuenta-persona`) | E1 | — |
| 60 | Configuración | «Instalar app» sin motivo cuando no hay instalador; enlace «Abrir» del estado del sistema visible a cualquiera | E8 / E12 | parcial: «Instalar app» abre pasos guiados y «Abrir» solo lo ve administración; «Instalar app» aparece a todos |

Notas de aplicabilidad: los ítems 12, 19 (parte de correo), 36 y 59 dependen de producción (datos reales, correos, cuentas sin persona); en local se reproducen con la organización de prueba o se marcan `no aplica en local`.
