# Reportar un problema o sugerir una mejora

Propuesta registrada el 14/12/2026. La implementación queda pendiente de decidir su alcance.

## Antecedentes

- `node scripts/mapa/check.mjs` encontró «Enviar una observación» sobre una reunión o un bloque (`docs/referencias/mapa-pantallas.md:328`) y el feedback posterior al cierre (`docs/PRD.md:82`), con permisos específicos (`docs/DECISIONS.md:836` y `docs/DECISIONS.md:1009`). El reporte de producto tendría su propio acceso y bandeja.
- «Pedir vínculo» ya abre WhatsApp con un mensaje preparado (`src/components/respuestas/availability-view.tsx:215`, `src/lib/share.ts:18`). La decisión vigente permite compartir manualmente y deja fuera la integración automática (`docs/DECISIONS.md:95`).
- La última revisión con celular dejó hallazgos, pasos y capturas en un informe operativo (`docs/PENDIENTES.md:55`). La búsqueda por términos en documentación y código no encontró una entrada de autoservicio para reportar problemas de la aplicación.

## Envío desde la pantalla

1. En **Más**, la persona abre **Reportar un problema o sugerir una mejora**. Las pantallas de error recuperables ofrecen el mismo acceso cuando el formulario está disponible. El ingreso conserva la pantalla de origen.
2. Elige **Algo no funcionó** o **Tengo una idea** y escribe qué pasó o qué le ayudaría a hacer. Puede adjuntar una captura, revisarla y quitarla antes de enviar. Para un error, la pregunta opcional es «¿Qué esperabas que pasara?».
3. El formulario muestra la pantalla que se incluirá. Guarda el nombre de la pantalla, la versión de Crono US y la hora si están disponibles. Nunca toma una captura por sí solo ni copia URLs completas, parámetros, nombres de reuniones ni contenido de la pantalla.
4. Al enviar, recibe un número y puede abrir **Mis reportes** para ver si falta un dato o leer la respuesta. Un acceso aprobado basta para enviar. Para probar un problema que aparece antes de iniciar sesión se usa el canal de WhatsApp, si está configurado.

## WhatsApp al propietario

- **Escribir por WhatsApp** abre el chat del número de soporte elegido por el propietario. El mensaje preparado pide pantalla, qué pasó y qué esperaba la persona. La persona agrega la captura y toca **Enviar** en WhatsApp. Si ya hizo un reporte, puede compartir su número de referencia.
- Para que un mensaje recibido solo por WhatsApp pase por el mismo filtro, Administración lo carga en la bandeja con su captura si corresponde. Si el número de reporte ya existe, añade el contexto a ese caso. El análisis empieza después de esa carga.
- Para analizar automáticamente lo que entra por WhatsApp sin esa carga, hace falta aprobar una integración de recepción como otra entrega. La opción manual se habilita cuando se indique el número de destino.

## Bandeja y filtro automático

El reporte se guarda primero. El análisis se ejecuta después, con reintentos seguros y tratamiento manual disponible si el análisis falla. La bandeja agrupa posibles duplicados, conserva los contextos de cada persona y muestra cuántas personas lo reportaron. Solo se emite un aviso inmediato a Administración si el caso sugiere un bloqueo de En vivo, pérdida de cambios o exposición de datos. El resto queda para revisar en la bandeja.

| Resultado sugerido | Evidencia y paso siguiente |
| --- | --- |
| Posible error | Resumir qué pasó, qué se esperaba y qué recorrido conviene probar con el mismo rol y versión. Indicar cuántas personas están afectadas y si tienen otra forma de completar el trabajo. |
| Mejora | Describir la dificultad y qué quiere poder hacer la persona. Estimar impacto por separado de la viabilidad. |
| Comportamiento esperado | Citar la regla vigente con archivo y línea y explicar por qué coincide con el caso. Si genera confusión, sugerir una aclaración de la pantalla. |
| Posible duplicado | Mostrar el caso similar y el motivo de la coincidencia. Administración confirma si corresponde vincularlos. |
| Falta información | Sugerir una pregunta concreta que ayude a reproducir o entender el caso. |

Para contrastar el reporte se usan las decisiones y requisitos vigentes, además de los pendientes conocidos y, cuando sea posible, las pruebas de la versión reportada. El análisis debe distinguir lo que dijo la persona, lo que se pudo comprobar y lo que falta verificar. Puede marcar una decisión como posible explicación si faltan datos de rol o versión. Una regla documentada necesita concordar con el comportamiento reportado para justificar un cierre.

Administración revisa la sugerencia, pide aclaraciones a la persona y registra el motivo al responder, vincular o cerrar. Solo una aprobación humana convierte un caso en trabajo. El análisis puede proponer una prioridad y un paso de verificación. La viabilidad y el costo se confirman con revisión técnica.

**Ejemplo.** «No puedo cambiar el programa que ya publiqué». Si la persona puede editar el borrador y volver a publicar, se le explica el recorrido y queda la opción de mejorar el texto de la pantalla. Si tiene permiso para editar y el borrador arroja un error al guardar, se intenta reproducir como falla. La separación entre borrador y publicado está documentada en [AGENTS.md](../../AGENTS.md).

## Privacidad y primera entrega

- Texto y capturas se mantienen privados por organización. La persona autora ve sus reportes y las respuestas compartidas. Administración autorizada ve la bandeja y las notas internas. Para los registros cargados por WhatsApp se puede responder manualmente en ese canal.
- Capturas en almacenamiento privado, con autorización verificada al abrir. Se propone arrancar con análisis automático del texto y contexto técnico mínimo. Administración revisa la imagen en Crono US. Antes de enviar contenido a un proveedor externo hay que acordar qué campos puede recibir y cómo se eliminan las capturas. Los avisos y las tareas aprobadas llevan un resumen sin datos personales.
- Primera entrega propuesta. Formulario y captura opcional, historial de la persona, bandeja con revisión humana, clasificación automática de texto y carga manual desde WhatsApp. Usar datos ficticios para verificar los permisos entre cuentas y organizaciones, el doble envío, la captura que falla, la caída del análisis, las citas a decisiones vigentes y el recorrido en celular, escritorio y PWA.
