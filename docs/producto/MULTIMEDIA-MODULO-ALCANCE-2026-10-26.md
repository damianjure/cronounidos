# Multimedia y visuales — primera ficha de módulo

**Actualización: 26/10/2026 · Publicación antes/durante vivo y avisos confirmados; diseño técnico pendiente.**

**Objetivo:** organizar placas, videos, presentaciones y material de pantallas conectado con el programa y las otras áreas. No controlar desde Crono el software de proyección ni reproducir automáticamente esos contenidos.

Requisitos C42–C45 de la [propuesta de módulos y roles](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026). Solo definición, no implementación ni autorización de integraciones/envíos.

**Colaboradores — actualización 26/10/2026 (C54–C56):** alcance de área completa o actividades/partes seleccionadas; uso de audiencia configurada salvo permiso adicional para cambiarla; fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes. La granularidad técnica y lectura histórica aún requieren diseño.

## 1. Decisiones confirmadas

- Multimedia/visuales es un módulo propio, conectado con Stream pero separado.
- Responsable y colaboradores autorizados preparan/publican materiales e indicaciones del área.
- No modifican horarios ni publican el programa general por esa facultad.
- No incluye control de ProPresenter desde Crono.
- Responsable y colaboradores autorizados pueden publicar antes y durante el vivo, sin proyección/reproducción automática.
- Avisos como Sonido/Stream: responsable elige convocados o equipo completo; cada actualización publicada genera avisos automáticos Crono/email a destinatarios habilitados. Editar borrador no genera avisos.

## 2. Responsabilidades y conexiones

| Área/persona | Alcance |
|---|---|
| Responsable de Multimedia | Organizar los materiales y sus indicaciones; preparar/publicar dentro de la autorización del área. |
| Colaborador autorizado | Preparar/publicar en encuentros seleccionados, área completa o partes autorizadas. Actores concedentes según C51–C56; audiencia configurada salvo permiso adicional, fecha máxima/fin por cierre o revocación. No es permanente ni afecta permisos independientes. |
| Operador de pantallas sin publicación | Consulta lo autorizado; no publica por el solo hecho de operar. La ejecución real se realiza en las herramientas externas. |
| Stream | Coordina necesidades de emisión; pertenecer a Stream no concede automáticamente edición/publicación de Multimedia. |
| Música / Mensaje / Producción | Se relacionan mediante actividades y recursos comunes o solicitudes autorizadas; no se duplican personas, canciones o materiales por crear una vista de área. |

“Publicar Multimedia” no significa emitir un video al público ni aprobar el programa general. Es compartir la información/material de área bajo el contrato de visibilidad que se diseñe.

## 3. Qué reutilizamos y qué falta

- Base existente: anuncios, recursos, enlaces externos y relaciones con actividades del cronograma; archivos privados bajo permisos.
- Trabajo futuro: vista del área, preparación/publicación propia, colaboradores autorizados y versiones sin publicar el borrador general.
- Confirmados: avisos y publicación antes/durante vivo, colaboradores según C51–C56 (actores, encuentros/partes, audiencia y vencimiento). Pendientes: versiones, entrega/reintentos, archivos y granularidad técnica.
- Los formatos de subida existentes son PNG/JPEG/WebP/PDF, hasta 5 MB por archivo según el formulario vigente. Organizar videos no aprueba almacenamiento/subida de MP4, streaming o un reproductor nativo.
- Drive/Canva u otros enlaces abren el proveedor bajo sus propios permisos; compartir en Crono no los modifica.

## 4. Recorrido propuesto

1. Responsable o colaborador autorizado consulta las actividades del encuentro.
2. Prepara referencias/materiales e indicaciones de Multimedia.
3. Revisa/publica contenido del área, antes o durante vivo, sin publicar cambios ajenos del programa. La audiencia la elige el responsable: convocados/equipo completo; publicar no concede por sí solo a colaboradores facultad de cambiarla.
4. La publicación dispara automáticamente avisos Crono/email a destinatarios habilitados, distinguiendo publicación, procesamiento del aviso y entrega/lectura.
5. Personas autorizadas consultan materiales compartidos y los operan en herramientas externas.
6. Necesidades de otras áreas se coordinan por las solicitudes comunes cuando se implementen.

Esta secuencia no fija todavía aprobación de contenidos, checklist de revisión, destino de pantallas, biblioteca de versiones o automatización de reproducción. Son decisiones separadas, no funciones aprobadas por enumerarlas.

## 5. Límites y pruebas futuras

- Solo responsables/colaboradores autorizados publican; un operador o integrante sin esa capacidad no lo hace por URL/API.
- Publicación de área no cambia horarios ni revela el borrador general, notas privadas o contactos de otras áreas.
- Acceso a un archivo depende de autorización y proveedor; no de que aparezca una referencia a él.
- Cambios concurrentes conservan versiones y evitan sobrescritura silenciosa.
- Publicar material no genera acciones de hardware/software externo ni confirma que esté revisado, recibido o reproducido.
- No ampliar tipos/tamaños de subida, habilitar contenido activo o importar documentos externos por inferencia de este módulo.
- Publicar durante el vivo actualiza el contenido autorizado del área, no horarios/ejecución ni proyecta material automáticamente. La pantalla operativa debe distinguir una nueva versión compartida de un contenido ya emitido.
- Publicar dispara avisos para la audiencia elegida; editar borrador no. Un fallo/reintento del correo no repite la publicación para reparar el canal ni implica que el contenido ya fue leído.
- Colaboradores publican solo dentro de su alcance; lectura y cambios de audiencia se verifican por separado. Estos escenarios aún no se ejecutaron.

## Evidencia y estado

Respuestas directas del propietario, [STATUS](../STATUS.md) y código de contenidos/recursos ya revisado (`src/lib/editor/upload-validation.ts`, formulario de contenidos). Solo documentación local; sin nuevos permisos, envíos, integraciones o cambios funcionales.
