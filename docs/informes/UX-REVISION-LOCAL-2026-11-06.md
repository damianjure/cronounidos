# Revisión UX/UI local — 6 de noviembre de 2026

## Alcance

Revisión de escritorio en una instancia local aislada con datos ficticios. Se recorrieron las vistas principales con administrador, responsable de Media, colaborador, solo lectura, consulta, planificación y cuenta pendiente. Se tomaron capturas en `.playwright-mcp/`; algunas son duplicadas o corresponden a redirecciones y no deben contarse como pantallas distintas. La reunión ficticia se publicó y cerró durante la prueba.

La auditoría previa de capturas está en `UX-AUDITORIA-CAPTURAS-2026-11-05.md`. Este informe es un avance: no certifica todos los roles, equipos, dispositivos, estados ni permisos.

## Observaciones verificadas

1. **Cierre del vivo poco visible.** Tras finalizar las cuatro actividades, la pantalla mostraba «En espera entre actividades» y «Iniciar siguiente actividad» deshabilitado. Para cerrar había que abrir «Más acciones» y luego «Cerrar reunión». Propuesta: cuando no quedan actividades, destacar el cierre explícito e indicar que todavía falta cerrar la reunión. Evidencia: `.playwright-mcp/ux-vivo-todas-finalizadas.png` y `.playwright-mcp/ux-vivo-cierre-confirmacion.png`.
2. **Campo de excepción después del envío.** En Participantes, «Motivo de excepción de disponibilidad» aparece debajo de «Agregar participante o grupo». Puede pasar inadvertido antes de enviar. Propuesta: colocar el motivo antes del botón y asociarlo claramente con la persona y la excepción. Evidencia: `.playwright-mcp/ux-complemento-cronograma-a0000000-0000-4000-8000-000000000001-participantes.png`.
3. **Confirmación y rechazo con retroalimentación.** En la cuenta ficticia de colaborador, confirmar cambió el estado y el contador; «No puedo» solicitó motivo y mostró «No disponible». El historial conservó pendiente, confirmado y no disponible con motivo. Esto es una comprobación puntual, no una certificación de todos los permisos o casos. Evidencia: `.playwright-mcp/ux-asignado-colabora-confirmaciones.png`, `.playwright-mcp/ux-colabora-confirmacion-confirmada.png` y `.playwright-mcp/ux-colabora-no-disponible.png`.
4. **Carga inicial con apariencia de visitante.** En algunas visitas autenticadas se observó transitoriamente una cabecera con «Ingresar» antes de aparecer la navegación autenticada. Investigar con reproducción controlada: las capturas inmediatas pueden registrar un estado de hidratación y no demuestran por sí solas un defecto persistente.
5. **Duplicación de acciones y estados vacíos.** En Cronograma y Canciones se observaron múltiples entradas a tareas de creación y controles de exploración cuando faltaba contenido. Coincide con la auditoría del 5 de noviembre. Revisar jerarquía y priorizar la acción contextual sin eliminar acceso necesario.
6. **Administración reúne tareas diferentes.** Solicitudes de equipo, cuentas, invitaciones y permisos compiten en una misma página. Evaluar una organización por tareas y priorizar pendientes, preservando la diferencia entre acceso a la aplicación y pertenencia a un equipo.

## Situaciones que requieren verificación

- **Contenido por equipo:** la ruta de Media mostró «No encontramos esta reunión» después del cierre. No se estableció si el estado de la reunión o la preparación del fixture explica el resultado.
- **Reportes:** el rango por defecto terminaba el 6 de noviembre y la reunión de prueba estaba fechada el 8; los indicadores vacíos no prueban un error. Repetir con un rango que incluya la fecha.
- **Cobertura:** la captura anterior a crear puestos muestra 0 de 0. Hace falta volver a verificar con puestos poblados y comprobar los umbrales y roles críticos.
- **Feedback:** no se verificó la generación de solicitudes diez minutos después del cierre efectivo.
- **Estados pendientes:** reemplazo de una persona, errores de persistencia, vista escenario, repertorio y material poblados, equipos distintos, accesibilidad con teclado y pruebas en móvil físico.
- **Tema y contraste:** las capturas revisadas no sustituyen mediciones de contraste ni una pasada completa en ambos temas.

## Recomendación inicial

Priorizar la claridad del cierre en vivo y la secuencia del formulario de participantes; después unificar estados vacíos, jerarquía de acciones y agrupación de Administración. Mantener la identidad y los tokens del proyecto. Las recomendaciones requieren contrastarse con el estado actual del código y los casos no probados antes de implementar.

## Comprobación adicional — reunión cerrada

- Con dos puestos requeridos, uno confirmado y el crítico no disponible, la pantalla de puestos muestra «1 de 2 puestos requeridos confirmados» y «Cobertura baja». Esa combinación coincide con el umbral de menos del 60 %. Evidencia: `.playwright-mcp/ux-puestos-cerrada-con-asignaciones.png`.
- La reunión cerrada muestra «no admite cambios», por lo que el reemplazo no se puede verificar en ese estado. Es necesario preparar otra reunión abierta para probarlo.
- La página de feedback de administración todavía mostraba 0 solicitudes a las 13:23; el cierre se realizó cerca de las 13:17. Como aún no se habían cumplido diez minutos, ese resultado no demuestra un fallo.
- La ruta de contenido por equipo sigue mostrando «No encontramos esta reunión» para el fixture cerrado; la causa no está determinada.

## Comprobaciones posteriores

- **Reemplazo:** en una segunda reunión ficticia abierta se reemplazó a Alex por Sam en un puesto crítico. La interfaz mostró a Sam con estado pendiente. El diálogo exigió seleccionar persona y confirmar el reemplazo. Se comprobó el resultado visible; no se verificó el historial ni todas las notificaciones. Evidencia: `.playwright-mcp/ux-reemplazo-sam-pendiente.png`.
- **Contenido por equipo:** la ruta de Media abrió correctamente para la segunda reunión abierta con un bloque asociado al equipo. El resultado anterior de «No encontramos esta reunión» permanece sin explicación concluyente: difieren tanto el estado de la reunión como los datos del bloque. Evidencia: `.playwright-mcp/ux-equipo-media-reunion-abierta.png`.
- **Feedback después del plazo:** aproximadamente diez minutos después del cierre, el panel aún mostraba 0 solicitudes. Se desconoce si el ejecutor programado está activo en esta instancia local y si el fixture reúne todos los requisitos; no se atribuye el resultado a un fallo de producción.

## Verificación posterior del feedback y reemplazo

- En la instancia local, a las 13:32, el job `crono-unidos-feedback-dispatch` figuraba activo. La reunión cerrada a las 13:17 tenía tres participantes registrados y tres solicitudes de feedback creadas. La consulta anterior con cero solicitudes fue anterior al plazo: no constituye un defecto. Se comprobó creación en la base, no entrega por correo ni lectura del feedback por cada rol.
- En la segunda reunión, la base conserva la asignación de Alex marcada como reemplazada y la de Sam como vigente y pendiente. Esto verifica conservación básica de ambas filas; no acredita la entrega de una notificación específica por el reemplazo.

## Cierre de la revisión

La revisión visual queda cerrada con los hallazgos y límites anteriores. Las propuestas prioritarias son: destacar el cierre explícito al finalizar las actividades, ubicar el motivo de excepción antes del envío, ordenar Administración por tareas y simplificar el estado vacío del cronograma. El wireframe es conceptual; no modifica la aplicación ni autoriza cambios de permisos o funciones. Permanecen sin verificar la entrega de correo, la notificación específica del reemplazo, la causa del mensaje de equipo en la reunión cerrada y las pruebas en dispositivos físicos.

## Revisión móvil y repertorio con contenido

- Se revisaron capturas emuladas a 390 × 844 CSS px de Inicio, Personas, Cronograma, Calendario, Confirmaciones, Repertorio y Administración. Administración presenta una página extensa y el detalle del día queda debajo de la grilla del calendario. Esto no sustituye la prueba en dispositivo físico.
- En la segunda reunión local se cargaron la canción ficticia «Melodía de ejemplo» y el enlace de prueba «Guía de prueba». Ambos aparecen en Repertorio. Evidencia: `.playwright-mcp/ux-movil-repertorio-poblado.png`. No se comprobó todavía la recepción del material por otro rol ni la validez externa del enlace.
- El comparativo móvil es conceptual; los nombres de personas, cantidades, equipos, empresas, fechas y estados dibujados por el generador son ilustrativos y no representan datos reales ni decisiones aprobadas.

## Material y reportes con datos ficticios

- Se compartió el repertorio local con una canción y un enlace de ejemplo. La pantalla Material de Multimedia mostró ambos; al marcar el bloque como preparado, mostró «Preparado» y confirmó el cambio. La prueba se realizó con administrador, no con un usuario de Multimedia independiente. Evidencia: `.playwright-mcp/ux-movil-material-poblado.png`.
- Al ampliar el período del reporte hasta el 30 de noviembre, aparecieron 50 % de cobertura (1 de 2 puestos requeridos confirmados) y datos de puntualidad de la reunión ficticia. El valor extremo de adelanto responde a que se ejecutó una reunión de prueba antes de su fecha planificada; no es evidencia de un error por sí solo. Evidencia: `.playwright-mcp/ux-movil-reportes-poblados.png`.

## Comprobaciones parciales adicionales

- A 1280 × 800, la página del editor no presentó desbordamiento horizontal en la medición de `documentElement.scrollWidth`. Se recorrieron seis pulsaciones de Tab desde la carga, llegando a la navegación; esto no cubre todos los controles.
- Al abrir «Agregar bloque» y pulsar Escape, el foco regresó al botón «Agregar bloque». La prueba no certifica la trampa de foco ni lectores de pantalla.
- En «Nueva reunión», al intentar crear con título y fecha vacíos el foco quedó en Título y no se observó navegación. Esto prueba la validación inicial del navegador, no un fallo de persistencia del servidor.
- Se registraron colores computados en la pantalla de nueva reunión, pero no se calculó una auditoría completa de contraste en ambos temas; queda pendiente.

## Contraste puntual

En «Nueva reunión», se calcularon los colores computados del texto y fondo del botón «Crear borrador»: 5,31:1 en tema claro y 8,35:1 en oscuro, con preferencia de sistema emulada. Es una medición de un único control, no una auditoría de contraste de páginas, estados, opacidades ni foco.

## Material con responsable de Media

La cuenta ficticia responsable del equipo llamado «Media» accedió a la ruta de Material y recibió el texto «El material de Multimedia lo ven Multimedia, Producción y Admin», sin el contenido compartido. No se ha establecido que el equipo ficticio «Media» corresponda al equipo habilitado «Multimedia» ni que la cuenta tenga el permiso necesario; no se clasifica como defecto. Debe probarse con una cuenta vinculada específicamente al equipo que la aplicación reconoce como Multimedia. Evidencia: `.playwright-mcp/ux-material-responsable-media-sin-acceso.png`.

## Resolución del fixture de Multimedia

La función local `private.area_team` identifica el equipo mediante `area_key`, no solo por el nombre. El equipo ficticio Media no tenía la clave `multimedia`, por lo que no se reconocía para Material. Se asignó esa clave solo en la base local de auditoría y, con la misma cuenta responsable, Material mostró la canción, el enlace y el estado «Preparado». La denegación anterior se explica por la configuración del fixture; no demuestra un defecto de producción. Evidencia: `.playwright-mcp/ux-material-responsable-media-habilitado.png`.

## Comprobaciones de navegación y contraste por muestreo

En Inicio, Calendario, Confirmaciones, Personas, Mi área, Repertorio y Configuración, la primera pulsación Tab enfocó «Saltar al contenido» en temas claro y oscuro. No se recorrieron todos los elementos ni se validó lector de pantalla.

Una medición limitada de enlaces y botones con fondo opaco propio evaluó 12 controles por tema: Inicio 2, Calendario 4, Personas 1, Mi área 1, Repertorio 2 y Configuración 2; ninguno quedó debajo de 4,5:1 en esa muestra. Confirmaciones aportó cero controles medibles con este método. El cálculo excluye fondos transparentes, opacidades, estados y capas compuestas: no constituye una auditoría de contraste de las páginas.

## Teclado móvil emulado: Mi área

A 390 × 844, con la cuenta responsable de Media, las primeras ocho pulsaciones Tab recorrieron: «Saltar al contenido», marca, Avisos, menú de cuenta, «Equipo del área», Inicio, Mi área y Cronograma. La prueba verificó el orden observable para ese estado vacío; no cubre todo el flujo ni interacción táctil o lector de pantalla.

## Revisión adicional de capturas — continuidad

Esta pasada agrega observaciones sobre capturas locales y no certifica el comportamiento actual del código ni completa la revisión individual del inventario.

- **Inicio con reunión publicada:** se muestran cuatro áreas pendientes y, más abajo, «Nada pendiente · No hay más reuniones próximas». La primera expresión puede parecer contradictoria. Propuesta: conservar el estado de áreas y expresar el segundo como «No hay más reuniones próximas». Evidencia: `.playwright-mcp/ux-publicada-admin-inicio.png`.
- **Repertorio bloqueado:** una captura del vivo comunica que el repertorio está bloqueado pero el estado vacío indica agregar una canción desde un buscador que no aparece. Propuesta: ajustar la ayuda al estado de solo lectura. Evidencia: `.playwright-mcp/ux-complemento-repertorio-a0000000-0000-4000-8000-000000000001.png`.
- **Calendario:** el título de la reunión queda truncado dentro de la grilla; el detalle de la fecha seleccionada se ubica después de ella. Propuesta de escritorio: acercar un detalle legible a la grilla sin modificar el acceso a la versión publicada. Evidencia: `.playwright-mcp/ux-publicada-responsable-calendario.png`.
- **Repertorio móvil con datos:** la lista, la búsqueda y creación de canciones, la playlist, la acción de compartir y los enlaces forman una página larga. Propuesta: agrupar por tarea y revelar formularios bajo demanda, preservando datos y acciones. Evidencia: `.playwright-mcp/ux-movil-repertorio-poblado.png`.
- **Reportes móviles:** la fila de puntualidad comprime el nombre y los datos en columnas estrechas. Propuesta: apilar nombre, fecha y métricas en móvil. El adelanto extremo proviene del fixture de prueba y no demuestra un error. Evidencia: `.playwright-mcp/ux-movil-reportes-poblados.png`.
- **Tipos y plantillas:** la lista muestra la misma acción de edición en cada entrada y requiere mucho desplazamiento. Evaluar filas compactas con expansión por elemento, conservando la aclaración sobre versiones e instancias existentes. Evidencia: `.playwright-mcp/ux-complemento-cronograma-catalogos.png`.
- **Roles:** las capturas de pedidos para responsable y administración tienen el mismo formulario; la cuenta de solo lectura muestra el estado vacío sin formulario. Las semejanzas visuales no prueban autorización en el servidor. Evidencia: `.playwright-mcp/ux-publicada-responsable-pedidos.png`, `ux-publicada-admin-pedidos.png` y `ux-confirmada-solo-ve-pedidos.png`.

El inventario contiene 128 archivos `ux-*.png` y 116 valores SHA-256 distintos, incluidos estados de error y redirecciones. Un hash distinto no implica una vista distinta; tampoco se deduce el número de capturas todavía pendientes de revisión visual. La barra fija visible en capturas móviles de página completa requiere una prueba real de desplazamiento antes de señalar solapamiento como defecto.
