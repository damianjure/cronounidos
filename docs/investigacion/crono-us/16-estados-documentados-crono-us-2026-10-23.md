# Checklist de cuatro estados — Crono con navegación propuesta

**Fecha:** 23/10/2026. **Objeto:** contrato documental del [user flow](08-user-flow-crono-us-2026-10-23.md) y decisiones D01–D113 enumeradas en la conversación. Mantiene el alcance de la [propuesta L1/L2/L3](07-propuesta-navegacion-crono-us-2026-10-23.md), no una navegación implementada.

## Criterio

- **[x] Definido:** el flujo expresa el resultado mínimo del estado; no certifica exhaustividad ni implementación.
- **[~] Parcial:** contempla alguna rama o regla, pero deja abierto el caso señalado.
- **[ ] Falta especificar:** el contrato no desarrolla el estado.
- **— No aplica:** no hay un estado independiente pertinente. No se exige vacío ficticio a toda escritura ni Loading interactivo a cálculos locales o jobs autónomos.
- **H:** Happy Path; **L:** Loading; **V:** Empty; **E:** Error.

Revisión de diseño lógico documental, no QA ni lista de bugs. El código actual ya contiene pendientes de formulario, progreso, errores y vacíos en distintos módulos. No se califican como inexistentes porque el flujo no los describa; su integración en la navegación propuesta no fue probada.

El verbo «procesar» no basta para definir Loading. Acceso denegado, consulta fallida, datos todavía no cargados y ausencia real de datos son condiciones distintas. Canal apagado no es Empty. Las elecciones puras del usuario se evalúan junto con la operación que disparan, sin exigirles estados asíncronos propios.

## Checklist por operación crítica

| ID | Operación | Pasos | Decisiones | H | L | V | E | Gaps documentales detectados; sin soluciones |
|---|---|---|---|---|---|---|---|---|
| S01 | Agenda pública | 3-6 | D1-2 | [x] | [ ] | [~] | [~] | L: consulta pendiente. V: organización sin publicaciones. E: fallo de consulta distinto de reunión inexistente. |
| S02 | Registro y verificación | 7-10 | D3-5 | [x] | [ ] | — | [~] | L: creación/verificación pendiente. E: creación o envío inciertos y enlace no utilizable. |
| S03 | Ingreso y acceso inicial | 7-8,10,16 | D3-4, D6, D10 | [x] | [ ] | — | [~] | L: autenticación/membresía pendientes. E: proveedor no disponible frente a credenciales o acceso inválidos. |
| S04 | Solicitar acceso | 10-11 | D6 | [x] | [ ] | — | [~] | L: solicitud sin confirmar. E: registro de solicitud fallido o incierto. |
| S05 | Aprobar y vincular | 12-13 | D4, D7, D10 | [~] | [ ] | [ ] | [~] | H: resultado conjunto de aprobación y vínculo. L: cambios pendientes. V: sin solicitudes/persona vinculable. E: resultados parciales. |
| S06 | Recuperar contraseña | 14-15 | D8-9 | [x] | [ ] | — | [~] | L: envío/validación/actualización pendientes. E: fallo de envío o actualización, además de enlace inválido. |
| S07 | Autorización transversal | 17 | D4, D10 | [x] | [ ] | — | [~] | L: permisos no resueltos aún. E: autorización no consultable frente a denegación confirmada. |
| S08 | Mi espacio unificado | 18-19 | D11-12 | [~] | [ ] | [~] | [~] | H: resultado conjunto. L: carga inicial/parcial. V: vacíos por dominio. E: fallo de un dominio con otros disponibles. |
| S09 | Crear/actualizar equipo | 20-21 | D4, D13 | [x] | [ ] | — | [~] | L: escritura pendiente. E: persistencia fallida o incierta. |
| S10 | Alta de persona y relaciones | 22-23 | D4, D14 | [x] | [ ] | [ ] | [~] | L: alta compuesta pendiente. V: sin equipos/funciones disponibles. E: resultados parciales entre persona/contactos/relaciones. |
| S11 | Roles, integrantes y funciones | 24-25 | D4, D15-16 | [x] | [ ] | [ ] | [~] | L: operación individual/grupal pendiente. V: sin candidatos/roles. E: resultado del conjunto ante fallo. |
| S12 | Consultar/mantener directorio | 26-27 | D4, D17-18 | [x] | [ ] | [ ] | [~] | L: consulta/cambio pendiente. V: directorio/equipo vacío. E: registro cambiado o retirado durante la operación. |
| S13 | Crear cuenta/enviar invitación | 28-29,32 | D4, D19, D22 | [x] | [ ] | — | [~] | L: Auth/membresía/envío pendientes. E: estado final de la reconciliación. |
| S14 | Aceptar invitación/clave temporal | 30-31 | D4, D20-21 | [x] | [ ] | — | [~] | L: enlace/credencial pendientes. E: credencial actualizada con comprobación posterior fallida. |
| S15 | Conceder/revocar/suspender | 33-34 | D4, D10, D23 | [x] | [ ] | — | [~] | L: cambio de acceso pendiente. E: modificación incierta y alcance efectivo no comprobado. |
| S16 | Disponibilidad propia/ajena | 35-38 | D4, D24-26 | [x] | [ ] | [~] | [~] | L: consulta/alta/baja pendiente. V: sin períodos/personas autorizadas. E: persistencia y concurrencia no desarrolladas. |
| S17 | Consultar bibliotecas | 39-40 | D27-28 | [x] | [ ] | [ ] | [~] | L: consulta/autorización pendiente. V: sin registros o coincidencias. E: consulta fallida distinta de denegación. |
| S18 | Crear/modificar contenidos | 41-42 | D4, D29 | [x] | [ ] | [ ] | [~] | L: guardado/asociaciones pendientes. V: sin entidades relacionadas. E: guardado incierto o concurrente. |
| S19 | Registrar enlace/subir archivo | 43-44 | D4, D30-31 | [x] | [ ] | — | [~] | L: carga y registro pendientes. E: archivo y referencia con resultados distintos. |
| S20 | Reemplazar/eliminar/limpiar recurso | 45-46 | D4, D32-34 | [x] | [ ] | — | [~] | L: operación o reintento en curso. E: reemplazo incompleto o reintento sin resultado final. |
| S21 | Listado de reuniones | 47-48 | D35-36 | [x] | [ ] | [ ] | [~] | L: consulta/filtros pendientes. V: sin próximas/historial/coincidencias. E: consulta fallida. |
| S22 | Tipos de actividad | 49-50 | D4, D37 | [x] | [ ] | [ ] | [~] | L: consulta/cambio pendiente. V: sin tipos. E: eliminación impedida o edición concurrente. |
| S23 | Crear/duplicar reunión | 51-54 | D4, D38-40 | [x] | [ ] | [ ] | [~] | L: creación/copia pendiente. V: sin plantillas/fuentes accesibles. E: origen cambiado o creación incierta. |
| S24 | Repetición semanal | 55-56 | D4, D41 | [x] | [ ] | — | [~] | L: conjunto en creación. E: resultado del conjunto ante fallo o respuesta incierta. |
| S25 | Programa y revisión consultada | 57-58 | D42-43 | [~] | [ ] | [ ] | [~] | H: contrato publicado/borrador en agrupación nueva. L: revisión pendiente. V: sin actividades. E: revisión inaccesible o permiso cambiado. |
| S26 | Detalle de actividad | 59-60 | D31, D44 | [x] | [ ] | [~] | [~] | L: detalle pendiente. V: relaciones opcionales ausentes. E: entidad retirada o acceso revocado durante consulta. |
| S27 | Editar actividades/recalcular | 61-62 | D45 | [x] | [~] | [ ] | [~] | L: persistencia distinta del cálculo inmediato. V: sin actividades/última eliminada. E: cambios locales no persistidos. |
| S28 | Asociar contenidos a actividad | 63-64 | D46 | [x] | [ ] | [ ] | [~] | L: carga/guardado pendiente. V: sin candidatos/materiales. E: asociación que dejó de existir o cambió de alcance. |
| S29 | Alta rápida/invitado | 65-66 | D4, D47 | [x] | [ ] | — | [~] | L: creación/asociación pendientes. E: persona creada sin asociación confirmada. |
| S30 | Convertir invitado | 67-68 | D4, D48 | [x] | [ ] | — | [~] | L: conversión pendiente. E: resultado incierto y solicitud repetida. |
| S31 | Tiempo libre/paralelas | 69-70 | D49 | [x] | [~] | [ ] | [~] | L: persistencia frente a recálculo local. V: sin paralelas/actividad principal elegible. E: parámetros rechazados o versión en conflicto. |
| S32 | Editar contenido de equipo | 71-72 | D50 | [x] | [ ] | [ ] | [~] | L: consulta/guardado pendiente. V: sin bloques autorizados. E: concurrencia o revocación durante edición. |
| S33 | Guardar/publicar | 73-75 | D4, D51-53 | [x] | [ ] | — | [~] | L: operación sin confirmación y solicitudes coincidentes. E: publicación confirmada en servidor sin respuesta recibida. |
| S34 | Crear/mantener plantilla | 76-77 | D4, D54-55 | [x] | [ ] | [ ] | [~] | L: consulta/escritura pendiente. V: sin plantillas/fuente utilizable. E: operación referenciada o concurrente. |
| S35 | Aplicar plantilla a existentes | 78-79 | D4, D56-57 | [x] | [ ] | [ ] | [~] | L: validación/aplicación pendiente. V: ninguna reunión elegible. E: resultado del rechazo del conjunto o respuesta incierta. |
| S36 | Gestionar puestos | 80-81 | D4, D58-60 | [x] | [ ] | [~] | [~] | L: consulta/ajuste pendiente. V: sin equipos/roles/puestos, distinto de vacante. E: puesto cambiado concurrentemente. |
| S37 | Asignar y evaluar restricciones | 82-83 | D4, D61-62 | [x] | [ ] | [ ] | [~] | L: evaluación/asignación pendiente. V: sin candidatos elegibles. E: restricciones no consultables frente a restricción confirmada. |
| S38 | Resolver conflicto/justificar | 84-85 | D4, D63-65 | [x] | [ ] | — | [~] | L: justificación/asignación pendientes. E: resultado conjunto de ambas operaciones. |
| S39 | Reemplazar responsable/persona | 86-87 | D66-67 | [x] | [ ] | [ ] | [~] | L: reemplazo/activación editorial pendientes. V: sin reemplazos elegibles. E: origen cambiado o resultado incierto. |
| S40 | Calcular cobertura | 88 | D68 | [x] | — | [x] | [~] | E: datos insuficientes/no consultables. Sin requisitos ya está definido como gris. |
| S41 | Avisos automáticos por evento | 89 | D69 | [x] | — | [x] | [~] | E: generación fallida o destinatarios no resolubles. No aplica Loading interactivo de job. |
| S42 | Consultar asignaciones propias | 90-91 | D70 | [x] | [ ] | [ ] | [~] | L: consulta pendiente. V: sin asignaciones vigentes/publicadas. E: asignación retirada o reemplazada durante consulta. |
| S43 | Responder individual/múltiple/equipo | 92-95 | D4, D70-72 | [x] | [ ] | [ ] | [~] | L: respuesta no confirmada. V: sin asignaciones respondibles. E: resultado del conjunto y confirmación no recibida. |
| S44 | Proponer cambio de turno | 96-97 | D4, D73-74 | [x] | [ ] | [ ] | [~] | L: propuesta/comunicación pendientes. V: sin reemplazo elegible. E: propuesta previa/asignación cambiada/resultado incierto. |
| S45 | Decidir cambio de turno | 98-99 | D4, D75 | [x] | [ ] | — | [~] | L: decisión/reemplazo pendientes. E: propuesta ya decidida o aprobación concurrente. |
| S46 | Recordatorios automáticos | 100 | D76 | [x] | — | [x] | [~] | E: fallo del proceso, condiciones no consultables o generación incompleta. |
| S47 | Consultar/marcar avisos | 101-102 | D77 | [x] | [ ] | [ ] | [~] | L: consulta/marcado pendiente. V: sin avisos. E: consulta correcta con lectura no guardada. |
| S48 | Calendario/matriz | 103-104 | D78 | [x] | [ ] | [ ] | [~] | L: consulta pendiente. V: mes sin reuniones o requisitos. E: agregado no disponible frente a conjunto vacío. |
| S49 | Recursos de reunión/impresión/exportación | 105-106 | D31, D79 | [~] | [ ] | [ ] | [~] | H: materiales y revisión exactos de salida. L: autorización/generación pendiente. V: sin materiales/asignaciones exportables. E: archivo o generación no disponibles. |
| S50 | Cancelar reunión | 107-108 | D4, D80-81 | [x] | [ ] | — | [~] | L: cancelación pendiente. E: resultado incierto o cambio de estado durante solicitud. |
| S51 | Iniciar/congelar vivo | 109-111 | D4, D82-84 | [x] | [ ] | [ ] | [~] | L: inicio/captura pendientes. V: publicación sin actividades. E: inicio no confirmado para cliente o captura fallida. |
| S52 | Consultar Ahora/Sigue/ETA | 112 | D85 | [x] | [ ] | [ ] | [~] | L: snapshot inicial pendiente. V: sin siguiente o contenido asociado. E: snapshot no consultable. |
| S53 | Transiciones de actividad | 113-114 | D4, D86-88 | [x] | [ ] | [~] | [~] | L: transición sin confirmar. V: sin actual/siguiente aplicable. E: resultado incierto frente a reintento reconocido o conflicto. |
| S54 | Sincronizar/reconectar | 115,122 | D89, D94 | [x] | [~] | — | [~] | L: reconectando frente a reconciliación completada. E: red recuperada sin snapshot recuperable. |
| S55 | Enviar mensaje operativo | 116-117 | D4, D90-91 | [x] | [ ] | [ ] | [~] | L: envío pendiente. V: sin equipos/destinatarios válidos. E: resultados de persistencia/entrega por destinatario. |
| S56 | Quitar/reemplazar mensaje | 118-119 | D4, D92 | [x] | [ ] | [ ] | [~] | L: cambio pendiente. V: sin mensaje vigente. E: modificación simultánea de otro operador. |
| S57 | Consultar escenario | 120-121 | D85, D93 | [x] | [ ] | [ ] | [~] | L: proyección inicial pendiente. V: sin actual/siguiente/mensaje. E: acceso o datos perdidos durante consulta. |
| S58 | Guardar borrador durante vivo | 123-124 | D95-96 | [x] | [ ] | — | [~] | L: guardado pendiente. E: conflicto editorial coincidente con cambio de estado operativo. |
| S59 | Cerrar reunión | 125-126 | D97-98 | [x] | [ ] | — | [~] | L: cierre sin confirmar. E: cierre concurrente o confirmación perdida. |
| S60 | Despachar feedback tras cierre | 127 | D99 | [x] | — | [~] | [~] | V: cero destinatarios válidos. E: proceso fallido o creación incompleta. Espera de diez minutos no es Loading interactivo. |
| S61 | Correo de feedback | 128 | D100-101 | [x] | — | — | [~] | E: procesamiento detenido/resultado incierto distinto de aceptación o fallo registrado. Canal apagado no es Empty. |
| S62 | Responder feedback propio | 129-130 | D4, D102-104 | [x] | [ ] | [ ] | [~] | L: envío pendiente. V: sin solicitudes. E: solicitud retirada o sesión revocada durante respuesta. |
| S63 | Consultar feedback del equipo | 131-132 | D4, D105 | [x] | [ ] | [ ] | [~] | L: consulta pendiente. V: sin solicitudes/respuestas por reunión. E: consulta fallida distinta de denegación. |
| S64 | Reportes por período | 133-134 | D4, D106-107 | [x] | [ ] | [ ] | [~] | L: generación pendiente. V: sin puestos/personas/reuniones cerradas. E: resultados parciales entre reportes. |
| S65 | Preferencias locales | 135-136 | D108-109 | [x] | — | [ ] | [ ] | V: sin preferencia guardada. E: almacenamiento local no disponible o escritura fallida. No se presupone espera asíncrona. |
| S66 | Instalar PWA | 137-138 | D110-111 | [~] | [ ] | — | [ ] | H: resultado terminal de instalación. L: instalación pendiente. E: proceso interrumpido/fallido. |
| S67 | Cerrar sesión/limpiar datos | 139-140 | D112-113 | [x] | [ ] | — | [~] | L: cierre/limpieza en curso. E: cierre correcto con limpieza incompleta. |
| S68 | Google condicionado al entorno | 144 | Condición 144 | [~] | [ ] | — | [ ] | H: retorno e incorporación al acceso aprobado. L: identificación externa pendiente. E: proveedor rechazado/interrumpido/fallido no desarrollado aquí. No se habilita el proveedor. |

## Contratos pendientes que condicionan los estados

- **141:** relación entre nuevas secciones y publicado/borrador sin cerrar; afecta H/E de consulta, Recursos e impresión y no define L/V de esas agrupaciones.
- **142:** visibilidad por combinación de permisos pendiente; afecta H/E de los destinos de coordinación, sin autorización para inventar reglas nuevas.
- **143:** paridad de entornos y activación de jobs/correo no verificadas; limita las afirmaciones de H/E de las ramas condicionadas, no demuestra fallos.
- **144:** Google condicionado se revisa en S68; no se presume habilitación de Production.
- **145:** el procedimiento de primer administrador/organización no tiene aquí H/L/V/E especificados; no se inventa alta pública multiiglesia.
- **146:** cues, dependencias y vistas futuras excluidos; los cuatro estados no aplican a esas funcionalidades fuera de alcance.

## Correspondencia de cada paso

Pasos 1–2: metadatos de alcance sin estados de ejecución propios. Pasos 141–146: contratos y condiciones clasificados arriba. Ninguno se omite como si fuera una funcionalidad nueva.

| Paso | Checklist |
|---|---|
| 3 | S01 |
| 4 | S01 |
| 5 | S01 |
| 6 | S01 |
| 7 | S02, S03 |
| 8 | S02, S03 |
| 9 | S02 |
| 10 | S02, S03, S04 |
| 11 | S04 |
| 12 | S05 |
| 13 | S05 |
| 14 | S06 |
| 15 | S06 |
| 16 | S03 |
| 17 | S07 |
| 18 | S08 |
| 19 | S08 |
| 20 | S09 |
| 21 | S09 |
| 22 | S10 |
| 23 | S10 |
| 24 | S11 |
| 25 | S11 |
| 26 | S12 |
| 27 | S12 |
| 28 | S13 |
| 29 | S13 |
| 30 | S14 |
| 31 | S14 |
| 32 | S13 |
| 33 | S15 |
| 34 | S15 |
| 35 | S16 |
| 36 | S16 |
| 37 | S16 |
| 38 | S16 |
| 39 | S17 |
| 40 | S17 |
| 41 | S18 |
| 42 | S18 |
| 43 | S19 |
| 44 | S19 |
| 45 | S20 |
| 46 | S20 |
| 47 | S21 |
| 48 | S21 |
| 49 | S22 |
| 50 | S22 |
| 51 | S23 |
| 52 | S23 |
| 53 | S23 |
| 54 | S23 |
| 55 | S24 |
| 56 | S24 |
| 57 | S25 |
| 58 | S25 |
| 59 | S26 |
| 60 | S26 |
| 61 | S27 |
| 62 | S27 |
| 63 | S28 |
| 64 | S28 |
| 65 | S29 |
| 66 | S29 |
| 67 | S30 |
| 68 | S30 |
| 69 | S31 |
| 70 | S31 |
| 71 | S32 |
| 72 | S32 |
| 73 | S33 |
| 74 | S33 |
| 75 | S33 |
| 76 | S34 |
| 77 | S34 |
| 78 | S35 |
| 79 | S35 |
| 80 | S36 |
| 81 | S36 |
| 82 | S37 |
| 83 | S37 |
| 84 | S38 |
| 85 | S38 |
| 86 | S39 |
| 87 | S39 |
| 88 | S40 |
| 89 | S41 |
| 90 | S42 |
| 91 | S42 |
| 92 | S43 |
| 93 | S43 |
| 94 | S43 |
| 95 | S43 |
| 96 | S44 |
| 97 | S44 |
| 98 | S45 |
| 99 | S45 |
| 100 | S46 |
| 101 | S47 |
| 102 | S47 |
| 103 | S48 |
| 104 | S48 |
| 105 | S49 |
| 106 | S49 |
| 107 | S50 |
| 108 | S50 |
| 109 | S51 |
| 110 | S51 |
| 111 | S51 |
| 112 | S52 |
| 113 | S53 |
| 114 | S53 |
| 115 | S54 |
| 116 | S55 |
| 117 | S55 |
| 118 | S56 |
| 119 | S56 |
| 120 | S57 |
| 121 | S57 |
| 122 | S54 |
| 123 | S58 |
| 124 | S58 |
| 125 | S59 |
| 126 | S59 |
| 127 | S60 |
| 128 | S61 |
| 129 | S62 |
| 130 | S62 |
| 131 | S63 |
| 132 | S63 |
| 133 | S64 |
| 134 | S64 |
| 135 | S65 |
| 136 | S65 |
| 137 | S66 |
| 138 | S66 |
| 139 | S67 |
| 140 | S67 |

## Correspondencia de cada decisión

D01–D113 conservan la numeración del inventario de la conversación. No se agregan opciones. Las validaciones repetidas tienen varias correspondencias; no se exige una pantalla separada para cada decisión.

| Decisión | Checklist |
|---|---|
| D01 | S01 |
| D02 | S01 |
| D03 | S02, S03 |
| D04 | S02, S03, S05, S07, S09, S10, S11, S12, S13, S14, S15, S16, S18, S19, S20, S22, S23, S24, S29, S30, S33, S34, S35, S36, S37, S38, S43, S44, S45, S50, S51, S53, S55, S56, S62, S63, S64 |
| D05 | S02 |
| D06 | S03, S04 |
| D07 | S05 |
| D08 | S06 |
| D09 | S06 |
| D10 | S03, S05, S07, S15 |
| D11 | S08 |
| D12 | S08 |
| D13 | S09 |
| D14 | S10 |
| D15 | S11 |
| D16 | S11 |
| D17 | S12 |
| D18 | S12 |
| D19 | S13 |
| D20 | S14 |
| D21 | S14 |
| D22 | S13 |
| D23 | S15 |
| D24 | S16 |
| D25 | S16 |
| D26 | S16 |
| D27 | S17 |
| D28 | S17 |
| D29 | S18 |
| D30 | S19 |
| D31 | S19, S26, S49 |
| D32 | S20 |
| D33 | S20 |
| D34 | S20 |
| D35 | S21 |
| D36 | S21 |
| D37 | S22 |
| D38 | S23 |
| D39 | S23 |
| D40 | S23 |
| D41 | S24 |
| D42 | S25 |
| D43 | S25 |
| D44 | S26 |
| D45 | S27 |
| D46 | S28 |
| D47 | S29 |
| D48 | S30 |
| D49 | S31 |
| D50 | S32 |
| D51 | S33 |
| D52 | S33 |
| D53 | S33 |
| D54 | S34 |
| D55 | S34 |
| D56 | S35 |
| D57 | S35 |
| D58 | S36 |
| D59 | S36 |
| D60 | S36 |
| D61 | S37 |
| D62 | S37 |
| D63 | S38 |
| D64 | S38 |
| D65 | S38 |
| D66 | S39 |
| D67 | S39 |
| D68 | S40 |
| D69 | S41 |
| D70 | S42, S43 |
| D71 | S43 |
| D72 | S43 |
| D73 | S44 |
| D74 | S44 |
| D75 | S45 |
| D76 | S46 |
| D77 | S47 |
| D78 | S48 |
| D79 | S49 |
| D80 | S50 |
| D81 | S50 |
| D82 | S51 |
| D83 | S51 |
| D84 | S51 |
| D85 | S52, S57 |
| D86 | S53 |
| D87 | S53 |
| D88 | S53 |
| D89 | S54 |
| D90 | S55 |
| D91 | S55 |
| D92 | S56 |
| D93 | S57 |
| D94 | S54 |
| D95 | S58 |
| D96 | S58 |
| D97 | S59 |
| D98 | S59 |
| D99 | S60 |
| D100 | S61 |
| D101 | S61 |
| D102 | S62 |
| D103 | S62 |
| D104 | S62 |
| D105 | S63 |
| D106 | S64 |
| D107 | S64 |
| D108 | S65 |
| D109 | S65 |
| D110 | S66 |
| D111 | S66 |
| D112 | S67 |
| D113 | S67 |

## Evidencia y alcance de comprobación

- Base: documentos 07 y 08, inventario D01–D113 de la conversación y guía de investigación, etapa 15.
- Contraste puntual de patrones existentes: src/components/submit-button.tsx, src/components/link-progress.tsx, src/components/catalog/catalog-form.tsx, src/components/directory/person-create-panel.tsx, src/components/editor/new-meeting-form.tsx, src/components/live/live-console.tsx, src/app/error.tsx, src/app/not-found.tsx y páginas de Inicio, Avisos, Calendario y Feedback.
- No equivale a cobertura de código comprobada por cada fila. Sin tests, navegador, datos ni configuración remota consultados.
- Etapa 15 avanzada como detección de gaps, no diseño completo ni cierre de etapa 16. Sin soluciones, implementación, migraciones, cuentas, despliegues ni PDF exportado.

## Key Learnings:

1. Ausencia de estado en el contrato del flujo no demuestra ausencia en código.
2. Empty, denegación, error de consulta y operación pendiente son condiciones diferentes; no se fuerzan vacíos de escritura o Loading interactivo de jobs.
