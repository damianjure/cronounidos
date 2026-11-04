# Crono Unidos — consolidado para decidir cambios

Fecha: 23/10/2026. Estado: **propuesta documental, no orden de implementación**.

## 1. Conclusión y decisiones principales

**No recomiendo rehacer Crono ni incorporar una suite de gestión de iglesias.** Recomiendo conservar su núcleo —un único programa, personas/equipos, cobertura, confirmaciones y operación en vivo—, ordenar el acceso a esas capacidades y cerrar los contratos de resultados pendientes, parciales, concurrentes e inciertos.

Listado ejecutivo:

1. Conservar los motores de edición, publicación, cobertura, confirmaciones y vivo; ya existen y tienen evidencia de pruebas históricas.
2. Separar la experiencia personal de la coordinación: **Mi espacio** para quien participa; **Confirmaciones** para quien coordina.
3. Cambiar la entrada general **Cronograma → Reuniones**, reservando **Programa** para el contenido de una reunión.
4. Agrupar la reunión seleccionada en **Programa / Equipo y cobertura / Recursos / En vivo**, sin mezclar borrador, publicación y sesión operativa.
5. Reunir el contenido reutilizable en **Bibliotecas**, sin crear un repositorio duplicado ni ampliar permisos.
6. Mantener Administración y Configuración como destinos secundarios estables y conservar cuatro entradas principales en móvil.
7. Verificar y corregir dos hallazgos concretos de código: errores ignorados al marcar avisos leídos y finalización de limpieza local indistinguible de un fallo.
8. Completar los cuatro estados por operación, reutilizando las soluciones que ya existen. Los 68 puntos del checklist **no equivalen a 68 errores de la app**.
9. Definir qué significa éxito cuando hay varios efectos; no repetir una operación principal ya realizada para reparar un efecto secundario.
10. Comprobar por separado local, Preview y Production antes de afirmar qué está disponible para usuarios reales.
11. Mantener la evolución v2 como una fase diferenciada, no como requisito escondido de este reordenamiento.

**Nada de esta lista fue implementado en esta entrega.** Solo se crearon/actualizaron documentos. No se tocaron código, SQL, cuentas, datos, proveedores ni despliegues.

## 2. Cómo interpretar la evidencia

| Etiqueta | Qué permite afirmar | Qué no permite afirmar |
|---|---|---|
| Código local contrastado | La capacidad o el patrón aparece en la fuente revisada. | Que funcione hoy en todos los dispositivos o esté desplegado. |
| Prueba histórica documentada | Un checkpoint anterior registró pruebas satisfactorias. | Que esas pruebas se hayan repetido hoy o cubran cambios posteriores. |
| Remoto documentado | Existe una constancia previa de release/configuración. | Paridad actual del código, UI o comportamiento remoto. |
| Hallazgo de fuente | Hay una ruta concreta de código que merece corrección/verificación. | Que el fallo se haya reproducido en una sesión real. |
| Gap documental | El flujo no especifica completamente un resultado. | Ausencia de implementación o defecto de backend. |
| Propuesta | Recomendación para decidir y luego especificar. | Cambio aprobado, implementado o validado con usuarios. |

### Base de esta síntesis

- PRD, decisiones, roadmap, arquitectura, estado y documentación técnica del proyecto.
- Investigación de navegación competitiva, mapa propio AS-IS, seis propuestas de navegación y user flow de 146 pasos.
- Auditoría de 68 operaciones críticas, con trazabilidad a las decisiones D01–D113. El flujo contiene ramas: una persona no realiza todas las tareas administrativas.
- Lectura puntual de código para distinguir protecciones existentes de faltantes reales.
- Fuentes públicas oficiales contrastadas; no entrevistas ni pruebas de usabilidad con participantes.

### Límites que siguen abiertos

1. C1 es **Planning Center Services**, no toda la suite Planning Center.
2. C2 es **Tecnoiglesia One/TI One**. Su referencia de reunión autenticada es histórica; el menú global vigente no quedó verificado.
3. C3 se interpreta como **Planning by WorshipTools**; la equivalencia con el nombre «Tech Worship Tools» sigue pendiente de confirmación.
4. Se localizaron seis fichas de tiendas y se leyó contenido accesible. **No se inspeccionaron visualmente los píxeles de sus capturas**. El propietario eligió continuar con fuentes web, sin Playwright.
5. Reddit aporta señales cualitativas, mayormente anglófonas; no una muestra representativa ni validación argentina. No encontrar un hilo pertinente no demuestra inexistencia de menciones.
6. No están terminadas todas las etapas de mercado, task flows contractuales o verificación integral de la guía. Este consolidado no las da por cerradas.
7. No se ejecutaron tests, QA visual ni comprobación remota en esta entrega documental. Git tampoco pudo verificar el estado del checkout por herramientas Xcode ausentes; no se instalaron.

## 3. Qué ya está hecho y conviene conservar

«Hecho» significa capacidad localizada y/o probada en los checkpoints indicados, no garantía universal vigente.

| ID | Capacidad existente | Qué conservar y evidencia |
|---|---|---|
| H01 | Acceso, aprobación y permisos | Supabase Auth, autorización por equipo/acción, RLS y separación público/autenticado. No sustituir esto por visibilidad del menú. |
| H02 | Directorio normalizado | Personas, cuentas, equipos, funciones y permisos son conceptos distintos. Contactos privados con autorización específica. |
| H03 | Altas de personas robustas | Cierre UX 21/10 documenta transacción y recibo por actor/payload para evitar duplicados/replay; no volver a diseñarlo como si faltara. |
| H04 | Invitaciones y aprovisionamiento | Reserva de intento, recuperación de membresía conocida y resultado externo incierto; no borrar una cuenta Auth como compensación de un fallo posterior. Código y cierre UX. |
| H05 | Disponibilidad y restricciones | Períodos y detección de simultaneidad con excepción motivada. La comprobación debe seguir estando en servidor. |
| H06 | Bibliotecas de contenidos | Canciones con referencias, tonalidad/BPM/letra/historial, anuncios y mensajes/series; enlaces/archivos según alcance actual. La mejora propuesta es encontrabilidad. |
| H07 | Reuniones y repetición | Creación, duplicación, recurrencia semanal, tipos y plantillas. Duplicar reinicia confirmaciones a pendiente. |
| H08 | Editor del programa | Duraciones, horas calculadas, drag por handle y alternativa accesible. Cola durante guardado y rollback de persistencia ya reparados/documentados. |
| H09 | Cronología única y paralelas | Las subactividades tienen su lugar temporal; no alargan artificialmente el cronograma principal. |
| H10 | Borrador/publicación | Revisiones separadas y agenda pública limitada a actividad, horario y duración. No publicar notas ni datos privados por el cambio de secciones. |
| H11 | Puestos y cobertura | Critical/required/optional, confirmaciones e historial de rechazos/reemplazos. Sin requisitos: gris; optional no entra en el denominador. |
| H12 | Confirmaciones y coordinación | Pendiente/confirmado/no disponible, respuestas individuales/masivas por persona, avisos, recordatorios e intercambios de turno. Vacante no equivale a pendiente. |
| H13 | Calendario y salidas | Calendario/matriz, agenda interna, impresión e ICS. La agrupación propuesta no exige otro calendario. |
| H14 | Vivo operativo | Publicación congelada al iniciar, instantes reales, Ahora/Sigue, planificado vs real, adelanto/demora, ETA, Realtime y cierre explícito. |
| H15 | Concurrencia e incertidumbre del vivo | La consola ya conserva UUID, comando y versión ante pérdida de respuesta; no reenviar con identidad nueva. Código local contrastado en live-console. |
| H16 | Comunicación y escenario | Mensajes operativos y consulta de escenario. Su existencia no implica acuses individuales de lectura. |
| H17 | Posreunión | Solicitudes de feedback +10 minutos tras cierre efectivo, notificación interna, correo condicional, feedback privado admin y reportes. Conservar idempotencia. |
| H18 | Base UX/PWA | Mobile-first, temas, preferencias, PWA, pendientes de formularios, límites de error y varios vacíos explícitos. El hardening previo recupera entradas y limita búsquedas locales por usuario/organización/vista. |
| H19 | Tiempo libre | Implementación y migración documentadas; no es tiempo de retraso ni altera la métrica de puntualidad. Paridad UI remota y E2E autenticada pendientes. |
| H20 | Invitados de una sola vez | Implementación local, conversión a persona y restricciones documentadas: sin confirmación/cobertura propia ni exposición pública. Paridad UI remota pendiente. |

### Qué evidencia de funcionamiento tenemos realmente

- **21/10, cierre UX:** 409 tests/47 suites y 129 E2E aplicables documentados. Incluye mejoras de altas, invitaciones, formularios y privacidad. Es un checkpoint, no el total vigente.
- **22/10, modo en vivo v2:** 561 tests/74 archivos; E2E autenticada 59 con 1 omitida, base 87 con 15 no aplicables y prefijo 8/8, según documentación. Release `243087c` documentada en Production, `unidos.digital/crono`; no revalidada hoy.
- **Tiempo libre:** 573/75 y E2E base 88 documentados; **invitados:** 581/76 y E2E base 90 documentados. Sus migraciones remotas figuran reconciliadas en STATUS, pero esto no prueba que la UI correspondiente esté publicada. E2E autenticada de esas extensiones pendiente por problema de Docker.
- Los conteos pertenecen a snapshots distintos: **no se suman ni constituyen una suite ejecutada ahora**.
- Google tiene una extensión previamente autorizada y evidencia histórica en Preview, pero no se presume habilitado en Production ni se habilita con este informe.

### Problemas anteriores que no corresponde reabrir como pendientes

La revisión del 17/10 registra reparación de compensación destructiva de Auth, cola del editor/rollback, PGDATA temporal seguro y pruebas de estrés con aserciones reales. El hardening UX del 20/10 y cierre del 21/10 registran correcciones de formularios y búsquedas privadas. Corresponde **protegerlos con regresiones**, no presentar esas reparaciones como trabajo inexistente.

## 4. Cambios de navegación recomendados y por qué

Fortalezas a reforzar: coordinación de voluntarios, preparación de una reunión, cobertura real y ejecución temporal. No asumir exclusividad competitiva: **Planning Center también tiene LIVE e informes de tiempos**.

| ID | Cambio concreto | Situación actual → propuesta | Justificación y referencia | Alcance/control |
|---|---|---|---|---|
| N01 | Entrada personal unificada | Inicio y accesos dispersos → **Mi espacio**, con Mis asignaciones / Disponibilidad / Avisos / Mi feedback. | Quien participa necesita responder y prepararse, no recorrer administración. Planning Center documenta My Schedule; es coherente con las confirmaciones y disponibilidad propias que Crono ya tiene. | Agrupar capacidades; no construir otro motor de asignaciones. Coordinar a otros sigue separado. |
| N02 | Distinguir reunión de programa | L1 Cronograma → **Reuniones**; Programa dentro de cada reunión. Próximas/Historial son vistas de ese listado. | Una reunión tiene programa, personas y recursos: no todo es una lista horaria. C1 organiza planes y C3 servicios. Reduce ambigüedad sin perder la fortaleza temporal de Crono. | No duplicar reuniones ni alterar IDs/enlaces históricos. |
| N03 | Reunión como contexto estable | Destinos y edición actuales → **Programa / Equipo y cobertura / Recursos / En vivo** en la reunión seleccionada. | Tecnoiglesia histórico reúne Programa/Equipo/Setlist/Recursos/Notas; WorshipTools documenta Order/People/Rehearse/Charts. Tomar la agrupación de trabajo, no copiar todas sus funciones. | Consulta y edición explícita siguen distintas. No crear Notas globales ni setlist/player nuevo. Definir revisión por sección antes de programar. |
| N04 | Encontrar contenidos reutilizables | Canciones en Más y gestión de contenidos bajo Cronograma → **Bibliotecas: Canciones / Anuncios / Mensajes y series / Recursos**. | C1 y C3 separan contenidos reutilizables del servicio puntual. Crono ya normaliza estas entidades; darles un lugar evita buscarlas dentro de otra reunión. | Recursos de una reunión es una proyección de asociaciones, no segunda biblioteca. Tipos/plantillas permanecen en Reuniones. Lectura no concede edición. |
| N05 | Separar responder de coordinar | Destinos personales y de seguimiento → respuesta propia en Mi espacio y **Confirmaciones** para coordinación autorizada. | C1 muestra orientación personal y planificación de equipos. En Crono refuerza cobertura y gestión de reemplazos, sin confundir persona confirmada con operación lista. | Mis respuestas no habilita ver respuestas privadas/administrar a terceros. Mantener estados e historial. |
| N06 | Estabilizar administración secundaria | Accesos secundarios dispersos → **Administración** autorizada: Accesos / Reportes / Feedback del equipo; **Configuración** separada. | Las referencias distinguen tareas frecuentes de gobierno. La conclusión es una inferencia de adecuación a Crono, no un patrón L1 idéntico comprobado en las tres. | En móvil seguir con cuatro entradas. Visibilidad por capacidad real, validada también en servidor. |

### Árbol objetivo para decidir, no mapa de lo implementado

| L1 | L2 | L3 / contexto |
|---|---|---|
| Mi espacio | Mis asignaciones; Disponibilidad; Avisos; Mi feedback | Detalle/respuesta a la asignación, período de disponibilidad, aviso o solicitud propios. |
| Reuniones | Próximas; Historial; Tipos; Plantillas | En reunión: Programa; Equipo y cobertura; Recursos; En vivo. Crear/duplicar son acciones, no menús obligatorios. |
| Calendario | Calendario; Matriz según autorización | Reunión seleccionada, conservando su contexto. |
| Personas y equipos | Personas; Equipos | Persona; equipo y sus integrantes/roles. Invitaciones/cuentas se gobiernan desde Accesos, sin mezclar identidad con función. |
| Confirmaciones, si corresponde | Seguimiento autorizado | Reunión/persona/asignaciones; respuestas e intercambios según permiso. |
| Bibliotecas | Canciones; Anuncios; Mensajes y series; Recursos | Registro seleccionado dentro de su biblioteca; no exige inventar rutas de detalle nuevas. |
| Administración, secundaria | Accesos; Reportes; Feedback del equipo | Solicitud/cuenta/permisos, período o reunión según tarea. |
| Configuración, secundaria | Preferencias existentes | Tema y modo de visualización; selector Desktop/Mobile solo en navegador de escritorio. |

Móvil: **Mi espacio / Reuniones / Calendario / Más**. Más da acceso autorizado al resto; no introduce ocho pestañas principales.

La lectura/gestión de invitaciones desde Personas y equipos puede conservar un enlace contextual hacia Accesos; **no mantener dos procesos independientes para la misma cuenta**. Esta consolidación debe decidirse al cerrar N06.

## 5. Todo lo que hay que solucionar, completar o modificar

Esta sección sí propone soluciones, como se solicita ahora. Distingue hallazgos de código, contratos pendientes y trabajo ya resuelto que debe reutilizarse. **Prioridad no significa autorización de ejecución.**

### 5.1. Dos hallazgos concretos de fuente

#### F01 — Errores ignorados al marcar avisos como leídos

- **Evidencia:** `src/app/(interno)/avisos/actions.ts`, operaciones posteriores a `respond_assignments` y `markAllNoticesRead`. Se espera el `update`, pero no se comprueba su `error` antes de continuar/redirigir.
- **Riesgo:** la respuesta a la asignación puede haberse guardado y el aviso seguir sin leer; el resultado secundario no queda diferenciado. No demuestra que la respuesta principal falle ni una vulneración de RLS.
- **Solución propuesta:** comprobar el resultado del marcado dentro del ámbito autorizado y separar «respuesta guardada» de «lectura pendiente/fallida». Reconciliar el aviso; si se reintenta, repetir solo el marcado, no la confirmación ya persistida. Cero filas modificadas puede ser correcto si ya estaba leído o no había pendientes: verificar el estado esperado, no convertir todo cero en error.
- **Aceptación futura:** pruebas de fallo del update, aviso ya leído, cero pendientes legítimo, acceso denegado y éxito principal con fallo secundario. Sin duplicar respuestas/notificaciones.
- **Clasificación:** hallazgo local de manejo de resultados; no reproducido en runtime. Prioridad P2; alcance pequeño, impacto a confirmar.

#### F02 — Limpieza local terminada e incompleta terminan en el mismo estado

- **Evidencia:** `src/app/salida/page.tsx`; `clear().catch(() => setReady(true))`. El fallo de cachés conduce al mismo indicador final que el éxito. Al service worker se envía `LOGOUT` sin esperar confirmación en esta página.
- **Riesgo:** no se distingue limpieza completa de parcial. No prueba que el cierre de Auth haya fallado, que existan datos privados en caché ni una filtración.
- **Solución propuesta:** distinguir resultado de cierre de sesión y resultado de cada limpieza local. Registrar resultados acotados al ámbito de Crono; tratar «ya no existe» como éxito legítimo cuando corresponda. Si se promete limpieza del service worker, establecer una confirmación verificable; si no puede comprobarse, no presentarla como garantizada. Permitir reconciliación/reintento acotado sin borrar preferencias ajenas ni datos de otros sitios.
- **Aceptación futura:** almacenamiento bloqueado, rechazo de Cache API, caché ausente, service worker sin controlador y cierre Auth confirmado con limpieza parcial. El acceso privado debe quedar cerrado independientemente de esa limpieza.
- **Clasificación:** hallazgo local de observabilidad del resultado; no reproducido en dispositivo. Prioridad P2; no incidente de seguridad confirmado.

### 5.2. Regla transversal para parciales, concurrencia e incertidumbre

| Situación | Solución propuesta | Evitar |
|---|---|---|
| Se confirmó una parte y otra falló | Separar efecto principal y efectos secundarios, mostrar/registrar resultado por operación y reparar únicamente lo pendiente. | Decir «todo falló» y repetir lo ya realizado. |
| Dos personas modifican el mismo registro | Comprobar versión/estado esperado y autorización en la escritura; aceptar una transición válida y devolver conflicto a la otra. Recargar datos canónicos antes de resolver. | Sobrescribir silenciosamente, confiar solo en deshabilitar un botón. |
| El servidor pudo guardar pero se perdió la respuesta | Mantener identidad del intento, consultar estado/recibo autorizado y repetir con la misma identidad solo si el contrato lo admite. Distinguir desconocido de rechazado. | Crear un UUID nuevo, duplicar una publicación/invitación o anunciar fallo definitivo sin evidencia. |
| Varios cambios de base de datos forman una unidad | Usar la transacción existente o completar una operación transaccional que valide y escriba el conjunto. Definir si un lote es todo-o-nada o explícitamente parcial. | Transacciones ficticias entre peticiones independientes, parciales no enumerados. |
| Base de datos + Auth/Storage/email | Etapas con recibos y reconciliación; reutilizar el patrón existente de aprovisionamiento. Los efectos externos requieren conocer qué se aceptó. | Afirmar atomicidad entre servicios, borrar usuarios como compensación o reenviar correo incierto automáticamente. |
| Un panel falla y otros cargan | Mantener resultados independientes si sesión y permisos están confirmados; identificar el panel que no pudo calcularse. | Tratar una consulta fallida como vacío, 0% o «no hay pendientes». |
| No se pudo comprobar autorización | No exponer el dato/acción hasta resolverla; diferenciar fallo de comprobación y denegación confirmada. | Habilitar acceso por disponibilidad de una sección vecina. |

PostgreSQL documenta atomicidad **dentro de una transacción**, no entre proveedores: [Transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html). Para archivos, la eliminación física debe usar la API de Storage: borrar metadatos por SQL no elimina el objeto, según [Supabase Storage](https://supabase.com/docs/guides/storage/management/delete-objects).

### 5.3. Paquetes concretos de solución por dominio

Los paquetes SOL indican qué especificar/verificar y qué modificar **si la evidencia demuestra que falta**. No son 26 funcionalidades nuevas. SOL01–SOL05 y SOL26 se aplican transversalmente además del vínculo específico del anexo.

#### SOL01 — Contrato de los cuatro estados por operación
Completar el checklist 16 con resultado ideal verificable, momento de inicio/fin de procesamiento, vacío legítimo y fallos. Para cada caso indicar fuente canónica y quién puede reintentar. Loading no se exige a un cálculo sincrónico ni Empty a cualquier escritura; un job programado necesita estado de ejecución, no un spinner interactivo. Cerrar las ambigüedades 141–146 antes de aprobar el flujo como especificación.

#### SOL02 — Procesamiento y recuperación de formularios
Reutilizar pendientes y bloqueo de doble envío ya existentes. Mantener entradas recuperables al rechazar validación/persistencia, sin conservar texto privado en URL/localStorage. No confundir cálculo inmediato con guardado confirmado. Verificar todas las operaciones críticas, no asumir que un botón pendiente cubre la reconciliación posterior.

#### SOL03 — Vacío real, no disponible y no autorizado
Separar sin registros, sin coincidencias, sin candidatos elegibles, entidad eliminada, acceso denegado y consulta fallida. Conservar filtros válidos al reintentar. No transformar errores de cobertura, agenda o reportes en cifras cero. La agenda pública nunca debe compensar un error cargando una versión privada.

#### SOL04 — Resultado incierto e identidad del intento
Reutilizar UUID/versión del vivo y recibos del directorio donde ya están. Para escrituras críticas restantes, definir consulta de resultado y ámbito actor/organización/operación/payload. Mismo intento no debe aceptar otro contenido. Si no hay evidencia del resultado externo, conservar la incertidumbre y bloquear una repetición destructiva/duplicadora hasta reconciliarla. No incorporar una cola offline de órdenes.

#### SOL05 — Concurrencia y lotes
Reutilizar controles esperados actuales. Validar estado/versión junto con la escritura; que un lote atómico revierta completo ante rechazo, o que un lote deliberadamente parcial devuelva cada resultado sin ambigüedad. La semántica debe decidirse por operación, no con una regla arbitraria para todas. Probar dos actores, doble clic y respuesta perdida.

#### SOL06 — Mi espacio y agregados parcialmente disponibles
Permitir que asignaciones, disponibilidad, avisos y feedback propios respondan independientemente después de comprobar acceso. Mantener el éxito de unos aunque otro dominio falle, sin concluir «no hay nada» por error. En reportes ya se distinguen consultas: conservar ese comportamiento y verificarlo al reagrupar, no reemplazarlo por un fallo global.

#### SOL07 — Acceso, aprobación, invitaciones y recuperación
Conservar reservas y recuperación de membresía del aprovisionamiento existente. Aprobación y vínculo de persona deben tener resultado conjunto explícito, sin fusionar persona con cuenta. Revisar credenciales vencidas/usadas, verificación, callback interrumpido, suspensión concurrente y retorno tras contraseña actualizada pero comprobación fallida. Google solo cuando esté autorizado/configurado en ese entorno; no habilitarlo como parte de N01.

#### SOL08 — Directorio y relaciones
Reutilizar alta transaccional y recibo ya implementados; verificar altas rápidas y edición de equipos/funciones con ese mismo estándar. Conservar relaciones existentes ante fallo, detectar registro modificado/retirado y no dejar contactos privados con permisos más amplios. Precisar resultado de asignaciones múltiples de roles/integrantes antes de modificar.

#### SOL09 — Disponibilidad y excepciones de simultaneidad
Validar restricciones vigentes al escribir, no solo cuando se ofreció un candidato. Una excepción debe quedar vinculada al conflicto/asignación correspondiente y a un motivo autorizado. Si guardar el motivo y asignar son dos operaciones, verificar su resultado conjunto; proponer unidad transaccional cuando deban ser inseparables. Esto es un contrato a comprobar, no corrupción demostrada.

#### SOL10 — Contenidos y referencias
Separar lectura de gestión de bibliotecas. Comprobar versiones, existencia y alcance de canciones/anuncios/mensajes al asociar o borrar. Informar referencia protegida o edición concurrente sin perder cambios recuperables. Un catálogo vacío no debe impedir injustificadamente consultar una reunión existente.

#### SOL11 — Archivos, enlaces y limpieza
Definir fases carga → referencia válida → activación del reemplazo → limpieza pendiente. No borrar el archivo anterior antes de confirmar el sustituto. Registrar objetos pendientes de limpieza y reintentar con identidad estable por la API autorizada de Storage, sin eliminar referencias ajenas ni archivos reutilizados. Separar enlace inválido, archivo inaccesible y registro no autorizado. Verificar qué fases ya cubre la implementación antes de añadirlas.

#### SOL12 — Crear, duplicar y repetir reuniones
Definir recibo/resultado del intento y snapshot de origen. En duplicación, conservar las opciones existentes y reiniciar confirmaciones. Para repetición semanal, mostrar el conjunto efectivamente creado o garantizar atomicidad; no afirmar éxito total por una sola instancia. Repetir tras timeout no debe crear una segunda serie.

#### SOL13 — Contexto de revisión en las nuevas secciones
Programa, Recursos e impresión deben indicar lógicamente qué revisión consultan. Conservar publicado para consulta general y edición explícita del borrador; operación en vivo usa su revisión congelada. **Las asignaciones/cobertura operativas actuales no deben congelarse indiscriminadamente como si fueran contenido editorial.** Definir la relación por dominio antes de construir las pestañas. Un cambio de sección no publica nada.

#### SOL14 — Editor, recálculo y publicaciones
Proteger la cola durante guardado, alternativa al drag y rollback ya corregidos. Diferenciar cálculo local, persistencia pendiente, rechazo y respuesta incierta. Ante incertidumbre, reconciliar antes de deshacer un cambio que pudo haberse guardado. Publicar exige versión y resultado inequívocos; editar durante vivo conserva borrador sin alterar la revisión operativa activa.

#### SOL15 — Invitados, tiempo libre y paralelas
Verificar alta/asociación y conversión repetida sin duplicar personas. Mantener invitados fuera de confirmaciones/cobertura y agenda pública. Un bloque libre suma su duración principal; una paralela no la suma de nuevo. Detectar parámetros inválidos y versiones enfrentadas. Primero comprobar UI y E2E autenticada de cada entorno; la existencia de migración no demuestra entrega completa.

#### SOL16 — Plantillas e instancias existentes
Mantener por defecto impacto solo en reuniones nuevas. La actualización de anteriores exige selección explícita, elegibilidad y resultado del conjunto. Si la operación actual es atómica, conservar rechazo total y evitar cambios ocultos en una parte; ante respuesta perdida consultar recibo/estado antes de repetir. No afectar publicaciones pasadas o vivo por una actualización implícita.

#### SOL17 — Puestos, respuestas y cobertura
Validar el estado esperado al asignar/reemplazar/responder. Conservar rechazos y reemplazos en historial; no sumar vacantes como personas pendientes. Precisar resultado de respuestas masivas y acciones de equipo, reutilizando el contrato existente. Cobertura = requeridas confirmadas / requeridas, incluyendo critical; opcionales fuera. <60 rojo; 60–89 amarillo; ≥90 verde **solo con todos los críticos confirmados**; sin requisitos gris. Confirmado no significa listo para una señal operativa futura.

#### SOL18 — Intercambios de turno
Permitir una sola resolución válida sobre una propuesta vigente. Comprobar asignación, reemplazante y permisos al decidir; una aprobación concurrente o propuesta ya resuelta no ejecuta otro reemplazo. Separar propuesta persistida de aviso secundario fallido. No conceder permisos administrativos para resolver errores de intercambio.

#### SOL19 — Avisos y recordatorios
Aplicar F01. Identificar eventos para no generar notificaciones repetidas; verificar destinatarios y condiciones vigentes antes de despachar recordatorios. Distinguir aviso inexistente, cero pendientes, fallo al consultar y fallo al marcar leído. Mantener la confirmación principal aunque su marcado secundario de lectura requiera reparación.

#### SOL20 — Inicio, transiciones, reconexión y cierre del vivo
Reutilizar UUID/versión y reconciliación existentes; prohibir que dos operadores produzcan transiciones incompatibles. Conservar tiempos del servidor y revisión publicada congelada. Tras reconectar recuperar snapshot canónico; recuperar red no equivale a recuperar estado. Definir/verificar inicio sin actividades antes de imponer un comportamiento nuevo. El cierre es explícito e irreversible; una repetición reconocida no cambia su instante efectivo ni duplica efectos posteriores.

#### SOL21 — Mensajes operativos y escenario
Distinguir mensaje persistido de mensaje visible en un cliente conectado. Validar destinatario autorizado; no afirmar entrega o lectura que el contrato actual no mide. Ante incertidumbre reconciliar el mensaje vigente antes de reenviar/reemplazar. Resolver conflictos de dos operadores por estado esperado. **No añadir acuses nuevos ahora**: pertenecen a cues v2 si se aprueban. Escenario debe distinguir no hay siguiente/mensaje de snapshot perdido.

#### SOL22 — Feedback automático y correo
Mantener generación idempotente a los diez minutos del cierre real. Separar creación de solicitud, aviso interno y correo: sin proveedor no hay fallo del canal interno. Reejecuciones no duplican solicitudes. Para correo incierto, consultar recibo del proveedor cuando exista; no afirmar entrega por aceptación ni repetir indiscriminadamente. Definir recuperación de ejecuciones interrumpidas y revisar configuración del job antes de declarar que funciona en cada entorno.

#### SOL23 — Respuestas privadas y reportes
Conservar borradores privados recuperables en memoria conforme al cierre UX, no persistirlos en URLs/localStorage. Validar vigencia y acceso al enviar; si ya respondió, consultar estado en lugar de duplicar. El texto privado sigue solo para administradores. En reportes, distinguir período sin datos de consulta fallida; conservar resultados independientes y fechas/alcance usados para calcularlos.

#### SOL24 — Público, calendario, recursos y exportaciones
Mantener autorización y revisión al generar impresión/ICS/recursos, no solo al abrir su enlace. Si un archivo falla, no sustituirlo por borrador o recurso privado. Definir el conjunto exportable y vacíos legítimos. Revisión inexistente, reunión cancelada, acceso revocado y fallo de generación no son el mismo resultado.

#### SOL25 — Preferencias, PWA y salida
Aplicar F02; tema/modo deben tener fallback cuando no hay preferencia o storage está bloqueado. Mantener ámbito de limpieza de Crono y restricciones del selector Desktop/Mobile. La aceptación de un prompt no demuestra instalación PWA completada; distinguir soporte, interrupción y confirmación observable por plataforma. Cierre Auth y limpieza local deben verificarse por separado.

#### SOL26 — Evidencia y puertas de entrega
Crear una matriz por entorno con commit, migraciones, banderas, proveedor, job y resultado probado, sin secretos. Repetir lint/typecheck/tests/build y journeys E2E aplicables cuando se implemente; no usar conteos antiguos como aprobación actual. Verificar en Preview antes de piloto, y pedir autorización separada para Production. Probar con identidades/datos ficticios, nunca copiando teléfonos, notas o feedback reales a semillas.

## 6. Evolución v2: mantener separada de las correcciones

La dirección del roadmap v2 está documentada como aprobada; **su implementación no comenzó**. El consolidado no la convierte en entrega actual.

| Bloque | Qué cambiaría después | Para qué / condición |
|---|---|---|
| V2-0 | Contratos y baseline verificable | Asegurar el plan único y no romper garantías existentes antes de añadir vistas. |
| V2-1 | Tipo/serie buscable y creación más simple; final calculado claro | Reducir carga de planificación conservando IDs normalizados y zonas horarias históricas. |
| V2-2 | Dependencias explícitas actividad–equipo | Saber qué necesita a un equipo sin confundir dependencia con puesto/asignación. |
| V2-3 | Mío / Mi equipo / Necesita a mi equipo | Preparación focalizada manteniendo la cronología general. |
| V2-4 | Vistas Técnica/Música/Pastor/Ujieres | Proyecciones autorizadas de un solo programa; personas con múltiples funciones, no roles excluyentes. |
| V2-5 | Cues Preparar/Listo/Ejecutar/Recibido | Coordinar ejecución separada de la confirmación de asistencia; contrato y medición en WiFi antes de prometer latencia. |
| V2-6 | Regresiones, Preview y piloto | Probar con equipos reales autorizados; Production requiere otra puerta explícita. |

No incorporar por arrastre: WhatsApp, ProPresenter, teleprompter/ajustes automáticos de tiempo, player/transposición/partituras, setlist en vivo con repeticiones, capacitación/certificaciones, white label o reescritura de backend con Redis/WebSockets. Son ampliaciones diferidas que necesitan aprobación y evidencia propias. Google mantiene su excepción histórica condicionada, no una habilitación nueva.

## 7. Orden recomendado para decidir y luego ejecutar

| Lote | Trabajo propuesto | Por qué antes / salida exigida |
|---|---|---|
| B0 — Base verificable | SOL01 y SOL26; cerrar revisión, permisos y paridad de entornos. | No diseñar contra una versión imaginaria ni aprobar 68 supuestos bugs. Inventario de hechos/faltantes aceptado. |
| B1 — Integridad de resultados | Verificar/reproducir F01/F02 y corregirlos si se confirman; revisar SOL04/05 y dominios de alto impacto. | Evitar éxito engañoso, duplicados y efectos parciales no reconocidos antes de mover destinos. Pruebas de fallos controlados. |
| B2 — Encontrabilidad | N01/N02; N03 solo con SOL13 acordado; después N04/N05/N06. | Primero la entrada personal y reunión, luego agrupación contextual. Reutilizar entidades, permisos y rutas compatibles. |
| B3 — Cierre del flujo | Completar contratos restantes SOL02–SOL25, implementar solo los faltantes reales, E2E mobile/desktop/PWA. | Los cuatro estados deben comprobarse por tarea, no solo por pantalla. Criterios aprobados y evidencia repetible. |
| B4 — Evolución de operación | Roadmap v2 en su secuencia y con piloto. | Cues/dependencias/vistas no son una simple corrección de navegación. |

No doy horas, costos ni porcentaje de avance: falta validar el backlog contra código/entornos y acordar unidades. B1 y parte de B2 podrían ser independientes, pero nunca deben saltarse los contratos de publicación/permiso.

## 8. Decisiones que quedan en manos del propietario

- [ ] Aprobar, ajustar o descartar cada N01–N06; usar el flujo propuesto no equivale a aprobar implementación.
- [ ] Confirmar que C3 es Planning by WorshipTools o corregir la identidad antes de usarlo como referencia definitiva.
- [ ] Aprobar el contrato Programa/Recursos/publicado/borrador/vivo y visibilidad por capacidad.
- [ ] Elegir B0/B1 como siguiente trabajo y autorizar modificaciones de código por separado.
- [ ] Decidir semántica de cada lote donde el alcance actual no la deje clara, sin cambiar los lotes atómicos existentes por accidente.
- [ ] Decidir qué comprobar en Preview y quién participa del piloto, sin copiar datos privados.
- [ ] Autorizar por separado migraciones/configuración remota, proveedor, jobs y despliegue a Production cuando corresponda.
- [ ] Seleccionar si continúa la validación competitiva/usuarios antes de implementar v2; no confundir este informe con investigación de mercado terminada.

## 9. Criterios de aceptación propuestos para cualquier implementación posterior

1. Pruebas vigentes de lint, tipos, unitarias/SQL/RLS, build y E2E aplicables, con exclusiones explicadas.
2. Permisos efectivos equivalentes o más estrictos; usuario nuevo no aprobado sin acceso privado. Menú oculto no reemplaza autorización.
3. Público sin notas/contactos/feedback/borradores; exportaciones y archivos con el mismo criterio.
4. Borrador, publicado y vivo diferenciados incluso al cambiar de sección o editar durante una sesión.
5. Duración, paralelas, tiempo libre y reglas de cobertura sin regresión; historial de confirmaciones intacto.
6. Dos actores y respuesta perdida probados en operaciones críticas; ninguna repetición crea efectos duplicados ni sobrescribe decisiones silenciosamente.
7. Parciales y fallos secundarios no ocultan éxito principal; vacíos solo después de consulta exitosa.
8. Jobs/feedback/correo comprobados por entorno; +10 minutos desde cierre efectivo, sin notificaciones duplicadas ni promesas de entrega no medibles.
9. Mobile/desktop, teclado/táctil, PWA, storage bloqueado, reconexión y salida evaluados con evidencia.
10. Resultado identificado por commit/entorno y aprobación de release. Esta lista es **plan de aceptación**, no tests ejecutados en este informe.

## 10. Trazabilidad completa del checklist a las soluciones

La tabla siguiente conserva los 68 IDs del documento 16. Cada fila hereda SOL01–SOL05 y SOL26 cuando correspondan; la columna agrega los paquetes específicos. Las decisiones D se conservan en la matriz original: no se crea una lista alternativa con numeración incompatible.

| Operación | Referencia al flujo / decisiones | Solución específica |
|---|---|---|
| S01 — Agenda pública | Pasos 3-6; D1-2 | SOL24 |
| S02 — Registro y verificación | Pasos 7-10; D3-5 | SOL07 |
| S03 — Ingreso y acceso inicial | Pasos 7-8,10,16; D3-4, D6, D10 | SOL07 |
| S04 — Solicitar acceso | Pasos 10-11; D6 | SOL07 |
| S05 — Aprobar y vincular | Pasos 12-13; D4, D7, D10 | SOL07 |
| S06 — Recuperar contraseña | Pasos 14-15; D8-9 | SOL07 |
| S07 — Autorización transversal | Pasos 17; D4, D10 | SOL07 |
| S08 — Mi espacio unificado | Pasos 18-19; D11-12 | SOL06 |
| S09 — Crear/actualizar equipo | Pasos 20-21; D4, D13 | SOL08 |
| S10 — Alta de persona y relaciones | Pasos 22-23; D4, D14 | SOL08 |
| S11 — Roles, integrantes y funciones | Pasos 24-25; D4, D15-16 | SOL08 |
| S12 — Consultar/mantener directorio | Pasos 26-27; D4, D17-18 | SOL08 |
| S13 — Crear cuenta/enviar invitación | Pasos 28-29,32; D4, D19, D22 | SOL07 |
| S14 — Aceptar invitación/clave temporal | Pasos 30-31; D4, D20-21 | SOL07 |
| S15 — Conceder/revocar/suspender | Pasos 33-34; D4, D10, D23 | SOL07 |
| S16 — Disponibilidad propia/ajena | Pasos 35-38; D4, D24-26 | SOL09 |
| S17 — Consultar bibliotecas | Pasos 39-40; D27-28 | SOL10 |
| S18 — Crear/modificar contenidos | Pasos 41-42; D4, D29 | SOL10 |
| S19 — Registrar enlace/subir archivo | Pasos 43-44; D4, D30-31 | SOL11 |
| S20 — Reemplazar/eliminar/limpiar recurso | Pasos 45-46; D4, D32-34 | SOL11 |
| S21 — Listado de reuniones | Pasos 47-48; D35-36 | SOL12 |
| S22 — Tipos de actividad | Pasos 49-50; D4, D37 | SOL10 |
| S23 — Crear/duplicar reunión | Pasos 51-54; D4, D38-40 | SOL12 |
| S24 — Repetición semanal | Pasos 55-56; D4, D41 | SOL12 |
| S25 — Programa y revisión consultada | Pasos 57-58; D42-43 | SOL13 |
| S26 — Detalle de actividad | Pasos 59-60; D31, D44 | SOL13 |
| S27 — Editar actividades/recalcular | Pasos 61-62; D45 | SOL14 |
| S28 — Asociar contenidos a actividad | Pasos 63-64; D46 | SOL10 |
| S29 — Alta rápida/invitado | Pasos 65-66; D4, D47 | SOL15 |
| S30 — Convertir invitado | Pasos 67-68; D4, D48 | SOL15 |
| S31 — Tiempo libre/paralelas | Pasos 69-70; D49 | SOL15 |
| S32 — Editar contenido de equipo | Pasos 71-72; D50 | SOL14 |
| S33 — Guardar/publicar | Pasos 73-75; D4, D51-53 | SOL14 |
| S34 — Crear/mantener plantilla | Pasos 76-77; D4, D54-55 | SOL16 |
| S35 — Aplicar plantilla a existentes | Pasos 78-79; D4, D56-57 | SOL16 |
| S36 — Gestionar puestos | Pasos 80-81; D4, D58-60 | SOL17 |
| S37 — Asignar y evaluar restricciones | Pasos 82-83; D4, D61-62 | SOL09 |
| S38 — Resolver conflicto/justificar | Pasos 84-85; D4, D63-65 | SOL09 |
| S39 — Reemplazar responsable/persona | Pasos 86-87; D66-67 | SOL17 |
| S40 — Calcular cobertura | Pasos 88; D68 | SOL17 |
| S41 — Avisos automáticos por evento | Pasos 89; D69 | SOL19 |
| S42 — Consultar asignaciones propias | Pasos 90-91; D70 | SOL17 |
| S43 — Responder individual/múltiple/equipo | Pasos 92-95; D4, D70-72 | SOL17 |
| S44 — Proponer cambio de turno | Pasos 96-97; D4, D73-74 | SOL18 |
| S45 — Decidir cambio de turno | Pasos 98-99; D4, D75 | SOL18 |
| S46 — Recordatorios automáticos | Pasos 100; D76 | SOL19 |
| S47 — Consultar/marcar avisos | Pasos 101-102; D77 | SOL19 + F01 |
| S48 — Calendario/matriz | Pasos 103-104; D78 | SOL24 |
| S49 — Recursos de reunión/impresión/exportación | Pasos 105-106; D31, D79 | SOL24 + SOL13 |
| S50 — Cancelar reunión | Pasos 107-108; D4, D80-81 | SOL20 |
| S51 — Iniciar/congelar vivo | Pasos 109-111; D4, D82-84 | SOL20 |
| S52 — Consultar Ahora/Sigue/ETA | Pasos 112; D85 | SOL20 |
| S53 — Transiciones de actividad | Pasos 113-114; D4, D86-88 | SOL20 |
| S54 — Sincronizar/reconectar | Pasos 115,122; D89, D94 | SOL20 |
| S55 — Enviar mensaje operativo | Pasos 116-117; D4, D90-91 | SOL21 |
| S56 — Quitar/reemplazar mensaje | Pasos 118-119; D4, D92 | SOL21 |
| S57 — Consultar escenario | Pasos 120-121; D85, D93 | SOL21 |
| S58 — Guardar borrador durante vivo | Pasos 123-124; D95-96 | SOL14 + SOL13 |
| S59 — Cerrar reunión | Pasos 125-126; D97-98 | SOL20 |
| S60 — Despachar feedback tras cierre | Pasos 127; D99 | SOL22 |
| S61 — Correo de feedback | Pasos 128; D100-101 | SOL22 |
| S62 — Responder feedback propio | Pasos 129-130; D4, D102-104 | SOL23 |
| S63 — Consultar feedback del equipo | Pasos 131-132; D4, D105 | SOL23 |
| S64 — Reportes por período | Pasos 133-134; D4, D106-107 | SOL06 |
| S65 — Preferencias locales | Pasos 135-136; D108-109 | SOL25 |
| S66 — Instalar PWA | Pasos 137-138; D110-111 | SOL25 |
| S67 — Cerrar sesión/limpiar datos | Pasos 139-140; D112-113 | SOL25 + F02 |
| S68 — Google condicionado al entorno | Pasos 144; Condición 144 | SOL07 |

## 11. Fuentes y documentos para revisar el detalle

### Investigación y alcance del proyecto

- [Índice vigente](00-indice-crono-us-2026-10-23.md), [competidores](05-navegacion-competitiva-crono-us-2026-10-23.md), [arquitectura actual](06-arquitectura-actual-crono-us-2026-10-23.md), [propuesta original](07-propuesta-navegacion-crono-us-2026-10-23.md), [user flow](08-user-flow-crono-us-2026-10-23.md) y [checklist de estados y decisiones](16-estados-documentados-crono-us-2026-10-23.md).
- [PRD](../../PRD.md), [decisiones](../../DECISIONS.md), [arquitectura](../../ARCHITECTURE.md), [estado y checkpoints](../../STATUS.md), [roadmap v2](../../ROADMAP-V2.md).
- [Revisión 17/10](../../archivo/REVIEW-2026-10-17-CODEX.md), [hardening 20/10](../../archivo/UX-HARDENING-2026-10-20.md), [cierre UX 21/10](../../archivo/CIERRE-UX-2026-10-21.md), [modo vivo v2](../../MODO-EN-VIVO-V2.md), [Google condicionado](../../GOOGLE-AUTH.md).

### Fuente local contrastada para esta síntesis

Rutas relativas a la raíz del proyecto:

- `src/components/shell.tsx`: navegación implementada, no el árbol propuesto.
- `src/components/live/live-console.tsx`: conservación de solicitud ante incertidumbre.
- `src/lib/account-provisioning.ts`: aprovisionamiento sin compensación destructiva de Auth.
- `src/app/(interno)/avisos/actions.ts`: F01; respuesta principal y marcado secundario.
- `src/app/salida/page.tsx`: F02; resultado de limpieza local.
- `src/app/(interno)/administracion/reportes/page.tsx`: resultados de reportes diferenciados.
- `src/components/directory/use-directory-search.ts`: persistencia acotada de búsqueda y limpieza.
- `src/components/submit-button.tsx`, límites de error y páginas actuales: patrones ya existentes, no auditoría exhaustiva de ejecución.

### Fuentes oficiales externas consultadas/contrastadas

- Planning Center: [Manage your schedule](https://help.planningcenter.com/en/142874-manage-your-schedule.html). Respalda la orientación personal; el informe competitivo enlaza la documentación de LIVE y tiempos.
- WorshipTools: [Planning — Services](https://www.worshiptools.com/en-us/docs/89-pl-services). Respalda organización por servicio y acceso a Order/People/Rehearse/Charts.
- Tecnoiglesia: [sitio oficial](https://tecnoiglesia.com/). No acredita por sí solo el menú autenticado; la evidencia histórica específica está identificada en el informe competitivo.
- PostgreSQL: [Transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html). Fundamento de atomicidad en base de datos.
- Supabase: [Delete objects](https://supabase.com/docs/guides/storage/management/delete-objects). Diferencia objeto físico de metadatos y uso de Storage API.

## Key Learnings:

1. El mayor cambio inmediato recomendado es ordenar capacidades existentes y hacer verificables sus resultados, no construir una suite más grande.
2. Falta de especificación, fallo comprobado, hallazgo de fuente y función pendiente de despliegue requieren decisiones diferentes.
3. Una confirmación guardada con aviso sin marcar no se repara repitiendo la confirmación; un timeout tampoco demuestra que una escritura falló.
4. Los patrones de idempotencia del vivo y aprovisionamiento seguro ya existen: deben reutilizarse y protegerse, no reemplazarse por duplicados.
