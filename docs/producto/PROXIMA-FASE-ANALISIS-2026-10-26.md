# Próxima fase de Crono US: qué falta y qué conviene sumar

**26/10/2026 · Análisis para decidir, no autorización de implementación.**

**Mi recomendación:** no ampliar Crono hacia una suite de iglesia todavía. Primero completar su trabajo principal: que cada persona identifique su tarea, que producción vea qué falta preparar y que técnica pueda coordinar el vivo con respuestas verificables.

La [presentación para técnica y producción](PRESENTACION-TECNICA-Y-PRODUCCION-2026-10-26.md) describe lo existente. Este documento separa **pendientes de confiabilidad**, **funciones del roadmap todavía no implementadas** y **sugerencias nuevas**. No reemplaza ni amplía automáticamente el [Roadmap v2](../ROADMAP-V2.md) aprobado como dirección.

## 1. Qué falta hacer sobre lo que ya existe

Estos puntos no justifican vender nuevas funciones: son trabajo de aceptación, mantenimiento y recuperación. Estado tomado de [STATUS](../STATUS.md), [carga y concurrencia](../archivo/CARGA-Y-CONCURRENCIA-2026-10-26.md) y [checklist de producción](../archivo/PRODUCCION-CHECKLIST.md); reconciliar el entorno antes de ejecutarlos, porque los documentos guardan checkpoints históricos.

| Pendiente | Por qué importa | Qué permitiría cerrarlo |
|---|---|---|
| Piloto en Wi-Fi real y PWA física Android/iPhone | La coordinación depende de teléfonos, red compartida, navegación e instalación reales; no solo de viewports de escritorio. | Recorrido de preparación, confirmación, avance, desconexión/reconexión y cierre con líderes; registrar dispositivos, tiempos y problemas. |
| Revisar capacidad de ingreso en nube | La ráfaga de 100 logins falló parcialmente en local; eso no demuestra ni descarta el mismo problema en cloud. | Verificar límites del entorno y probar un escenario acordado, con autorización y sin afectar reuniones reales. |
| Recuperación del editor ante conflicto | El error ya se explica, pero el usuario todavía debe recargar; iniciar el vivo invalida editores abiertos por la versión compartida. | Acordar cómo recuperar el trabajo y comunicar el bloqueo; ofrecer recarga segura sin perder cambios silenciosamente. No eliminar el control de versión. |
| Inicio tolerante a fallos parciales | Una consulta secundaria fallida puede dejar toda la página en error. | Mostrar qué sección falló, conservar las que sí cargaron y permitir reintento acotado. |
| Verificaciones de Production pendientes | Tiempo libre, invitados y puntualidad tienen pruebas/releases documentados, pero quedan recorridos manuales señalados en STATUS. | Confirmar los casos en la versión desplegada, con datos y alcance autorizados. No confundir “falta verificar” con “falta implementar”. |
| Continuidad y seguridad operativa | Quedan decisiones de protección de contraseñas filtradas, copia externa cifrada/retención y seguimiento del correo. | Revisar configuración y plan, responsables y procedimiento; probar recuperación y dejar evidencia. No contratar ni activar servicios sin aprobación. |

**Antes de crecer:** priorizar el piloto y los problemas de recuperación que aparezcan en ese uso. No tomar un resultado local como garantía de capacidad o latencia en el lugar.

## 2. Funciones que faltan y ya tienen dirección aprobada

Son evolución del producto, no defectos del MVP. El [Roadmap v2](../ROADMAP-V2.md) documenta la dirección y los contratos por cerrar; la implementación sigue pendiente según la evidencia revisada.

| Función pendiente | Qué agregaría de verdad | Qué existe hoy y no debe confundirse |
|---|---|---|
| Carga de reunión más simple | Buscar/crear tipos y series en el mismo flujo, usar la zona organizacional y hacer más claro el final calculado. | Hay tipos, series y cálculo de horarios; no falta crearlos de cero. |
| Dependencias de equipos por actividad | Expresar “el mensaje necesita Sonido y Stream” aunque todavía no haya una persona asignada. | Equipo, responsable y puesto no equivalen a una necesidad operativa de otro equipo. |
| Prioridad “Mío / Mi equipo / Necesita a mi equipo” | Resaltar lo relevante sin perder la secuencia completa ni conceder permisos nuevos. | Ya hay asignaciones personales en Inicio; falta ese contexto dentro del cronograma. |
| Vistas por tarea | Técnica, Música, Pastor y Ujieres consultan distintos detalles del mismo plan y del mismo reloj. Empezar con Técnica. | Hay consulta interna y vista escenario; no cuatro mesas de trabajo especializadas entregadas. |
| Cues con estados y acuses | Diferenciar orden enviada, recibida, equipo listo y ejecución solicitada; registrar autor, destinatario, versión y vencimiento. | Los mensajes actuales comunican, pero no demuestran lectura, preparación ni ejecución. |

**Reglas que conservaría:** un cronograma maestro, publicado separado del borrador, varias funciones por persona, permisos en servidor/base y ninguna orden de ejecución encolada offline. “Listo” no debe confirmar una asignación ni modificar cobertura.

## 3. Qué todavía no es Crono US

| No es hoy… | Consecuencia para la propuesta de producto |
|---|---|
| Un controlador de sonido, luces, cámaras o ProPresenter | Coordina personas e información; no ejecuta comandos sobre equipos audiovisuales. |
| Un intercom o sistema de sincronización de precisión | Los mensajes y avances pueden demorar; la operación crítica necesita procedimientos propios. |
| Una aplicación offline completa | Instalar la PWA no habilita edición ni coordinación compartida sin red. |
| Un sistema de cues con confirmación | Es la próxima capa operativa a diseñar, no una propiedad de los mensajes actuales. |
| Un chat o centro de convocatorias multicanal | No hay WhatsApp automático ni push con la app cerrada; el email de feedback es un canal específico. |
| Una plataforma musical o de proyección | No reproduce pistas, transpone, anota partituras ni proyecta automáticamente los contenidos vinculados. |
| Un gestor completo de tareas e incidencias | Hay feedback privado y avisos; no un circuito completo de responsables, vencimientos y resolución posterior. |
| Un producto multiiglesia listo para comercializar | Tener `org_id` no equivale a onboarding de organizaciones, selección segura, facturación, soporte y aislamiento auditado de punta a punta. STATUS señala además el alcance organizacional de `public_agenda` como pendiente relevante si se usan varias organizaciones. |

Estas ausencias no son todas prioridades. Intentar resolverlas juntas diluiría el producto que ya funciona.

## 4. Qué sumaría yo, además del roadmap

**Sugerencias nuevas para discutir; no decisiones aprobadas ni funciones existentes.** Las ordeno por cercanía al trabajo actual, no por atractivo de la lista.

### A. Preparación verificable por equipo

**Problema:** una reunión puede tener todos los puestos confirmados y todavía no tener listas las placas, la prueba de sonido o el material del mensaje.

**Propuesta:** una lista breve por reunión/equipo con ítems explícitos, responsable, estado y fecha de actualización. Ejemplos ficticios: “Placas revisadas”, “Sonido probado”, “Enlace de transmisión comprobado”.

- Separar **personas confirmadas**, **material preparado** y **equipo listo para actuar**. Son tres cosas diferentes.
- No convertir la lista en otro motor de horarios ni sumar un gestor de proyectos completo.
- Registrar quién marca cada ítem; no inferir “listo” porque exista un archivo.
- **Primer piloto:** Técnica. Solo sumar si el equipo valida que estas verificaciones hoy se pierden.

**Valor:** producción sabría qué preparación sigue pendiente, además de quién falta confirmar.

### B. Resumen de cambios desde la última publicación

**Problema:** abrir el plan actualizado no explica qué cambió respecto del que una persona había preparado.

**Propuesta:** comparar revisiones publicadas y mostrar cambios relevantes de horarios, orden, responsables y referencias a contenidos, bajo los permisos de quien consulta.

- No inventar historial del contenido de archivos externos: cambiar una placa dentro de Canva puede no cambiar su enlace ni la revisión de Crono.
- Definir cuáles cambios ameritan aviso; evitar notificar cada edición del borrador.
- Distinguir “se publicó” de “la persona lo vio”; un acuse sería otra decisión explícita.

**Valor:** técnica y producción pueden ajustar su preparación sin releer todo el programa buscando diferencias.

### C. Seguimiento de pendientes después de la reunión

**Problema:** recibir una sugerencia o detectar un problema no garantiza que alguien lo resuelva.

**Propuesta:** permitir que administración convierta una devolución en una acción separada con responsable, fecha objetivo y estado.

- No reenviar automáticamente el comentario privado al equipo ni copiar el autor. Administración redactaría la acción que se puede compartir.
- Mantener separadas respuesta de feedback, tarea de seguimiento y estado de cierre.
- Empezar con una lista mínima; no con tickets complejos, automatizaciones o estadísticas avanzadas.

**Valor:** cerrar el ciclo entre “nos pasó esto” y “ya hicimos algo para que no se repita”.

## 5. Orden que recomiendo

Las fases siguientes son **una secuencia propuesta**, no una nueva estimación ni un compromiso de fechas. V2-0 sigue siendo el requisito previo para cerrar contratos y medir.

1. **Confiabilidad y piloto:** cerrar los pendientes operativos prioritarios del apartado 1, verificar permisos y acordar objetivos de latencia en red real.
2. **Claridad de la tarea:** simplificar carga y modelar dependencias; incorporar Mío/Mi equipo y probar una vista Técnica. Corresponde a V2-1 → V2-4; no reordena las dependencias del roadmap.
3. **Preparación y cambios:** validar con los equipos si hacen falta las listas de preparación y el resumen entre publicaciones. Implementar primero la necesidad que el piloto confirme, no ambas por obligación.
4. **Coordinación con respuesta:** cues y acuses de V2-5, después de definir destinatarios, autorización, conexión, expiración e idempotencia. El piloto de interfaz puede empezar antes; no prometer el mecanismo entregado hasta verificarlo.
5. **Mejora posterior:** seguimiento de pendientes de feedback si administración realmente lo va a sostener.

**La siguiente entrega de producto que elegiría:** una persona de Técnica abre una reunión y reconoce sus intervenciones y necesidades de preparación sin perder Ahora/Sigue ni el contexto general. No construiría primero cuatro vistas completas ni todas las integraciones externas.

### Cómo comprobar que mejoró

En el piloto registraría tiempos y dificultades para encontrar la próxima intervención, identificar un puesto crítico pendiente, localizar el material correcto y reconocer un cambio publicado. También errores de operación, latencia avance→pantalla y recuperación al reconectar. Comparar antes/después con el mismo escenario; no fijar porcentajes de ahorro sin línea base ni llamar validación estadística a un piloto pequeño.

## 6. Qué dejaría fuera de la próxima fase

- **WhatsApp y ProPresenter:** mantenerlos como integraciones posteriores con autorización y diseño propios; no agregarlos como promesa de esta entrega.
- **Push:** evaluar después de validar avisos y adopción; requiere definir consentimiento, plataforma, destinatarios y vencimiento. No sustituye intercom ni cues críticos.
- **Teleprompter, pistas, transposición y PDF anotable:** otra especialización, no necesaria para mejorar coordinación.
- **Chat completo:** puede añadir otro canal que mantener; los mensajes operativos no necesitan convertirse en un mensajero general.
- **Marca blanca, cobros y multiiglesia:** otra etapa de producto, seguridad y operación. No se derivan automáticamente de que la aplicación tenga utilidad interna.
- **IA para asignar o alterar el programa:** no la priorizaría antes de tener datos confiables, criterios explícitos y problemas de uso validados. Nunca tomar decisiones operativas autónomas como atajo.
- **Cambio de backend o infraestructura:** no lo haría sin medir un límite real del mecanismo existente.

## Conclusión

**Crono ya une planificación y ejecución. La próxima fase debería ayudar a cada equipo a encontrar su trabajo, verificar que está preparado y responder a la coordinación.** Primero claridad y confiabilidad; después preparación y acuses. Las integraciones pueden esperar.

### Evidencia y límites de esta revisión

Se reutilizó la revisión funcional de la presentación y se contrastaron STATUS, Roadmap v2, notas del proyecto, checklist y formulario actual de creación. Las nuevas propuestas son criterio de producto, no resultados de entrevistas ni demanda validada. No se ejecutaron pruebas funcionales nuevas, no se modificó la aplicación y no se habilitaron servicios, permisos ni despliegues. La autorización de este pedido cubre documentación y su publicación en GitHub, no implementación ni promoción a Production.
