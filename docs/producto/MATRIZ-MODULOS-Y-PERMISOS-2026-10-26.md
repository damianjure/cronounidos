# Crono US — matriz consolidada de módulos y permisos

**Actualización: 26/10/2026 · Síntesis de C01–C62. Contenido operativo compartido y comentarios de revisión; no implementación.**

Esta es la lectura corta de lo decidido en las iteraciones. La [propuesta completa](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026) conserva criterios, fuentes y pendientes; [DECISIONS](../DECISIONS.md) registra decisiones. Los nombres siguen siendo provisionales.

## 0. Lectura simplificada — 27/10/2026

Presentación confirmada por el propietario para cargar personas y explicar accesos; ordena C01–C62 sin anularlos ([DECISIONS](../DECISIONS.md)).

| Pregunta | Opciones |
|---|---|
| ¿En qué áreas trabaja? | Por área: Responsable (publica y suma colaboradores) · Colabora (publica en lo concedido) · Solo ve. Con un área ya es parte del equipo |
| ¿Tiene un rol especial? (opcional, uno) | Producción · Consulta (pastor: Consulta + puede hacer pedidos) · Admin |
| ¿Necesita un pase temporal? | Productor temporal · Conducción, siempre con vencimiento |

| Capa | Quién | Qué |
|---|---|---|
| Pública | Cualquiera | Títulos de bloques, hora y duración |
| Reunión | Asignados a la reunión | Programa publicado, indicaciones de áreas, responsables, estado, repertorio compartido con letras |
| Mi área | Responsables, colaboradores y revisores del área | Borradores, archivos, notas, cifrados, material del mensaje |
| Privada | Admin | Contactos, feedback posterior |

**Repertorio:** Música lo comparte con un único botón antes del programa general; lo ven todas las áreas y aparece en el programa y el vivo al publicarse. Bloqueado al iniciar el vivo.

## 1. Principio de organización

**Un programa general y un estado de ejecución; varias áreas que publican su información autorizada.** Preparar contenido, publicarlo, conducir, activar un módulo y administrar accesos son facultades diferentes. Una persona puede combinarlas sin duplicar cuenta.

Los permisos actuales no implementan todavía esta matriz. No basta renombrar los cinco presets existentes: faltan alcances por encuentro, temporalidad, publicaciones de área, colaboradores y concesiones de conducción.

## 2. Publicación por módulo

| Módulo / espacio | Quién prepara/publica según lo confirmado | Cuándo | Avisos confirmados |
|---|---|---|---|
| **Programa general** | Editor prepara borrador; productor con permiso de publicación publica. | Se conserva la separación borrador/publicado y el programa congelado del vivo; no se aprobó editar sus horarios en ejecución. | No se definió en estas iteraciones una nueva política general de avisos. |
| **Música y músicos** | Responsable y colaboradores autorizados preparan/editan/publican contenido del área en los encuentros concedidos. | Solo antes de iniciar vivo en primera fase; puede compartir antes de confirmar el programa general. | Automáticos Crono/email al publicar, no edición; responsable elige convocados/equipo completo. |
| **Sonido** | Responsable y colaboradores autorizados publican información técnica de sala/monitores en los encuentros concedidos. | Antes y durante vivo, sin modificar horarios ni controlar consola. | Misma política de audiencia y avisos de Música, confirmada para Sonido. |
| **Stream** | Responsable y colaboradores autorizados publican información técnica de transmisión/cámaras/audio propio. | Antes y durante vivo; no inicia emisión ni controla cámaras desde Crono. | Responsable elige convocados/equipo completo; automáticos Crono/email al publicar, no edición. |
| **Multimedia y visuales** | Responsable y colaboradores autorizados publican materiales e indicaciones de su módulo propio. | Antes y durante vivo; no proyecta/reproduce automáticamente ni controla ProPresenter. | Misma política completa de Sonido/Stream. |
| **Escenario y backline** | Responsable y colaboradores autorizados publican entradas/salidas y preparación puntual. | Antes y durante vivo. Se activa según necesidad por producción o responsable de Escenario con facultad explícita. | Misma política completa de Sonido/Stream. |
| **Mensaje / espacio del pastor** | Pastor consulta programa/mensaje y crea solicitudes al equipo elegido. No modifica/aprueba el programa. | No se aprobó edición/publicación de área por el perfil pastoral. | Solicitudes con respuestas/estado, no chat general; notificación específica por definir, no hereda correo de publicaciones de área. |
| **Producción / conducción** | Productores coordinan, inician y habilitan conductores; publicar programa general requiere permiso adicional. | Alcance y vigencia del encuentro; control delegado limitado a actividades/tramo o reunión. | Mensajes operativos y solicitudes no equivalen al sistema de avisos de publicación. |

**Límites:** audio del stream pertenece a Stream, no a Sonido; Cámaras integra Stream; Multimedia es propio. Escenario/backline no es pantalla de retorno. Los contenidos publicados por áreas no deben liberar otros borradores, alterar el reloj maestro ni conceder control del vivo.

## 3. Perfiles y control

| Perfil / habilitación | Facultades confirmadas y límites |
|---|---|
| **Administración** | Gestión de cuentas/permisos según contrato existente; puede nombrar/quitar producción temporal. La excepción administrativa operativa del vivo sigue por definir. |
| **Productor del encuentro** | Consulta información operativa publicada de todas las áreas de su encuentro. Puede conducir/iniciar y habilitar conductores; cualquier productor vigente del encuentro puede retirar conducción. Publicación general y designación de productores temporales son facultades explícitas diferentes. |
| **Productor temporal** | Para todo el evento o selección de reuniones/jornadas; período máximo y fin por cierre/revocación. No recibe administración global ni facultad de nombrar otros productores por defecto. |
| **Conductor habilitado** | Avanza/finaliza actividades y envía mensajes solo a destinatarios habilitados, dentro de su alcance. No inicia/cierra reunión, publica programa ni delega. Al terminar su tramo finaliza; producción inicia la siguiente. |
| **Responsable / colaborador autorizado de área** | Publica solo donde esté concedido, conforme a la tabla anterior. No hereda producción, contactos, feedback privado ni capacidad de nombrar colaboradores por el nombre de su función. |
| **Integrante / operador** | Ve todo el programa general publicado de sus encuentros autorizados; detalles, notas y materiales según permisos. Pertenencia al equipo no otorga publicación. Confirmaciones propias conservan su contrato. |
| **Pastor** | Consulta y solicita; función pastoral no equivale a administrador/productor. Puede combinar otras funciones solo por concesión explícita. |
| **Público** | Actividades públicas, horario y duración de reuniones publicadas. Sin datos internos de las áreas. |

Los eventos pueden agrupar reuniones/jornadas y tienen cierre explícito de producción, no automático al cerrar la última reunión. Si vence/revoca un productor temporal, las conducciones que otorgó se suspenden; otro productor vigente puede ratificarlas. No se borran la cuenta ni permisos independientes.

### Lectura: programa compartido, contenidos protegidos

C57–C58 confirman el programa publicado completo como contexto compartido del encuentro autorizado. Producción consulta lo operativo publicado de todas sus áreas, no otros encuentros ni, por defecto, borradores, contactos globales, feedback administrativo o notas privadas ajenas. C60 precisa que la información operativa publicada se comparte entre áreas del encuentro autorizado; materiales y notas privadas siguen restringidos. C61 concreta las categorías compartidas: indicaciones operativas publicadas, responsables y estado de preparación. Se excluyen archivos, materiales del mensaje, notas privadas y solicitudes con destinatarios específicos. La clasificación técnica de campos debe respetar esa separación. Publicado no significa público; solicitudes conservan sus reglas específicas de destinatarios.

C59 permite autorizar personas solo para revisar borradores de área: no pueden editar ni publicar por ese permiso. C62 permite comentarios y pedidos de corrección, sin modificar contenido ni aprobar publicación. Visibilidad e historial de comentarios requieren diseño; no se establece un circuito de aprobación obligatoria.

### Concesión de colaboradores: regla confirmada

Administración, productores autorizados y responsables de área con facultad explícita pueden conceder/retirar colaboradores solo dentro de su área/alcance, para eventos o reuniones seleccionados. ~~No se habilitan colaboraciones habituales/permanentes del área.~~ *Reemplazado el 27/10/2026 (C52 y C56): el colaborador queda en el área sin vencimiento hasta que el responsable lo quite.* Se aplica también a Música/Sonido y conserva el momento de publicación de cada módulo.

La facultad de publicar no incluye conceder permisos; la de activar Escenario tampoco. C54–C56 precisan: área completa o partes/actividades seleccionadas; uso de audiencia configurada (cambiarla requiere permiso adicional); fecha máxima y fin anticipado por cierre del alcance autorizado o revocación. Se conservan permisos independientes. El cierre de una reunión intermedia no equivale al cierre del evento completo.

**Ficha de concesión a diseñar:** persona → área → evento/reuniones → área completa o partes seleccionadas → capacidades → permiso adicional de audiencia, si corresponde → fecha máxima → otorgante. No es un formulario implementado ni un esquema SQL definitivo.

Quedan definición técnica de “partes”, herencia a reuniones agregadas, lectura histórica y carreras entre revocación/publicación. No ampliar un permiso de una actividad a todo un catálogo compartido por reutilizar un material.

## 4. Solicitudes compartidas

- No hay un chat diferente por módulo: solicitudes con respuestas/estado entre áreas, según permisos.
- Pastor elige destinatario. Para sus pedidos leen pastor, destinatarios habilitados y producción vigente del encuentro.
- Dentro del equipo reciben/responden responsables y operadores designados para el encuentro, no todo el directorio.
- Producción puede responder/derivar con registro de actor y cambios de destinatario.
- Feedback privado posterior a la reunión sigue siendo solo administrativo. Pedir una devolución no abre ese panel.
- Catálogo/transiciones de estados y lectura del historial tras derivar/reemplazar destinatarios siguen pendientes.

## 5. Lo que no se debe decidir por inferencia

1. **Aplicación técnica de colaboradores.** C51–C56 resuelven actores, encuentros, alcance seleccionable, audiencia y vencimiento. Faltan granularidad de recursos/actividades y autorización efectiva ante publicación/revocación simultáneas, sin fuga por catálogos o lecturas históricas.
2. **Lectura y acceso anticipado.** Compartir un material de área antes del programa exige una proyección segura, no acceso al snapshot editorial completo ni a contactos ajenos.
3. **Versiones y concurrencia.** Publicación de Música vs inicio de vivo; actualizaciones de otras áreas durante vivo; consistencia del programa y materiales enlazados. Dos productores no deben provocar doble avance.
4. **Vigencia y recuperación.** Conducciones derivadas, ratificación, cambios de evento y cierre, eventuales productores vencidos antes de terminar y recuperación administrativa auditable.
5. **Activación de Escenario.** Herencia de evento a reuniones, reuniones agregadas después y datos/historial al desactivar. Activar no concede permisos; desactivar no autoriza borrar.
6. **Avisos reales.** Destinatarios habilitados, cuentas pendientes/inactivas, entrega/reintentos y errores parciales; publicación, envío, entrega y lectura son estados distintos. Publicar una actualización no aprueba un correo por cada marca de tarea realizada.

No hace falta seguir agregando módulos para cerrar estos puntos. La próxima unidad propuesta es convertir esta matriz en reglas de concesión/alcance y pruebas negativas; luego flujos/pantallas, y solo después implementación autorizada.

## 6. Ruta de lectura

- [Música](MUSICA-MODULO-ALCANCE-2026-10-26.md).
- [Sonido](SONIDO-MODULO-ALCANCE-2026-10-26.md).
- [Stream](STREAM-MODULO-ALCANCE-2026-10-26.md).
- [Multimedia](MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md).
- [Escenario](ESCENARIO-MODULO-ALCANCE-2026-10-26.md).
- [Propuesta completa, Pastor, solicitudes y producción](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026).

**Alcance de esta consolidación:** síntesis documental de respuestas del propietario y contratos existentes. Sin cambios de código/SQL/permisos, envíos reales, nuevas pruebas funcionales, commits/push o despliegues. “Confirmado” indica acuerdo de producto, no función disponible ni aceptación técnica completa.

---

## Anexo: propuesta completa (26/10/2026)

_Texto íntegro de la propuesta completa (`MODULOS-ROLES-Y-PERMISOS-2026-10-26.md`), fundido en este documento el 08/12/2026: conserva criterios, fuentes y pendientes de las iteraciones C01–C62. La matriz de arriba es la lectura corta._

**Actualización: 26/10/2026 · Iteración 22: contenido compartido y comentarios de revisión.**

Se conservan C01–C60 y se incorporan C61–C62: se comparten indicaciones operativas publicadas, responsables y estado de preparación; archivos, materiales del mensaje, notas privadas y solicitudes específicas mantienen su restricción. El revisor puede comentar/pedir correcciones, no editar ni aprobar publicación. [Matriz actualizada](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md). Sin implementación.

**Resultado buscado:** una aplicación conectada, con áreas de trabajo claras y permisos comprensibles. Una persona puede cumplir varias funciones; ninguna función debe conceder administración por accidente. Los nombres son provisionales. No es un rediseño aprobado, una especificación técnica cerrada ni una implementación.

### 1. Lo que ya confirmó el propietario

| ID | Criterio confirmado en esta conversación |
|---|---|
| C01 | Puede haber varios productores y diferentes personas conduciendo según el momento del programa. |
| C02 | Los productores pueden conducir y solo los productores pueden habilitar a otras personas para conducir. |
| C03 | Debe poder nombrarse a una persona productora temporal por evento o reunión. |
| C04 | Administración y productores con autorización explícita pueden nombrar o quitar productores temporales. Habilitación para conducir no equivale a esa facultad. |
| C05 | Pastor consulta su mensaje y el programa; escribe pedidos, consultas o solicita devoluciones. No modifica el programa ni aprueba contenidos. |
| C06 | Pastor elige directamente al equipo destinatario de su pedido; Producción no es intermediaria obligatoria. |
| C07 | Escenario abarca entradas/salidas, preparación puntual y backline. Es un área de uso menor, no la pantalla de retorno. |
| C08 | Se busca organizar toda la aplicación por módulos conectados, no solo música. Nombres, límites y permisos se iteran antes de programar. |
| C09 | El conductor habilitado puede avanzar y finalizar actividades, pero no cerrar la reunión. |
| C10 | Puede enviar mensajes operativos solo a los destinatarios que producción le habilite. |
| C11 | La habilitación puede limitarse a actividades o un tramo, con opción de toda la reunión. |
| C12 | Cualquier productor vigente del encuentro puede retirar una habilitación de conducción, aunque la haya otorgado otro. |
| C13 | Producción temporal vence por un período máximo explícito, con fin anticipado por cierre o revocación. No elimina los otros permisos de la persona. |
| C14 | El conductor finaliza la última actividad de su tramo y deja la siguiente pendiente; producción inicia la siguiente. |
| C15 | Solo los productores del encuentro pueden iniciar la reunión desde cero. |
| C16 | Un evento puede agrupar varias reuniones o jornadas, por ejemplo viernes y sábado. |
| C17 | Productores con permiso de publicación publican el programa general o sus cambios; el editor prepara el borrador. C26/C27 precisan después una publicación autónoma de contenido musical, no del programa general. |
| C18 | Producción temporal permite elegir todo el evento o solo reuniones/jornadas seleccionadas, siempre con alcance explícito. |
| C19 | El evento completo se cierra mediante una acción explícita de producción, no automáticamente al cerrar la última reunión. |
| C20 | Al vencer o revocarse la función de un productor temporal, las habilitaciones de conducción que otorgó se suspenden; otro productor vigente puede ratificarlas. |
| C21 | El texto de los pedidos del pastor puede leerlo el pastor, el equipo destinatario autorizado y producción del encuentro. |
| C22 | Dentro del equipo destinatario reciben/responden los responsables y operadores designados para ese encuentro, no toda persona del directorio que pertenezca al equipo. |
| C23 | Los pedidos y consultas se organizan como solicitudes con respuestas y estado, no como un chat general. El catálogo de estados y sus transiciones se definirá aparte. |
| C24 | Producción del encuentro puede responder y derivar solicitudes a otro equipo, dejando visible quién intervino y cualquier cambio de destinatario. |
| C25 | El mecanismo de solicitudes se comparte entre áreas, según permisos; no se limita al pastor. |
| C26 | El responsable/director musical prepara, edita y publica lo de su área sin esperar la confirmación/publicación del programa general; las personas involucradas necesitan materiales para prepararse. |
| C27 | La autonomía de publicación musical abarca repertorio, tonalidades, BPM, enlaces y materiales de Música; no publica otros borradores ni cambia el horario general. |
| C28 | El responsable musical decide si avisa los cambios a los convocados para ese encuentro/ensayo o a todos los integrantes de su equipo. |
| C29 | Los avisos de cambios musicales llegan dentro de Crono y por correo a los destinatarios habilitados. No implica entrega/leída ni envío real en esta etapa de definición. |
| C30 | Primera entrega de Música: repertorio, tonalidades, BPM y enlaces. Visor propio de letra/cifrado y dirección por secciones quedan para otra etapa. |
| C31 | Cada actualización publicada de Música dispara avisos automáticamente; no se avisa durante edición/autoguardado del borrador. |
| C32 | Esta primera fase solo permite publicar cambios de Música antes de iniciar el vivo, no durante su ejecución. |
| C33 | Sonido cubre sala y monitores; el audio del stream se gestiona dentro del módulo Stream. |
| C34 | El responsable de Sonido prepara y publica autónomamente información técnica de su área —micrófonos, entradas y necesidades por actividad— sin modificar el programa general. No incluye control remoto de consola. |
| C35 | El responsable de Sonido elige avisar los cambios a convocados del encuentro o a todo su equipo. |
| C36 | Cada actualización publicada de Sonido genera avisos automáticos dentro de Crono y por correo a destinatarios habilitados; editar borrador no genera avisos. |
| C37 | Sonido puede publicar información técnica antes y durante el vivo, con aviso de cambios, sin modificar horarios ni controlar consola. |
| C38 | Stream reúne transmisión, cámaras y audio del stream, con funciones distintas para sus operadores; Cámaras no se separa en otro módulo. |
| C39 | Responsable de Stream publica autónomamente información técnica e indicaciones del área antes y durante el vivo, sin cambiar horarios ni iniciar la emisión real/controlar cámaras desde Crono. |
| C40 | Stream adopta la política de Sonido: responsable elige convocados/equipo completo y cada actualización publicada genera avisos automáticos Crono/email a destinatarios habilitados, no al editar borrador. |
| C41 | Colaboradores autorizados de Stream también pueden editar y publicar información técnica del área; no es facultad automática de todos sus integrantes. |
| C42 | Multimedia/visuales es módulo propio para organizar placas, videos, presentaciones y material de pantallas, conectado con Stream pero separado. No incluye controlar ProPresenter desde Crono. |
| C43 | Responsable y colaboradores autorizados de Multimedia preparan y publican materiales e indicaciones del área, sin modificar horarios ni publicar el programa general. |
| C44 | Multimedia adopta avisos como Sonido/Stream: responsable elige convocados/equipo completo; actualización publicada dispara Crono/email para destinatarios habilitados, no edición del borrador. |
| C45 | Responsable y colaboradores autorizados de Multimedia pueden publicar materiales/indicaciones antes y durante el vivo, sin proyección automática ni cambios del programa general. |
| C46 | Escenario/backline se activa solo en reuniones/eventos que lo necesitan, en lugar de mostrarse siempre. |
| C47 | Responsable y colaboradores autorizados de Escenario preparan/publican tareas e indicaciones —entradas/salidas, micrófonos, instrumentos y preparación puntual— sin cambiar el programa general. |
| C48 | Responsable y colaboradores autorizados de Escenario pueden publicar tareas e indicaciones antes y durante el vivo, sin cambiar el programa general. |
| C49 | Escenario adopta avisos completos como Sonido/Stream: responsable elige convocados/equipo completo, publicación genera avisos automáticos Crono/email a destinatarios habilitados, no edición del borrador. |
| C50 | Producción y responsable de Escenario con autorización para activarlo pueden activar/desactivar el área en un encuentro; hacerlo no concede permisos a otras personas. |
| C51 | Administración, productores autorizados y responsables de área con facultad explícita pueden conceder/retirar colaboradores, limitados a su área y alcance. |
| C52 | Las autorizaciones de colaboradores son solo por eventos o reuniones seleccionados; no se habilitan colaboradores habituales/permanentes de un área. *Reemplazado el 27/10/2026: colaboradores permanentes del área hasta que el responsable los quite.* |
| C53 | Colaboradores autorizados también editan/publican en Música y Sonido, conservando Música solo antes del vivo y Sonido antes/durante. |
| C54 | Un colaborador puede recibir autorización para el área completa o solo actividades/partes seleccionadas dentro de los encuentros concedidos. |
| C55 | Al publicar usa la audiencia configurada por el responsable; cambiarla requiere permiso adicional, no viene incluido en publicación. |
| C56 | La colaboración tiene fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes de la persona. *Reemplazado el 27/10/2026: sin vencimiento.* |
| C57 | El integrante consulta todo el programa general publicado —actividades y horarios— del encuentro al que tiene acceso; detalles, notas y materiales dependen de sus permisos. |
| C58 | Producción consulta la información operativa publicada de todas las áreas de su encuentro; no recibe por defecto acceso a borradores, contactos globales, feedback administrativo o notas privadas ajenas. |
| C59 | Puede haber personas autorizadas solo a revisar borradores de área, sin facultad de editarlos ni publicarlos. Esto no establece aprobación obligatoria. |
| C60 | La información operativa publicada se comparte entre áreas del encuentro autorizado; los materiales permanecen restringidos. Qué campos integran esa información compartida requiere definición. |
| C61 | Entre áreas del encuentro autorizado se comparten indicaciones operativas publicadas, responsables y estado de preparación; se excluyen archivos, materiales del mensaje, notas privadas y solicitudes con destinatarios específicos. |
| C62 | El revisor autorizado de borradores puede dejar comentarios y pedidos de corrección, sin modificar contenido ni aprobar publicación. |

Estos criterios son requisitos futuros confirmados, no cambios efectivos en cuentas o permisos. El resto de este documento es propuesta salvo que se cite un contrato actual.

### 2. Qué aportó la investigación

Consulta pública del 26/10/2026. Fuentes primarias: documentación de los propios productos, un proveedor de producción y una asociación profesional. No se usaron cuentas de competidores ni se observaron eventos reales.

- **Producción de eventos:** Encompass distingue producción, dirección del show, coordinación técnica, contenidos y operadores de video/audio. Lo útil es separar responsabilidades, no copiar todos sus puestos. Su artículo agrupa algunos nombres; no establece una norma universal. [Fuente](https://encompasseventgroup.com/whos-who-on-the-event-team/).
- **Escenario:** Equity describe coordinación de escenario y advierte que la distribución de responsabilidades varía con el tamaño del equipo. Esto permite que una misma persona cubra varias funciones sin borrar la diferencia entre ellas. [Fuente](https://www.equity.org.uk/advice-and-support/area-of-work/stage-management-hub/job-descriptions-for-stage-management).
- **Permisos para una iglesia:** Planning Center Services diferencia consulta, programación de equipos, edición y administración; también distingue acceso a canciones, medios y archivos. Es referencia para separar alcance y capacidad, no para importar su jerarquía o sus permisos. [Fuente](https://help.planningcenter.com/en/136863-permissions-in-services.html).
- **Permisos en una escaleta:** Rundown Studio separa administrar, editar, consultar y conducir, con variantes generales o limitadas a eventos concretos. Respalda considerar permisos por reunión/evento, sin conceder acceso global a un colaborador temporal. [Fuente](https://rundownstudio.app/docs/account/your-team/).

**Síntesis propia para Crono:** separar preparación, ejecución técnica y conducción; distinguir escenario físico de pantalla; separar visibilidad de capacidad de edición/control; permitir combinaciones y alcance temporal. Ninguna fuente determina qué debe poder hacer el pastor de Unidos para Servir: eso lo define el propietario, según C05/C06.

### 3. Cómo organizaría el producto

#### Un núcleo común, no ocho aplicaciones

El núcleo conserva reunión, revisión publicada/borrador, bloques, horarios, personas, asignaciones y estado del vivo. Las áreas consultan ese mismo contexto: **no tienen calendarios ni relojes maestros independientes**.

```text
Reunión + programa único + revisión publicada + estado del vivo
    ├── Música
    ├── Sonido
    ├── Stream y cámaras
    ├── Multimedia y visuales
    ├── Escenario y backline
    └── Mensaje / espacio del pastor
               ↕
       Producción y conducción del vivo

Servicios compartidos: personas/accesos · confirmaciones/cobertura
calendario/disponibilidad · archivos · avisos · feedback/reportes
```

Un módulo organiza trabajo y evolución. Un equipo agrupa personas; una vista selecciona información autorizada; un permiso autoriza una acción. **No son cuatro nombres para la misma cosa.** No hace falta un módulo nuevo por cada equipo: Ujieres, Recepción o LSA pueden usar las capacidades compartidas y ganar una vista propia cuando sus tareas lo justifiquen.

#### Módulos candidatos

| Área provisional | Responsabilidad | Qué reutiliza hoy | Qué sumaría después, sujeto a diseño |
|---|---|---|---|
| **Programa y planificación** | Preparar la reunión y publicar el plan de referencia. | Editor, plantillas, duplicación, horarios, libre/paralelas. | Carga simplificada; resumen de cambios publicados. |
| **Música y músicos** | Preparar y publicar repertorio/materiales del área autónomamente, sin cambiar horarios generales. | Canciones ordenadas, tonalidad por interpretación, BPM, enlaces, personas/asignaciones. | Vista musical, publicación de área y avisos Crono/email con audiencia elegible; visor propio/secciones después. [Ficha de alcance](MUSICA-MODULO-ALCANCE-2026-10-26.md). |
| **Sonido** | Preparar/publicar información técnica de sala y monitores, sin modificar el programa general. | Responsables, horarios, notas/recursos permitidos. | Ficha técnica, requerimientos por actividad y coordinación con Escenario/Stream. Sin control de consola. [Ficha de Sonido](SONIDO-MODULO-ALCANCE-2026-10-26.md). |
| **Stream y cámaras** | Reunir transmisión, cámaras y audio; responsable y colaboradores autorizados publican información técnica antes/durante vivo. | Equipos/roles, recursos, agenda y mensajes del vivo. | Vista de área y avisos Crono/email al publicar; designación/alcance de colaboradores por definir. Sin control remoto ni integración OBS por este alcance. [Ficha de Stream](STREAM-MODULO-ALCANCE-2026-10-26.md). |
| **Multimedia y visuales** | Módulo propio conectado con Stream; responsable/colaboradores autorizados publican materiales/indicaciones antes/durante vivo. | Recursos, anuncios y enlaces por actividad. | Vista de área, avisos automáticos Crono/email y versiones por diseñar. Sin reproducción/proyección automática ni control de ProPresenter. [Ficha de Multimedia](MULTIMEDIA-MODULO-ALCANCE-2026-10-26.md). |
| **Escenario y backline** | Producción/responsable con facultad explícita activa el área; responsable/colaboradores autorizados publican antes/durante vivo sin modificar programa. | Personas, responsables, recursos y referencias horarias. | Vista liviana, avisos automáticos Crono/email; estados de tarea y diseño técnico pendientes. [Ficha de Escenario](ESCENARIO-MODULO-ALCANCE-2026-10-26.md). |
| **Mensaje / espacio del pastor** | Consultar programa, mensaje y tiempos; solicitar cosas a equipos. | Referencias del mensaje, recursos y lectura del plan bajo permisos. | Bandeja de pedidos/consultas dirigida al equipo elegido y respuesta visible al pastor. Sin editar programa ni aprobar contenido. |
| **Producción y vivo** | Coordinar áreas y conducir el programa común. | Ahora/Sigue, cronómetro, ETA, transiciones y mensajes. | Productores por encuentro, habilitación de conducción, productores temporales y cues con acuses. |

La pantalla de retorno/escenario existente sigue siendo una **salida del vivo**, no el módulo operativo Escenario y backline. Mostrar algo en esa pantalla implica que puede verlo quien esté físicamente delante; nunca se usa como mensaje privado del pastor.

### 4. Qué roles entregaría a las personas

No propondría un único desplegable que mezcle “pastor”, “administrador” y “camarógrafo”. Usaría dos grupos combinables: **perfiles de acceso** y **funciones de trabajo**.

#### Perfiles de acceso provisionales

| Perfil | Puede, dentro de su alcance autorizado | No recibe automáticamente |
|---|---|---|
| **Administrador de la aplicación** | Gestionar identidades, accesos y configuración; nombrar productores temporales; consultar feedback administrativo según contrato actual. | Una designación operativa como director técnico o musical. El detalle de excepción administrativa en el vivo debe cerrarse. |
| **Productor del encuentro** | Consultar información operativa publicada de todas las áreas de su encuentro, conducir y habilitar conductores. | Contactos globales, feedback privado, administración de cuentas ni facultad de nombrar productores temporales por el solo nombre del perfil. |
| **Productor temporal** | Las facultades de producción concedidas, limitadas a los eventos/reuniones y vigencia seleccionados. | Permisos globales o permanentes; capacidad de extender su propio acceso o delegar producción sin autorización expresa. |
| **Editor del programa/contenidos** | Preparar el material y el borrador de las partes autorizadas del plan. | Publicación general, operación en vivo, cuentas o contactos. El permiso específico de publicar Música corresponde al responsable musical, no a todo editor. |
| **Responsable de área** | Coordinar integrantes, asignaciones y preparación de sus equipos autorizados. | Editar todo el programa, acceder a equipos ajenos o conducir el vivo general. |
| **Operador/participante** | Ver su contexto autorizado, responder asignaciones y trabajar en las tareas de su área. | Coordinar personas ajenas, modificar el horario maestro o acceder a datos privados. |
| **Conductor habilitado** | Avanzar/finalizar actividades dentro de las actividades/tramo/reunión concedidos; mensajes solo a destinatarios habilitados por producción. Es una habilitación adicional, no una nueva persona. | Iniciar o cerrar la reunión, publicar, habilitar otros conductores, nombrar productores, editar el plan ni recibir todos los permisos de producción. |
| **Consulta interna** | Leer lo autorizado sin capacidad de modificar u operar. | Directorio completo, contactos, recursos o notas por el solo hecho de iniciar sesión. |

Funciones de trabajo posibles: pastor/orador, director musical, músico/voz, responsable de sonido, operador FOH, audio de stream, director de cámaras, camarógrafo, operador de multimedia, coordinador de escenario, asistente de backline, ujier o intérprete LSA. **No son roles de seguridad ni una jerarquía de privilegios.**

Una persona puede ser responsable de Música habitualmente, músico en esta reunión y conductor habilitado durante una parte de ella. Otra puede ser productora temporal de un congreso y participante en las reuniones restantes.

#### Pastor: contrato específico confirmado

- Consulta el programa de las reuniones autorizadas y su mensaje/material habilitado; ve tiempos relevantes.
- Elige el equipo destinatario de una solicitud/consulta y puede pedir una devolución.
- El texto es visible al pastor, a responsables/operadores destinatarios designados y a producción vigente del encuentro. El acceso del equipo no se extiende a toda su membresía del directorio.
- La comunicación toma forma de solicitud con respuestas y estado. Ejemplos de estado para diseñar: recibido, en preparación, resuelto; no constituyen todavía un enum ni un flujo aprobado completo.
- No modifica el programa ni aprueba contenidos. No se presume edición del texto del mensaje por esta respuesta.
- No obtiene datos de contacto, notas privadas ajenas o feedback administrativo por ser pastor.
- Podría ser además productor temporal o conductor habilitado si se le concede explícitamente; eso es independiente de su función pastoral. No convierte su perfil pastoral en editor del programa.

**Tres cosas diferentes:** pedido operativo (“necesito otro micrófono”), consulta/devolución (“¿cómo se escucha?”) y feedback privado posterior al cierre. Los primeros dos requieren comunicación futura; no abren el panel de feedback privado existente.

#### Ficha inicial del espacio del pastor

| Elemento | Contrato confirmado / pendiente |
|---|---|
| Contexto | Reunión autorizada, programa, mensaje/material permitido y tiempos; sin editar/aprobar. |
| Crear | Pastor elige equipo y escribe un pedido o consulta. |
| Leer | Pastor, destinatarios habilitados y producción vigente de ese encuentro. No usar pantalla de retorno para mostrarlo. |
| Recibir/responder en el equipo | Responsables y operadores designados para ese encuentro. Ser miembro del equipo por sí solo no basta. |
| Seguimiento | Respuestas y estado; no chat general. Qué actores cambian cada estado, cancelan o reabren sigue por resolver. |
| Producción | Puede leer, responder y derivar a otro equipo, con registro de actor y cambios de destinatario. La facultad de cerrar/resolver en nombre del equipo aún no se presume. |
| Separación | No es un cue de ejecución ni una confirmación de disponibilidad ni feedback administrativo. |

Como criterio técnico propuesto, resolver destinatarios y permisos en servidor; no enviar el texto al directorio completo para ocultarlo en UI. Diseño pendiente: cambios de destinatarios, acceso histórico al reemplazar operadores y notificaciones sin difusión a terceros.

#### Solicitudes operativas: capacidad compartida entre módulos

C25 confirma reutilizar el mecanismo para coordinación entre áreas, por ejemplo Escenario → Sonido, Música → Multimedia o Pastor → Stream. No significa que cualquier usuario pueda escribir a cualquier equipo: crear, leer, responder y derivar requieren capacidad y contexto autorizados.

- **Confirmado:** solicitudes con respuestas/estado; producción del encuentro puede responder/derivar y se registra actor y cambios de destinatario.
- **Propuesta de contexto mínimo:** encuentro, autor, equipo destinatario, responsables/operadores designados, contenido, respuestas, estado y registro de intervenciones; vincular una actividad solo cuando corresponda. No se define todavía un esquema SQL.
- **Separación:** pedir, responder o derivar no inicia/finaliza una actividad ni equivale a cue, confirmación de asignación o feedback privado administrativo.
- **Pendiente:** estados exactos, quién resuelve/cancela/reabre, alcance de lectura de solicitudes no pastorales y acceso del equipo anterior/nuevo al derivar. No heredar retroactivamente todo el historial por una mera pertenencia al equipo.
- **Criterio de diseño:** bandejas por contexto/área sobre el mismo mecanismo, no un catálogo de mensajes independiente en cada módulo ni un chat general.

### 5. Conducción y producción temporal

#### Modelo confirmado y propuesta de seguridad

1. Puede haber varios productores habilitados en la misma reunión; no se impone por este documento un único productor.
2. Solo una persona con función de producción vigente en ese alcance puede habilitar a otra para conducir. Nombrar un productor temporal y habilitar un conductor son operaciones distintas.
3. Administración y productores con facultad explícita pueden nombrar/quitar producción temporal. **Esa facultad no se hereda automáticamente al nombrado.**
4. Propuesta: cada concesión registra quién la otorga, a quién, para qué reunión/evento, acciones, inicio y vencimiento. Nunca dura más ni abarca más que la autoridad que permite concederla.
5. Propuesta: impedir ampliación propia de privilegios y delegaciones circulares; registrar concesiones, revocaciones y operaciones. La retirada de producción temporal no borra la cuenta, sus otras funciones ni el historial.
6. Los cambios de estado del vivo siguen sujetos a versión e idempotencia. Dos comandos concurrentes no deben avanzar dos veces; el perdedor reconsulta antes de actuar. Esto no resuelve por sí solo quién debe decidir el cambio.
7. Queda por fijar si habrá un conductor activo indicado con traspaso, o varios habilitados simultáneos, y qué prevalece en acciones distintas. La respuesta del propietario confirmó autoridad de productores, no este protocolo fino.
8. Confirmado: conducción permite avanzar/finalizar actividades, sin iniciar ni cerrar la reunión; mensajes operativos limitados a destinatarios habilitados. Alcance por actividades/tramo, con opción de toda la reunión. En la última actividad autorizada solo finaliza y producción inicia la siguiente. El futuro contrato de acciones debe permitir este relevo sin usar un avance que inicie contenido fuera de alcance; no se declara que esa separación ya esté implementada.
9. Confirmado: cualquier productor vigente del encuentro retira conducción. La producción temporal vence por período máximo o antes por cierre/revocación, sin eliminar permisos independientes. Puede abarcar evento completo o reuniones/jornadas seleccionadas. El evento tiene cierre explícito de producción, distinto del cierre de cada reunión; no confundir un cierre intermedio con cierre del evento completo.
10. Confirmado: si vence/revoca producción temporal se suspenden las habilitaciones de conducción que otorgó; otro productor vigente puede ratificarlas. La suspensión afecta a esas concesiones, no a todas las funciones de quien conduce. Propuesta técnica para precisar: ratificar exige verificar alcance, destinatarios y vigencia propia; no resucita una habilitación ya vencida, no amplía su alcance silenciosamente ni sustituye una autorización nueva cuando corresponda.

#### Ejemplo ficticio

Ana y Bruno son productores del encuentro. Bruno tiene además permiso explícito para nombrar productores temporales. Carla recibe producción temporal solo para la reunión del sábado, sin permiso para nombrar otros productores. Un productor habilita a Diego para conducir el tramo acordado. Diego no puede habilitar a nadie más ni editar el plan. El pastor puede pedir directamente a Sonido otro micrófono sin recibir control del vivo.

No es todavía una simulación implementada. C16/C18/C19 confirman agrupación de reuniones/jornadas, alcance seleccionable de producción temporal y cierre explícito del evento. Falta diseñar y probar la relación/permisos; la entidad no está implementada por estas decisiones. Como propuesta, cada reunión conserva su programa, publicación y ejecución propios; no fusionar relojes o estados por agruparlas. El feedback actual sigue ligado a +10 minutos del cierre efectivo de cada reunión: no retrasarlo al cierre del evento ni duplicarlo sin una decisión nueva.

#### Preparar, publicar e iniciar son acciones diferentes

El editor prepara borradores. Un productor con permiso explícito publica el programa general o sus cambios. Solo productores del encuentro inician el vivo. Ser productor no implica recibir publicación por defecto, y ser editor no implica convertirse en productor. C26/C27 agregan una publicación musical autónoma para el responsable del área, incluso antes de confirmar el programa: no publica el borrador general ni modifica sus horarios. Este contrato futuro difiere de los presets existentes; exige ajustar autorización, acceso prepublicación, versiones y pruebas, no solo etiquetas. [Ficha de Música y decisiones pendientes](MUSICA-MODULO-ALCANCE-2026-10-26.md).

### 6. Qué pueden ver y qué no

**Regla propuesta:** cuenta aprobada + capacidad + alcance + clasificación de información + vigencia + estado de la reunión. Elegir un módulo o una vista no concede acceso.

| Información/acción | Política inicial a revisar |
|---|---|
| Programa público | Solo actividades públicas, hora y duración de la versión publicada, como hoy. |
| Programa interno | Confirmado C57: programa general publicado completo de las reuniones autorizadas; detalles, notas y materiales según permisos. |
| Nombres y funciones de participantes | Solo lo necesario y autorizado para la tarea; no implica acceso al directorio global. |
| Correo/teléfono | Permiso de contacto separado; no incluirlos en toda tarjeta operativa. |
| Información operativa de áreas | C60–C61: indicaciones operativas publicadas, responsables y estado de preparación compartidos entre áreas del encuentro autorizado. Excluye archivos, materiales del mensaje, notas privadas y solicitudes con destinatarios específicos. |
| Recursos y notas de área | Materiales y notas privadas según permisos específicos; compartir lo operativo no abre todos los archivos/payloads. |
| Material del mensaje/pastor | Solo personas autorizadas; no toda información del mensaje se convierte en contenido público o de escenario. |
| Pedidos del pastor a equipos | Texto visible al pastor, destinatarios designados y producción del encuentro. Recepción/respuesta del equipo limitada a responsables y operadores designados; no toda la membresía. Producción puede responder/derivar con registro; acceso histórico al cambiar destinatario pendiente. |
| Feedback privado posterior | Solo administración según requisito vigente. No se abre a productores, responsables ni pastor por este diseño. |
| Borradores | C59/C62: preparación/edición autorizada y personas con permiso específico de revisión. El revisor puede comentar/pedir correcciones; no editar ni aprobar publicación. |
| Avanzar/cerrar el vivo | Capacidad operativa explícita y vigente; una lectura de agenda o una responsabilidad de equipo no bastan. |
| Delegar conducción/designar producción temporal | Permisos diferentes con actor y alcance verificados, no una casilla genérica “líder”. |

**Publicado no significa público:** C57–C58 no abren otros encuentros ni borradores. La lectura específica de solicitudes mantiene sus destinatarios autorizados; no depende de que sean publicaciones de área.

**Alcances que evaluar:** organización, equipo, reunión/evento y actividad/tramo. Los dos últimos no son actualmente un motor genérico de permisos terminado en Crono. Tampoco existe hoy una autorización granular completa por módulo.

### 7. Invitación y control de acceso comprensibles

Propuesta de recorrido, reutilizando la separación existente entre persona, cuenta e invitación:

1. Elegir o crear a la persona; equipos y varias funciones habituales.
2. Decidir si necesita cuenta. Una persona del directorio o un invitado puntual no tiene por qué convertirse en usuario.
3. Elegir para qué encuentros/áreas trabajará y el perfil de acceso; ofrecer Integrante/Consulta antes que privilegios amplios.
4. Agregar las habilitaciones sensibles por separado: producción temporal, gestión de productores temporales, conducción y acciones concretas del vivo.
5. Revisar un resumen: **“Puede ver / Puede modificar / Puede operar / Puede delegar / Hasta cuándo”**. Después invitar y aprobar explícitamente, como procesos distintos.
6. Consultar posteriormente el acceso efectivo, incluido qué permiso viene de otra función, y revisar las consecuencias antes de revocar.

La lista de personas debería permitir responder “¿quiénes pueden conducir esta reunión ahora?” y “¿quién puede nombrar un productor temporal?”. Es una propuesta de control y visibilidad, no una nueva pantalla ya construida.

### 8. Qué hay que cambiar realmente respecto del código actual

| Actual, verificado en fuente | Consecuencia para esta propuesta |
|---|---|
| Presets `admin/planner/editor/leader/member`; acciones en `auth-validation.ts`. | Pastor, productor temporal y conductor no son presets nuevos disponibles hoy. No renombrar Planificador como Productor y declarar resuelto el modelo. |
| Planificador agrega operación en vivo y contactos; Editor agrega permisos globales de lectura y edición del cronograma. | Los paquetes son demasiado amplios para simular perfiles por módulo/encuentro. Hay que revisar alcance y compatibilidad. |
| `permission_grants` tiene organización/usuario/equipo; los presets agregan grants, no revocan los anteriores. | Faltan concesiones temporales/por reunión y revisión explícita de privilegios acumulados. Cambiar una etiqueta no reduce acceso. |
| `operate_live` autoriza las operaciones actuales; el snapshot expone `canOperate`. | Separar conducir, habilitar conducción, cerrar y nombrar productores temporales requiere contratos de servidor/base, no botones escondidos. |
| Directorio, funciones múltiples, asignaciones, contenidos y publicación versionada ya existen. | Reutilizar esas entidades y proyecciones; no crear otros catálogos de personas/canciones para cada área. |
| Mensajes actuales van del operador a escenario/equipos; no son pedidos del pastor con respuesta/estado. | No conceder `operate_live` al pastor para simular una conversación. Diseñar un canal operativo separado. |

Fuentes locales: `src/lib/auth-validation.ts`, `src/lib/person-create-input.ts`, `src/lib/live/model.ts`, migraciones `20261014033407_foundation.sql` y `20261021164630_editor_contact_contract.sql`; [contrato Editor](EDITOR-CONTACTOS-2026-10-21.md), [modo en vivo](../MODO-EN-VIVO-V2.md), [Roadmap v2](../ROADMAP-V2.md).

**Mirada de programación:** mantener una aplicación modular sobre el stack actual; separar reglas, consultas autorizadas y comandos por responsabilidad, sin microservicios ni bases por módulo. Diseñar primero el modelo de permisos; después la presentación. No iniciar una reorganización masiva de archivos por este documento.

**Mirada de producto/diseño:** módulos para ordenar capacidades, no necesariamente ocho entradas principales de menú. Inicio centrado en tareas y reunión como contexto; mostrar áreas habilitadas cuando sean útiles. Escenario puede estar desactivado en reuniones simples. Roles con nombres humanos, resumen de acceso y posibilidad de acumular funciones sin duplicar personas.

### 9. Pruebas que exigiría antes de entregar

Son escenarios de aceptación futuros, no pruebas ejecutadas en esta entrega.

| Caso | Qué debe demostrar |
|---|---|
| Pastor consulta programa y mensaje | No puede editar/aprobar con URL directa, acción de servidor o API, aunque el botón esté oculto. |
| Pastor pide a Sonido | No requiere permiso de vivo; texto para pastor, responsables/operadores destinatarios designados y producción del encuentro. Otros miembros de Sonido no designados no lo reciben. Puede responderse sin exponer feedback administrativo. |
| Producción deriva una solicitud / un área solicita a otra | Se registran actor y cambio de destinatario; responder/derivar no ejecuta el vivo ni difunde el texto al directorio. Probar historial y permisos de equipos anterior/nuevo con el contrato que se cierre. |
| Responsable de Música / operador de Sonido | No reciben contactos globales o contenido ajeno por pertenecer a esas áreas. |
| Misma persona en dos funciones | La combinación respeta el alcance de cada concesión; no convierte un permiso de una reunión en permiso global. |
| Productor temporal | Puede actuar en el encuentro autorizado y no en otro; al vencer/revocar se bloquean nuevas acciones sin borrar la cuenta o el historial. |
| Productor temporal de evento completo / selección de reuniones | Cada caso respeta su alcance explícito; cierre de una reunión intermedia no se presenta como cierre del evento, y el evento no se cierra automáticamente. |
| Productor otorgante vencido/revocado | Sus habilitaciones de conducción se suspenden, sin eliminar concesiones independientes; otro productor vigente ratifica de forma explícita y autorizada, no por un reintento automático del cliente. |
| Conductor habilitado | No puede nombrar productores, habilitar a otro conductor o ejecutar acciones fuera del tramo/alcance concedido. |
| Productor sin facultad de designación | No puede nombrar otro productor, aunque sí conducir y habilitar conducción según C02. |
| Dos productores envían órdenes concurrentes | Versión y reconciliación evitan doble avance; cierre y siguiente no dejan estados incompatibles. |
| Revocación con pestañas abiertas/reconexión | Se reautoriza en servidor y se revisan canales, mensajes pendientes y archivos; la UI vieja no conserva una capacidad inválida. |
| Edición musical con reunión publicada | No altera el cronograma publicado ni su reloj desde una vista secundaria. |
| Publicación musical antes del programa / aviso a equipo completo | Permite preparar el área sin filtrar borradores ajenos, contactos o feedback; elegir audiencia no concede permisos globales ni transforma un correo enviado en lectura confirmada. |
| Público/retorno/impresión/avisos | No reciben notas, contactos o pedidos privados por una proyección secundaria. |
| Cambio a perfil menor | Muestra/revoca grants relevantes explícitamente; no declara una degradación que el motor actual no hizo. |

### 10. Próxima iteración: cerrar decisiones antes de pantallas

| ID | Decisión pendiente | Propuesta para discutir, no decisión final |
|---|---|---|
| P01 | Resuelta como requisito: C09–C15 definen acciones, alcance, retiro, relevo e inicio. | Solo productores inician; conductor avanza/finaliza, sin inicio/cierre; al terminar su tramo producción inicia la siguiente. Falta implementación, no otra decisión de inicio. |
| P02 | ¿Cómo se coordina a varios productores/conductores? | Indicar responsable actual y canal de coordinación; no imponer exclusividad ni traspaso obligatorio sin acordarlo. |
| P03 | Producción temporal y suspensión derivada resueltas por C13/C20; quedan vigencia propia de conducción, detalle de ratificación y acceso posterior. | No borrar otras capacidades de la cuenta; no ratificar habilitaciones vencidas ni ampliar alcance de forma tácita. |
| P04 | Agrupación, alcance seleccionable y cierre explícito confirmados por C16/C18/C19. | Cerrar detalles: cambios posteriores de reuniones del evento, canceladas/pendientes y condiciones de cierre; no asumir que cada cierre de reunión termina el evento. |
| P05 | Visibilidad/formato/gestión de producción resueltos por C21–C25; faltan ciclo de estados y acceso tras derivación. | Producción lee/responde/deriva con registro. No presumir cierre/resolución; definir lectura del historial al cambiar equipo, reglas para solicitudes entre áreas y quién cambia cada estado. |
| P06 | Publicación general en C17 y autonomía musical en C26/C27; implementación y contrato entre ambas pendientes. | No publicar otros borradores al liberar Música ni alterar horarios; definir versiones de contenido y lectura del área antes del programa. No dar por aprobado un flujo de firmas adicional o publicación masiva de eventos. |
| P07 | ¿Qué permiso excepcional tiene administración en el vivo? | Definir recuperación auditable; no confundir administrar cuentas con estar conduciendo esa reunión. |
| P08 | ¿Qué áreas necesitan módulo propio desde el principio? | Empezar con Música, Producción y espacio del Pastor; Escenario mínimo/activable; ampliar Sonido/Stream/Visuales desde tareas reales. |

Después: matriz definitiva de capacidades/alcances, fichas por módulo con objetivo/datos/acciones/límites, escenarios de prueba y recién entonces flujos/pantallas. Cada ficha debe señalar qué existe, qué cambia, quién lo usa, quién no tiene acceso y cómo se valida.

### Alcance de esta entrega

Investigación pública documental, revisión de fuente local y sesenta respuestas del propietario; sin entrevistas a operadores, recorrido visual de competidores ni auditoría runtime de Crono. No se certifica paridad con Production. Solo documentación local; sin cambios de aplicación, migraciones, cuentas, permisos, integraciones, commits, envíos reales o despliegues. Las decisiones confirmadas se registran separadas de las propuestas y no autorizan su implementación.
