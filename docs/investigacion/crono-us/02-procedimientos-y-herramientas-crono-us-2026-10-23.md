# Crono US: procedimientos y herramientas de investigación

- **Actualización:** 23/10/2026, America/Argentina/Buenos_Aires.
- **Versión:** 1.0, etapa 2 de la guía aplicada.
- **Qué se revisó:** contexto e índice de etapa 1, instrucciones/estado/roadmaps, skills disponibles, catálogo de herramientas y dos fuentes metodológicas públicas.
- **Qué se agregó:** dos procedimientos separados, plantillas de salida, registro de herramientas comprobadas y gates de extracción, privacidad y negocio.
- **Qué sigue pendiente:** revisión humana del contexto, competidores, muestra, presupuesto, cuenta/conexión de extracción, datasets y resultados de mercado. No hay estudio competitivo ejecutado.
- **Estado:** PREPARACIÓN DOCUMENTAL REALIZADA. La extracción permanece sin habilitar; no aprueba implementación.
- **Fuente editable:** [02-procedimientos-y-herramientas-crono-us-2026-10-23.md](02-procedimientos-y-herramientas-crono-us-2026-10-23.md).
- **PDF:** [02-procedimientos-y-herramientas-crono-us-2026-10-23.pdf](../../../output/pdf/02-procedimientos-y-herramientas-crono-us-2026-10-23.pdf).

## 1. Resultado y regla de continuación

**No hace falta instalar otra skill para empezar.** Quedaron preparados dos procedimientos locales dentro de este documento: PROC-COMP-01 para competencia/reseñas y PROC-NEG-01 para mercado/negocio. Comparten trazabilidad, pero no objetivos, muestras ni conclusiones.

La próxima etapa puede identificar candidatos y consultar documentación pública sin sesión. No puede ejecutar Actors, recuperar datasets de cuentas ni hacer scraping masivo sin autorización y límites. Que una herramienta aparezca en el catálogo no demuestra conexión, saldo ni costo cero.

La portada de la guía/contexto inicial conserva su fecha y alcance de etapa 1; el índice actualizado registra este avance. No se modifican retrospectivamente esos informes para hacer pasar la preparación actual por una investigación anterior.

## 2. Insumos revalidados y alcance real

- Checkout: se volvió a leer Git local, HEAD d681d26c735ad5daeea41f16f4c6b3ac84648026, mensaje «feat(editor): edit a guest's role as free text». No se consultaron refs remotas.
- Se conservaron los cambios previos en ROADMAP/STATUS y archivos sin seguimiento; no se agregó ni modificó código de aplicación.
- Insumos: AGENTS, STATUS, PRD, DECISIONS, ROADMAP, ROADMAP-V2 y el contexto/índice de investigación. Las discrepancias históricas ya registradas no se convierten aquí en nuevos bugs.
- Verificación externa de esta etapa: búsqueda web y lectura pública de NN/g y documentación Apify. Sirve para verificar el canal de búsqueda y el encuadre metodológico, no funciones o precios de competidores.
- Sin acceso a cuentas, instalaciones, Actors, cuotas, credenciales, APIs de negocio, Supabase o Vercel. No se han consultado reseñas ni datasets privados.

## 3. Registro de skills y cobertura

Este registro describe recursos inspeccionados, no skills nuevas ni workflows ejecutados. Ninguna instrucción de una skill amplía los permisos del encargo.

### SK-01 — Refero Design

- **Ubicación:** plugin Refero 1.0.2, skills/refero-design/SKILL.md; ruta absoluta y hash en el manifiesto de esta etapa.
- **Aporta:** método de referencias para pantallas y secuencias; separar estilos, pantallas y flujos. Útil para etapas 6, 11 y 12 cuando haya evidencia y autorización apropiadas.
- **No aporta por sí sola:** reseñas representativas, entrevistas, precios actuales, mercado local o validación de arquitectura. Una pantalla de referencia no prueba el menú actual del producto.
- **Decisión de procedimiento:** no se ejecutó investigación visual ni se cambió diseño en esta etapa.

### SK-02 — last30days 3.11.0

- **Ubicación:** /Users/damian/.agents/skills/last30days/SKILL.md.
- **Aporta:** búsqueda de conversación pública reciente como complemento futuro.
- **Límite para Crono:** una ventana de 30 días en redes no sustituye una muestra de reseñas de tiendas ni identifica necesariamente usuarios argentinos o voluntarios.
- **Decisión de procedimiento:** no invocar ahora su engine, diagnóstico ni auto-setup. Puede usar servicios opcionales, archivos de configuración o autenticación fuera del alcance actual. Solo se inspeccionó el documento; no se verificaron proveedores ni ejecutaron scripts.

### SK-03 — Data Analytics: Market Sizing

- **Ubicación:** plugin data-analytics 1.0.11, skills/market-sizing/SKILL.md.
- **Aporta:** definir unidad, mercado y geografía, distinguir insumos/supuestos, método y sensibilidad.
- **Límite:** no constituye una fuente de tamaño de mercado; sin datos y objetivo comercial no habilita TAM/SAM/SOM ni métricas SaaS.
- **Uso preparado:** referencia para PROC-NEG-01; no se ha calculado ninguna cifra ni consultado cuentas analíticas.

### SK-04 — Data Analytics: Analyze Data Quality / Gather Business Context

- **Ubicación:** mismo plugin, skills/analyze-data-quality y skills/gather-business-context.
- **Aporta:** procedencia, frescura, granularidad, duplicados, faltantes y reconciliación de fuentes.
- **Límite:** no lanzar descubrimiento de bases, conexiones o métricas privadas por disponibilidad de estas skills.
- **Uso preparado:** controles locales de archivos autorizados y encuadre de preguntas; no se afirma auditoría de datasets realizada.

### SK-05 — Documentación y PDF

- **Ubicación:** cognitive-doc-design y PDF del runtime de Codex, ya usados en etapa 1.
- **Aporta:** lectura progresiva, Markdown fuente, PDF, extracción de texto y renderizado de páginas.
- **Límite:** verificar documentos no verifica la aplicación; los generadores temporales no son nuevas funcionalidades ni skills instaladas.

**Cobertura faltante:** no se identificó en esta selección un procedimiento único que garantice todo el estudio de competencia + reseñas + mercado + IA. Se cubre con los dos procedimientos explícitos siguientes y controles propios; no se declara inexistente una skill no buscada exhaustivamente en todo el equipo.

## 4. Registro de herramientas y pruebas de disponibilidad

| ID | Herramienta | Comprobación realizada | Estado y límite |
|---|---|---|---|
| TOOL-01 | Búsqueda web | Dos consultas metodológicas y apertura de dos fuentes públicas el 23/10 | Canal operativo para esas solicitudes. No prueba acceso a cualquier tienda. |
| TOOL-02 | Refero MCP | Nombres search_screens/search_flows/search_styles y get_screen/get_flow presentes en catálogo | Expuesto; no se llamó al servicio. Autenticación, cuotas y cobertura no comprobadas. |
| TOOL-03 | Apify MCP | Nombres search_actors/fetch_actor_details/call_actor/get_actor_run/get_dataset_items presentes | Expuesto; ningún Actor ni dataset consultado. Conexión y saldo sin verificar. |
| TOOL-04 | Git local del runtime | Lectura de estado/HEAD | Operativo para lectura local; sin fetch/push/commit. |
| TOOL-05 | Python/ReportLab/PyPDF/Poppler | Reutilización del runtime para exportar y verificar esta entrega | Resultado en manifiesto documental; no es prueba de producto. |
| TOOL-06 | Browser/E2E | No se invocó | No hay capturas actuales de la app ni sesión probada. |
| TOOL-07 | Supabase/Vercel/Infisical | No se invocó | Sin verificación remota ni valores de configuración. |

**Precaución de costo:** ejecutar un Actor genera uso de plataforma que puede cobrarse a la cuenta. No asumir que un resultado vacío sea gratis. Antes de cualquier corrida se revisarán Actor, modelo de precio y límites efectivos. Referencia pública: https://docs.apify.com/actors/running/usage-and-resources (consultada el 23/10/2026). No se aplicó ni verificó un tope de gasto en una cuenta.

## 5. PROC-COMP-01 — Competencia y reseñas

**Objetivo:** comprender alternativas para planificar servicios/reuniones, coordinar voluntarios y operar escaletas; reunir señales trazables, sin atribuirlas automáticamente al público de Crono US.

**Entradas mínimas:** contexto, tareas a comparar, geografía/idiomas, candidatos verificados, fuentes permitidas y límites de uso. Si falta presupuesto de extracción, usar solo descubrimiento/lectura pública sin sesión; no presentar eso como dataset extraído.

### Secuencia reproducible

1. Definir preguntas: encontrar mi tarea, entender qué sigue, responder asignación, modificar/publicar sin afectar lo visible y operar con conexión inestable. Son ejes propuestos, no dolores demostrados.
2. Crear candidatos con nombre, proveedor, dominio oficial, plataforma y app ID si corresponde. Clasificar directo, alternativa parcial o referencia operativa con motivo. No seleccionar tres solo por fama.
3. Verificar identidad y alcance en fuentes primarias. Separar marketing declarado, ayuda funcional, pantalla observada y reseña de usuario; ninguno sustituye a los demás.
4. Predefinir fuente, región de tienda, idioma, intervalo temporal, orden de recuperación y máximo. Registrar límites por producto/fuente; una muestra «más recientes» no representa todas las opiniones.
5. Antes de extraer, completar GATE-EXT de la sección 7. Si no se aprueba, continuar solo con el mapa de fuentes públicas y declarar muestra no reunida.
6. Si se autoriza, comprobar esquema de salida con una muestra piloto dentro del mismo tope global. Registrar Actor/versión, run/dataset, parámetros no secretos, recuentos, estados y costo observado. No lanzar reintentos automáticos ante resultado incierto.
7. Validar identidad, fechas, idioma, rating y duplicados. Guardar original autorizado separado del derivado; anonimizar autores y excluir datos no necesarios. No inferir país del autor por idioma o storefront.
8. Contar recuperadas, elegibles, únicas, procesadas y realmente codificadas. Anotar exclusiones y fallos; noResults y fuente fallida son estados diferentes.
9. Codificar reseñas completas elegibles: tarea, contexto, valoración, fricción, severidad narrada y versión cuando exista. Mantener opiniones mixtas y contradicciones; no reemplazar codificación por conteo de palabras.
10. Sintetizar en etapa 4 con enlaces a IDs y límites. Si no hay extracción, no inventar prevalencias, citas ni tablas de ratings. Llevar hipótesis de transferencia a Crono a validación humana.

**Unidad de análisis:** reseña individual dentro de una fuente/plataforma/fecha, no persona única entre plataformas. Duplicados entre fuentes se enlazan, no se suman como usuarios independientes.

**Regla de interpretación:** revisión experta y pruebas con usuarios son métodos distintos. La comparación pública de productos se etiquetará como análisis documental/experto, no test de usabilidad con participantes. Referencia: NN/g, Competitive Usability Evaluations, publicado 05/01/2024 y consultado 23/10/2026: https://www.nngroup.com/articles/competitive-usability-evaluations/.

### Plantilla de salida completa

Guardar 02-fuentes-y-muestra-crono-us-FECHA.md en etapa 3 y 03-research-competencia-crono-us-FECHA.md + PDF en etapa 4. FECHA es la de ejecución real.

1. Encabezado Actualización: qué se revisó/cambió, pendientes, versión y estado.
2. Preguntas y criterios de selección; productos incluidos/excluidos y razón.
3. Identidad: PROD-XXX, proveedor, dominio, plataforma, app ID, región y fuente.
4. Protocolo planificado frente a ejecutado: fechas, orden, límites, herramienta y permisos.
5. Flujo de muestra: recuperadas → elegibles → únicas → codificadas; causas de exclusión y fuentes fallidas.
6. Señales SIG-XXX: afirmación acotada, REV-XXX/SRC-XXX que la respaldan, contradicciones y límite de transferencia.
7. Fortalezas, fricciones y JTBD hipotéticos por tarea, sin causalidad inventada.
8. Pendientes/validaciones y qué no se puede concluir.
9. Apéndices: manifiesto de extracción y referencias a datos autorizados; texto privado no se pega en el informe público.
10. Markdown editable y PDF cuya integridad y páginas se verificaron; no exportar datos crudos por defecto.

**Esquema mínimo de datos, no filas reales:** REV-ID, PROD-ID, SRC-ID, plataforma, storefront, idioma observado, fecha reseña, fecha recuperación, versión declarada, rating/rango, texto permitido, URL/ID de origen, grupo duplicado, motivo exclusión y códigos analíticos. Conservar «desconocido» en vez de inventar campos ausentes.

**Salida aceptable sin dataset:** productos/fuentes identificados + método propuesto + «muestra aún no extraída»; no declarar finalizada la síntesis de necesidades ni validado el producto.

## 6. PROC-NEG-01 — Mercado, negocio y utilidad interna

**Objetivo:** evaluar una decisión económica o de adopción explícita, no inventar un negocio para justificar una función.

**Entradas mínimas:** decisión que se quiere tomar, uso interno/comercialización, unidad, horizonte, región, fuentes y costos disponibles. Por defecto se mantiene uso interno como supuesto de trabajo; no como preferencia nueva confirmada por el propietario.

### Secuencia reproducible

1. Separar dos ramas. **Interna:** utilidad/adopción y costos para Unidos para Servir. **Comercial:** segmento objetivo, acceso al mercado y disposición a pagar, solo si se confirma ese propósito.
2. Definir población y unidad. Para uso interno pueden ser reuniones, tareas y personas autorizadas a participar; para mercado comercial, organizaciones potencialmente compradoras. No mezclar usuarios, descargas, iglesias y pagadores.
3. Reunir datos primarios autorizados o públicos, anotando fecha, geografía, definición, cobertura y período. Si no hay evidencia suficiente, declarar «no estimable» y enumerar insumos faltantes.
4. Comparar alternativas por alcance equivalente. Precios únicamente de fuentes oficiales actuales: moneda, período de cobro, plan, límites, complementos y fecha. No convertir divisas ni impuestos sin fuente/fecha pertinentes; no equiparar gratuito con costo operativo nulo.
5. Para uso interno, proponer medir tiempo por tarea y carga de coordinación con piloto consentido. Contar costos de infraestructura, soporte/capacitación y mantenimiento solo si hay datos. No acceder a facturación o analíticas privadas sin permiso.
6. Para comercialización, construir TAM/SAM/SOM solo con límites y datos pertinentes: organizaciones elegibles × ingreso anual justificable por organización, o método alternativo explícito. No usar gasto religioso general como tamaño del software.
7. Separar evidencia, supuesto, fórmula y sensibilidad. Usar escenarios, no un número central decorativo. No convertir una reseña positiva o una descarga en disposición a pagar.
8. Retención/churn/conversión/LTV/CAC requieren cohorte, ventana y denominador compatibles. Si no hay datos comparables, indicar «sin dato fiable»; no importar un benchmark SaaS genérico.
9. Presentar conclusión condicional y validación que podría cambiarla. Propuestas de monetización o crecimiento no autorizan pagos, campañas ni cambios de alcance.

### Plantilla de salida completa

Guardar 04-mercado-negocio-crono-us-FECHA.md + PDF en etapa 5.

1. Actualización y decisión que se busca informar.
2. Frontera: uso interno o mercado comercial; unidad, geografía y horizonte.
3. Fuentes y vigencia, con huecos y conflictos.
4. Alternativas/precios oficiales comparables; información no comparable explícita.
5. Datos de adopción/costo interno o estimación comercial según rama.
6. Modelo: fórmulas, unidades, insumos EVID/SUP, rango y sensibilidad. Si no es estimable, explicar por qué sin rellenar números.
7. Métricas/benchmarks con definiciones o «no aplica/sin dato fiable».
8. Conclusión condicional, opciones y próximos experimentos autorizables.
9. Límites, decisiones humanas pendientes y vínculo con alcance aprobado.
10. Markdown, PDF verificado y cálculo auditable si se realizó alguno. En esta etapa no hay cálculo realizado.

**Plantilla de insumos:** MET-ID; definición/unidad; valor o desconocido; EVID/SUP; SRC-ID; fecha/geografía; fórmula/destino; límite. Los IDs no son hechos hasta completar las filas con fuentes.

## 7. Gates antes de extracción, cuentas y datos

### GATE-PUB — Lo que puede avanzar ahora

Consulta pública sin login, sin Actor, sin envío de datos personales y sin contratar servicios. Verificar términos y no eludir bloqueos. Si una fuente exige cuenta, detener esa vía y documentarla. No usar una cuenta existente como consentimiento tácito.

### GATE-EXT — Extracción no habilitada

Antes de ejecutar cualquier Actor, recuperar datasets de cuenta o hacer extracción automatizada masiva, registrar aprobación explícita con:

- Productos/apps/fuentes exactos; idiomas, tiendas/regiones y período.
- Orden de recuperación, cantidad piloto y tope total de registros/corridas.
- Tope monetario total, moneda y alcance de reintentos; «sin definir» significa no ejecutar, no gasto ilimitado.
- Actor/proveedor y versión; costos, almacenamiento y controles de parada verificados para esa herramienta. Si no puede imponerse el tope acordado, no iniciar.
- Autenticación manual del propietario cuando haga falta; nunca pedir contraseñas, cookies, OTP o claves por chat.
- Ubicación, acceso y plazo de conservación; destinatario de exportaciones y procedimiento de retirada.
- Qué hacer si se pierde respuesta: consultar solo la corrida conocida antes de relanzar, si ese acceso fue autorizado; sin doble extracción ni gasto silencioso.

**Estado real:** productos, muestra, importe y conservación aún no acordados. No se probó conexión de extracción porque no hace falta para preparar estos procedimientos y exige el gate anterior.

### GATE-PRIV — Datasets no públicos por defecto

La carpeta de documentos puede ir a un repositorio público; por eso **no se crea aquí un depósito de reseñas crudas ni se copian datos del directorio**. La ruta research-data/crono-us/ de la guía es propuesta, no garantía de privacidad. Antes de usarla deben acordarse acceso/conservación y comprobarse exclusión efectiva de Git, exportaciones y publicación. No se cambia .gitignore por esta preparación.

Mientras eso esté pendiente: solo documentos sin datos personales. Para resultados derivados, IDs pseudónimos y citas mínimas con fuente; no publicar perfiles de autores ni texto extenso innecesario. No subir datasets a un servicio nuevo para analizarlos por comodidad.

### GATE-NEG — Rama comercial sin decidir

El supuesto de uso interno permite preparar indicadores de tarea/costo. Una investigación comercial completa exige confirmar objetivo y segmento. Esta decisión no bloquea la búsqueda pública de productos comparables de la etapa 3.

## 8. Control de calidad común

- Cada afirmación relevante llevará tipo EVID-COD (código leído), EVID-TEST (prueba ejecutada), EVID-EXT (fuente pública), EVID-USR (evidencia humana) o HIP (hipótesis), además de fecha/versión/alcance.
- Candidatos, señales y fuentes tendrán IDs estables. Las futuras tarjetas se derivan del inventario, no de una lista de deseos de competidores.
- Separar fallo de fuente, vacío válido y desconocido. Una consulta sin resultados no demuestra que no haya reseñas ni funciones.
- Revisar toda la versión del informe antes de actualizar, no solo portada. Distinguir muestra total, codificación efectiva y límites de extrapolación.
- No convertir conteos cualitativos en prevalencia poblacional ni card sorting simulado en consenso.
- Conservar Markdown fuente y PDF correspondiente; verificar texto y todas las páginas renderizadas, referencias y ausencia de contenido cortado.
- Registrar qué NO se ejecutó: sin tests/build de app ni QA de producción en esta preparación.

## 9. Fuentes de esta etapa

- **E2-SRC-01:** guía y contexto locales de Crono, estado y decisiones. Son autoridad de alcance; no entrevistas o métricas.
- **E2-SRC-02:** skills inspeccionadas en sección 3; rutas y SHA-256 en fuentes-etapa-2-crono-us-2026-10-23.json. No se atribuye investigación ejecutada a una skill por haberla leído.
- **E2-SRC-03:** NN/g, Competitive Usability Evaluations, 05/01/2024; consultada 23/10/2026. Respalda la distinción entre revisión experta y pruebas con usuarios: https://www.nngroup.com/articles/competitive-usability-evaluations/.
- **E2-SRC-04:** Apify, Actor usage and resources, consultada 23/10/2026. Respalda que el uso de Actors puede tener cargos; no acredita precio/cuenta concretos: https://docs.apify.com/actors/running/usage-and-resources.
- **E2-SRC-05:** catálogo de herramientas expuesto en esta sesión y lecturas Git locales. Catálogo no equivale a autenticación.

Las propuestas PROC/GATE son reglas operativas para este estudio, no resultados empíricos de Crono. No se importan datos, cifras o conclusiones de Bartolo.

## 10. Salida de etapa y siguiente trabajo

**Realizado:** registro de skills/herramientas, dos procedimientos con plantillas, búsqueda pública comprobada y gates explícitos. **Pendiente externo:** conexión de extracción, presupuesto/muestra/conservación y objetivo comercial si correspondiera. Por ello se marca «preparación documental realizada», no «extracción lista y autorizada».

La siguiente etapa es identificar comparables y fuentes públicas, dejando cada candidato verificable por producto/proveedor/plataforma. La muestra de reseñas puede quedar expresamente pendiente si no se habilita GATE-EXT. No es necesario instalar skills, entrar en cuentas ni cambiar la aplicación para comenzar ese mapa público.
