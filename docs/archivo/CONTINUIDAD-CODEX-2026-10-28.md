# Continuidad — Crono Unidos · 28/10/2026

**Estado: cierre de definición/documentación. Implementación postergada por pedido explícito del propietario.** No ejecutar código, migraciones, datos remotos, deploy ni push al retomar sin autorización nueva.

## Por dónde retomar

1. Leer [STATUS](../STATUS.md), [Unificación Códex](../UNIFICACION-CODEX.md) y [DESIGN.md](../../DESIGN.md).
2. Consultar las referencias conservadas (retirado del árbol; ver [DECISIONS](../DECISIONS.md#limpieza-del-árbol--03112026)) y la paleta objetivo (retirado del árbol; ver [DECISIONS](../DECISIONS.md#limpieza-del-árbol--03112026)).
3. Comparar el checkout real con las capacidades ya existentes; no reconstruir funcionalidades por encontrar una nota histórica «pendiente».
4. Con autorización nueva, resolver contratos técnicos por unidad, escribir pruebas y avanzar en unidades pequeñas con verificación. El alcance no se considera entregado por estar dibujado.

## Tres vistas que no deben mezclarse — A65

| Entrada | Resultado | Restricción |
|---|---|---|
| Calendario / elegir otra reunión autorizada | Cronograma publicado de esa reunión | No cambia automáticamente al modo operativo aunque la reunión esté transcurriendo |
| Editar | Borrador separado | Guardar no publica; para actualizar a los lectores hay que publicar explícitamente |
| En vivo | Pantallas de operación ya iteradas | Ahora arriba, Sigue grande debajo y nota visible, controles autorizados y desfase |

La ficha inferior al tocar un bloque publicado sigue siendo **una propuesta de interacción**, no una pantalla adicional de vivo. Su contenido debe ser el publicado y autorizado; no agregar cronómetros/operación en vivo por inferencia. Cualquier lista de bloques cerrados que se contrae corresponde al contexto de seguimiento del vivo, no convierte la consulta del calendario en una consola.

## Acuerdos de producto vigentes

- Menús y pantallas distintos por rol; escritorio muestra opciones autorizadas directamente, sin «Más» cuando caben; móvil conserva «Más».
- Admin tiene facultad global, incluida conducción y estados de área. Producción consulta estados; responsable del área y Admin pueden cambiarlos.
- Responsable gestiona Colabora/Solo ve de cuentas existentes, no crea cuentas ni nombra responsables. Acceso a una tarea habilita contenido de su área en esa reunión, no todas las reuniones de la organización.
- Tareas por reunión: título/nota opcional, necesarias u opcionales, sin vencimiento propio; varias personas con una responsable de cierre. Colabora ve tareas del área y cierra la propia cuando es responsable; no gestiona el equipo.
- Al completar las necesarias, área Lista. Si no interviene, responsable/Admin lo marca. Cambios relevantes reinician solo al área afectada, con detalle del cambio. Al aparecer trabajo en No interviene, vuelve a Pendiente.
- Plantillas copian tareas vacías, sin asignaciones ni completado. Quitarlas en una reunión no altera la plantilla original. Confirmaciones se reinician.
- Producción confirma casos sin cuenta y extras fuera de tareas de equipos armados: «Listo · Producción». Admin conserva facultad global.
- Pedidos mínimos: pendiente/respondido; primera respuesta cierra. Preparar material es un estado aparte.
- Música y colaboradores cargan/editar canciones; el responsable comparte y vuelve a compartir (Admin conserva facultad global). Multimedia ve canción/letra en preparación desde su carga, sin cifrados ni notas internas. Otras áreas ven la copia compartida hasta que se vuelva a compartir.
- Copia compartida: canciones, orden, letras y playlist; borradores privados no se abren por compartir. Avisos de reenvío detallan altas, bajas y cambios.
- Cambios relevantes: Sonido/Stream, sus indicaciones o asignaciones; Música, repertorio/cifrados/indicaciones; Multimedia, canción/letra/material visual, no notas privadas musicales. Material preparado puede requerir revisión además del estado global del área.
- Bloques simples por defecto, partes opcionales; no confundir partes secuenciales con subactividades paralelas existentes.
- Matriz: tocar el puesto vacío muestra personas disponibles; excluir No disponibles. Mantener detección de cruces y excepción con motivo.
- Pastor ve su material privado; Admin también; terceros no. Modo escenario pastoral en su celular, dentro de la reunión, no módulo nuevo de TV.
- Resumen de cambios autorizado, aviso offline con última actualización y acceso a próxima participación forman parte del objetivo; no equivalen al contenido offline que actualmente soporta el código.
- Antes del piloto: PDF público y del equipo + enlace público compartible manualmente por WhatsApp; no integración/API/automatización WhatsApp. Solo Admin/Producción generan los PDFs, desde publicado.
- PDF del equipo configurable según A56–A57. Preset: título/tipo/fecha, inicio-fin y duración total; bloques con nombre, ambas horas previstas, duración, personas y función; pie con fecha de generación y Uso interno. Otros campos elegidos quedan apagados inicialmente. Sin notas, indicaciones, contactos, feedback ni borradores. El público nunca hereda personas ni bloques internos.
- Primera prueba con Admin, Producción y responsables. Se pidió construir lo acordado y luego probar, agregando exportación antes del piloto; el orden técnico fino sigue por definir, no es un recorte nuevo del alcance.

## Sistema visual

- Coral fue una elección **reemplazada**. Vigente: azul convencional del PDF `#1B4F89`, fondo claro `#F3F0ED` compartido con el lateral, paneles blancos y texto grafito.
- Oscuro aprobado: fondo/lateral `#191B1F`, panel `#24272D`, texto `#EDF0F3`, azul del botón `#1B4F89`, acento legible sobre oscuro `#A9C9F2`. No confundirlo con petróleo.
- Tareas B con resumen intermedio; detalle prioriza qué hacer, personas y cierre. Inicio de Producción separa publicación, cobertura y preparación. Fuente de Abrir reunión más grande, no botón/tarjeta más grandes.
- Solo en Publicado/Borrador: logo menor y nombre del usuario en vez de avatar. No aplicar a otras pantallas automáticamente.
- Nunito Sans existe autoalojada en el código actual. No se validó una tipografía exacta de las maquetas ni pruebas físicas iPhone/Android. Contraste, foco, temas, tamaños y estados requieren verificación real.

## Pendientes honestos

1. **Diagramas explicativos entregados después del cierre:** [grafo por roles y mapa de ocho paneles](../producto/diagramas/crono-roles-2026-10-28/README.md), con fuente editable y límites. El pedido de generar imágenes quedó cumplido; solo resta cualquier revisión que quiera hacer el propietario. No se buscó en Reddit/GitHub ni se cambiaron funciones por la imagen de referencia.
2. Confirmar si se adopta la ficha inferior de consulta al tocar un bloque publicado; no agregar a esa ficha la operación de vivo que se descartó como confusión.
3. Precisión técnica del ajuste «+3 min»: mantener plan publicado y mostrar desfase, sin falsificar instantes/cronómetro real. Definir extensión prevista/ETA y registro del ajuste antes de implementar.
4. Roles/permisos concretos, tablas/migraciones, contratos de versión, invalidaciones y manejo de concurrencia. Admin global no elimina bloqueos de operador, versiones ni integridad del dominio.
5. Estado de área manual frente a tareas pendientes, invalidación exacta y reintentos: traducir los acuerdos a contratos claros sin inventar nuevas facultades.
6. Contraste, foco, hover/disabled/loading, vacío/error/offline, responsive y dispositivos reales. Tinte claro `#DCE8F5` es aún propuesta técnica; no repetir una ronda estética si no afecta el alcance.
7. Comportamiento al desactivar todos los campos del PDF, formato de fecha/hora de generación y acciones compartir/imprimir según navegador. No prometer revocación de un archivo descargado.
8. Resolver la entrada a una reunión que todavía solo tenga borrador: no simular versión publicada ni mostrarla al anónimo; confirmar la ruta de edición/consulta autorizada al implementar.
9. Pruebas nuevas, migraciones locales y UI funcional **no se hicieron** en esta sesión. Las pruebas citadas por documentos anteriores son históricas.

## Estado de archivos y límites

Se cambiaron documentos y se generaron imágenes/payloads de revisión. No se modificaron `src/`, `supabase/`, tests, dependencias ni configuración de la aplicación. No se hicieron commits, push ni despliegues. `.clauderules` ya aparecía sin seguimiento antes: no se editó ni se debe incorporar por accidente.

Las imágenes/PDFs fuente necesarios para retomar están dentro de docs/design/crono-azul-pdf (retirado del árbol; ver [DECISIONS](../DECISIONS.md#limpieza-del-árbol--03112026)). Las imágenes con coral conservan valor de composición, no de color vigente. El panel localhost de Impeccable es temporal, no un despliegue ni la única copia de las referencias.

## Verificación del cierre documental

- `git diff --check`: sin errores de espacios.
- 46 enlaces locales de los documentos nuevos/principales verificados.
- 10 artefactos del catálogo verificados con SHA-256: 8 referencias visuales y 2 PDFs fuente (25,4 MiB en conjunto).
- 10 JSON del catálogo/paletas/sidecars validados sintácticamente; presencia de A01–A65 comprobada.
- Sin diff en `src/`, `supabase/`, `tests/`, `package.json` ni `package-lock.json`.
- No se ejecutaron lint, typecheck, tests de app o build por esta entrega documental; no se atribuye éxito de esos gates.
- No se generó `.impeccable/design.json` ni se aplicó la paleta al CSS. El catálogo técnico se extraerá del diseño efectivamente implementado.
