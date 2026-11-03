# Revisión de Crono US: índice y avance

- **Actualización:** 23/10/2026, America/Argentina/Buenos_Aires.
- **Versión:** inicial aplicada a Crono US.
- **Qué se revisó:** metodología adjunta; documentación del repositorio; checkout local y puntos de entrada de código.
- **Qué se agregó, cambió o corrigió:** Guía aplicada, ficha y primer contexto. Se crea seguimiento de las 18 etapas sin dar las futuras por terminadas.
- **Qué sigue pendiente o no se revalidó:** Etapas 2–18; aprobación humana del contexto; investigación externa, auditoría completa y verificación de app.
- **Estado:** INVESTIGACIÓN INICIADA; CONTEXTO EN BORRADOR. No aprueba implementación.
- **Fuente editable:** [00-indice-crono-us-2026-10-23.md](00-indice-crono-us-2026-10-23.md).
- **PDF:** 00-indice-crono-us-2026-10-23.pdf (PDF generado fuera del repositorio; no se versiona).

## Empezar por acá

1. Leer el [contexto y primer diagnóstico](../../01-contexto-y-alcance-crono-us-2026-10-23.md).
2. Revisar la [guía adaptada](../../guia-revision-crono-us-2026-10-23.md), su ficha y gates.
3. Resolver los datos materiales antes de extracción/piloto y avanzar de a una etapa.

**Esta entrega no es el estudio completo:** establece el procedimiento y aplica la etapa 1. No se investigaron aún competidores ni reseñas, ni se generaron proto-personas, card sorting o auditoría integral. No se modificó la aplicación o producción.

## Entregables existentes

- **Guía:** guia-revision-crono-us-2026-10-23.md, con PDF homónimo en output/pdf/. Conserva las 18 etapas, prompts, controles y plantillas del método adjunto; incluye ficha real y foco por etapa para Crono US.
- **Contexto:** 01-contexto-y-alcance-crono-us-2026-10-23.md, con PDF homónimo. Diferencia actual, histórico y propuesto; contiene cuatro hallazgos documentales iniciales, no bugs de app confirmados.
- **Índice:** este documento y su PDF.
- **Trazabilidad de partida:** fuentes-checkout-2026-10-23.json, inventario/hash de archivos de docs y metodología. No incluye datos de personas ni valores de configuración.
- **Control documental:** verificacion-documental-2026-10-23.json, resultados de integridad, referencias locales, PDF/texto y renderizado. Es evidencia documental, no de producto.

Solo los tres Markdown y sus tres PDF son entregables narrativos de esta entrega. Los JSON son soportes; no se entregan como PDFs ni como resultados de etapas futuras.

## Avance por etapa

| Etapa | Resultado previsto | Estado real |
|---|---|---|
| 1 | Contexto y alcance | Elaborado; pendiente de revisión humana. |
| 2 | Procedimientos/herramientas y límites | Pendiente; la guía solo propone cómo. |
| 3 | Fuentes, competidores y muestra | Pendiente; sin extracción autorizada. |
| 4 | Síntesis de competencia/necesidades | Pendiente. |
| 5 | Mercado/negocio o utilidad interna | Pendiente de objetivo. |
| 6 | Navegación de tres competidores | Pendiente de selección y evidencia. |
| 7 | Arquitectura actual L1/L2/L3 | Pendiente; anclas iniciales no son el mapa completo. |
| 8 | Funciones y tarjetas | Pendiente; áreas iniciales no equivalen al inventario. |
| 9 | Tres proto-personas | Pendiente; serán hipótesis. |
| 10 | Card sorting simulado/prioridades | Pendiente; no validación con usuarios. |
| 11 | Propuestas de arquitectura | Pendiente; contrastar Roadmap v2. |
| 12 | Etiquetas, cinco opciones y filtro | Pendiente. |
| 13 | Task flows y user flow íntegros | Pendiente. |
| 14 | Decisiones y ramas con IDs | Pendiente. |
| 15 | Cuatro estados documentados | Pendiente. |
| 16 | Contraste con código y pruebas | Pendiente; no suite nueva en etapa 1. |
| 17 | Consolidado para decidir | Pendiente. |
| 18 | Paquete final/registro humano | Pendiente; este índice es inicial. |

Los nombres de salidas futuras de la guía son un contrato de entrega, no vínculos a archivos existentes. FECHA-DE-EJECUCION debe reemplazarse por la fecha real de cada corrida, sin backdating.

## Registro inicial para revisar

| ID | Tema | Decisión | Evidencia/alcance |
|---|---|---|---|
| REV-001 | Contexto y ficha inicial | Pendiente de revisión | No aprueba implementación. |
| REV-002 | Uso interno frente a comercialización | Pendiente | Supuesto inicial: mejorar uso interno. |
| REV-003 | Selección de tres competidores | Pendiente | Identidad, encaje y navegación por verificar. |
| REV-004 | Presupuesto/muestra/conservación | Pendiente | Sin scraping o Actors pagos por defecto. |
| REV-005 | Participantes y entorno del piloto | Pendiente | Sin entrevistas o validación simuladas. |
| REV-006 | Versión para recorrido posterior | Pendiente | Local/Preview/Production no son equivalentes. |
| HAL-001 | Estado antiguo de portada del PRD | Pendiente | Diferencia documental comprobada localmente. |
| HAL-002 | Señalización de checkpoints históricos | Pendiente | No es un bug funcional demostrado. |
| HAL-003 | Separar código, esquema y despliegue | Pendiente de seguimiento | UI remota de invitados/Libre no revalidada. |
| HAL-004 | Validar v2 sin reconstruir la base | Pendiente de investigación | Dirección ya registrada; no validación de usuarios. |

La autorización del propietario para adaptar y aplicar la guía está confirmada por su pedido del 23/10/2026. No se traslada automáticamente a aprobar propuestas, instalar herramientas, acceder a cuentas, extraer con costo, migrar o desplegar. Este registro inicial no reemplaza el documento 19 de la etapa 18 ni docs/DECISIONS.md.

## Cómo continuar sin perder trazabilidad

- Releer STATUS y el árbol de trabajo; preservar cambios ajenos.
- Completar la siguiente etapa con evidencia, Markdown y PDF verificado.
- Actualizar este índice y STATUS con lo realmente realizado y sus límites.
- Mantener propuestas futuras, fallos reproducidos y capacidades actuales separados.
- Registrar fuente, fecha, versión, entorno y actor para cada conclusión importante.
- Antes de implementar, obtener decisión humana y preparar plan/tests según las reglas del repositorio; esquema compartido, Preview y Production tienen gates separados.
