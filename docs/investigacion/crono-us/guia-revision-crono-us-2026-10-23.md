# Guía de investigación y arquitectura de información de Crono US

- **Actualización:** 23/10/2026, America/Argentina/Buenos_Aires.
- **Versión:** inicial aplicada a Crono US.
- **Qué se revisó:** metodología adjunta; documentación del repositorio; checkout local y puntos de entrada de código.
- **Qué se agregó, cambió o corrigió:** Adaptación a Crono US, ficha real, fuentes locales, gates y recorrido de 18 etapas. Se inicia solo la etapa 1.
- **Qué sigue pendiente o no se revalidó:** Etapas 2–18, competencia, reseñas, mercado, auditoría visual, suite completa y verificación remota.
- **Estado:** BORRADOR METODOLÓGICO PARA REVISIÓN. No aprueba implementación.
- **Fuente editable:** [guia-revision-crono-us-2026-10-23.md](guia-revision-crono-us-2026-10-23.md).
- **PDF:** [guia-revision-crono-us-2026-10-23.pdf](../../../output/pdf/guia-revision-crono-us-2026-10-23.pdf).

**Resultado de esta entrega:** método adaptado + contexto inicial + índice. No es la revisión integral terminada. El avance y los documentos producidos están en el índice; cada etapa posterior exige revisar los resultados anteriores.

## 1. Para qué sirve y cómo empezar

Esta guía organiza la revisión de Crono US sin depender de la conversación original. Es un procedimiento documental aplicado al proyecto existente, no una skill instalada ni una especificación de implementación.

1. Leer el índice y el contexto inicial de esta carpeta; la ficha está en la sección 4.
2. Revalidar checkout y fuentes antes de cada etapa; usar «desconocido» donde falte evidencia.
3. Ejecutar la siguiente etapa pendiente y guardar su resultado completo.
4. Revisar sus condiciones de salida antes de avanzar.
5. Consolidar decisiones humanas al final; no implementar sin aprobación explícita.

No ejecutar todos los prompts ciegamente en un turno. Las salidas de una etapa son entradas de las siguientes. Corregir inconsistencias antes de seguir.

## 2. Cómo se aplica al proyecto existente

Esta guía deriva del procedimiento suministrado por el propietario, originado en un estudio de otra aplicación. **Ninguna muestra, reseña, persona, cifra ni conclusión de aquel estudio se atribuye a Crono US.** No se presupone que Apify haya extraído datos para Crono ni que exista investigación de usuarios.

Crono US ya tiene PRD, decisiones, auditorías, código, tests, Production documentada y un Roadmap v2. El objetivo no es repetir scaffolding ni inventar otro producto: es reconciliar qué existe, qué está verificado, qué merece conservarse y qué hipótesis de evolución necesitan evidencia.

1. Esta entrega prepara el contexto y registra desconocidos; no encadena las 18 etapas ciegamente.
2. Las etapas 2–6 preparan procedimientos y evidencia externa, con presupuesto de extracción por confirmar.
3. Las etapas 7–8 verifican navegación y capacidades propias antes de las simulaciones.
4. Las etapas 9–12 producen hipótesis y propuestas, no validación con usuarios.
5. Las etapas 13–16 conservan flujos completos y distinguen gaps documentales de fallos de código.
6. Las etapas 17–18 presentan decisiones al propietario; no autorizan cambios de aplicación.

El [contexto inicial](01-contexto-y-alcance-crono-us-2026-10-23.md) contiene la ficha y las primeras discrepancias. La referencia de evolución es `docs/ROADMAP-V2.md`; sus contratos pendientes siguen pendientes. La dirección aprobada no convierte los cues ni las vistas por tarea en prestaciones implementadas.

## 3. Vocabulario y límites

- **Sigla IA:** en «propuestas de IA/UX» significa arquitectura de información; cuando se alude a simulaciones generadas por IA, significa inteligencia artificial.
- **Arquitectura de información:** cómo se organizan contenidos, destinos y relaciones; no es arquitectura de infraestructura.
- **L1:** destinos principales persistentes.
- **L2:** destinos o agrupaciones subordinadas.
- **L3:** contenido, vistas o acciones dentro de L2. Si hay L4, registrarlo sin forzarlo a L3.
- **Task flow / flujo de tarea:** pasos para un objetivo concreto. «Tax flow» fue la forma usada en la conversación para referirse a este trabajo.
- **User flow / flujo de usuario:** entradas, recorridos, decisiones, salidas y retornos posibles.
- **Card sorting:** participantes agrupan tarjetas y proponen o utilizan categorías.
- **Card sorting simulado:** agrupación hipotética por IA o equipo. No es investigación con usuarios ni prueba de una arquitectura.
- **Proto-persona:** hipótesis de usuario; no persona entrevistada ni segmento demostrado.
- **Happy Path:** resultado satisfactorio.
- **Loading:** comportamiento durante la espera o procesamiento.
- **Empty:** ausencia válida de datos o contenido.
- **Error:** operación fallida, permiso insuficiente o resultado incompleto.
- **Implementado:** existe lógica en código.
- **Verificado:** existe evidencia de ejecución específica. Un test unitario no acredita producción completa.

No atribuir porcentajes de consenso a proto-personas. No confundir permiso denegado con vacío, ni un catch técnico con aviso al usuario. No exigir Empty artificial a cada escritura ni Loading visual a un trabajo backend sin interfaz.

## 4. Ficha aplicada a Crono US

### Identificación

- **Producto visible:** Crono US; proyecto/repositorio Crono Unidos / `cronounidos`.
- **Ruta:** `/Users/damian/Documents/ChatGPT/Crono Unidos`.
- **Responsable de decisiones:** propietario, Damián; validadores operativos por designar.
- **Fecha/zona:** 23/10/2026, America/Argentina/Buenos_Aires.
- **Checkout observado:** `codex/one-time-guests`, HEAD `d681d26c735ad5daeea41f16f4c6b3ac84648026`; contiene cambios previos sin commit.
- **Estado:** aplicación con Production documentada; estado remoto no revalidado en esta entrega. Nuevas funciones locales y evolución v2 se distinguen por separado.
- **Plataforma:** web/PWA mobile-first y desktop; Next.js + TypeScript + Supabase + Vercel.
- **Geografía/idioma inicial:** Unidos para Servir, Argentina, español rioplatense. Expansión comercial no confirmada.

### Producto, tareas y restricciones

- **Problema:** coordinar programa, personas, equipos, confirmaciones y ejecución de reuniones sin fuentes de horario contradictorias.
- **Valor:** crear, editar, asignar, confirmar, publicar, operar y recoger feedback sobre un plan compartido bajo permisos.
- **Roles:** administración, planificación, Editor, responsables, integrantes y público. Función de equipo, persona, cuenta y permiso son conceptos distintos.
- **Fortalezas a preservar:** plan único; publicado/borrador separados; entidades normalizadas; RLS; cobertura con críticos; historial; rollback; instantes reales; feedback privado.
- **Negocio:** uso interno confirmado por el alcance; cobro, precio, segmento comercial y expansión, desconocidos. No imponer métricas SaaS sin decisión.
- **Tono:** directo, operativo, accesible, español rioplatense. Evitar prometer «instantáneo», «sincronización estricta», «validado» o «todo publicado» sin evidencia.
- **Ahora autorizado:** leer fuentes no sensibles, investigar y documentar; generar Markdown/PDF locales. No cambiar código, migraciones, datos, permisos, cuentas, infraestructura ni despliegues.
- **Exclusiones:** WhatsApp, ProPresenter, backend nuevo, chat completo, herramientas musicales avanzadas y marca blanca. Teleprompter/capacitación/ajustes automáticos, diferidos en Roadmap v2.
- **Google:** excepción histórica autorizada; implementación y éxito Preview documentados. No activar ni asumir estado Production sin revalidación/autorización.
- **Extracción:** no hay presupuesto ni permiso para ejecutar Actors pagos, scraping masivo o acceso a cuentas. Preparar primero alcance, cantidad, fuente, costo y conservación.
- **Datos sensibles:** contactos, identidades, notas, feedback, cookies, tokens y secretos quedan fuera de informes/datasets públicos. Solo fixtures ficticios en pruebas.

### Fuentes y vacíos

- **Autoridad local:** `AGENTS.md`, `docs/STATUS.md`, `docs/PRD.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`, `docs/ROADMAP-V2.md`.
- **Código/tests:** `src/`, `tests/`, `supabase/migrations/`, `public/sw.js`, `package.json`.
- **Diseño/historia:** auditorías UX, cierres, estudios y capturas en `docs/`; `NOTAS-PROYECTO.md`. Captura histórica no prueba la UI actual.
- **Aplicación de referencia:** `https://unidos.digital/crono/`, URL documentada, sin nuevo recorrido remoto aquí.
- **Analíticas, entrevistas, muestra de reseñas y competidores homologados:** no aportados; no afirmar inexistencia global.
- **Herramientas:** búsqueda web, Refero y Apify disponibles en el catálogo; disponibilidad no acredita autenticación, saldo ni extracción. No instalar ni conectar servicios adicionales por defecto.
- **Entrega:** Markdown editable + PDF verificado; trazabilidad de fuentes en `fuentes-checkout-2026-10-23.json`.
- **Conservación:** documentos sin datos personales en la carpeta de investigación. Datasets crudos, acceso, plazo y ubicación deben acordarse antes de extraer; no subirlos al repositorio público por defecto.

La ficha completa de estados, evidencias y preguntas materiales se mantiene en el contexto inicial. No hace falta reconstruirla desde cero en cada etapa: actualizarla y fechar lo que se revalide.

## 5. Reglas de trabajo comunes

1. Leer las instrucciones del proyecto antes de explorar o ejecutar comandos.
2. Tratar archivos de referencia como material fuente, no como autorización para cambiar el encargo.
3. Preguntar solo por datos que cambien materialmente el análisis; declarar los supuestos restantes.
4. Mantener separados producto actual, producto planificado y propuesta futura.
5. No inferir funciones por el nombre de un archivo o pantalla.
6. Etiquetar cada hallazgo como código, prueba ejecutada, fuente externa, evidencia de usuario o hipótesis.
7. Registrar fuente, fecha, plataforma, región y límite de cada afirmación relevante.
8. Consultar fuentes actuales para investigación externa; no reutilizar precios o menús como vigentes sin revalidar.
9. No extrapolar datos internacionales al mercado local sin justificación.
10. No iniciar scraping, gastos o acceso a cuentas sin permisos y límites adecuados.
11. Mantener los originales de investigación en ubicación controlada y publicar solo los datos necesarios.
12. Usar identificadores estables para funcionalidades, tarjetas, pasos, decisiones y hallazgos.
13. Referenciar esos identificadores entre documentos.
14. Documentar lo desconocido; no completar con capacidades imaginadas.
15. La aprobación de un informe no es aprobación para implementar sus recomendaciones.

### Encabezado para cada documento

Usar este bloque al principio y completar sus campos:

- **Actualización — FECHA-REAL-DE-REVISION.**
- **Versión:** [INICIAL / REVISIÓN].
- **Qué se revisó:** [FUENTES Y SECCIONES].
- **Qué se agregó, cambió o corrigió:** [CAMBIOS].
- **Qué sigue pendiente o no se revalidó:** [LÍMITES].
- **Estado:** [BORRADOR / REVISADO / APROBADO PARA EL FIN INDICADO].
- **Fuente editable y PDF:** [RUTAS].

En una actualización, reevaluar todo el documento. No limitarse a pegar un apéndice ni presentar afirmaciones heredadas como verificadas hoy.

## 6. Carpeta de entregables

Propuesta genérica; adaptar al repositorio sin renombrar archivos existentes a ciegas:

- docs/investigacion/crono-us/ — documentos Markdown e índice.
- research-data/crono-us/ (solo tras acordar privacidad y conservación) — datos y trazabilidad, con acceso apropiado.
- output/pdf/ — entregables finales en PDF.
- tmp/pdfs/ — archivos temporales de render y revisión.

Usar nombres descriptivos con fecha real o una política de versiones explícita. No sobrescribir informes anteriores sin autorización.

## Etapa 1. Comprender el producto

**Aplicación a Crono US:** Usar STATUS como referencia vigente, cotejar PRD/decisiones con cierres posteriores y separar HEAD local de Production. La primera aplicación está guardada en 01-contexto-y-alcance-crono-us-2026-10-23.md.

**Entrada:** ficha, instrucciones, estado, especificaciones y código disponible.

**Trabajo:** resumir qué es el producto, para quién, qué existe, qué falta y qué está fuera de alcance. Si hay solo una idea, no presentar capacidades futuras como implementadas.

**Prompt reutilizable:**

Actuá como analista de producto. Revisá las fuentes de crono-us. Resumí objetivo, usuarios, tareas, plataforma, estado, fortalezas, funcionalidades implementadas, pendientes y Non-Goals. Separá hechos, hipótesis y dudas. No modifiques la aplicación. Indicá las fuentes y su vigencia. Preguntá únicamente por información que cambie materialmente el análisis.

**Salida:** 01-contexto-y-alcance-crono-us-FECHA-DE-EJECUCION.md y su PDF.

**Control:** todas las capacidades tienen estado; las restricciones están explícitas.

## Etapa 2. Preparar skills, plantillas y herramientas

**Aplicación a Crono US:** Reutilizar procedimientos disponibles, sin instalar skills. Para competencia: identidad de producto, reseñas y trazabilidad; para mercado: uso interno frente a comercialización aún no decidida. Refero aporta patrones, no entrevistas ni prueba del menú de un competidor.

**Entrada:** contexto y herramientas permitidas.

**Trabajo:** disponer de dos procedimientos distintos: investigación de reseñas/competencia y análisis de mercado/negocio. Se pueden usar instrucciones existentes sin instalar nada nuevo. Si se piden skills, mantener propósito, activación, método, rigor y plantilla.

**Prompt reutilizable:**

Revisá las skills y plantillas disponibles. Identificá cuáles cubren investigación de competencia/reseñas y mercado/negocio. Si falta alguna, proponé su contenido y estructura, sin instalarla sin autorización. Cada procedimiento debe exigir fuentes, fechas, límites, Actualización, Markdown editable y PDF verificado. No ejecutes investigación comercial como sustituto de investigación de usuarios.

**Salida:** registro de procedimientos y herramientas. Skills/plantillas solo si se autorizan.

**Control:** búsqueda habilitada; conexión de extracción comprobada si hace falta; presupuesto y almacenamiento definidos. El usuario autentica manualmente cuando corresponda; no entrega secretos al asistente.

## Etapa 3. Seleccionar competidores y reunir reseñas

**Aplicación a Crono US:** Construir primero una lista verificable de productos de planificación de servicios, voluntariado y escaletas. Separar competidor directo, alternativa parcial y referencia operativa. No fijar tres productos por fama sin comprobar encaje. Apify queda sin ejecución hasta acordar límites.

**Entrada:** nicho, región, tiendas, competidores y autorización.

**Trabajo:** elegir comparables directos e indirectos; identificar producto, desarrollador y app ID para evitar homónimos. Buscar reseñas en App Store, Google Play y otras fuentes pertinentes. No es obligatorio usar ambas tiendas si el producto no está allí.

**Prompt reutilizable:**

Investigá competidores de crono-us para planificación, responsables, operadores y voluntarios de iglesia en Argentina como contexto principal, señalando evidencia de otros mercados. Identificá nombre, desarrollador, ID y URL de cada producto. Reuní reseñas públicas dentro del alcance autorizado. Registrá fuente, idioma, región, periodo, método, orden de extracción, límites y cantidad recuperada. Si una fuente falla, declaralo y no atribuyas reseñas inexistentes. No presentes búsqueda exploratoria como cobertura exhaustiva.

**Si se usa Apify u otro extractor:** registrar herramienta/Actor y versión cuando esté disponible, parámetros no secretos, fecha, run, dataset, cantidad, errores y costo observado si corresponde. Comprobar qué campos devuelve antes de sintetizar.

**Salida:** 02-fuentes-y-muestra-crono-us-FECHA-DE-EJECUCION.md; datasets permitidos y manifiesto.

**Control:** verificar idioma, fechas, IDs, duplicados y cobertura real. Un resultado noResults no prueba ausencia de reseñas. Respetar términos, permisos, límites y privacidad.

## Etapa 4. Sintetizar competencia y necesidades

**Aplicación a Crono US:** Contrastar necesidades de quien planifica, quien opera y quien recibe una asignación. No atribuir a voluntarios argentinos dolores de una muestra extranjera sin señalar la transferencia como hipótesis.

**Entrada:** muestra verificada y fuentes de producto.

**Trabajo:** identificar señales favorables, fricciones, ejemplos, JTBD hipotéticos y dudas. Distinguir lectura cualitativa de búsqueda automática de palabras.

**Prompt reutilizable:**

Analizá la muestra disponible sin exagerar su representatividad. Separá lo que valoran, problemas de acceso/registro/consulta/colaboración, ejemplos trazables y JTBD como hipótesis. Indicá cuántas filas fueron recuperadas, procesadas y realmente codificadas. No conviertas conteos de términos en prevalencia ni atribuyas causalidad o impacto en retención sin evidencia.

**Salida:** 03-research-competencia-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** cada señal enlaza a evidencia; la nota metodológica informa fuentes fallidas, idiomas y sesgos. No confundir rating de una muestra con calificación total de tienda.

## Etapa 5. Analizar mercado y negocio

**Aplicación a Crono US:** Separar utilidad para Unidos para Servir de oportunidad comercial externa. Si sigue siendo herramienta interna, evaluar adopción, costo operativo y ahorro de coordinación; TAM, churn y LTV/CAC pueden no aplicar. No inventar monetización para llenar una plantilla.

**Entrada:** contexto, región, modelo de negocio y precios oficiales.

**Trabajo:** tamaño/madurez cuando sea estimable, modelos de monetización, precios por mercado y benchmarks comparables.

**Prompt reutilizable:**

Aplicá análisis de mercado y negocio a crono-us. Separá mercado total, segmento servible y objetivo alcanzable; calculalos solo con datos y método explícitos. No uses el gasto de una categoría adyacente como TAM del software. Compará precios oficiales con moneda, región, periodo y fecha. Para conversión, churn, retención y LTV/CAC explicá población y definición; si no hay referencia comparable, indicá sin dato fiable. Cerrá con conclusión condicional y lo que falta validar, respetando los Non-Goals.

**Salida:** 04-mercado-negocio-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** no inventar números; no mezclar usuarios, hogares, descargas y pagadores. Las propuestas de cobro no autorizan implementar pagos.

## Etapa 6. Analizar navegación de tres competidores

**Aplicación a Crono US:** Elegir tres productos después de identificarlos en etapa 3. Registrar versión/plataforma/permisos; un menú de administración no representa el recorrido de un voluntario. Tecnoiglesia es una referencia histórica del proyecto, no competencia vigente verificada.

**Entrada:** tres productos identificados y evidencia de navegación.

**Trabajo:** obtener jerarquías, prioridades y contrastes; no convertir una lista de funciones en menú confirmado.

**Prompt reutilizable:**

Actuá como experto en arquitectura de información. Para [COMPETIDOR A], [B] y [C], describí L1/L2/L3 y cualquier nivel adicional. Indicá qué está observado y qué inferido. Explicá prioridades L1 con inferencias explícitas sobre negocio; identificá patrones compartidos, apuestas distintivas, usuarios priorizados y huecos visibles. Solo analizá; no propongas mejoras todavía.

**Salida:** 05-navegacion-competitiva-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** fechar capturas/ayuda y plataforma. Tres productos no prueban un estándar universal. Ausencia pública no implica ausencia funcional. Evitar citar un rediseño de portfolio como interfaz vigente.

## Etapa 7. Verificar la arquitectura propia actual

**Aplicación a Crono US:** Partir de src/components/shell.tsx, src/app/mas/page.tsx, rutas internas y guards. Comparar desktop y mobile: Más es un acceso agrupador; editar, publicar, consulta y en vivo no son por sí mismos cuatro módulos L1. El mapa final aún no está realizado.

**Entrada:** rutas, layouts, enlaces, permisos, textos, aplicación accesible si corresponde.

**Trabajo:** documentar el estado actual, separado de la propuesta. Clasificar destinos, agrupaciones, acciones, estados y accesos transversales.

**Prompt reutilizable:**

Revisá la navegación actual de crono-us en código y, si hay acceso autorizado, en ejecución. Listá L1/L2/L3, L4 si existe, entradas alternativas, contexto seleccionado, roles y destinos sin pestaña propia. No deduzcas profundidad por URL. Compará con el marco competitivo sin cambiar la app. Marcá el nivel de evidencia de cada afirmación.

**Salida:** 06-arquitectura-actual-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** no llamar sección principal a un estado o botón. Un mismo destino con dos entradas no es necesariamente duplicación de módulo.

## Etapa 8. Inventariar funcionalidades y preparar tarjetas

**Aplicación a Crono US:** Incluir capacidades actuales de editor, directorio, cobertura, avisos, disponibilidad, canciones, vivo y feedback solo con evidencia. Tiempo libre e invitados tienen código local; su despliegue es otra dimensión. Vistas por tarea, dependencias y cues v2 deben quedar en inventario futuro separado.

**Entrada:** alcance y código verificados.

**Trabajo:** separar inventario funcional de tarjetas. Registrar la cantidad real; no completar un número solicitado con funciones inventadas.

**Prompt reutilizable:**

Creá un inventario de capacidades de crono-us con IDs estables, descripción, rol, estado de implementación y fuente. Si pido entre 30 y 50 y no existen tantas, informá el número real. Separá funciones actuales de futuras. Después derivá tarjetas de card sorting comprensibles y con granularidad comparable; conservá una relación explícita tarjeta-funcionalidad. No confundas una función con una pantalla.

**Salidas:** 07-funcionalidades-crono-us-FECHA-DE-EJECUCION.md; 08-tarjetas-card-sorting-crono-us-FECHA-DE-EJECUCION.md; PDFs.

**Control:** por ejemplo F-001 para función y C-001 para tarjeta. No usar categorías actuales como respuesta obligatoria en un ejercicio abierto. Si una tarjeta combina acciones, dejarlo explícito.

## Etapa 9. Crear tres proto-personas con tensiones

**Aplicación a Crono US:** Explorar A planificación/coordinación, B operación técnica y C integrante con uso móvil ocasional como perfiles hipotéticos iniciales. Revisar esos recortes con señales reales; una persona puede cumplir varios. No usar datos personales del directorio para fabricarlos.

**Entrada:** señales de reseñas, entrevistas si existen y contexto propio.

**Trabajo:** definir tres prioridades contrastantes, no tres caricaturas opuestas ni segmentos validados.

**Prompt reutilizable:**

Creá proto-personas A, B y C con descripción, tareas, dolores, nivel técnico y prioridades en tensión. Fundamentá cada dolor en evidencia o marcá inferencia. Indicá confianza por perfil; no inventes entrevistas ni citas. No fuerces una oposición donde las reseñas no la sostengan. Decí qué se necesita validar.

**Salida:** 09-protopersonas-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** una misma persona real puede compartir necesidades de varios perfiles. Evitar demografía decorativa sin efecto sobre las tareas.

## Etapa 10. Simular card sorting y comparar

**Aplicación a Crono US:** Clasificar todas las tarjetas reales con pertenencia única por defecto; registrar ambigüedades. Elegir cinco prioridades por perfil en ejercicio aparte. Ninguna coincidencia simulada aprueba mover un módulo.

**Entrada:** tarjetas con IDs y proto-personas.

**Trabajo:** simular una clasificación por perfil; seleccionar prioridades por separado, porque elegir menú no es el mismo ejercicio que agrupar tarjetas.

**Prompt reutilizable:**

Simulá un card sorting abierto por cada proto-persona usando las tarjetas del archivo, sin añadir funciones. Devolvé categorías en su lenguaje, tarjetas por grupo y dudas de clasificación. Después, como ejercicio separado, elegí cinco funciones prioritarias para cada perfil con motivo. Compará conflictos sin proponer soluciones. Identificá esta salida como simulación, no investigación real.

**Salida:** 10-card-sorting-simulado-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** comprobar cobertura de todos los IDs, duplicados, omisiones y regla de clasificación. Si se permite pertenencia múltiple, declararlo antes. No producir porcentajes de consenso ni matrices poblacionales con tres perfiles inventados.

## Etapa 11. Proponer mejoras de arquitectura justificadas

**Aplicación a Crono US:** Contrastar las propuestas contra Roadmap v2: un plan y distintas mesas, prioridad contextual y carga simple. Evaluar si mejora encontrar la tarea sin duplicar horarios ni ampliar permisos. No tratar la dirección ya aprobada como evidencia de validación con usuarios.

**Entrada:** arquitectura actual, competencia, señales y conflictos simulados.

**Trabajo:** proponer cambios concretos ligados a fortalezas; separar correcciones, reorganizaciones y funciones nuevas.

**Prompt reutilizable:**

Proponé cambios concretos en L1/L2/L3 de crono-us. Para cada uno indicá actual → propuesto, necesidad, patrón competitivo que inspira, fortaleza propia que refuerza, permisos afectados, límites y evidencia. No copies funciones por imitarlas. No trates card sorting simulado como validación. No implementes nada.

**Salida:** 11-propuestas-arquitectura-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** conservar documento actual separado. No convertir todas las funciones en L1 ni ampliar permisos al agregar accesos.

## Etapa 12. Explorar etiquetas y filtrar afinidad

**Aplicación a Crono US:** Mantener Crono US como marca. Contrastar Cronograma, Confirmaciones, Mi feedback, Personas y equipos y términos de tareas sin cambiar la app. Persona, invitado temporal y visitante público requieren desambiguación; preparar pruebas de comprensión.

**Entrada:** arquitectura elegida como base, tono y términos que evitar.

**Trabajo:** producir cinco alternativas por destino y un filtro editorial posterior. El filtro no equivale a votos.

**Prompt de exploración:**

Usá las etiquetas de [ARCHIVO BASE]. Por cada destino, proponé cinco alternativas para español rioplatense directo y operativo y coordinación de reuniones y voluntarios de iglesia, evitando jerga técnica innecesaria y promesas no verificadas. Indicá emoción buscada y afinidad hipotética con A/B/C. No renombres de forma ambigua acciones destructivas, permisos ni conceptos clínicos. Separá etiquetas de menú de acciones y estados.

**Prompt de filtro:**

Elegí una alternativa por destino con mayor coincidencia esperada entre perfiles. Explicá el motivo y dónde hay menor certeza. No inventes unanimidad o porcentajes. Distinguí comprender una etiqueta de necesitar su función. Revisá consistencia entre etiquetas y límites de longitud antes de recomendar implementación.

**Salida:** 12-etiquetas-alternativas-y-filtro-crono-us-FECHA-DE-EJECUCION.md y PDF; conservar las dos etapas.

**Control:** el número total de alternativas coincide con cinco por etiqueta. Evitar títulos cálidos que oculten eliminación o acceso a datos. Registrar pendientes de test de comprensión.

## Etapa 13. Escribir task flows y user flow completos

**Aplicación a Crono US:** Cubrir acceso pendiente/aprobado, crear/duplicar/editar/publicar, asignar/confirmar/reemplazar, consultar, operar/cerrar y feedback +10 min. Incluir tiempo libre/invitados según versión estudiada. Describir flujos v2 únicamente como propuesta separada.

**Entrada:** funcionalidades actuales, roles, arquitectura y código. No usar la propuesta futura como si ya existiera.

**Trabajo:** primero tareas individuales; luego recorridos generales con ramas y referencias. Un catálogo de ramas no es una única secuencia obligatoria.

**Prompt para task flows:**

Actuá como Systems Architect. Para cada tarea principal de crono-us, listá precondiciones, disparador, pasos USUARIO/SISTEMA, resultado y salidas alternativas. Numerá sin omitir pasos relevantes. Incluí permisos, validaciones, guardados, archivos, cancelaciones y compensaciones solo si existen. Sin decoración, detalles visuales ni funciones inventadas. Cerrá cada flujo con dudas entre corchetes.

**Prompt para user flow:**

Consolidá los task flows en un user flow de toda la aplicación: entradas, autenticación, selección de contexto, ramas por objetivo y rol, operaciones automáticas, retornos y cierre. Separá USUARIO de SISTEMA. Usá IDs estables y referencias a tareas. No fuerces todas las tareas en una secuencia que todos deban completar. No incluyas sugerencias de UI. Terminá con ambigüedades entre corchetes.

**Salidas:** 13-task-flows-crono-us-FECHA-DE-EJECUCION.md; 14-user-flow-crono-us-FECHA-DE-EJECUCION.md; PDFs.

**Control:** guardar las listas completas en archivos, no solo en el chat. Registrar precondiciones, actor y postcondiciones. No afirmar edición por el nombre de una ruta llamada editar. No repetir una funcionalidad no conectada al usuario como recorrido confirmado.

## Etapa 14. Identificar todos los puntos de decisión

**Aplicación a Crono US:** Extraer decisiones desde los pasos: autorización, revisión elegida, conflicto, respuesta incierta, duplicación, cierre irreversible y despacho. Diferenciar validación de campos de permiso real y las transiciones de la responsabilidad humana.

**Entrada:** flujos completos y numerados.

**Trabajo:** extraer decisiones implícitas; diferenciar elecciones del usuario y condiciones del sistema.

**Prompt reutilizable:**

Detectá las decisiones presentes en [FLUJOS]. Para cada D-XXX indicá paso de origen, qué se decide, quién decide, opciones y consecuencia de cada opción. No agregues capacidades ni completes políticas no definidas. Una validación compuesta debe declarar condiciones y resultados. Marcá incertidumbres sin convertirlas en decisiones resueltas.

**Salida:** 15-decisiones-y-ramas-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** cada decisión enlaza a un paso; cada opción tiene destino o resultado. Ejecución automática no equivale a nueva decisión. No omitir cancelaciones que sí existen.

## Etapa 15. Auditar cuatro estados en los documentos

**Aplicación a Crono US:** Auditar contratos escritos con IDs: denegación no es vacío; guardando no prueba commit; enviar no significa recibir. Loading backend y Empty de una escritura pueden no aplicar.

**Entrada:** pasos y decisiones.

**Trabajo:** detectar cobertura documental, no ausencia de implementación.

**Prompt reutilizable:**

Actuá como Lead Developer. Revisá Happy Path, Loading, Empty y Error por operación crítica de los flujos y sus decisiones. Referenciá los IDs cubiertos. Marcá definido, parcial, no especificado o no aplica. No propongas soluciones. Decí expresamente que esta revisión analiza documentos y no demuestra que falte código.

**Salida:** 16-estados-documentados-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** cada paso/decisión queda cubierto o justificado como no aplicable. Procesar no equivale a Loading diseñado. No mezclar vacío, acceso denegado, consulta fallida y datos todavía no cargados.

## Etapa 16. Contrastar los gaps con código y pruebas

**Aplicación a Crono US:** Revisar consumidores, DTO, RPC, RLS y tests. Usar entornos efímeros/ficticios, nunca los datos ENP/NP ni reuniones reales como fixtures. Si un arnés requiere credenciales o carga .env, detenerlo y preparar un procedimiento seguro antes de ejecutarlo. La entrega inicial no ejecuta esta auditoría.

**Entrada:** checklist documental, rutas, hooks/servicios, backend, esquema y tests.

**Trabajo:** confirmar o corregir cada supuesto. Esta etapa evita convertir omisiones del relato en bugs falsos.

**Prompt reutilizable:**

Contrastá cada gap documental con el código real de crono-us. Indicá implementado, parcial, no encontrado, no aplica o no verificado, con archivo/función/línea cuando sea posible. Revisá consumidores de hooks, no solo funciones aisladas. Separá error capturado de aviso al usuario, bloqueo de repetición de idempotencia y validación cliente de autorización backend. No modifiques la app. Ejecutá únicamente pruebas locales autorizadas y seguras; no leas secretos ni operes producción.

**Puntos de revisión:**

1. Sesión, permisos y rol desconocido.
2. Lecturas con carga, vacío, error y datos previos.
3. Guardado, repetición y respuesta perdida.
4. Paginación y contexto seleccionado.
5. Archivos: reserva, transferencia, finalización, vínculo y limpieza.
6. Operaciones de varios pasos y compensación fallida.
7. Datos originales preservados al editar.
8. Acciones realmente conectadas a la interfaz.
9. Offline, caché, borradores y cambio de cuenta.
10. Trabajos programados, notificaciones y deduplicación.
11. Archivo, eliminación, contenido compartido y consecuencias por rol.
12. Cobertura efectiva de tests, límites y pruebas reales pendientes.

**Salida:** 17-auditoria-estados-codigo-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** citar tests ejecutados, fecha, entorno y resultado. Los tests escritos o resultados históricos no son una ejecución nueva. Si no hay código, marcar esta etapa no verificable; no fabricar evidencia.

## Etapa 17. Consolidar cambios y capacidades para decidir

**Aplicación a Crono US:** Separar conservar base actual, corregir fallos probados, aclarar deuda documental, validar hipótesis v2 y postergar especializaciones. No reabrir un hallazgo UX histórico reparado sin reproducirlo en la versión elegida.

**Entrada:** todos los documentos y correcciones del contraste.

**Trabajo:** crear un índice de decisiones, no un backlog aprobado automáticamente.

**Prompt reutilizable:**

Consolidá toda la investigación de crono-us en un documento para decidir. Separá capacidades implementadas que conservar, fallos de código a corregir, hipótesis de IA/UX, decisiones de alcance pendientes, validaciones necesarias y cambios que no conviene hacer ahora. Por ítem indicá ID, estado, evidencia, justificación, límite y prioridad cualitativa propuesta. Diferenciá implementado, test ejecutado y validado en producción. No toques la aplicación.

**Salida:** 18-decision-cambios-y-capacidades-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** cada propuesta deriva de evidencia o está marcada hipótesis. No convertir la muestra de reseñas en PMF ni definir monetización sin datos. Los flujos completos, decisiones y checklist deben conservarse como anexos o archivos enlazados, no desaparecer en la síntesis.

## Etapa 18. Entregar el paquete y registrar aprobación

**Aplicación a Crono US:** Mantener decisiones de esta revisión en su registro, pendientes por defecto; no sobrescribir DECISIONS con propuestas. Registrar aceptación humana y autorización de implementación aparte. Preview, esquema compartido y Production conservan sus gates independientes.

**Entrada:** documentos revisados y decisión del responsable.

**Trabajo:** preparar índice, Markdown editable, PDF verificado y una planilla de decisiones en formato simple. La aprobación de cambios es un paso humano separado.

**Prompt reutilizable:**

Revisá que el paquete esté completo y que cada PDF corresponda al Markdown vigente. Creá un índice con rutas y estado. Incluí una tabla por ID con las opciones pendiente, aprobar, validar, postergar o descartar; dejá pendiente salvo decisión explícita. No marques aprobado por haber generado el documento y no ejecutes tareas de implementación.

**Salidas:** 00-indice-crono-us-FECHA-DE-EJECUCION.md y PDF; 19-registro-de-decisiones-crono-us-FECHA-DE-EJECUCION.md y PDF.

**Control:** links accesibles, sin secretos, archivos descargables y registro de qué falta. Si se aprueba implementación más adelante, crear su plan/test/aceptación según las reglas del proyecto, fuera de esta guía de investigación.

## 7. Plantillas mínimas para mantener trazabilidad

### Registro de fuentes

| ID | Fuente | Qué respalda | Fecha / plataforma / región | Limitación |
|---|---|---|---|---|
| SRC-001 | [URL O ARCHIVO] | [AFIRMACIÓN] | [DATOS] | [LÍMITE] |

### Hallazgo y propuesta

| ID | Hallazgo | Evidencia | Estado actual | Cambio candidato | Decisión |
|---|---|---|---|---|---|
| HAL-001 | [HALLAZGO] | [SRC / CÓDIGO / TEST] | [ESTADO] | [PROPUESTA O NINGUNA] | Pendiente |

### Paso y decisión

| Paso | Actor | Acción o respuesta | Decisión asociada | Resultado o siguiente paso |
|---|---|---|---|---|
| FL-001 | [USUARIO / SISTEMA] | [PASO] | [D-XXX / NO APLICA] | [DESTINO] |

### Estados por operación

| Operación y pasos | Happy | Loading | Empty | Error | Evidencia y límite |
|---|---|---|---|---|---|
| [OPERACIÓN / IDS] | [ESTADO] | [ESTADO] | [ESTADO] | [ESTADO] | [FUENTE] |

Para documento usar definido/parcial/no especificado/no aplica; para código usar implementado/parcial/no encontrado/no aplica/no verificado. No mezclar las dos escalas.

### Registro humano de decisiones

| ID | Propuesta | Decisión | Responsable | Fecha | Alcance aprobado |
|---|---|---|---|---|---|
| [ID] | [TEXTO] | Pendiente | [PERSONA] | [FECHA / PENDIENTE] | [NINGUNO HASTA APROBAR] |

## 8. Revisión y exportación de documentos

1. Escribir el Markdown fuente antes de exportar.
2. Actualizar todo el contenido afectado, no solo el bloque superior.
3. Verificar conteos, IDs, referencias y ausencia de contradicciones.
4. Aplicar el formato documental del proyecto.
5. Generar el PDF con nombre y versión correspondientes.
6. Comprobar que el PDF abra y que su texto contenga todas las secciones e IDs esperados.
7. Renderizar todas las páginas e inspeccionar tablas, caracteres, enlaces, saltos y contenido cortado.
8. Corregir y volver a renderizar cuando haga falta.
9. Evitar páginas finales casi vacías, encabezados huérfanos o tablas ilegibles.
10. Confirmar que el PDF y el Markdown contienen las mismas decisiones y limitaciones.
11. Entregar vínculos reales a ambos archivos.
12. Si falla la exportación o inspección, comunicar el bloqueo; no fingir que el PDF está entregado.

Las instrucciones específicas de la herramienta de documentos tienen prioridad sobre comandos ilustrativos. No reutilizar una exportación con título o pie de página de otro proyecto.

## 9. Errores del proceso que no hay que repetir

1. Decir búsqueda exhaustiva cuando solo hubo exploración o un scrape limitado.
2. Presentar reseñas de una tienda cuya extracción falló.
3. Comparar ratings de muestras con periodos diferentes como ranking de producto.
4. Inferir una navegación actual desde capturas antiguas sin advertirlo.
5. Llamar validadas a tres proto-personas generadas por IA.
6. Forzar 50 tarjetas cuando el inventario real contiene otra cantidad.
7. Confundir agrupación de tarjetas con diseño final del menú.
8. Presentar todos los módulos como pasos obligatorios de una sesión.
9. Confundir un archivo llamado editar con una función de edición existente.
10. Decir falta sin aclarar si falta en el documento o en el código.
11. Decir funciona porque existe un catch o porque pasan tests no relacionados.
12. Suponer que archivo, memorial, suspensión o eliminación tienen las mismas consecuencias.
13. Considerar toda la información offline accesible o limpia sin comprobar caché y usuario.
14. Entregar un consolidado y sugerir que contiene íntegramente los flujos si solo los referencia.
15. Actualizar únicamente la portada o inventar una fecha de revisión.
16. Aprobar implementación por el solo hecho de que el dueño pidió un documento.

## 10. Prompt de continuación para Crono US

Continuá la revisión documental de Crono US desde docs/investigacion/crono-us/00-indice-crono-us-2026-10-23.md. Leé AGENTS, STATUS, PRD, DECISIONS y los roadmaps; preservá los cambios previos. Usá la ficha y el contexto ya elaborados. Ejecutá la siguiente etapa pendiente de esta guía y revisá sus entradas antes de avanzar. No inventes investigación, funciones, reseñas ni pruebas. Conservá Markdown y PDF completos y verificados. Señalá evidencia local, histórica, externa e hipótesis. Antes de scraping, costo o acceso a cuentas, acordá autorización y límites. No cambies la app, SQL, datos, permisos ni despliegues; no leas secretos. Actualizá el índice y STATUS con el avance real, no con trabajo planeado.

## 11. Checklist final de completitud

- [ ] La ficha de Crono US está completa o identifica desconocidos.
- [ ] Se respetaron Non-Goals, permisos y presupuesto.
- [ ] Competidores y tiendas están identificados sin homónimos.
- [ ] Muestra y métodos de reseñas están documentados.
- [ ] Mercado y reseñas son análisis separados.
- [ ] Arquitectura actual y propuesta son documentos distintos.
- [ ] Funciones y tarjetas tienen IDs y granularidad explícita.
- [ ] Proto-personas y card sorting están etiquetados como hipótesis.
- [ ] Cada agrupación cubre las tarjetas previstas con su regla de duplicación.
- [ ] Alternativas de etiquetas y filtro se conservan completos.
- [ ] Task flows, user flow, decisiones y checklist existen íntegros fuera del chat.
- [ ] Todos los pasos y decisiones tienen cobertura trazable en la auditoría.
- [ ] El contraste contra código corrigió falsos faltantes.
- [ ] Se informan tests ejecutados y validaciones pendientes.
- [ ] Cada cambio del consolidado tiene base, límite y estado de decisión.
- [ ] Los PDFs se abren, se renderizaron y se inspeccionaron.
- [ ] El índice permite encontrar todas las fuentes y entregables.
- [ ] Ningún cambio de aplicación se hizo sin aprobación.

## 12. Procedencia y control de versión

Fuente metodológica: texto adjunto por el propietario, «Guía replicable de investigación y arquitectura de una aplicación», creado el 22/10/2026 para repetir un proceso originado en Bartolo. Adaptación a Crono US realizada el 23/10/2026. Se conservaron las 18 etapas y sus controles, no los resultados del otro producto.

Las rutas del estudio de Bartolo no se presuponen disponibles en Crono; no se usan como evidencia de esta aplicación. El hash y la ruta del adjunto, junto con el inventario del corpus documental de partida, figuran en fuentes-checkout-2026-10-23.json. Este manifiesto refleja el inicio de la revisión: cambios posteriores de STATUS pueden modificar su hash sin invalidar la procedencia histórica.

FECHA-DE-EJECUCION es una convención de nombre para entregas futuras, no un resultado ya creado. El índice enumera los únicos documentos producidos; el resto son salidas planificadas.
