# Revisión de textos de Crono US — 30/10/2026

Diagnóstico, sin cambios de código. Fuente: todo el texto visible de `src/app` y `src/components` (sin `/demo`), más capturas de producción en celular. Cada fila dice qué hay hoy y qué proponemos.

## Reglas para todas las pantallas

1. **Dato primero, acción después, explicación solo si alguien la pide.** Las reglas del sistema van detrás de un «¿Cómo funciona?» o aparecen en el momento de la acción, no como párrafo fijo.
2. **Sin bajada bajo el título** salvo que agregue un dato (un número, una fecha, un estado). «Tu espacio de trabajo, a tu manera» no agrega nada.
3. **Fechas cortas y humanas:** «Sáb 31 oct · 19:00», no «31 de octubre de 2026». El año solo cuando no es el actual.
4. **Errores en dos partes:** qué pasó + qué hacer. Nunca nombres técnicos (Supabase, migraciones, Realtime, snapshot, PWA, HTTPS, atómica, `docs/SETUP.md`).
5. **No explicar lo que no pasa.** Frases como «No se envían mensajes», «No crea una cuenta», «No pedimos acceso a Drive», «sin exponer datos personales» generan dudas en vez de quitarlas. Se dicen una sola vez, donde alguien pregunta.
6. **Botones con verbo y objeto corto:** «Confirmo», «No puedo», «Publicar», «Guardar». Nada de «Confirmar y guardar e invitar».
7. **Estados vacíos como invitación:** qué va a aparecer y el botón para empezar. Nada de «Nadie.» o «Todavía no hay registros.».
8. **Un solo nombre para cada cosa:** elegir entre *reunión* y *encuentro*, entre *actividad* y *bloque*, entre *Admin*, *administración* y *administrador*, y entre *Producción* y *planificación*. Hoy se mezclan en la misma pantalla.
9. **Límites de caracteres solo cuando se pasan:** «hasta 300 caracteres» va en el error o en un contador, no en la etiqueta.
10. **Sacar `Los campos marcados con * son obligatorios.`** de los formularios donde todos los campos son obligatorios, y marcar solo los opcionales con «(opcional)».

## Terminología a unificar

Todo texto que hoy dice «planificación», «quien planifica» o «un planificador» pasa a decir **Producción**. El rol de permisos «Planificador» se renombra en la interfaz a «Producción»; el identificador interno no cambia.

| Hoy se usa | Propuesta |
|---|---|
| reunión / encuentro | **reunión** |
| actividad / bloque | **actividad** para quien usa la app; *bloque* solo en el editor |
| Admin / administración / administrador | **Admin** como rol; «quien administra» en frases |
| Producción / planificación / quien planifica | **Producción** (confirmado por el propietario el 30/10/2026: son las mismas personas) |
| Mi espacio / Inicio del equipo / Tu cuenta | **Inicio** |
| No disponible / No puedo / No puede | **No puedo** (respuesta), **No disponible** (estado) |

## Por pantalla

### Públicas y acceso

**Agenda pública (`/`)**
| Hoy | Propuesta |
|---|---|
| «Nos encontramos. Nos organizamos.» | «Agenda» con «Unidos para Servir» arriba, chico |
| «Agenda de reuniones de Unidos para Servir.» | Se integra arriba; sale |
| Chip «Agenda pública» | Sale |
| «Coordinación de equipos / El plan que nos une / Si sos parte de un equipo, ingresá…» | «¿Servís en un equipo?» + botón «Ingresar» |
| «Solo lo necesario / Esta agenda no comparte personas, notas…» | Sale |
| «Horarios según la zona de cada reunión. Por defecto, Buenos Aires.» | Solo si la reunión es de otra zona: «Hora de Madrid» junto al horario |
| «No se pudo cargar la agenda… verificá las migraciones de Supabase.» | «No pudimos cargar la agenda. Probá de nuevo en un rato.» |
| «Ahora» en una reunión futura | Bug: mostrar solo durante la reunión en vivo |
| Shell: «Un mismo plan. / Cada equipo en su lugar.» | Sale (es el mismo patrón de eslogan) |

**Ingresar / Registro / Recuperar / Actualizar clave**
| Hoy | Propuesta |
|---|---|
| «Ingresar a mi cuenta» (título y botón) | Título «Ingresar», botón «Ingresar» |
| «Usá el correo de tu cuenta de Crono US.» | Sale |
| «Los campos marcados con * son obligatorios.» | Sale |
| «O continuá con Google» | Google arriba; separador «o con tu correo» |
| «Una cuenta nueva igualmente necesita aprobación. No pedimos acceso a Drive.» | «Si es tu primera vez, un líder aprueba tu cuenta.» |
| «El registro no habilita acceso interno: tu cuenta necesita aprobación.» | «Después de crearla, un líder aprueba tu cuenta.» |
| «Nombre visible» | «Tu nombre» |
| «Al menos 10 caracteres.» | Ok; mostrar como ayuda del campo |
| «Elegir nueva contraseña» / «Actualizar contraseña» | «Nueva contraseña» / «Guardar contraseña» |
| «Falta conectar Supabase para verificar el enlace.» | «Este enlace no funciona ahora. Pedí uno nuevo.» |

**Pendiente (`/pendiente`)**
| Hoy | Propuesta |
|---|---|
| «Verificar el correo es el primer paso. Un administrador debe aprobar tu membresía…» | «Un líder tiene que aprobar tu cuenta. Te avisamos por correo.» |
| «Identificador de la organización» | Revisar si alguien lo conoce; si no, sacar el campo o explicar dónde se obtiene |
| «Solicitud registrada. Esperá la aprobación del administrador.» | «Listo, pedido enviado.» |

**Salida (`/salida`)**
| Hoy | Propuesta |
|---|---|
| «…no pudimos confirmar el borrado de la copia local. Cerrá otras pestañas de Crono y reintentá antes de compartir este dispositivo.» | «Cerrá las otras pestañas de Crono y tocá Reintentar.» |
| «Limpiando cachés del dispositivo…» | «Cerrando sesión…» |
| «Reintentar limpieza» | «Reintentar» |

**Errores globales**
| Hoy | Propuesta |
|---|---|
| «Revisá tu conexión y volvé a intentar. Si el problema continúa, avisale a la persona que administra Crono US.» | Ok, acortar: «Revisá tu conexión. Si sigue, avisale a un líder.» |
| `Cargando página` (único estado de carga) | Esqueleto por pantalla; sin texto |

### Uso diario

**Inicio (`/inicio`)**
| Hoy | Propuesta |
|---|---|
| «Inicio del equipo» + «El cronograma y tus equipos, en un mismo lugar.» | Título = próxima reunión («Sáb 31 oct · 19:00 / Reunión de oración») |
| «PRÓXIMA REUNIÓN» | Sale |
| «31 de octubre de 2026 · Borrador · 0 de 6 áreas listas» | Chip «Borrador» + «Faltan las 6 áreas» |
| «Para hacer» + chip «Áreas» + «6 áreas pendientes» | Un solo bloque «Áreas sin preparar» con la lista |
| «Preparación por área» + «Es aparte de la cobertura de personas.» | Sale la aclaración |
| «Así quedó tu cuenta» / «Entendido» | «Tu cuenta está lista» + resumen de rol; «Listo» |
| «Tu próximo paso» + «Prepará el próximo encuentro y publicá el cronograma cuando esté listo.» | Un botón: «Preparar la reunión del sábado» |
| «No pudimos cargar… Probá de nuevo en un rato.» (×4) | Ok; unificar en un solo aviso por pantalla |
| «No hay próximos encuentros disponibles con tus permisos.» | «No tenés reuniones próximas.» |
| «Agregar mis asignaciones a mi calendario» | «Agregar a mi calendario» |

**Avisos (`/avisos`)**
| Hoy | Propuesta |
|---|---|
| «Tus asignaciones, sus cambios y, si planificás, las respuestas que necesitan atención.» | Sale; mostrar «3 sin leer» |
| «Motivo si no podés (obligatorio para “No puedo”)» | Pedirlo recién al tocar «No puedo» |
| «Pediste un cambio: espera la decisión de planificación.» | «Pediste un cambio. Te avisamos cuando lo resuelvan.» |
| «Respondiste que no estás disponible. Quien planifica verá el puesto sin cubrir.» | «Listo, avisamos que no podés.» |
| «Tu respuesta quedó guardada, pero no pudimos marcar el aviso como leído. No hace falta responder de nuevo.» | «Respuesta guardada.» (el leído es un detalle interno) |
| «La persona propuesta marcó que no está disponible ese día. Registrá el motivo desde Puestos antes de aprobar.» | «Esa persona no puede ese día. Elegí otra o anotá el motivo en Puestos.» |

**Confirmaciones (`/confirmaciones`)**
| Hoy | Propuesta |
|---|---|
| «Respondé tus asignaciones o gestioná las de los equipos que tenés autorizados.» | «Tenés N puestos por responder» |
| Lista de enlaces «25 de octubre de 2026 · DEMO 01 · …» | Selector de fechas cortas: «Sáb 25 · Mar 28 · Sáb 31» |
| «Participantes y grupos de esta reunión / Gestionar puestos, reemplazos y solapamientos» | Botón «Gestionar puestos» |
| Párrafo «Las respuestas corresponden al plan vigente…» | «¿Qué pasa si digo que no puedo?» desplegable, con una frase |
| «Confirmar que no estoy disponible» | «No puedo» |
| «Motivo (obligatorio, hasta 300 caracteres)» | «¿Por qué?» + contador |
| «Respuestas guardadas. Los cambios anteriores permanecen en el historial.» | «Respuestas guardadas.» |
| «No disponible en todos» / «Todos pendientes» | «No puedo en ninguno» / «Volver todo a pendiente» |
| «Retirada del plan publicado» | «Ya no está en el programa» |

**Calendario (`/calendario`)**
| Hoy | Propuesta |
|---|---|
| «Tipo de reunión y cobertura de puestos requeridos; no incluye los opcionales.» | Sale; leyenda en «Cómo leer los colores» |
| «Mitad izquierda: cobertura · mitad derecha: tipo de reunión» | Leyenda visual con muestras, sin frase |
| «Hay cambios sin publicar; esta cobertura usa el plan vigente.» | «Con cambios sin publicar» como chip |
| «No se pudieron incluir los participantes: la cobertura mostrada puede estar incompleta.» | «Faltan datos de participantes; la cobertura puede estar incompleta.» |

**Disponibilidad (`/disponibilidad`)**
| Hoy | Propuesta |
|---|---|
| «Marcá los días en que no podés servir. Quien planifica lo verá antes de asignarte.» | Ok (es la única explicación útil de la pantalla) |
| «Tu cuenta todavía no está vinculada a una persona del directorio. Pedile a administración que la vincule…» | «Pedile a un líder que vincule tu cuenta para cargar tus días.» |
| «Revisá las fechas: la final no puede ser anterior a la inicial, hasta 180 días por vez y no en el pasado.» | Un error por caso: «La fecha final es anterior a la inicial.» |
| «Días guardados. Planificación los verá al asignar.» | «Días guardados.» |

**Mi feedback (`/feedback`)**
| Hoy | Propuesta |
|---|---|
| «Tus solicitudes aparecen a partir de diez minutos del cierre efectivo de una reunión.» | «Después de cada reunión te pedimos tu opinión.» |
| «Solo administradores pueden consultar las respuestas. Después de enviar verás el estado…» | «Solo lo leen los líderes.» |
| «No hace falta mantener esta página abierta: los avisos se generan desde el servidor.» | Sale |
| «No incluyas contraseñas ni datos sensibles de otras personas. El borrador permanece solo mientras…» | Sale |
| «Comentario opcional (máximo 500 caracteres)» | «¿Algo para contarnos? (opcional)» + contador |

**Más (`/mas`) y Configuración (`/configuracion`)**
| Hoy | Propuesta |
|---|---|
| «Tu espacio de trabajo, a tu manera.» | Sale |
| «La elección queda guardada en este navegador.» | Sale |
| «Conexión y puesta en marcha / Consultá docs/SETUP.md y docs/SPRINTS-0-1.md…» | Sacar de la app; solo para desarrolladores |
| «America/Argentina/Buenos_Aires» | «Buenos Aires (GMT−3)» |
| «Visualización de la aplicación / Probá el formato móvil desde esta computadora…» | «Ver como celular» |
| Instalar app: 5 párrafos de guía + «La instalación requiere HTTPS (o localhost para pruebas)…» | Pasos de 1 línea por plataforma; sacar la nota técnica |

### Cronograma y edición

**Cronograma (`/cronograma`)**
| Hoy | Propuesta |
|---|---|
| «Prepará cada encuentro sin cambiar lo que ya está publicado.» | Sale |
| «Buscar reunión» (etiqueta) + «Nombre de la reunión» + botón «Buscar» | Un campo con lupa, sin botón |
| «Estado / Todos los estados» | Chip «Todas ▾» |
| «Tipos y plantillas» / «Contenidos» como botones | Menú «…» |
| «Ver cronograma» / «Abrir editor» en cada fila | La fila entera abre; editar dentro |
| «Datos inválidos.» | «Revisá los filtros.» |

**Nueva reunión**
| Hoy | Propuesta |
|---|---|
| «Repetir cada semana hasta (opcional)» + «Crea hasta 12 reuniones iguales, una por semana.» | «Repetir cada semana» (casilla) → fecha final |
| «Las tareas de las áreas se copian siempre, sin personas asignadas.» | Sale |
| «Crear borrador» | Ok |

**Editor de reunión (`/cronograma/[id]`)**
| Hoy | Propuesta |
|---|---|
| «Borrador guardado. La agenda publicada no cambió.» | «Borrador guardado.» |
| «¿Publicar los cambios? / Reemplazan la agenda que ven los lectores…» | «¿Publicar? Todos van a ver esta versión.» |
| «Arrastrá desde el handle o usá las flechas…» | «Arrastrá desde ⋮⋮ o usá las flechas.» (sin «handle») |
| «Tiempo sin actividad: suma su duración y corre los horarios siguientes.» | «Pausa» con ayuda en el ícono |
| «Hay una versión nueva de este tipo. Esta instancia conserva su definición…» | «Este tipo cambió. ¿Actualizar esta actividad?» |
| «Los valores incompatibles se quitarán del borrador…» | «Algunos campos se van a borrar.» |
| «Comienza a los (segundos)» / «Duración (segundos)» | Minutos, igual que el resto |
| «Indicación para en vivo / La ve quien opera… Máximo 140 caracteres.» | «Nota para el vivo» + contador |
| «Opciones avanzadas» | Ok |
| «Elegí qué copiar. Todas las confirmaciones de la copia vuelven a Pendiente.» | «Elegí qué copiar. Las confirmaciones empiezan de cero.» |
| «Movimiento en cola: se guarda al terminar el guardado actual.» | Sin texto; solo indicador de guardado |

**Ver (`/cronograma/[id]/ver`)**
| Hoy | Propuesta |
|---|---|
| «Estás viendo la versión publicada, no el borrador de edición.» | Chip «Publicada» |
| «Hay cambios sin publicar. Podés revisarlos desde Editar cronograma.» | «Hay cambios sin publicar · Ver» |
| «Borrador · No publicado» | «Borrador» |
| «Personas asignadas a esta actividad y visibles para tu cuenta. No es el directorio completo del equipo.» | Sale |

**Puestos (`/cronograma/[id]/puestos`)**
| Hoy | Propuesta |
|---|---|
| «Los puestos y su cobertura son operativos: se actualizan inmediatamente. No modifican las actividades publicadas…» | Sale |
| «Se compara el borrador de esta reunión con los planes vigentes de otras reuniones. Para resolver: …» | «Personas en dos lugares a la vez» + acción por fila |
| «Solapamientos» | «Cruces de horario» |
| «Requiere revisión por un responsable con acceso a ambas asignaciones.» | «Lo tiene que revisar un líder de ambos equipos.» |
| «Los reemplazos de actividades se guardan en el borrador. La persona publicada…» | Sale |
| «Eliminar puesto sin historial» | «Eliminar puesto» |
| «El motivo de la excepción debe tener entre 10 y 2000 caracteres, sin contar espacios…» | «Escribí un motivo un poco más largo.» |

**Participantes (`/cronograma/[id]/participantes`)**
| Hoy | Propuesta |
|---|---|
| «— o elegí un grupo —» | Pestañas «Persona / Grupo» |
| «Motivo de excepción de disponibilidad (opcional, solo para una persona)» | Pedirlo solo si la persona no está disponible |
| «Sin cuenta: confirma Producción.» | «Sin cuenta · confirma Producción» como chip |
| «No puede» | «No puede» (estado de otro) — ok |

**Contenido del equipo (`/cronograma/[id]/equipos/[teamId]`)**
| Hoy | Propuesta |
|---|---|
| «Guardar crea un borrador nuevo; si la reunión está publicada, su versión visible sigue intacta… No se envían datos de otros equipos a esta página.» | Sale; chip «Borrador» al guardar |
| «Se quita solo del borrador de este bloque; el recurso y la versión publicada se conservan.» | «¿Quitar este enlace?» |
| «Los cambios quedan en borrador. Agregar una persona crea una asignación pendiente; quitarla no borra…» | Sale |

**Compartir programa**
| Hoy | Propuesta |
|---|---|
| «El PDF público siempre muestra lo mismo que el programa público: bloques públicos con horario y duración.» | Sale; ya lo dice «Solo bloques públicos, sin personas.» |
| «Este navegador no permite compartir archivos: se descargó el PDF para que lo envíes manualmente.» | «Descargamos el PDF para que lo envíes.» |

**Tipos y plantillas (`/cronograma/catalogos`)**
| Hoy | Propuesta |
|---|---|
| «Los cambios de definición afectan a nuevas instancias. Las reuniones existentes conservan su snapshot.» | «Los cambios aplican a reuniones nuevas.» |
| «Editar un tipo incrementa su versión, sin reescribir bloques anteriores.» | Sale |
| «Elegí hasta 20 reuniones. La operación es atómica…» + párrafo de reemplazo | «Elegí las reuniones a actualizar. Vas a revisar cada borrador antes de publicar.» |
| «Confirmo que seleccioné estas reuniones y revisaré los borradores antes de publicarlos.» | Diálogo de confirmación simple |
| «Otro cambio modificó este registro. Recargá e intentá de nuevo.» | «Alguien cambió esto recién. Recargá la página.» |

**Contenidos (`/cronograma/contenidos`)**
| Hoy | Propuesta |
|---|---|
| «Administrá canciones, anuncios, mensajes, series y enlaces que el editor puede seleccionar.» | Sale |
| «El catálogo se actualizó, pero quedó una limpieza de archivo pendiente…» | «Guardado.» (reintento automático) |
| «Solo si el recurso aún no está vinculado… El nuevo archivo usa otra ruta privada…» | Solo mostrar la acción si está permitida |
| «URL HTTPS (Drive, Canva u otro recurso)» | «Enlace» con placeholder `https://drive.google.com/…` |
| «Todavía no hay registros.» | «Agregá la primera canción o anuncio.» |

### Áreas, música y vivo

**Mi área / Equipo del área**
| Hoy | Propuesta |
|---|---|
| «Preparación de la reunión, aparte de la cobertura de personas.» | Sale |
| «Lo cambia la persona responsable del área; vos marcás tus tareas.» | Sale; deshabilitar con ayuda |
| «Cambiar el texto, la nota o las personas de una tarea lista la vuelve a pendiente y avisa a las asignadas.» | Al guardar: «La tarea volvió a pendiente y avisamos al equipo.» |
| «Ves la indicación general y la de tu área (hasta 140 caracteres).» | Sale |
| «Podés sumar, cambiar o quitar personas que ya tienen cuenta. No podés crear cuentas ni nombrar responsables: eso lo hace Admin.» | «Solo personas con cuenta. Para otras, hablá con un líder.» |
| «Colabora» / «Solo ve» | Ok |

**Repertorio y material**
| Hoy | Propuesta |
|---|---|
| «Música prepara y comparte el repertorio; Multimedia recibe la canción y la letra por bloque.» | Sale |
| «Se comparte la copia con canciones, orden, tonos, letras y playlist. Los cifrados y las notas internas quedan en Música.» | «Multimedia ve canciones, orden, tonos y letras.» |
| «Se abren en su proveedor (Canva, Drive…). Crono no descarga ni cambia permisos.» | Sale |
| «Compartido (versión N). Si lo editás, las otras áreas siguen viendo esa copia…» | «Compartido · tus cambios nuevos no se ven hasta volver a compartir» |
| «¿No está? Cargala nueva; queda en la biblioteca con tu nombre.» | «¿No está? Cargala.» |
| «Lo recibido por bloque. «En preparación» hasta que lo marques como preparado; si algo cambia…» | Sale; los chips de estado ya lo dicen |

**Biblioteca de canciones (`/canciones`)**
| Hoy | Propuesta |
|---|---|
| «Versiones de referencia para música y multimedia. Los enlaces abren…» | Sale |
| «Escribí el título para ver si ya está» + «Ver coincidencias» | Búsqueda en vivo; sin botón |
| «Necesitás permiso de lectura de contenidos de la organización. Las canciones de tus actividades…» | «No tenés acceso a la biblioteca. Las canciones de tus actividades están en cada cronograma.» |
| «Todavía no se cantó en un cronograma publicado.» | «Sin usar todavía» |

**Pedidos (`/pedidos`)**
| Hoy | Propuesta |
|---|---|
| «Un pedido tiene una reunión, un destinatario y una respuesta. La primera respuesta lo cierra.» | Sale |
| «No hay pedidos por ahora.» | «Pedile algo a otra área» + botón «Nuevo pedido» |

**Modo en vivo**
| Hoy | Propuesta |
|---|---|
| «Realtime no disponible. La consulta periódica sigue activa; podés sincronizar manualmente.» | «Conexión lenta · actualizamos cada 10 s» |
| «No se pudo sincronizar. Se conserva la última lectura; no se encolan operaciones offline.» | «Sin conexión. Lo que ves puede estar desactualizado.» |
| «Respuesta no recibida. Sincronizá antes de reintentar; el mismo pedido es seguro.» | «No llegó la respuesta. Tocá Sincronizar.» |
| «Vista de consulta. Para operar se necesita permiso global de operación en vivo.» | «Solo lectura» |
| «El cierre es irreversible. Las actividades aún pendientes quedarán sin ejecutar. El feedback se programará…» | «¿Cerrar la reunión? Lo que falta queda sin hacer. No se puede deshacer.» |
| «Acceso no autorizado o reunión no disponible. No se conserva información en pantalla.» | «No tenés acceso a esta reunión.» |
| `"Published meeting"` (en inglés) | Traducir |
| «Ahora · pasado +3 min» | «Ahora · +3 min» |

### Administración

**Administración / Personas / Ficha**
| Hoy | Propuesta |
|---|---|
| «Editor permite cronogramas y contenidos, sin gestión de contactos… La aprobación agrega permisos: no revoca accesos anteriores…» | Descripción corta debajo de cada opción de rol |
| «Sin equipo (integrante, editor, planificador o admin)» | «Sin equipo» |
| «El perfil elegido se conserva sin aprobarlo. Revisá persona, destinatario y alcance antes de enviar o aprobar.» | Sale |
| «Cuentas y permisos granulares» | «Permisos por equipo» |
| «Operación completada.» | El resultado concreto: «Acceso aprobado.» |
| «Pertenecer a un área no abre todas las reuniones. La función (camarógrafo, pastor) no concede permisos.» | Ok, acortar: «El área no da permisos por sí sola.» |
| «Admin puede todo, incluso conducir el vivo, sin necesitar Producción.» | «Admin puede todo, incluido el vivo.» |
| «El resultado del envío no está confirmado. Reconciliá la cuenta en Supabase Auth antes de reenviar…» | «No sabemos si llegó la invitación. Revisá antes de reenviar.» |
| «Confirmar y guardar e invitar» / «Guardar e invitar…» | «Guardar e invitar» |
| «Elegí un equipo seleccionado» | «Elegí un equipo» |

**Personas y equipos (`/personas`)**
| Hoy | Propuesta |
|---|---|
| «Organizá las personas, sus equipos y las funciones de cada encuentro.» | Sale |
| «Estado en el directorio; no indica presencia ni permiso de acceso.» | Sale |
| «Los números corresponden a los datos visibles para tu cuenta. Persona activa no significa cuenta habilitada.» | Sale |
| «Las personas del directorio pueden participar sin tener una cuenta. Para entrar a la aplicación necesitan…» | Una línea: «Participar no requiere cuenta.» |
| «Solo administración puede invitar… No se generan enlaces abiertos de invitación.» | Sale |
| «Opcional. Estos datos no crean una cuenta ni envían correos. Administración y planificación pueden editarlos…» | «(opcional)» en cada campo |
| «Incluí el código de país, por ejemplo +54. No se enviarán mensajes.» | Placeholder `+54 9 11 …` |
| «No se pudieron cargar los contactos. El directorio sigue disponible; no se pueden editar contactos hasta…» | «No pudimos cargar los contactos. Probá en un rato.» |
| «Sin funciones activas. Podés agregarlo como integrante.» | Ok |

**Reportes / Diagnóstico / Cobertura / Feedback admin**
| Hoy | Propuesta |
|---|---|
| «Fallas y tiempos del vivo que la app registra sola, sin datos personales. Solo para administración.» | Sale |
| «El objetivo del piloto es p95 de 1 s o menos…» | Mostrar como meta junto a la métrica: «Meta ≤ 1 s» |
| «Cuenta puestos críticos y requeridos; los opcionales no suman.» | En «Cómo se calcula» |
| «Reuniones cerradas desde el modo en vivo: horario previsto contra el real. Una actividad está a tiempo si…» | «A tiempo = hasta 1 min de diferencia» como nota al pie |
| «No se pudo generar el reporte. Revisá que el período tenga hasta dos años…» | Un error por caso |
| «Reuniones × equipos y roles. Revisá los puestos confirmados sin exponer datos personales.» | Sale |
| «Los opcionales no cuentan en el denominador. Un crítico pendiente impide el verde…» | Leyenda: «Verde = 90 % o más y todos los críticos confirmados» |
| «No hay puestos configurados en estas reuniones. La cobertura permanece gris.» | «Estas reuniones no tienen puestos.» |
| «Nadie.» | «Todos tienen asignación.» |
| «Respuestas identificadas, exclusivamente para administradores.» | Sale |

## Cosas que no son texto pero aparecieron

- **«Ahora» en la agenda pública** en una reunión futura (7/11 visto el 30/10). Parece un bug de lógica.
- **Corte de palabra** «evangelizació / n» en la agenda pública: falta `hyphens: auto` o un ancho mínimo de la columna.
- **Prefijo «DEMO 0X ·»** en reuniones visibles en producción: si son datos de prueba, ocultarlos o borrarlos antes del piloto.
- **Texto en inglés** en la consola en vivo: `"Published meeting"`.

## Orden sugerido

1. Inicio, Confirmaciones, Avisos y Agenda pública: son las pantallas que ve todo el mundo.
2. Ingresar y Pendiente: la primera impresión.
3. Editor, Puestos y Vivo: los usa Producción todas las semanas.
4. Administración y reportes: pocos usuarios, se puede dejar para el final.
