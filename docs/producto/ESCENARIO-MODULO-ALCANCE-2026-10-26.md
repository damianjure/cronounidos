# Escenario y backline — primera ficha de módulo

**Actualización: 26/10/2026 · Activación, publicación antes/durante vivo y avisos confirmados; diseño técnico pendiente.**

**Objetivo:** coordinar entradas/salidas de personas y preparación puntual de micrófonos, instrumentos y elementos físicos, sin crear otro programa ni una herramienta compleja obligatoria.

Requisitos C07/C46–C50 de la [propuesta de módulos y roles](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026). Es definición, no implementación ni autorización de nuevos permisos/envíos.

**Colaboradores — actualización 26/10/2026 (C54–C56):** alcance de área completa o actividades/partes seleccionadas; uso de audiencia configurada salvo permiso adicional para cambiarla; fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes. La granularidad técnica y lectura histórica aún requieren diseño.

## 1. Confirmado

- Área de uso menor, activada cuando el encuentro la necesita; no siempre visible.
- Responsable y colaboradores autorizados preparan/publican tareas e indicaciones de Escenario.
- Incluye entradas/salidas, micrófonos, instrumentos y preparación puntual/backline.
- No modifica el programa general ni concede control del vivo por publicar tareas.
- Es distinta de la pantalla de retorno/escenario existente.
- Responsable y colaboradores autorizados pueden publicar antes y durante el vivo, sin modificar el programa general.
- Avisos completos como Sonido/Stream: responsable elige convocados o equipo completo; cada actualización publicada genera avisos automáticos Crono/email a destinatarios habilitados. Editar borrador no genera avisos.
- Producción y responsable de Escenario con autorización para activarlo pueden activar/desactivar el área en el encuentro. No concede permisos a terceros.

## 2. Roles y relaciones

| Persona/área | Responsabilidad y límite |
|---|---|
| Responsable de Escenario | Organiza y prepara/publica el trabajo del área según su autorización. |
| Colaborador autorizado | Prepara/publica tareas e indicaciones del área; esa facultad no se extiende a todo integrante por pertenencia. |
| Operador/asistente | Consulta lo autorizado. Marcar tarea propia como preparada/realizada no equivale a editar/publicar; sus facultades y estados concretos siguen por definir. |
| Sonido | Gestiona sala/monitores; Escenario puede preparar físicamente un micrófono sin heredar edición de la ficha de Sonido o control de consola. |
| Música | Coordina necesidades de instrumentos y entradas/salidas mediante referencias/solicitudes, sin duplicar personas o repertorio. |
| Producción | Conserva conducción/programa general, coordina necesidades y puede activar/desactivar Escenario en el encuentro. Responsable de Escenario también puede hacerlo con facultad explícita; no todo colaborador que publica. |

Una misma persona puede cumplir funciones en varias áreas con permisos separados. Activar un módulo en un encuentro no le concede acceso automáticamente a todo el equipo ni transforma una solicitud en una orden de ejecución.

## 3. Contenido y recorrido propuestos

Base existente: reunión/actividades, personas/asignaciones, notas/recursos y horarios comunes. Trabajo futuro: vista de área, tareas/indicaciones y facultad de publicar sin liberar el borrador general.

1. Producción o responsable de Escenario autorizado activa el área para el encuentro que lo necesita.
2. Responsable/colaborador autorizado prepara entradas/salidas y preparaciones vinculadas al contexto de la reunión.
3. Revisa/publica tareas e indicaciones antes o durante vivo sin cambiar el orden/duración del programa; se disparan avisos Crono/email para la audiencia elegida por el responsable (convocados/equipo completo).
4. Personas autorizadas consultan el trabajo y coordinan necesidades con Sonido/Música/Producción mediante las solicitudes comunes cuando existan.

La publicación durante vivo está confirmada. Estructura de tarea, asignación, plazos relativos y estados de ejecución siguen pendientes. No crear por inferencia otro calendario o un plan automático de movimientos físicos. Publicar una nueva indicación y marcar una tarea realizada son acciones distintas; no se aprobó un correo por cada marca de estado.

## 4. Decisiones que faltan

- Si una activación de evento comprende todas sus reuniones o una selección y cómo se aplica a reuniones agregadas después.
- Versionado/publicación durante vivo sin alterar programa, información visible de cambios y acceso histórico.
- Entrega/reintentos, destinatarios habilitados y tratamiento de fallos de avisos/correo; audiencia/canales/disparador ya confirmados.
- Colaboradores según C51–C56: encuentros/partes seleccionados, audiencia configurada salvo permiso adicional, fecha máxima/fin por cierre o revocación sin quitar permisos independientes. Quedan granularidad técnica y facultades de asistentes sin esa autorización.
- Qué ocurre al desactivar con tareas ya creadas; propuesta: conservar datos/historial y requerir una acción explícita para borrar, sin borrado automático.

No incluye inventario avanzado, alquileres, reservas de instrumentos, control de hardware ni automatización de maquinaria. El registro de una preparación no sustituye procedimientos físicos ni confirma condiciones de seguridad.

## 5. Pruebas futuras

- Área desactivada no se ofrece como trabajo activo; acceso directo se valida en servidor y no se resuelve solo ocultando el menú. Definir acceso histórico a datos conservados.
- Responsable/colaboradores autorizados publican tareas del área, no el programa general ni información de Sonido/Música.
- Operador sin permiso de publicación no publica por URL/API; permisos de tarea propia se prueban por separado cuando se definan.
- Activación no concede permisos a otras personas; desactivación no borra identidad, datos o historial automáticamente.
- Tareas/indicaciones no se filtran a agenda pública, pantalla de retorno o destinatarios ajenos.
- Producción o responsable con facultad de activación habilita/deshabilita Escenario; colaborador con publicación pero sin activación no puede hacerlo por URL/API.
- Publicación antes/durante vivo comparte la información autorizada sin alterar programa/ejecución. Genera avisos automáticos para la audiencia elegida; edición de borrador no.
- Fallo/reintento de un aviso no repite la publicación para reparar el canal. Los estados de tarea no generan otros correos por inferencia. Estos escenarios no se ejecutaron aquí.

## Evidencia y alcance

Respuestas del propietario y [STATUS](../STATUS.md). El cronograma/retorno actual no equivalen a este módulo. Solo documentación local; sin código, SQL, permisos, envíos o pruebas funcionales nuevas.
