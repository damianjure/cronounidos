# Navegación competitiva: Planning Center, Tecnoiglesia y WorshipTools

**Fecha:** 23/10/2026 · America/Argentina/Buenos_Aires.  
**Estado:** investigación documental pública; mapas parciales, no auditoría interactiva ni revisión visual completa.  
**Alcance:** jerarquías, prioridades de negocio inferidas, patrones compartidos, apuestas distintivas y huecos de visibilidad. Sin propuestas de mejora, rediseño, implementación ni despliegue.

## 0. Lectura ejecutiva y límites

- **C1: Planning Center Services.** Especialización operativa dentro de una suite de gestión de iglesias. Distingue agenda personal, planificación, personas y bibliotecas.
- **C2: Tecnoiglesia One / TI One.** Combina planificación, equipo, música, capacitación y herramientas técnicas. Su menú global autenticado no quedó confirmado en esta corrida; existe evidencia histórica del interior de un servicio.
- **C3: Planning by WorshipTools.** Se interpreta como el producto referido por el propietario como «Tech Worship Tools». No se identificó ese nombre exacto como producto oficial. La equivalencia sigue siendo una interpretación explícita, no una identidad demostrada por el nombre aportado.

**Conclusión principal:** comparten el núcleo servicio → programa → personas → música/recursos, pero difieren en el centro de gravedad: coordinación organizacional, capacitación/producción técnica e integración musical/audiovisual, respectivamente.

Los documentos previos no contenían tres estudios equivalentes ya terminados: el índice vigente aún dejaba las etapas 3 y 6 pendientes. Se reutilizó, a pedido del propietario, la referencia de Tecnoiglesia del 17/10; se completó la comparación con fuentes públicas actuales. Lo histórico no se presenta como revalidación actual.

### Método y evidencia

1. Búsqueda pública por producto, tienda, documentación y Reddit; apertura de webs oficiales, fichas y artículos de ayuda.
2. Diferenciación entre **menú comercial**, **módulos de aplicación**, **pestañas de un servicio**, **acciones** y **funciones anunciadas**.
3. Contraste de afirmaciones negativas: Planning Center ya documenta modo LIVE, Ahora/Sigue, tiempos reales e informes. No se cuentan como huecos generales.
4. Lectura cualitativa de un subconjunto de reseñas visibles y cuatro hilos de Reddit abiertos; sin extracción masiva, codificación estadística, prevalencia ni representatividad argentina.
5. El navegador integrado no inició por error de OpenSSL. El propietario eligió continuar **solo con fuentes web accesibles**, sin Playwright. Las galerías de las seis fichas fueron localizadas, pero **sus píxeles no quedaron inspeccionados visualmente**. Abrir los enlaces de imágenes en el lector web no produjo evidencia visual utilizable. No se interpretan iconos, orden de pestañas, densidad, contraste ni legibilidad desde esos enlaces.

**Etiquetas:** D = documentado actualmente por el proveedor; H = observado en revisión histórica local; I = inferencia; NV = no verificado. D no significa observado ejecutándose en una sesión autenticada.

**Convención de niveles:** L1 = módulo; L2 = objeto/listado o agrupación navegable; L3 = sección interna o siguiente objeto. Cuando hay carpetas/tipos/fechas se explicitan niveles adicionales. No se convierte cada clic, filtro o botón en otro nivel de navegación.

## 1. Identidad y alcance de las tiendas

| ID | Producto comparable | App Store | Google Play | Alcance consultado |
|---|---|---|---|---|
| C1 | Planning Center **Services**, no Church Center ni la app administrativa general | [id327370808](https://apps.apple.com/us/app/planning-center-services/id327370808) · Ministry Centered Technologies | [com.ministrycentered.PlanningCenter](https://play.google.com/store/apps/details?id=com.ministrycentered.PlanningCenter) · Planning Center | Inglés, ficha Apple EE. UU. y ficha Play pública. |
| C2 | Tecnoiglesia One, nombre en tiendas **TI One** | [id1145127113](https://apps.apple.com/mx/app/ti-one/id1145127113) · Media Web Place | [com.tinetwork.tecnoiglesia](https://play.google.com/store/apps/details?id=com.tinetwork.tecnoiglesia) · Thesi.io | Apple México y Play; enlaces de ambas tiendas corroborados desde la web oficial. |
| C3 | **Planning by WorshipTools**, no Presenter ni Charts | [id1586693784](https://apps.apple.com/us/app/planning-by-worshiptools/id1586693784) · BLUE CIRCLE LAB LLC | [com.worshipextreme.planning](https://play.google.com/store/apps/details?id=com.worshipextreme.planning) · WorshipTools | Inglés, Apple EE. UU. y Play. |

La ficha Play puede variar por región y momento; no se comparan ratings, descargas o número total de reseñas como medida de UX. Descarga gratuita tampoco equivale a servicio completo gratuito.

**Advertencia importante en C2:** la ficha Apple conserva una reseña de 2016, mientras su historial anuncia el rediseño hacia TI One. Esa reseña no evalúa la navegación actual. El nombre de desarrollador distinto entre tiendas no se trató como homónimo porque la propia web oficial enlaza esas fichas.

## 2. Jerarquía y prioridades de C1 — Planning Center Services

### 2.1 Web comercial frente a producto

La web comercial agrupa su oferta en personas/comunicación, eventos, worship/equipos, app/web de iglesia y donaciones, además de herramientas del sistema y ayuda. Son categorías para descubrir/comprar una suite, **no** el L1 de Services. El acceso a productos como Giving o Check-Ins no debe aparecer en el mapa de Services por el solo hecho de estar en el mismo sitio. [Oferta oficial](https://www.planningcenter.com/services).

### 2.2 Mapa de aplicación documentado

| L1 | L2 | L3 y profundidad adicional | Evidencia |
|---|---|---|---|
| My Schedule / Schedule | Solicitudes pendientes, planes confirmados, indisponibilidades y signups cuando están habilitados | Plan seleccionado; su detalle se abre desde aquí. Household puede incorporar agendas familiares. Son secciones/estados, no cuatro módulos L1. | D, [agenda personal](https://help.planningcenter.com/en/142874-manage-your-schedule.html). |
| Plans | Carpetas opcionales y tipos de servicio | Plan por fecha. Con carpetas, el tipo y la fecha ocupan niveles sucesivos adicionales. Dentro del plan: Order, Teams y Rehearse en web; móvil documenta Order, Teams, Times, Notes y Files. | D, [plan individual](https://help.planningcenter.com/en/139396-individual-plan-page-overview.html). |
| Songs | Biblioteca → canción | Arreglos y tonalidades; los archivos asociados están aún más adentro. | D, [biblioteca musical](https://help.planningcenter.com/en/139427-songs-page-overview.html). |
| Media | Biblioteca → elemento multimedia | Archivos/detalle según acceso; no se reconstruyó visualmente todo ese detalle. | D para módulo y acceso; NV para árbol completo, [permisos](https://help.planningcenter.com/en/136863-permissions-in-services.html). |
| People | Personas y Teams | Persona: detalle, etiquetas y equipos; equipo: miembros, posiciones y ajustes. No equivale al producto separado Planning Center People. | D, [equipos](https://help.planningcenter.com/en/140130-create-or-edit-a-team.html). |

**Ejemplo de profundidad real:** Plans → carpeta opcional → tipo de servicio → fecha/plan → Order → elemento. Es un árbol de más de tres niveles, no un menú plano de pestañas.

**Accesos contextuales:** LIVE, compartir, imprimir, Matrix y acciones de plan no se elevan automáticamente a L1. En web, horarios/notas/archivos también aparecen en una barra lateral del plan: no se debe copiar literalmente la organización móvil al escritorio. La disponibilidad cambia según permisos y tipo de equipo. [Detalle oficial](https://help.planningcenter.com/en/139396-individual-plan-page-overview.html), [equipos de ensayo](https://help.planningcenter.com/en/142903-set-up-rehearsal-teams.html).

### 2.3 Por qué prioriza esas secciones — inferencias, no intención empresarial probada

| Sección L1 | Qué necesidad hace visible | Por qué tiene sentido en su negocio (I) |
|---|---|---|
| My Schedule | «Cuándo me toca, qué debo responder y cuándo no puedo». | Mantiene al voluntario dentro del circuito; el valor para quien paga depende de que los integrantes respondan y consulten. |
| Plans | Preparar múltiples reuniones, fechas y equipos. | Es el objeto recurrente que justifica contratar Services; carpetas/tipos permiten crecer en complejidad organizacional. |
| Songs | Reutilizar repertorio, arreglos y material de ensayo. | Incrementa la recurrencia entre semana y la continuidad con Music Stand e integraciones musicales. |
| Media | Reutilizar contenido no limitado a canciones. | Incluye producción audiovisual y evita que el plan dependa solamente de archivos dispersos. |
| People | Organizar elegibilidad, pertenencia y asignación. | La coordinación de equipos es central; su precio se organiza por producto y, en Services, por miembros de equipo. No se afirma que cobre por cada apertura o por toda persona de la iglesia. |

Base de modelo comercial: [precios oficiales](https://www.planningcenter.com/pricing). No se calcula costo para Unidos ni se recomienda compra.

**Usuario priorizado:** dos recorridos complementarios: coordinador que prepara muchas fechas/equipos y voluntario que necesita su agenda. La potencia administrativa no implica que un scheduled viewer vea todas las bibliotecas o personas.

## 3. Jerarquía y prioridades de C2 — Tecnoiglesia One

### 3.1 Lo que sí puede afirmarse

El menú público contiene Precios, Nosotros, Blog y agrupaciones de Comunidad/Servicios adicionales con accesos como Cursos, Eventos e Integración. Promociona organización de servicios, voluntarios, música, formación y producción. **Estas funciones anunciadas no prueban cinco botones L1 en el panel.** [Web oficial](https://tecnoiglesia.com/).

La evidencia previa del proyecto conserva un recorrido autenticado de escritorio del 17/10, sin guardar cambios desde Codex. Su mapa conocido es:

| L1 / contexto | L2 | L3 | Estado |
|---|---|---|---|
| Servicios: dominio funcional y ruta de servicio; posición exacta en menú global NV | Servicio seleccionado | Programa · Equipo · Setlist · Recursos · Notas | H, `docs/REFERENCIA-DESKTOP-TECNOIGLESIA.md`. |
| Dentro de Programa | Agregar bloque | Selector de tipos y luego formulario del tipo elegido | H; acciones/formularios, no módulos principales. |
| Dentro de Equipo | Área ministerial | Rol y asignación; no se verificó aquí toda la administración de personas | H. |
| Dentro de Setlist | Búsqueda de biblioteca o canción nueva | Selección/detalle de canción | H. |
| Dentro de Recursos | Lista de recursos | Agregar recurso; input list mostrado en ese contexto | H. |
| Dentro de Notas | Editor | Contenido enriquecido | H. |

La biblioteca musical también se abría desde un bloque de canción. Un acceso contextual a biblioteca no demuestra un ítem global llamado «Biblioteca». Aplicar plantilla y editar servicio eran acciones, no niveles hermanos de Servicios.

### 3.2 Prioridades visibles y lectura de negocio

No hay base para un inventario exacto del **L1 autenticado**. Se analiza la prioridad comercial comprobada y la organización interna histórica, sin disfrazarlas de menú vigente:

| Área priorizada públicamente | Lectura de negocio (I) | Usuario que parece priorizar |
|---|---|---|
| Servicios y voluntarios | El trabajo semanal sostiene el uso recurrente de la suscripción. | Planificador, pastor o coordinador de producción. |
| Música y setlists | Conecta la plataforma con el trabajo de alabanza, no solo con administración. | Líder musical y músicos. |
| Cursos y capacitación | Añade valor continuado mediante conocimiento y no únicamente mediante software. | Voluntario en formación y responsable que desarrolla a su equipo. |
| Stage Plot e Input List | Vincula planificación con preparación física y técnica del escenario. | FOH, audio, dirección técnica y producción. |
| Asesorías | Complementa autoservicio con ayuda especializada. | Líder con responsabilidad técnica sin todas las especialidades disponibles. |

El esquema oficial combina tamaños de equipo, servicios mensuales y asesorías; no se reduce a vender un calendario. Es la oferta de entrada la que segmenta, no evidencia de ingresos reales por cada área. [Planes oficiales](https://tecnoiglesia.com/precios).

**Límite:** la web sitúa algunas herramientas de producción específicamente en navegador. No se atribuye paridad funcional completa a la app móvil porque la descripción mencione «todo en uno».

## 4. Jerarquía y prioridades de C3 — Planning by WorshipTools

### 4.1 Separación de suite y aplicación

La web ofrece Apps → Presenter, Planning, Charts, Community y Rehearse, junto a Pricing y Support. Estos son productos conectados. **Presenter no es una pestaña L1 interna de Planning**, ni el catálogo de artículos de ayuda representa su menú. [Web de Planning](https://www.worshiptools.com/en-us/planning).

### 4.2 Mapa documentado

| L1 | L2 | L3 / profundidad adicional | Evidencia |
|---|---|---|---|
| Services | Servicio seleccionado | Order · People · Rehearse · Charts. Matrix y tipos/recordatorios se acceden desde la página principal de Services. | D, [servicios](https://www.worshiptools.com/en-us/docs/89-pl-services). |
| Songs | Biblioteca y canción seleccionada | Datos, letras/acordes y adjuntos; búsqueda/importación según integración. | D, [canciones](https://www.worshiptools.com/en-us/docs/83-pl-songs). |
| People | Lista de personas / Roles | Persona y asignaciones funcionales; en Roles, grupos y roles. Los filtros de grupo/rol no son módulos separados. | D, [personas](https://www.worshiptools.com/en-us/docs/90-pl-people), [roles](https://www.worshiptools.com/en-us/docs/91-pl-roles). |
| Messages | Hilo o nueva conversación | Participantes/contenido; mensajes contextuales por servicio o grupo funcional. | D, [mensajes](https://www.worshiptools.com/en-us/docs/100-messages). |

Hay documentación explícita de navegación lateral web y acceso inferior móvil para Songs y Messages. No se afirma el orden completo de la barra inferior a partir de capturas no vistas. People está sujeto a permisos; dos artículos oficiales difieren en el umbral descrito para algunas subpáginas (Editor+ frente a Admin). Se conserva esa discrepancia documental, sin resolverla por conjetura.

### 4.3 Por qué estas prioridades encajan en el negocio (I)

| Sección L1 | Interpretación |
|---|---|
| Services | El servicio funciona como unidad compartida entre quien planifica y quien prepara la ejecución. La sincronización con otras apps refuerza el valor del conjunto. |
| Songs | La canción es un activo reutilizable que conecta planificación, ensayo, acordes y proyección. La orientación musical es estructural, no decorativa. |
| People | Convierte un orden de canciones en un servicio con personas asignadas a roles. |
| Messages | Mantiene la conversación asociada al equipo y al servicio, en vez de depender solo de comunicaciones externas. |

Su oferta es freemium con límites y ampliaciones de capacidad. El mensaje «gratis» no significa todos los usuarios, recordatorios, almacenamiento e historial ilimitados en todos los planes. La página de precios detalla límites que la comunicación comercial resumida no siempre explicita. [Precios](https://www.worshiptools.com/en-us/pricing).

**Usuario priorizado:** líder musical/voluntario y coordinador de una iglesia que valora acceso inicial de bajo costo y continuidad entre planificación y ejecución audiovisual. Eso no demuestra que solo sirva para iglesias pequeñas.

## 5. Patrones repetidos en los tres

| Patrón semántico | C1 | C2 | C3 | Lectura |
|---|---|---|---|---|
| Servicio/reunión como contenedor | Plans | Servicio (H y oferta actual D) | Services | La fecha reúne programa, personas y materiales. |
| Orden/programa del servicio | Order | Programa (H) | Order | El usuario busca una secuencia reconocible. |
| Personas por equipo/rol | Teams/People | Equipo y roles (H), oferta D | People y Roles | La planificación incluye quién hace qué. |
| Música reutilizable y material | Songs/arrangements/files | Biblioteca/setlist (H), oferta D | Songs/Charts/Rehearse | No se trata cada canción como una línea aislada sin contexto. |
| Confirmación del voluntario | Accept/decline | Confirmaciones anunciadas | Accept/decline | Asignar y confirmar no son equivalentes. |
| Recursos o notas junto al servicio | Secciones del plan y adjuntos | Recursos/Notas (H) | Adjuntos/notas/items | El contexto se conserva cerca del evento. |

**Conclusión acotada:** son convenciones compartidas por esta muestra de planificación de servicios. No demuestran un estándar universal ni el mismo L1 literal en los tres; en particular, C2 conserva evidencia histórica y L1 global pendiente. Tampoco prueban que todos los usuarios sepan usarlas sin aprendizaje.

No se contó como patrón universal: chat, modo LIVE, calendario L1, cursos, donaciones, stage plot, publicación/borrador separados o feedback privado. Falta evidencia comparable de alguno de ellos en uno o más productos.

## 6. Patrones distintivos y apuestas estratégicas

«Distintivo» significa más explícito o singular **dentro de la evidencia comparada**, no una exclusividad mundial ni una afirmación de que los otros jamás lo ofrecen.

| Producto | Apuesta distintiva observada/documentada | Usuario que prioriza (I) | Contrapunto |
|---|---|---|---|
| C1 | My Schedule junto a planificación organizacional por tipos/carpetas; agenda familiar y preferencias | Voluntario, familia que sirve y coordinador con varios equipos | No implica que otros carezcan de agenda; aquí se documenta su prioridad. |
| C1 | Services LIVE con Ahora/Sigue, control, chat e informes de tiempos; Matrix para varias fechas | Director de servicio, producción y planificador de múltiples reuniones | LIVE es contextual, no necesariamente L1. |
| C2 | Capacitación y asesoría integradas en la propuesta comercial | Responsable que forma voluntarios, técnico en desarrollo y pastor con equipo mixto | Formación comercial no equivale a pestaña global confirmada. |
| C2 | Stage Plot, Input List y preparación técnica | Audio/FOH y producción presencial | No se probó exportación a una consola ni ejecución móvil. |
| C2 | Posicionamiento explícito en español y entorno ministerial hispanohablante | Líder y voluntario de ese contexto lingüístico | No prueba adecuación particular a Argentina ni soporte de LSA. |
| C3 | Flujo compartido Planning–Presenter–Charts–Rehearse | Líder musical, músicos y operador de proyección | Las otras suites también tienen integraciones; lo distintivo es esta continuidad de productos del mismo proveedor. |
| C3 | Mensajería como módulo documentado y entrada freemium a la suite | Coordinador que centraliza conversación y equipo sensible al costo inicial | C1 también tiene chat; no se atribuye exclusividad a mensajería. |

Fuentes adicionales para C1: [household](https://help.planningcenter.com/en/142879-manage-your-household-s-schedule.html), [LIVE](https://help.planningcenter.com/en/139479-what-is-services-live-.html), [tiempos registrados](https://help.planningcenter.com/en/139482-manage-recorded-live-times.html). C2: web y precios. C3: Planning, mensajes y precios enlazados arriba.

## 7. Qué aportan Reddit y las reseñas

La muestra es intencional/exploratoria: se buscó por nombre de producto y problemas de organización; se leyeron los resultados relevantes accesibles. No se fijó periodo de corte, no se recorrieron todas las páginas de reseñas y no se exportó un dataset. No hay base para porcentajes de satisfacción ni un ranking.

| Fuente | Señal leída | Qué permite inferir / qué no |
|---|---|---|
| [Reddit: archivos en Planning Center](https://www.reddit.com/r/worshipleaders/comments/1qgr0j2/no_files_in_planning_center/) | Personas ven canciones pero no materiales; respuestas señalan acceso por rol/permisos. | La encontrabilidad depende del acceso, no solo del menú. No prueba fallo actual ni diagnóstico confirmado del caso. |
| [Reddit: historial de canciones](https://www.reddit.com/r/worshipleaders/comments/1lfngcb/keeping_track_of_songs/) | Se mencionan Planning Center, WorshipTools y hojas de cálculo; un participante combina varias funciones de producción. | Reutilización e historial tienen valor; personas pequeñas pueden cubrir varios roles. No representa a todas las iglesias. |
| [Reddit: pasar de pizarra a planificación online](https://www.reddit.com/r/worshipleaders/comments/1p9zlof/transitioning_to_onlinebased_planning/) | Una organización considera Planning por estar incluido con Presenter. | Señal compatible con adopción por ecosistema, no prueba causal general. |
| [Reddit: Church Planning Apps](https://www.reddit.com/r/worshipleaders/comments/1lkkem9/church_planning_apps/) | Consulta por costo de una suite y alternativas; se menciona WorshipTools. | Sensibilidad al costo de la solución completa, no precio actual de Services aislado. No se reutilizan cifras del comentario como tarifa oficial. |
| [Apple C3: Teams View Update](https://apps.apple.com/us/app/planning-by-worshiptools/id1586693784) | Reseña del 10/10/2024 pide ver los roles con menos cambios de selector. | Señal histórica de fricción al consultar equipos. No prueba que siga igual en 2026. |
| [Play C1](https://play.google.com/store/apps/details?hl=en&id=com.ministrycentered.PlanningCenter) | Una reseña del 24/04/2026 aclara que un problema de archivos se debía a permisos. | Apoya separar acceso y arquitectura de información; no permite medir incidencia. |
| [Apple C2](https://apps.apple.com/mx/app/ti-one/id1145127113) | La reseña visible consultada es anterior al rediseño TI One. | Se excluye como evidencia de UX vigente. |

Las consultas `site:reddit.com "Tecnoiglesia"` y `site:reddit.com "Tecnoiglesia One"` no aportaron un hilo relevante verificable en los resultados revisados. **Eso no demuestra que no haya menciones en Reddit ni falta de usuarios.**

La evidencia de conversación es mayormente anglófona y extranjera. No se transfiere automáticamente a voluntarios de Unidos para Servir.

## 8. Huecos visibles: territorios analíticos, no propuestas

Estos son espacios con escasa prioridad pública comparable. Con C2 parcialmente verificado, **ninguno puede llamarse ausencia funcional confirmada de los tres** ni ventaja validada.

| Territorio | Qué queda poco explícito en la navegación/oferta examinada | Necesidad subyacente y confianza |
|---|---|---|
| Preparación operativa transversal | Hay personas confirmadas, materiales y herramientas técnicas, pero no se verificó un destino compartido que explique qué impide estar listos entre audio, video, plataforma y otros equipos. | Distinguir «asignado/confirmado» de «listo para ejecutar». Hipótesis de confianza media-baja; no afirmar que no haya checklists. |
| Dependencias entre equipos | La estructura principal habla de plan, personas y música; no se confirmó una sección prioritaria para requisitos/handoffs entre áreas. | Entender de quién depende una tarea y quién espera su resultado. No se confunde con roles múltiples, que ya existen. Confianza media-baja. |
| Evaluación posterior estructurada y privada | C1 sí tiene tiempos reales e informes; C2 habla públicamente de retroalimentación como práctica. No se verificó en los tres una sección destacada de feedback privado con seguimiento. | Distinguir cronometraje de aprendizaje cualitativo y tratamiento de problemas. Hipótesis, no exclusividad. |
| Comprensión del acceso a información | La documentación y testimonios muestran la diferencia entre poder ver un plan y poder abrir sus archivos. | Comprender si algo falta, no fue publicado o no está autorizado. Señal relativamente fuerte para C1; no se generaliza a los otros dos. |
| Accesibilidad e interpretación como operación | No se identificó prioridad explícita de navegación para interpretación en lengua de señas y preparación accesible dentro de estos mapas públicos. | Necesidades de intérpretes y coordinación inclusiva poco representadas en la comunicación observada. Confianza baja; no implica que no puedan crearse esos roles. |

La retroalimentación ya es un tema editorial de Tecnoiglesia: [artículo del 01/09/2026](https://blog.tecnoiglesia.com/senales-de-que-la-produccion-de-tu-iglesia-necesita-mejorar/). No se confunde ese artículo con una funcionalidad de TI One.

### Falsos huecos descartados

- **«Nadie opera en vivo / muestra lo siguiente / mide desvíos»**: refutado por [Services LIVE](https://help.planningcenter.com/en/139479-what-is-services-live-.html).
- **«Nadie informa lo previsto contra lo real»**: refutado por [informes de duración](https://help.planningcenter.com/en/139392-create-service-type-reports.html).
- **«Nadie prioriza mi equipo o mi agenda»**: refutado por My Schedule y My Teams en la documentación de C1.
- **«Nadie integra formación o producción técnica»**: refutado por la propuesta de C2.
- **«Nadie integra planificación, acordes y proyección»**: refutado por C3 y por integraciones de C1.
- **«Nadie tiene historial musical»**: refutado por las bibliotecas e informes de uso.

## 9. Balance y pendientes de evidencia

**Resultado entregado:** comparación documental de los tres productos, jerarquías con niveles adicionales, prioridades por sección verificable, inferencias de negocio/usuario, patrones compartidos y distintivos, señales cualitativas y huecos condicionados. No contiene un menú futuro para Crono.

**No entregado ni afirmado:** menú global autenticado vigente de C2; inspección visual de galerías de tiendas; recorrido interactivo de los tres productos por rol/plataforma; muestra exhaustiva de reseñas; validación de usuarios argentinos; auditoría de accesibilidad; PDF renderizado de esta entrega. No se inventan esos resultados para cerrar la etapa.

Se avanzan identificación/fuentes públicas de etapa 3 y análisis documental de etapa 6 por pedido expreso. No se cierran automáticamente la extracción/muestra de etapa 3, las etapas 4–5 ni las etapas 7–18. Los PDFs anteriores siguen representando sus checkpoints anteriores, no esta investigación.

**Cambios de esta entrega:** solo este Markdown, nota de avance en índice y STATUS. Sin cambios de aplicación, SQL, datos, permisos, cuentas, dependencias o despliegues; sin scraping contratado ni Actors. No se ejecutaron tests de aplicación por no haber cambios funcionales.

## Key Learnings:

1. El núcleo compartido es servicio, programa, personas y materiales; las etiquetas y la profundidad varían por plataforma y permisos.
2. LIVE, tiempos reales y personalización de equipos no son huecos generales: Planning Center ya los documenta.
3. Una función comercial anunciada o una galería localizada no prueban su posición L1 ni su apariencia actual.
