# Stream — primera ficha de módulo

**Actualización: 26/10/2026 · Avisos y publicación por colaboradores autorizados confirmados; diseño técnico pendiente.**

**Objetivo:** coordinar transmisión, cámaras y audio del stream sobre el programa común. Publicar información operativa no equivale a accionar hardware o software de emisión.

Requisitos C38–C41 de la [propuesta de módulos y roles](MATRIZ-MODULOS-Y-PERMISOS-2026-10-26.md#anexo-propuesta-completa-26102026). Solo definición: sin implementación, nuevos accesos, envíos ni integraciones.

**Colaboradores — actualización 26/10/2026 (C54–C56):** alcance de área completa o actividades/partes seleccionadas; uso de audiencia configurada salvo permiso adicional para cambiarla; fecha máxima y fin anticipado por cierre del evento/reunión autorizado o revocación, sin quitar permisos independientes. La granularidad técnica y lectura histórica aún requieren diseño.

## 1. Decisiones confirmadas

- Stream reúne transmisión, cámaras y su audio; no se crea un módulo independiente de Cámaras.
- Puede haber funciones diferentes para operadores del área; una persona puede cumplir varias sin duplicarse.
- Su responsable prepara/publica información técnica e indicaciones autónomamente antes y durante el vivo.
- Colaboradores autorizados también pueden editar/publicar información técnica del área. No se concede esa facultad por pertenecer a Stream o por operar una cámara.
- Política de avisos como Sonido, confirmada expresamente: responsable elige convocados o equipo completo; cada actualización publicada dispara automáticamente avisos Crono/email para destinatarios habilitados, no durante edición del borrador.
- No cambia horarios generales, publica borradores ajenos ni inicia emisión real/controla cámaras desde Crono por esa facultad.
- Sonido conserva sala/monitores; el audio del stream pertenece a Stream. Coordinar áreas no les concede acceso universal entre sí.

## 2. Funciones operativas candidatas

Nombres para revisar, no nuevos perfiles de seguridad aprobados:

| Función | Responsabilidad propuesta |
|---|---|
| Responsable de Stream | Coordinar preparación y publicar información de transmisión, cámaras y audio del área. |
| Realización / dirección de cámaras | Coordinar la cobertura visual; no conduce el programa general ni hereda control global por el nombre “director”. |
| Operador de transmisión | Preparar y operar la emisión en sus herramientas externas; Crono aporta contexto e indicaciones autorizadas. |
| Operador de cámara | Consultar su asignación e indicaciones; no se presupone edición de toda el área ni control remoto. |
| Audio del stream | Preparar y operar su audio, coordinando referencias/necesidades con Sonido cuando corresponda. |

Editar/publicar, responder solicitudes y operar el vivo son capacidades separadas. Actores concedentes según C51–C56, solo encuentros seleccionados; alcance área completa/partes, audiencia configurada salvo permiso adicional, fecha máxima/fin por cierre o revocación. Publicar no permite gestionar permisos y el rol de cámara no concede publicación.

## 3. Qué reutilizamos y qué falta

| Base existente | Trabajo futuro |
|---|---|
| Reunión, horarios, equipos, personas, roles y asignaciones. | Vista de Stream con alcance de área y facultad específica de publicación. |
| Notas, campos y recursos autorizados por actividad. | Información técnica estructurada y versiones de área; el formulario exacto no está aprobado. |
| Estado del vivo y mensajes actuales. | Actualizar información técnica durante vivo sin alterar programa, relojes ni ejecución. |
| Solicitudes compartidas como requisito futuro. | Coordinación Stream↔Sonido/Escenario/Visuales con seguimiento cuando se implemente. |

Propuesta inicial de información: responsables/funciones, posiciones o referencias de cámaras, indicaciones por actividad y necesidades de audio/transmisión. Lista de tomas, presets, control de realización y checklist detallado requieren diseño aparte; no se declaran aprobados o implementados por citarlos.

## 4. Recorrido propuesto

1. Responsable consulta el programa y prepara la información de Stream.
2. Responsable o colaborador autorizado revisa/publica información del área antes o durante vivo, sin publicar el borrador general.
3. La publicación dispara avisos Crono/email para la audiencia configurada por el responsable; colaboradores solo la cambian con permiso adicional.
4. Personas autorizadas consultan la versión operativa del área.
5. Se coordinan necesidades con otras áreas mediante el mecanismo común de solicitudes cuando exista.

**Confirmado:** publicación de responsable/colaboradores, actores concedentes, encuentros/partes seleccionables, fecha máxima/fin por cierre o revocación, audiencia configurada con permiso adicional para cambiarla y canales/disparador. **Pendiente:** granularidad técnica, versiones y entrega/reintentos.

## 5. Límites de seguridad y producto

- Publicar no inicia/detiene una emisión, cambia una toma real ni modifica el programa general.
- No integra OBS, consolas, cámaras o plataformas externas por este alcance.
- No guardar claves de emisión, contraseñas o tokens en notas, enlaces visibles o correos. Cualquier integración futura necesita credenciales seguras de servidor y autorización específica.
- Pertenecer a Stream no da acceso al audio de sala/monitores, contactos globales, feedback privado o borradores de otras áreas.
- La información técnica mutable del área debe distinguirse del programa congelado y de las órdenes/cues; no crear otro reloj maestro.
- Visibilidad/lectura y capacidad de edición/publicación son distintas; una pantalla de área no puede conceder lo que servidor/base no autoriza.

## 6. Pruebas futuras

- Responsable de Stream sin producción global publica información antes/durante vivo; no publica el programa, inicia la reunión o emite comandos de hardware por esa capacidad.
- Cámara/audio/transmisión respetan las facultades concedidas; una función no hereda todas las otras.
- Colaborador con publicación autorizada publica información técnica, no el programa general; otro operador sin esa facultad no publica por URL/API. Retirarla bloquea nuevas publicaciones aunque la pestaña siga abierta.
- Actualizaciones técnicas no modifican horarios, plan publicado ni información de Sonido u otras áreas.
- Dos ediciones concurrentes no se sobrescriben sin informar; clientes muestran qué versión operativa consultan.
- Notas, recursos, correos y payloads no exponen secretos ni información ajena.
- Cada publicación confirmada procesa avisos para la audiencia elegida sin incluir otras áreas; edición de borrador no genera aviso. Fallos/reintentos de correo no repiten ni revierten la publicación para reparar el canal.
- Publicar no concede automáticamente cambiar audiencia o nombrar colaboradores; verificar con el contrato de delegación que se cierre.

## Evidencia y estado

Respuestas directas del propietario y [estado del proyecto](../STATUS.md). El cronograma ya modela equipos/roles/asignaciones/recursos; esta autonomía y su vista no están implementadas. Solo documentación local; sin pruebas funcionales nuevas ni operaciones remotas.
