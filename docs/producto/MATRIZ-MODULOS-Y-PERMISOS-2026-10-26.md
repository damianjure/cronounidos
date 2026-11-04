# Crono US — matriz consolidada de módulos y permisos

**Actualización: 26/10/2026 · Síntesis de C01–C62. Contenido operativo compartido y comentarios de revisión; no implementación.**

Esta es la lectura corta de lo decidido en las iteraciones. La [propuesta completa](MODULOS-ROLES-Y-PERMISOS-2026-10-26.md) conserva criterios, fuentes y pendientes; [DECISIONS](../DECISIONS.md) registra decisiones. Los nombres siguen siendo provisionales.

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
- [Propuesta completa, Pastor, solicitudes y producción](MODULOS-ROLES-Y-PERMISOS-2026-10-26.md).

**Alcance de esta consolidación:** síntesis documental de respuestas del propietario y contratos existentes. Sin cambios de código/SQL/permisos, envíos reales, nuevas pruebas funcionales, commits/push o despliegues. “Confirmado” indica acuerdo de producto, no función disponible ni aceptación técnica completa.
