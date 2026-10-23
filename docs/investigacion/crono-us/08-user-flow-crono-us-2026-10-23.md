# User flow propuesto de Crono US

**Fecha:** 23/10/2026. Flujo numerado USUARIO/SISTEMA; los dos primeros puntos fijan el alcance y los siguientes son ramas condicionales por tarea y permiso.

1. Alcance: flujo lógico propuesto sobre las operaciones existentes de Crono, usando Mi espacio, Reuniones, Calendario, Personas y equipos, Confirmaciones y Bibliotecas; Administración y Configuración son accesos secundarios. No describe una reorganización ya implementada.
2. Alcance: los recorridos siguientes son ramas condicionales por tarea y permiso; no todos los usuarios ejecutan todos los pasos ni deben completar tareas administrativas para consultar una reunión.
3. USUARIO: accede a la agenda pública o solicita acceso a un destino interno.
4. SISTEMA: para la agenda pública consulta únicamente reuniones publicadas y devuelve actividades, horarios y duración, sin personas, canciones, recursos ni notas internas.
5. USUARIO: selecciona una reunión pública.
6. SISTEMA: devuelve su agenda pública; si no existe o no tiene contenido público accesible, informa que no está disponible.
7. USUARIO: si necesita acceso interno, ingresa sus credenciales; si no tiene cuenta, inicia el registro.
8. SISTEMA: valida los datos; ante error rechaza la operación sin autenticar ni conceder permisos.
9. SISTEMA: si es un registro válido, solicita la creación de la identidad y la verificación por correo según la configuración de Auth.
10. USUARIO: verifica su correo, inicia sesión y, si todavía no pertenece a la organización aprobada, solicita acceso indicando la organización.
11. SISTEMA: registra la solicitud y mantiene restringido el acceso interno hasta contar con perfil y membresía aprobados.
12. USUARIO ADMINISTRADOR: revisa la solicitud, determina la vinculación con una persona existente y el perfil/equipo que corresponde, y ejecuta las acciones autorizadas de aprobación y vinculación.
13. SISTEMA: valida cada acción administrativa, registra los cambios y no convierte una función operativa en permiso de aplicación.
14. USUARIO: si olvidó su contraseña, solicita recuperación; recibe el enlace cuando corresponde y establece una nueva contraseña.
15. SISTEMA: evita revelar si el correo tiene cuenta, valida el enlace y la sesión de recuperación y rechaza enlaces inválidos o vencidos.
16. SISTEMA: después de autenticar, verifica perfil, membresía y organización; permite continuar a Mi espacio solo con acceso aprobado.
17. SISTEMA: en cada consulta u operación interna vuelve a aplicar autorización y RLS; ante sesión vencida, falta de permiso o pertenencia inválida, impide el acceso o la modificación.
18. USUARIO: consulta Mi espacio para revisar asignaciones, avisos, disponibilidad y solicitudes propias de feedback; continúa por la rama necesaria.
19. SISTEMA: consulta únicamente información autorizada y no interpreta ausencia de datos o error de conexión como una operación completada.
20. USUARIO ADMINISTRADOR O RESPONSABLE AUTORIZADO: si necesita preparar el directorio, entra a Personas y equipos y crea o actualiza equipos.
21. SISTEMA: valida organización y permiso para gestionar equipos y persiste los datos válidos.
22. USUARIO AUTORIZADO: carga personas con datos nominales y, cuando está permitido, contacto, equipos, funciones habituales y solicitud de acceso opcional.
23. SISTEMA: valida el alta, conserva las relaciones por identificadores y permite personas sin cuenta; la carga nominal no envía por sí sola invitaciones.
24. USUARIO AUTORIZADO: define roles de equipo o generales y agrega integrantes, individualmente o en grupo; asigna una o varias funciones habituales por persona.
25. SISTEMA: valida compatibilidad de equipo, persona y rol, evita relaciones inválidas y no otorga permisos por la sola pertenencia al equipo.
26. USUARIO AUTORIZADO: consulta o modifica fichas, contactos, equipos y roles; quita integrantes, desactiva registros o solicita su eliminación cuando corresponde.
27. SISTEMA: limita los contactos y las operaciones al alcance autorizado; si un registro está referenciado y no puede eliminarse, rechaza la eliminación.
28. USUARIO ADMINISTRADOR: desde Administración → Accesos, crea una cuenta o envía una invitación explícita para una persona cuando corresponde.
29. SISTEMA: verifica autorización y datos antes de operar con Auth, registra el resultado y distingue identidad, membresía y entrega de invitación.
30. USUARIO INVITADO: si recibió una invitación, abre el enlace y establece su contraseña; si se creó una cuenta con contraseña temporal, ingresa con las credenciales entregadas por el canal acordado.
31. SISTEMA: valida el enlace de invitación y actualiza la credencial cuando corresponde; después aplica la verificación de aprobación y membresía, sin asumir que recibir el correo concede acceso.
32. SISTEMA: si falla la vinculación o el resultado es incierto, conserva la identidad y exige reconciliación; no borra automáticamente una cuenta potencialmente preexistente ni confirma recepción de correo.
33. USUARIO ADMINISTRADOR: revisa accesos solicitados, vincula cuentas con personas y concede, revoca o suspende permisos según la necesidad.
34. SISTEMA: aplica cada cambio autorizado y restringe las operaciones posteriores conforme al estado vigente; aprobar una cuenta no elimina automáticamente otros permisos existentes.
35. USUARIO: desde Mi espacio → Mi disponibilidad registra o quita períodos en los que no puede participar.
36. SISTEMA: verifica la vinculación cuenta-persona, valida fechas y guarda los períodos; una cuenta sin persona vinculada no puede cargar disponibilidad propia.
37. USUARIO AUTORIZADO: si gestiona disponibilidad ajena, selecciona la persona comprendida en sus permisos y registra o quita sus períodos.
38. SISTEMA: verifica la autorización sobre esa persona y usa la disponibilidad guardada al evaluar futuras asignaciones.
39. USUARIO AUTORIZADO: abre Bibliotecas y consulta canciones, anuncios, mensajes/predicaciones, series o recursos según su acceso.
40. SISTEMA: devuelve registros autorizados; acceder a la biblioteca global no se concede por el solo acceso a una canción de una actividad.
41. USUARIO AUTORIZADO: crea o modifica contenidos reutilizables y sus asociaciones; para canciones carga las referencias y datos musicales admitidos.
42. SISTEMA: valida datos, identificadores y enlaces, persiste las relaciones y conserva la separación entre mensajes/predicaciones y comunicaciones operativas.
43. USUARIO AUTORIZADO: agrega un recurso mediante enlace permitido o carga un archivo privado.
44. SISTEMA: valida permisos y archivo/enlace, guarda la referencia y protege el objeto; al solicitarlo nuevamente autoriza la descarga antes de habilitar acceso temporal.
45. USUARIO AUTORIZADO: reemplaza o elimina archivos, desvincula recursos o elimina contenidos que ya no se utilizan.
46. SISTEMA: comprueba referencias y permisos; si queda limpieza de almacenamiento pendiente, la registra y permite su reintento sin declarar eliminado un archivo no confirmado.
47. USUARIO PLANIFICADOR: entra a Reuniones y consulta Próximas o Historial; busca por nombre o filtra por estado.
48. SISTEMA: devuelve el conjunto autorizado y diferencia borradores, publicaciones, finalizadas y canceladas.
49. USUARIO PLANIFICADOR: abre Tipos y plantillas para crear, editar o eliminar un tipo de actividad cuando la tarea lo requiere.
50. SISTEMA: valida su definición y campos; versiona las modificaciones y no reescribe automáticamente las instancias existentes.
51. USUARIO PLANIFICADOR: solicita crear una reunión vacía, desde plantilla o duplicando una reunión existente.
52. USUARIO PLANIFICADOR: indica título, tipo, fecha, inicio, zona horaria y serie cuando corresponde; al duplicar elige qué componentes copiar.
53. SISTEMA: valida metadatos, organización, plantilla y permisos; crea un borrador y devuelve la reunión creada.
54. SISTEMA: si es una duplicación, copia solamente los componentes seleccionados y reinicia las confirmaciones de las nuevas asignaciones a pendiente; no copia ejecución real como ejecución nueva.
55. USUARIO PLANIFICADOR: si necesita repetición semanal, indica la fecha de finalización de la repetición.
56. SISTEMA: valida las fechas y crea las reuniones de la serie como borradores; no las publica automáticamente.
57. USUARIO: abre una reunión y consulta Programa sin solicitar edición.
58. SISTEMA: entrega la revisión publicada o el borrador inicial autorizado, identifica su estado y no mezcla cambios privados con la publicación vigente.
59. USUARIO: consulta el detalle de una actividad y sus personas, canciones, mensajes o recursos cuando están disponibles.
60. SISTEMA: entrega solo los detalles permitidos; no eleva permisos por cambiar de sección ni por conocer el identificador de una entidad.
61. USUARIO PLANIFICADOR: solicita editar y agrega, modifica, duplica, elimina o reordena actividades; define sus duraciones.
62. SISTEMA: calcula inmediatamente horarios de inicio y fin desde el orden y duración, manteniendo una única secuencia principal.
63. USUARIO PLANIFICADOR: agrega responsables, equipos, canciones ordenadas, anuncios, mensaje, notas, indicación para en vivo, recursos o campos personalizados a las actividades que lo requieren.
64. SISTEMA: vincula entidades existentes y conserva sus permisos; diferencia notas privadas de la indicación operativa y de los datos públicos.
65. USUARIO AUTORIZADO: si necesita una persona que no existe, solicita su alta rápida; si solo participa una vez, registra un invitado con nombre y función para esa actividad.
66. SISTEMA: para el alta rápida aplica el permiso de creación; para el invitado guarda datos de esa actividad sin crear cuenta, persona permanente, confirmación, aviso ni cobertura.
67. USUARIO AUTORIZADO: si el invitado pasa a integrar el directorio, solicita convertirlo en persona.
68. SISTEMA: valida el permiso y realiza la conversión prevista, sin otorgar acceso a la aplicación por esa acción.
69. USUARIO PLANIFICADOR: cuando corresponde agrega tiempo libre o subactividades paralelas con duración, responsable y desplazamiento temporal.
70. SISTEMA: suma el tiempo libre a la duración principal; calcula las paralelas respecto de su actividad sin sumar automáticamente su duración al eje principal.
71. USUARIO AUTORIZADO DE EQUIPO: si solo puede editar contenido de su equipo, modifica notas, responsables, campos o enlaces dentro de ese alcance.
72. SISTEMA: valida el equipo y bloque afectado, conserva el alcance del borrador y no concede edición global ni cargas de archivo fuera del permiso existente.
73. USUARIO EDITOR AUTORIZADO: guarda el borrador o solicita publicar los cambios cuando tiene permiso y el estado lo permite.
74. SISTEMA: valida datos, versión y permisos; confirma la persistencia o informa el conflicto; ante fallo de edición optimista restaura la base confirmada y descarta movimientos pendientes no persistidos.
75. SISTEMA: al guardar conserva intacta la publicación; al publicar establece una revisión publicada consistente y actualiza las proyecciones autorizadas.
76. USUARIO PLANIFICADOR: si necesita reutilizar la estructura, guarda la reunión como plantilla; posteriormente puede renombrarla, actualizar su definición o solicitar eliminarla.
77. SISTEMA: registra la plantilla y su versión sin trasladar confirmaciones vigentes ni modificar automáticamente reuniones anteriores.
78. USUARIO PLANIFICADOR: si necesita aplicar una plantilla actualizada a reuniones existentes, selecciona explícitamente las reuniones y confirma la operación.
79. SISTEMA: valida el conjunto y aplica la operación de forma atómica según las reglas de compatibilidad; las publicaciones existentes no se sustituyen por borradores sin publicar.
80. USUARIO AUTORIZADO: entra a Reunión → Equipo y cobertura y crea, ajusta o quita puestos por equipo/rol, cantidad y prioridad crítica, requerida u opcional.
81. SISTEMA: guarda requisitos y diferencia un puesto vacante de una asignación pendiente.
82. USUARIO AUTORIZADO: asigna personas a puestos y revisa responsables de actividades.
83. SISTEMA: verifica elegibilidad, disponibilidad y solapamientos; no considera la asignación como confirmación.
84. USUARIO AUTORIZADO: si existe un conflicto, cambia horario o persona, o registra una excepción justificada; si asigna a alguien marcado no disponible, registra el motivo exigido.
85. SISTEMA: valida la excepción y su alcance; no permite que una justificación antigua cubra cambios incompatibles de persona o intervalo.
86. USUARIO AUTORIZADO: reemplaza un responsable o una persona asignada cuando corresponde.
87. SISTEMA: conserva el historial y genera una asignación nueva pendiente; los reemplazos editoriales de actividad permanecen en el borrador hasta publicar.
88. SISTEMA: calcula cobertura con puestos críticos y requeridos confirmados, excluye opcionales y usa gris sin requisitos; rojo bajo 60 %, amarillo entre 60 % y menos de 90 %, y verde desde 90 % solo si todos los críticos están confirmados.
89. SISTEMA: al producirse eventos de asignación publicados, cambios operativos admitidos, cambios de horario o cancelación, genera los avisos correspondientes sin duplicarlos por el mismo evento.
90. USUARIO INTEGRANTE: abre Mi espacio → Mis asignaciones o Mis avisos y consulta la reunión y asignación vigente.
91. SISTEMA: devuelve las asignaciones propias autorizadas y no entrega una asignación editorial privada como compromiso publicado.
92. USUARIO INTEGRANTE: confirma o declara no disponible una asignación, o responde varias asignaciones propias de la misma reunión.
93. USUARIO COORDINADOR AUTORIZADO: alternativamente entra a Confirmaciones, selecciona reunión, equipo y persona y registra las respuestas que puede gestionar.
94. SISTEMA: valida cada asignación y su versión, persiste respuestas e historial y actualiza cobertura; ante una modificación concurrente exige revisar el estado vigente.
95. SISTEMA: si hay rechazo, conserva la respuesta histórica y considera el puesto sin cobertura confirmada hasta resolverlo.
96. USUARIO INTEGRANTE: si necesita un cambio de turno, propone un reemplazo desde una asignación que admite esa operación.
97. SISTEMA: valida la propuesta, registra su estado y la comunica a quien está autorizado para decidir; proponer no equivale a reemplazar.
98. USUARIO COORDINADOR AUTORIZADO: aprueba o rechaza la propuesta de reemplazo.
99. SISTEMA: conserva el resultado y, si aprueba, realiza el reemplazo bajo sus validaciones y mantiene la nueva asignación pendiente de confirmación.
100. SISTEMA: el proceso de recordatorios revisa las condiciones configuradas y genera los avisos internos aplicables; no presume que el destinatario los haya leído.
101. USUARIO: consulta sus avisos y los marca como leídos; si requieren respuesta o revisión, ejecuta la acción correspondiente.
102. SISTEMA: registra la lectura propia sin convertirla en confirmación de asistencia ni acuse operativo.
103. USUARIO: consulta Calendario y selecciona un mes, una reunión o la matriz de cobertura.
104. SISTEMA: devuelve fechas y agregados autorizados; al seleccionar una reunión conserva el mismo objeto y revisión que se consultan desde Reuniones.
105. USUARIO: desde Programa o Recursos de una reunión consulta los materiales asociados o solicita imprimir el programa; desde Mis asignaciones puede exportar su calendario personal.
106. SISTEMA: aplica permisos también a archivos, impresión y exportación; la exportación de calendario contiene las asignaciones propias autorizadas, no las de toda la organización.
107. USUARIO PLANIFICADOR: si la reunión no se realizará y todavía puede cancelarse, solicita y confirma su cancelación.
108. SISTEMA: valida estado y versión, registra la cancelación y la retira de las consultas públicas aplicables; una reunión ya iniciada no se cancela mediante este flujo.
109. USUARIO OPERADOR: abre Reunión → En vivo y solicita iniciar una reunión publicada.
110. SISTEMA: verifica permiso global de operación, estado, versión e identificador idempotente; congela la revisión publicada e inicia la primera actividad con tiempo del servidor.
111. SISTEMA: conserva los participantes y operadores relevantes para el proceso posterior de feedback; no incluye participantes añadidos exclusivamente a borradores.
112. SISTEMA: entrega a lectores autorizados la actividad actual, la siguiente, tiempos previstos/reales y fin estimado; mantiene restringidos personas, archivos e indicaciones según permiso.
113. USUARIO OPERADOR: durante la ejecución solicita finalizar y avanzar, finalizar sin avanzar o iniciar la actividad siguiente cuando corresponde.
114. SISTEMA: valida la transición, registra instantes reales y actualiza el estado de forma atómica; reintentos idempotentes no producen un segundo avance.
115. SISTEMA: recalcula desvíos y estimaciones y propaga el estado mediante Realtime con consulta de respaldo; un cambio concurrente obliga a reconciliar antes de otra operación.
116. USUARIO OPERADOR: si necesita comunicar una instrucción, selecciona escenario, todos los equipos o un equipo autorizado como destino.
117. SISTEMA: valida el mensaje y los destinatarios; conserva un único mensaje de escenario hasta reemplazo o retiro y entrega los avisos de equipo a sus destinatarios autorizados, sin prometer recepción con la app cerrada.
118. USUARIO OPERADOR: cuando corresponde quita o reemplaza el mensaje del escenario.
119. SISTEMA: verifica el permiso y actualiza el mensaje vigente sin alterar el programa ni avanzar actividades.
120. USUARIO AUTORIZADO: consulta la vista escenario.
121. SISTEMA: entrega la proyección de escenario, sin notas privadas, indicaciones operativas, archivos ni confirmaciones.
122. SISTEMA: si se pierde conexión, conserva la última lectura y bloquea transiciones; al recuperar conexión vuelve a consultar el estado autorizado y no ejecuta automáticamente órdenes pendientes.
123. USUARIO PLANIFICADOR: si modifica un borrador mientras la reunión está iniciada, solicita guardarlo.
124. SISTEMA: conserva el borrador separado y no permite reemplazar la revisión publicada congelada ni cancelar la ejecución iniciada.
125. USUARIO OPERADOR: al terminar solicita y confirma el cierre de la reunión.
126. SISTEMA: registra el cierre efectivo, finaliza la ejecución y preserva el historial; las actividades no realizadas no pasan a realizadas por cerrar.
127. SISTEMA: después de transcurridos al menos diez minutos desde el cierre efectivo, el proceso programado crea solicitudes de feedback y notificaciones internas para destinatarios válidos, sin duplicados por reintentos.
128. SISTEMA: si el canal de correo está configurado y habilitado, procesa el envío genérico de feedback; registra aceptación o fallo sin equiparar aceptación del proveedor con recepción.
129. USUARIO: abre Mi espacio → Mi feedback, selecciona una solicitud propia y envía la categoría y el comentario opcional.
130. SISTEMA: valida destinatario y solicitud, registra una única respuesta y trata un reintento idéntico como idempotente; no expone comentarios ajenos al autor ni a otros integrantes.
131. USUARIO ADMINISTRADOR: abre Administración → Feedback del equipo y consulta las respuestas de una reunión.
132. SISTEMA: verifica el permiso administrativo antes de devolver comentarios y estadísticas identificadas.
133. USUARIO ADMINISTRADOR: abre Administración → Reportes y define el período que desea consultar.
134. SISTEMA: valida el período y devuelve cobertura, carga por persona y puntualidad de reuniones cerradas con sus diferencias previstas/reales; tiempo libre no se cuenta como actividad para puntualidad.
135. USUARIO: si necesita cambiar preferencias del dispositivo, accede a Configuración y elige apariencia o modo de visualización permitido.
136. SISTEMA: conserva las preferencias en ese navegador; no cambia permisos, datos de reuniones ni interpreta el selector de visualización como un rol operativo.
137. USUARIO: solicita instalar la PWA si su entorno lo permite.
138. SISTEMA: ofrece el mecanismo o instrucciones compatibles; la instalación no crea cuentas ni habilita operaciones sin conexión.
139. USUARIO: solicita cerrar sesión.
140. SISTEMA: solicita el cierre de sesión y, si se confirma, termina el acceso de esa sesión e inicia la limpieza de cachés y búsquedas locales gestionadas por la app; si falla el cierre, informa el fallo sin afirmar que salió.
141. [La navegación propuesta todavía no está implementada. Programa, Equipo y cobertura y Recursos son agrupaciones documentales de operaciones existentes; falta definir su contrato exacto de consulta entre publicado y borrador sin mezclar versiones.]
142. [El acceso a Confirmaciones para coordinación no elimina el derecho del integrante a responder asignaciones propias. La visibilidad exacta por combinación de permisos debe cerrarse antes de implementar la reorganización.]
143. [No se confirmó en esta pasada la paridad de funcionalidades entre checkout, Preview y Production, ni la configuración efectiva de correo, recordatorios o jobs. Los pasos condicionales no afirman que esos servicios estén activos en todos los entornos.]
144. [El acceso con Google tiene ampliación documentada y depende de su habilitación por entorno; si está habilitado puede sustituir la identificación por contraseña, pero no la aprobación ni los permisos. No se habilita ni configura con este flujo.]
145. [El alta inicial de organización y primer administrador no se modela como autorregistro público: depende del procedimiento de puesta en marcha. No se inventa un onboarding multiiglesia.]
146. [No se incorporan al flujo los cues con acuses, las dependencias entre equipos ni las vistas por tarea del roadmap v2: son trabajo futuro y no derivan de reorganizar L1/L2/L3.]
