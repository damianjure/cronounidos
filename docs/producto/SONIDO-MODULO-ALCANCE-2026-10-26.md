# Sonido — primera ficha de módulo

**Actualización: 26/10/2026 · Audiencia, avisos automáticos y publicación durante vivo confirmados. Diseño técnico pendiente.**

**Objetivo:** preparar y compartir la información técnica necesaria para sonido de sala y monitores, vinculada al programa común. Es coordinación de trabajo e información; no control remoto del equipamiento.

Esta ficha precisa C33–C37 y C51–C56 de la [propuesta de módulos y roles](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026). No autoriza implementación, cambios de permisos, envíos ni integraciones.

**Colaboradores — actualización 26/10/2026 (C54–C56):** alcance de área completa o actividades/partes seleccionadas; uso de audiencia configurada salvo permiso adicional para cambiarla; fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes. La granularidad técnica y lectura histórica aún requieren diseño.

## 1. Decisiones confirmadas

- Sonido incluye sala y monitores.
- Audio del stream pertenece a Stream, no a Sonido.
- Responsable de Sonido prepara y publica autónomamente información técnica de su área: micrófonos, entradas y necesidades por actividad.
- Colaboradores autorizados también editan/publican, solo para eventos/reuniones seleccionados y antes/durante vivo; no hay colaboración habitual/permanente. Administración, productores autorizados o responsable del área con facultad explícita conceden/retiran dentro de su alcance; publicar no concede gestión de permisos.
- Esa autonomía no permite modificar el programa general, publicar borradores ajenos ni controlar la consola desde Crono.
- El responsable decide avisar a convocados del encuentro o a todo su equipo.
- Cada actualización publicada genera automáticamente avisos dentro de Crono y por correo a destinatarios habilitados. Editar el borrador no genera avisos.
- Puede publicar actualizaciones técnicas antes y durante el vivo, con aviso de los cambios; el reloj y los horarios generales no se modifican.

Sonido y Stream deben coordinarse cuando compartan necesidades o señales. La separación organiza responsabilidades: no exige equipos humanos exclusivos ni duplicar personas/recursos.

## 2. Información y responsabilidades

| Tema | Alcance |
|---|---|
| Responsable de Sonido | Prepara, edita y publica información técnica de sala/monitores bajo el permiso de área que se diseñe. No necesita producción global por esa función. |
| Operadores | Consumen información autorizada y reciben avisos según audiencia. Editan/publican solo si tienen autorización de colaboradores para ese evento/reunión, no por pertenencia. |
| Stream | Gestiona su propio audio. Coordina requerimientos con Sonido, sin que un módulo otorgue acceso universal al otro. |
| Escenario/backline | Coordina entradas/salidas y preparación física puntual. Por ejemplo, un pedido de micrófono puede requerir trabajo de ambas áreas; el responsable de cada tarea no se infiere automáticamente. |
| Producción | Mantiene el programa general y la coordinación del encuentro. No se exige aprobación previa de producción para publicar información técnica propia de Sonido. |

## 3. Qué reutilizar y qué diseñar

| Ya disponible | Trabajo futuro |
|---|---|
| Equipos, roles, personas y asignaciones. | Facultades explícitas de edición/publicación de Sonido y alcance por encuentro/área. |
| Actividades con horarios, responsables, notas, campos y recursos autorizados. | Ficha técnica y necesidades por actividad, con estructura y presentación que aún deben acordarse. No hay una lista de entradas/canales especializada entregada por este documento. |
| Estado del vivo y mensajes actuales bajo permisos. | Publicación técnica antes/durante vivo, con versión propia y avisos, sin alterar reloj ni revisión del programa. Esta autonomía todavía no está implementada. |
| Solicitudes compartidas confirmadas como diseño futuro. | Vincular pedidos Sonido↔Escenario/Stream con seguimiento. No presentar ese mecanismo como ya implementado. |

Primera propuesta de contenido a validar: micrófono/recurso requerido, referencia de entrada, actividad asociada e indicación técnica. Checklist de prueba, patch detallado, inventario y responsables de cada preparación no quedan aprobados por enumerarlos.

## 4. Recorrido propuesto

1. Responsable abre Sonido del encuentro y consulta las actividades relevantes del programa común.
2. Prepara necesidades e información técnica de sala/monitores.
3. Elige avisar a convocados del encuentro o a todo el equipo.
4. Publica la información técnica, antes o durante el vivo, sin publicar el resto del borrador del encuentro. Se disparan automáticamente avisos Crono/correo para destinatarios habilitados.
5. Operadores autorizados consultan la versión técnica compartida y pueden reconocer las actualizaciones.
6. Si hay una necesidad de otra área, se utiliza el mecanismo común de solicitudes cuando se implemente.

**Confirmado:** audiencia, avisos automáticos Crono/email, publicación antes/durante vivo y colaboradores por encuentro con alcance seleccionable, permiso adicional de audiencia y fecha máxima/fin por cierre o revocación. **Pendiente:** granularidad técnica, versiones, lectura histórica y entrega/reintentos.

**Diferencia deliberada:** Música solo publica antes de iniciar en la primera fase; Sonido puede actualizar información técnica durante el vivo. No convertir esa actualización en cambio de orden/duración, transición de actividad o control remoto del equipamiento. Avisar tampoco prueba que el operador haya leído o aplicado una indicación.

## 5. Límites y decisiones pendientes

- No modifica orden, duración, horarios ni estado de ejecución del programa general.
- No gestiona el audio del stream ni sustituye su módulo.
- No controla niveles, buses, mezclas o parámetros de consolas; no hay integración autorizada con hardware por este alcance.
- Publicar información técnica no significa que el sonido esté probado ni que un operador haya recibido/leído el cambio.
- Compartir información con Sonido no concede contactos privados, datos de otras áreas ni feedback administrativo.
- La versión técnica puede actualizarse durante el vivo; falta diseñar cómo mostrar qué cambió sin modificar el plan congelado. Una indicación técnica publicada no debe ejecutar una orden de hardware.

## 6. Pruebas futuras

- Responsable autorizado publica Sonido sin permiso de producción general; no puede publicar el programa ni operar la consola/vivo por esa capacidad.
- Un permiso de Sonido no permite modificar el audio de Stream o los datos de otra área.
- Varias funciones en una persona mantienen el alcance de cada permiso y una única identidad.
- Publicación técnica no filtra borradores del programa, contactos o recursos ajenos.
- Operador sin permiso de edición no modifica la ficha por URL/API.
- Cambio concurrente de información técnica y programa: versiones/relaciones consistentes sin sobrescritura silenciosa.
- Publicación técnica durante vivo: actualiza la información autorizada y sus avisos, sin alterar horarios, revisión del programa ni estado de ejecución. Registrar versiones evita que un cambio técnico sobrescriba otro silenciosamente.
- Avisos: cada publicación confirmada dispara procesamiento para la audiencia elegida; editar borrador no. Fallar el correo no repite ni revierte la publicación para reparar un canal secundario.
- Destinatarios de otra reunión/equipo, cuenta no habilitada o miembro desactivado: no reciben contenido privado por elegir equipo completo; precisar reglas y verificar con el contrato de entrega.

## Evidencia y estado

Respuestas directas del propietario, [STATUS](../STATUS.md), [propuesta de módulos](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026) y capacidades del cronograma ya revisadas. No se ejecutaron pruebas funcionales nuevas. Solo documentación local; falta completar contrato, diseño y autorización de implementación.
