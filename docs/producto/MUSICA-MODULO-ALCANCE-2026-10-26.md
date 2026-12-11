# Música y músicos — primera ficha de módulo

**Actualización: 26/10/2026 · Avisos automáticos al publicar y publicación solo previa al vivo confirmados. Contrato técnico pendiente.**

**Objetivo:** que el responsable musical prepare y comparta el repertorio/materiales con las personas de su área sin esperar a que producción confirme el programa completo.

Esta ficha precisa la [propuesta de módulos y roles](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026), C26–C32 y C51–C56. No es implementación, interfaz aprobada ni autorización para enviar avisos/correos.

**Colaboradores — actualización 26/10/2026 (C54–C56):** alcance de área completa o actividades/partes seleccionadas; uso de audiencia configurada salvo permiso adicional para cambiarla; fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes. La granularidad técnica y lectura histórica aún requieren diseño.

## 1. Decisiones del propietario

- Responsable/director musical prepara, edita y publica los contenidos de su área autónomamente.
- También colaboradores autorizados editan/publican Música, solo en eventos/reuniones seleccionados; no hay autorización habitual/permanente del área. Administración, productores autorizados o responsable del área con facultad explícita conceden/retiran dentro de su alcance. Publicar no permite nombrar otros colaboradores.
- Publica repertorio, tonalidades, BPM, enlaces y materiales de Música; no cambia el horario general ni publica borradores de otras áreas.
- Puede publicar antes de confirmar/publicar el programa general, para permitir preparación anticipada.
- Decide si avisar a los convocados del encuentro/ensayo o a todo su equipo; no se fija una audiencia única por defecto.
- Cambios musicales con aviso dentro de Crono y correo a destinatarios habilitados.
- Cada actualización publicada de Música dispara los avisos automáticamente; editar/autoguardar el borrador no los dispara.
- En esta primera fase, publicar Música solo está permitido antes de iniciar el vivo. No se habilitan cambios musicales publicados durante su ejecución.
- Primera fase centrada en repertorio, tonalidades, BPM y enlaces. Visor propio de letra/cifrado y dirección por secciones se postergan.

**Precisión respecto de la regla anterior:** producción conserva la publicación del programa general. La publicación de Música es una facultad del área; no obliga a nombrar productor global al director musical. El detalle técnico de las dos publicaciones se diseñará antes de codificar.

## 2. Qué reutilizamos y qué hay que crear

| Ya existe en fuente | Nuevo trabajo necesario |
|---|---|
| Canciones reutilizables y repertorio ordenado por actividad. | Vista enfocada del repertorio del encuentro y su publicación de área. |
| Tonalidad por interpretación, BPM, enlaces de referencia/letra-acordes. | Separar versión de contenido musical compartido de cambios no publicados del programa general. |
| Equipos, funciones habituales y asignaciones. | Autorizar preparación/edición/publicación musical sin conceder edición global, contactos u operación del vivo. |
| Recursos privados y enlaces externos. | Acceso acotado a materiales del área antes de publicar el plan, sin conceder lectura del borrador completo. |
| Avisos de asignaciones y correo de feedback como canales específicos. | Avisos/email de cambios musicales: destinatarios, permisos, reintentos y trazabilidad propios. El worker de feedback no equivale a esta función entregada. |

Las letras se consultan por los enlaces/materiales permitidos. No se presenta como existente un visor nativo de cifrado, transposición, metrónomo, control de monitores o estructura musical sincronizada.

## 3. Responsabilidades y límites

| Persona | Puede | No obtiene por esta función |
|---|---|---|
| Responsable/director musical | Preparar/editar/publicar contenido musical del área, elegir audiencia y gestionar colaboradores solo si tiene esa facultad explícita dentro de su alcance. | Publicar otras áreas, cambiar horarios/actividades generales, administrar cuentas o conducir el vivo por esta función. |
| Colaborador autorizado | Editar/publicar Música en los eventos/reuniones seleccionados y solo antes del vivo, igual que el responsable. | Gestionar permisos, cambiar audiencia o extender la colaboración a otros encuentros por el solo hecho de publicar. |
| Integrante convocado / integrante del equipo destinatario | Recibir los avisos y consultar los materiales para los que esté habilitado. | Acceso al borrador general, al directorio completo o a enlaces del proveedor que no le hayan compartido allí. |
| Productor | Mantener la coordinación/publicación general según sus permisos. | Por esta ficha no se define aprobación obligatoria previa de cada cambio musical. |

El orden del repertorio no es el orden de actividades del programa. Tonalidad por interpretación no debe reescribir todas las interpretaciones de una canción. Pertenecer a un equipo y recibir un aviso tampoco debe abrir toda la biblioteca privada ni los datos personales del área.

## 4. Recorrido propuesto para revisar

1. Responsable o colaborador autorizado abre Música del encuentro y prepara repertorio, tonalidades, BPM/enlaces y materiales; publicar sigue limitado a antes del vivo.
2. Revisa qué contenido del área compartirá. Puede hacerlo aunque el programa general no esté confirmado.
3. El responsable configura audiencia (convocados/equipo completo). Un colaborador usa esa configuración y solo la cambia con permiso adicional dentro de su alcance.
4. Antes de iniciar el vivo, publica la actualización de Música sin publicar otras ediciones del encuentro.
5. Esa publicación dispara automáticamente avisos y correos para los destinatarios habilitados; la UI diferencia publicación confirmada, aviso pendiente/fallido y entrega no comprobada.
6. Destinatarios consultan la versión musical publicada y sus referencias autorizadas.

El disparador automático y el límite previo al vivo están confirmados; detalles de presentación y procesamiento siguen en diseño. Guardar borrador, publicar, solicitar envío, entrega y lectura no son el mismo estado. Agrupación, reintentos y resumen de cambios deben diseñarse sin perder avisos de publicaciones ni generar un correo por cada pulsación/autoguardado.

## 5. Contratos que faltan antes de implementar

| Tema | Pendiente / propuesta |
|---|---|
| Momento del aviso | Confirmado: automático con cada actualización publicada, no edición privada/autoguardado. Falta mecanismo de procesamiento, reintentos y resumen. |
| Cambios durante el vivo | Confirmado: esta fase solo publica antes de iniciar. Definir validación atómica frente al inicio y cómo conservar la versión musical vigente; no habilitar publicación tardía por una pestaña desactualizada. Dirección por secciones sigue diferida. |
| Versiones y relaciones | Diseñar cómo ligar contenido musical a reunión/actividad antes y después de publicar el programa. No resolverlo guardando música duplicada o filtrando el snapshot editorial. |
| Audiencia | Definir convocados aún pendientes, altas/bajas, invitados sin cuenta y miembros inactivos. Elegir equipo completo no autoriza correo a cualquier contacto del directorio. |
| Correo | Definir identidad de destinatario/canal habilitado, datos mínimos, enlace seguro, intentos y tratamiento de fallos. No exponer destinatarios entre sí ni adjuntar contenido privado por defecto. |
| Cambios relevantes y volumen | Definir resumen de cambios, duplicados/reintentos y agrupación para no saturar al equipo. No afirmar todavía “sin duplicados” como función ya validada. |
| Material externo | Un enlace en Crono no modifica permisos de Drive/Canva ni la disponibilidad de Spotify/YouTube. |

## 6. Escenarios de prueba futuros

- Publicar Música de una reunión todavía en borrador: músicos autorizados ven el contenido musical liberado, no el borrador general ni información ajena.
- Cambiar repertorio/tonalidad: no cambia el horario general, otras reuniones ni las notas privadas de otras áreas.
- Responsable sin permiso global de producción: publica Música; no publica el plan ni inicia/cierra el vivo por URL/API.
- Elegir convocados frente a equipo completo: destinatarios exactos, sin personas/equipos ajenos ni escalada de lectura.
- Fallo de correo después de publicar: no se revierte ni se repite la publicación para reparar el canal; se informa el resultado parcial.
- Reintento de aviso: no duplica envíos confirmados; resultado incierto se reconcilia antes de reintentar.
- Cambio/baja de destinatario o permiso: verificar lectura y envío con el contrato acordado, sin conservar privilegios por tener una pestaña abierta.
- Reunión en vivo: publicación musical rechazada en servidor/API, no solo por botón deshabilitado. Si publicar e iniciar compiten, la operación conserva un orden consistente y no aparece contenido publicado después de iniciar.
- Autoguardado/edición privada no generan avisos; una publicación confirmada dispara su procesamiento para la audiencia elegida. Reintentos no producen otra actualización musical por reparar un aviso.
- Catálogo compartido: modificar BPM/enlaces para otros usos no altera indirectamente el contenido musical vigente del encuentro en vivo; diseñar versionado/proyección sin bloquear todo el catálogo global por inferencia.

## Fuentes y alcance

Respuestas directas del propietario y código/documentación ya revisados: `src/lib/editor/model.ts`, `src/app/(interno)/canciones/page.tsx`, `src/lib/editor/catalog-input.ts`, [recursos/canciones](../RECURSOS-Y-CANCIONES.md) y [STATUS](../STATUS.md). El documento de recursos conserva checkpoints históricos; no usarlo para desconocer implementaciones posteriores. No se ejecutaron pruebas nuevas ni envíos reales. Falta diseño técnico y autorización de implementación.
