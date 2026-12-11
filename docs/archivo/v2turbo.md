# v2turbo — Análisis de referencias de diseño (Mobbin)

> **Consolidación 10/11/2026:** este documento aporta referencias visuales y resume decisiones; no constituye un diseño visual aprobado. La lectura funcional consolidada, contraste con V1, pendientes y plan están en [V2, sección 21](VERSION-2-ENTREGA-FINAL.md#21-consolidación-de-etapa-1-y-contraste-con-v1--10-de-noviembre-de-2026). Ante apuntes históricos contradictorios, prevalecen las decisiones posteriores expresamente acordadas. El propietario pidió wireframes ASCII de baja fidelidad.

Nueve capturas analizadas (la 1 y la 4 originales eran la misma pantalla de Structured, así que son 8 imágenes únicas). Las imágenes están en `docs/v2turbo-img/`.

Estado: análisis visual y referencias; las aplicaciones propuestas son ideas, no diseños aprobados. No se modificaron código, tokens ni wireframes con este documento. Las decisiones funcionales vigentes y pendientes de V2 están en [VERSION-2-ENTREGA-FINAL](VERSION-2-ENTREGA-FINAL.md).

Restricción del repo: los colores solo pueden vivir en `src/app/tokens.css`. En el código local revisado, `DESIGN.md` identifica la paleta actual como Everforest / carbón; «Papel y tinta» es una referencia anterior, no una nueva decisión visual para V2. Cualquier pastel o acento debe traducirse a tokens existentes o, si se acuerda una nueva paleta, agregarse mediante tokens; la exploración visual de V2 sigue abierta.

---

## Patrón común
Casi todas comparten una **línea vertical que une pasos o eventos en el tiempo**, muy relevante para un cronograma de eventos.

| Patrón | Dónde aparece |
|---|---|
| Línea vertical que conecta | Structured, Headspace, Attio, Alan, Fable |
| Estado en 3 niveles (hecho, actual, pendiente) | Headspace, Alan, Fable |
| Color o ícono por tipo de ítem | Structured, Attio, Fable, hilos |
| Una sola acción primaria visible | Alan, Structured, ROX |
| Texto humano en vez de técnico | Alan, Structured, hilos |

---

## 1. Structured — timeline diario (móvil)
![Structured](../v2turbo-img/ref-1.webp)

**Estructura**
- Selector semanal arriba: el día activo es un círculo relleno de color, con puntitos debajo de cada día.
- Línea con nodos: hora en columna izquierda, nodo redondo con ícono por evento. La altura del nodo es proporcional a la duración (45 min = píldora alta).
- Línea punteada en los tramos futuros o de espera.
- Micro-copy entre eventos ("Task ahead! 8m to prep") que llena huecos con información útil.
- Color por categoría en nodo y círculo de completar.

**Funciona bien:** altura por duración, textos entre eventos, color por categoría.
**Evitar:** la barra inferior flotante tapa contenido; contraste flojo en texto gris claro.

---

## 2. Headspace — Start your day (móvil)
![Headspace](../v2turbo-img/ref-2.webp)

**Estructura:** hilo vertical de estado con tres estados (check verde = hecho, punto naranja lleno = actual, círculo vacío = pendiente), tarjetas grandes con título, tipo, duración e ilustración a la derecha, saludo arriba.

**Funciona bien:** la jerarquía más limpia del conjunto. Se entiende qué sigue sin leer. Solo 3 ítems, no abruma.

---

## 3. Attio — Activity de un contacto (móvil)
![Attio](../v2turbo-img/ref-3.webp)

**Estructura:** línea de actividad (historial, no agenda). Agrupa por período ("This week", "August") con encabezados colapsables. Cada entrada: ícono de tipo, quién, cuándo ("2d ago") y resumen colapsable ("and 1 other attribute", "Show all changes").

**Funciona bien:** patrón de auditoría o bitácora, denso pero escaneable.

---

## 5. Alan — seguimiento de un trámite (móvil)
![Alan](../v2turbo-img/ref-5.webp)

**Estructura:** stepper de estado (Received = hecho, In review = actual, Reimbursement made! = futuro). Cada paso con frase humana ("con amor y atención", "en promedio menos de 3 días"). Los documentos adjuntos cuelgan del paso donde se recibieron. CTA azul primario ("Add a document") y destructivo discreto en rojo ("Cancel my request").

**Funciona bien:** frases humanas que bajan la ansiedad de esperar; adjuntos anclados al paso.

---

## 6. Fable — Schedule de un club de lectura (móvil)
![Fable](../v2turbo-img/ref-6.webp)

**Estructura:** hitos numerados ("MILESTONE 1..5") en tarjetas, fecha grande (MAR 03) a la izquierda del título, tab bar superior (Discussion / Schedule / Resources), barra de color en el borde superior de la tarjeta activa, responsable y rol dentro de la tarjeta.

**Funciona bien:** fecha grande como ancla visual; tarjeta activa destacada.

---

## 7. hilos — dashboard de escritorio
![hilos](../v2turbo-img/ref-7.webp)

**Estructura:** barra lateral (búsqueda ⌘K, navegación, listas agrupadas con contadores en pastillas y presencia en el avatar); saludo grande en serif con fecha en mayúsculas encima; fila de 4 KPIs en tarjetas de color plano (ícono, etiqueta en mayúsculas, número monoespaciado, frase corta); grilla de paneles (Docs, Conversations, Tasks, People) con tinte pastel y misma anatomía (ícono, título, contador, "View all", filas); barra "Ask anything" flotante.

**Funciona bien**
- KPIs en lenguaje humano ("Ready when you are"); un cero no se siente como un fallo.
- Color semántico consistente: el amarillo de "On your plate" es el del panel Tasks.
- Números en monoespaciada que contrastan con el serif del saludo.
- Paneles con la misma anatomía, muy escaneables.

**Evitar:** la barra flotante tapa el panel Tasks; texto secundario muy claro (probable falla AA); cuatro colores de KPI que son decoración, no significado; avatares de iniciales sobre gris poco distinguibles.

---

## 8. ROX — lista de Sequences (escritorio)
![ROX](../v2turbo-img/ref-8.png)

**Estructura:** barra lateral con grupos separados por una línea; panel central como tarjeta elevada; encabezado con ícono, título y un botón primario; pestañas de subvista con subrayado; fila de KPIs; dos tarjetas de resumen; barra de herramientas (búsqueda, filtro, orden, chips con contador); tabla con interruptor "Running" por fila y estado como píldora neutra; panel de chat a la derecha.

**Funciona bien**
- Chips con contador ("My Sequences 1") filtran rápido y dicen cuánto hay.
- Estado como píldora gris neutra, sobria.
- Interruptor por fila: la acción más importante a un clic.
- Pestañas separan vistas del mismo objeto sin salir de la página.

**Evitar:** KPIs recortados a la derecha sin indicio de scroll; todo en cero sin estado vacío con guía; guiones "—" que parecen datos rotos; un aviso bloqueante ("No eligible mailboxes available") en letra chica y sin acción; texto secundario muy claro; panel de chat que aprieta la tabla; ícono ambiguo arriba a la derecha.

---

## 9. Bing — perfil y menú (móvil)
![Bing](../v2turbo-img/ref-9.webp)

**Estructura:** encabezado con avatar, nombre con chevron y correo sobre degradado suave; tarjeta de 3 métricas con divisores (ícono, número, etiqueta); tarjeta de estado con insignia verde "Approved"; lista de menú de 7 ítems con ícono de línea, sin separadores; barra inferior de 5 ítems.

**Funciona bien:** tres métricas legibles de un vistazo; lista limpia con objetivos táctiles grandes; un solo acento (azul); estado con ícono y texto verde; nombre con chevron que indica que es editable.

**Evitar:** "0 days" y "22/203" sin contexto ni invitación; contraste débil en etiquetas y correo; menú que mezcla uso frecuente y poco frecuente; ningún ítem muestra contador (Notifications no dice cuántas hay).

---

## Qué serviría para Crono Unidos

Son posibilidades a explorar, no requisitos aprobados: en particular, la presencia, puntualidad, altura proporcional a duración e interruptores por fila requieren validación y no se infieren como funciones existentes.

| Necesidad | Mejor referencia | Cómo aplicarlo |
|---|---|---|
| Recorrido o estado de un turno / persona | Headspace, Alan | Hilo de 3 estados (convocada, confirmada, presente) con frase humana por paso |
| Agenda con duración | Structured | Altura del nodo proporcional a la duración; textos tipo "faltan 8 min" |
| Historial de cambios o confirmaciones | Attio | Agrupado por período con detalle colapsable |
| Home con resumen | hilos | Saludo + fecha + 3 o 4 KPIs operativos ("Sin cubrir", "Por confirmar", "En curso hoy", "Cerrados") con paneles de misma anatomía |
| Listas y filtros (`cobertura`, `confirmaciones`) | ROX | Chips con contador ("Sin cubrir 3"), pestañas de subvista, píldora neutra de estado, interruptor por fila |
| Perfil de la persona en campo | Bing | Tarjeta de 3 métricas (horas del mes, turnos confirmados, puntualidad); lista de menú sin separadores; contador junto al ítem |
| Detalle de evento | Fable + ROX | Pestañas (Turnos, Personal, Confirmaciones, Puntualidad) y fecha grande como ancla |

## Reglas transversales (lo que no hay que copiar)
1. Estado siempre con **ícono + texto**, nunca solo color.
2. **Texto secundario con contraste suficiente** (AA). Casi todas las referencias fallan.
3. **Nada flotante que tape contenido.** Además choca con la decisión de la consola en vivo sin navegación inferior (H15).
4. **Estados vacíos y ceros con guía**, no guiones ni números sueltos.
5. Avisos bloqueantes **visibles y con acción**.
6. Color por **significado operativo** (estado), no por sección.

## Próximos pasos posibles
- Elegir qué patrones adoptar y registrar las decisiones de V2 en [VERSION-2-ENTREGA-FINAL](VERSION-2-ENTREGA-FINAL.md), sin modificar documentación de la versión anterior durante esta revisión.
- Explorar por separado un wireframe del Inicio y un hilo de estados para el recorrido de una persona. Las maquetas y sus destinos requieren una decisión posterior; no son implementación autorizada.

---

## Exploración de etapa 1: resumen de Programa — 9 de noviembre de 2026

La propuesta funcional, sus fuentes locales, etapas y preguntas están en [la sección 17 de V2](VERSION-2-ENTREGA-FINAL.md#17-etapa-1-v2--diseño-de-programa-y-plan-de-trabajo--9-de-noviembre-de-2026). Este apartado solo traduce las referencias a **hipótesis visuales por revisar**; no aprueba una pantalla, una paleta ni capacidades nuevas.

| Necesidad del resumen | Referencia para explorar | Límite de aplicación |
|---|---|---|
| Encontrar rápidamente qué requiere atención | hilos: paneles con anatomía consistente y cifras con contexto | Priorizar asuntos y enlaces útiles, sin inventar indicadores ni convertir errores en ceros. |
| Distinguir estado y acción | Headspace y Alan: jerarquía clara y lenguaje directo | Programa, puestos y tareas tienen reglas distintas; no reducirlos a un único estado de tres pasos. |
| Mostrar estado publicado y cambios | ROX: agrupación y navegación de vistas relacionadas | Revisar densidad y foco en móvil; evitar interruptores que impliquen una acción aún no definida. |
| Ordenar detalles en una reunión larga | Attio: agrupación y detalle progresivo | Un resumen no reemplaza el editor; una línea temporal proporcional no es requisito de esta pantalla. |

**Exploración propuesta:** primero validar el orden textual del resumen y sus estados; después comparar una maqueta móvil de una columna con una vista de escritorio de mayor densidad. Mantener las acciones accesibles, estado mediante texto además de color y espacio para errores por sección. Usar el sistema vigente de [DESIGN.md](../../DESIGN.md) y los tokens existentes como punto de partida; cualquier cambio de paleta queda pendiente de decisión. No se produjo ni aprobó una maqueta en esta revisión.

**Prioridad de atención — acordada:** en el resumen, el asunto que bloquee el próximo paso aparece primero. Su tratamiento visual y el desempate entre varios bloqueantes siguen pendientes; la regla funcional está en [V2, sección 17](VERSION-2-ENTREGA-FINAL.md#17-etapa-1-v2--diseño-de-programa-y-plan-de-trabajo--9-de-noviembre-de-2026).

**Revisión visual:** la preferencia inicial de fidelidad media fue reemplazada por wireframes ASCII de baja fidelidad. Al terminar cada diseño se presenta el wireframe para revisión; no implica aprobación visual ni implementación.

**Entrada acordada:** desde Inicio o la lista de reuniones, Programa llega primero al resumen; los enlaces directos autorizados al editor o a una actividad conservan su destino. La presentación visual sigue por revisar.

**Acceso al publicado:** ofrecer «Ver publicado» cuando exista una publicación y haya permiso, aun sin cambios pendientes; ubicar la acción una sola vez en el resumen. Su presentación concreta se revisará en el wireframe.

**Puestos en atención:** distinguir visualmente y con texto «Sin asignar» y «Por confirmar»; las tareas necesarias siguen siendo otra categoría. Los detalles visuales y los demás estados de puesto se revisarán en el wireframe.

**Opcionales en atención:** mostrar los puestos opcionales vacíos en «Necesitan atención», con la etiqueta «Opcional». No sumarlos al porcentaje de cobertura ni presentarlos automáticamente como bloqueantes.

**Varios bloqueantes:** priorizar visualmente el que corresponda a la acción que la persona intenta completar. Queda por precisar el desempate entre bloqueos de una misma acción; el tratamiento concreto se revisará en el wireframe.

**Orden sin bloqueantes:** primero puestos críticos, luego requeridos, después tareas necesarias y finalmente puestos opcionales pendientes.

**Lista de atención compacta:** mostrar hasta tres asuntos inicialmente y permitir desplegar todos y volver a contraer, según las decisiones posteriores. Mantener la prioridad de los asuntos importantes.

**Destino de asuntos:** cada asunto del resumen abre directamente su puesto, tarea o revisión autorizada, con regreso al resumen. La presentación del destino y de asuntos que ya cambiaron se revisará en el diseño.

**Al volver al resumen:** actualizar la lista y retirar los asuntos comprobados como resueltos; si no se pudo actualizar, mostrar el error sin comunicar un resultado no verificado.

**Sin pendientes:** cuando todo esté comprobado, mostrar «No hay asuntos pendientes» y ofrecer «Ver publicado» si existe y el acceso está autorizado. La acción aparece una sola vez; su ubicación se define en el wireframe.

**Error parcial:** mostrar el error y el reintento en la sección afectada, sin ocultar la información que sí se cargó.

**Sin puestos:** mostrar «Sin puestos definidos» y ofrecer «Agregar puestos» a quien tenga permiso; no presentarlo como cobertura verde.

**Sin tareas:** cuando no haya ninguna, mostrar «Todavía no hay tareas para esta reunión» y ofrecer acceso para agregar o elegir una lista base según permisos; distinguirlo de no tener tareas necesarias.

**Cambios en borrador:** mostrar quién hizo el último cambio guardado y cuándo cuando el dato esté disponible y autorizado; comprobar previamente que la fuente lo permita. La presentación se revisará en el wireframe.

**Revisión desactualizada:** señalar «El borrador cambió después de enviarse a revisión» y ofrecer «Reenviar a revisión» cuando corresponda por permisos.

**Aviso para quien revisa:** si la revisión quedó desactualizada, explicar que los cambios posteriores requieren reenvío antes de publicarse.

**Cambios solicitados:** mostrar la indicación autorizada y «Continuar borrador» para quien pueda editarlo; conservar la necesidad de reenviar.

**Esperando revisión:** mostrar quién envió el borrador y cuándo si los datos están disponibles y autorizados.

**Primera publicación:** presentar el resumen en una ventana sobre el editor, adaptada a móvil y con foco y acciones accesibles. Su diseño visual queda por revisar.

**Actividades al publicar por primera vez:** presentar hasta tres inicialmente, con opción de desplegar todas dentro de la ventana.

**Ventanas y avisos:** usar una ventana sobre el editor tanto para la primera publicación como para revisar cambios de una reunión ya publicada. El propietario prefiere ventanas que hagan naturales las decisiones y destaquen avisos relevantes; su tratamiento se definirá por contexto y evitando confirmaciones repetidas.

**Comparación y publicación:** explorar una ventana de antes/después que permita confirmar y publicar sin regresar, conservando visibles o accesibles las advertencias y comprobaciones necesarias. Definir el flujo de ventanas, foco y adaptación móvil en el wireframe.

**Fidelidad actualizada:** de ahora en adelante los wireframes serán de baja fidelidad, por indicación del propietario. Esto reemplaza la preferencia previa de fidelidad media.

**Destinatarios al publicar:** mostrar un resumen de las personas a avisar y ofrecer «Ver destinatarios» para desplegar el detalle autorizado. Las cifras del wireframe serán ficticias.

**Resultado de publicación:** cerrar la ventana tras confirmar que se guardó y mostrar una confirmación breve con «Ver programa» y «Volver al resumen». Diferenciar los avisos fallidos y su reintento autorizado.

**Guardado de borrador — acordado:** usar autoguardado discreto con estado claro y errores visibles, sin publicar ni enviar a revisión automáticamente. La recuperación local y su privacidad requieren decisión y verificación; el wireframe aún no representa estos estados.

**Edición simultánea:** presentar la ventana «La reunión cambió» y explicar que los cambios propios siguen en pantalla para revisar o copiar antes de cargar la versión más reciente, sin afirmar que estén guardados.

**Acciones ante conflicto:** ofrecer «Copiar mis cambios» y «Cargar versión reciente», con aviso de posible pérdida de los cambios no guardados en pantalla.

**Momento del autoguardado:** intentar guardar tras una breve pausa después de editar y mostrar el conflicto si el intento lo detecta; la duración queda por definir y probar.

**Guardado discreto:** conservar «Guardar ahora»; el autoguardado normal se comunica solo mediante una referencia pequeña y no interrumpe. El error debe ser visible y permitir reintentar.

**Publicar mientras se guarda:** esperar la confirmación del guardado antes de abrir la revisión; si falla, informar y no publicar.

**Formato de wireframes actualizado:** presentar desde ahora los wireframes de baja fidelidad en ASCII dentro del chat, según indicó el propietario.

**Estado de guardado:** ubicar la referencia discreta junto al título del editor, según el wireframe ASCII aceptado.

**Salida con cambios sin guardar:** ventana con «Guardar y salir» y «Seguir editando»; si falla el guardado, permanecer en el editor e informar el error.

**Salir sin conexión:** ofrecer «Salir sin guardar» con advertencia y confirmación de la posible pérdida de cambios no guardados; conservar el borrador ya guardado.

**Lista de atención:** mostrar inicialmente hasta tres asuntos por orden de prioridad; si hay más, ofrecer «Ver todos los asuntos» con el total y luego «Ver menos».

**Cantidad inicial al publicar:** mostrar hasta tres actividades y permitir desplegar las demás dentro de la ventana.

**Avisos sin duplicados:** agrupar destinatarios de forma comprensible y enviar un solo aviso por persona en cada publicación, aunque tenga varias asignaciones o roles; respetar su acceso al contenido.

**Detalle de destinatarios:** mostrar cada persona una vez, con sus asignaciones o roles autorizados debajo.

**Texto de aviso:** informar brevemente que se publicó la reunión o que se actualizaron sus detalles, con enlace a la vista autorizada.

**Inicio de Programa:** estructura de wireframe ASCII acordada: vivo destacado, asuntos por reunión en «Necesitan atención» y próximas reuniones; si no hay vivo, destacar la próxima. Varios vivos y detalles visuales siguen pendientes.

**Vivos simultáneos:** mostrar ambas reuniones en la sección «En vivo», con sus propios accesos autorizados; no ocultar una por seleccionar la otra.

**Asuntos en Inicio:** mostrar hasta tres inicialmente, cada uno con su reunión, y permitir desplegar el resto con «Ver todos».

**Misma prioridad en Inicio:** ordenar primero los asuntos de la reunión más cercana.

**Inicio sin reuniones:** mostrar «No hay reuniones próximas» y ofrecer «Crear reunión» si hay permiso; distinguir el vacío de una lectura fallida.

**Próximas reuniones:** mostrar hasta cuatro en Inicio y el acceso «Ver todas las reuniones».

**Destacada sin vivo:** la próxima reunión destacada cuenta entre las cuatro de Inicio y no se repite en la lista.

**Inicio sin vivo:** estructura ASCII aceptada con próxima destacada, asuntos, otras reuniones hasta completar cuatro y acceso a la lista completa.

**Límite de reuniones con vivo:** la reunión en vivo cuenta dentro de las cuatro de Inicio; si hay dos vivos, ambos se muestran y se completa el espacio restante con próximas. Si hay más de cuatro, se muestran cuatro ordenados por inicio efectivo y se ofrece desplegar los restantes, según la decisión posterior.

**Más de cuatro vivos:** mostrar inicialmente cuatro, ordenados por inicio efectivo más antiguo; indicar cuántos faltan y permitir desplegar todos y volver a «Ver menos». Las próximas quedan en «Ver todas las reuniones» mientras los vivos ocupen los cuatro lugares.

**Entrar al vivo con borrador:** ventana que explica que se usa la versión publicada y ofrece «Continuar al vivo» o «Revisar borrador» según permisos.

**Antes de iniciar:** agrupar en una sola ventana los avisos aplicables sobre puestos, tareas y secundaria; explicar la consecuencia de iniciar sin secundaria y no bloquear por pendientes conocidos.

**Preparación no comprobada antes del vivo:** advertir qué sección no pudo verificarse y permitir iniciar a quien esté autorizado, sin afirmar que está resuelta. La regla de publicación sigue siendo distinta.

**Inicio simultáneo:** la segunda persona ve que la reunión ya comenzó y quién controla cuando el dato esté autorizado; puede abrir la vista permitida sin adquirir el control.

**Descartar borrador:** ventana de confirmación que distingue cambios a perder, versión publicada y puestos/tareas que se conservan; avisar de revisión pendiente y comprobar dependencias.

**Dependencias de descarte:** mostrar los elementos vinculados autorizados y acceso directo para revisarlos antes de reintentar; cuidar información restringida.

**Después de resolver dependencias:** volver a la confirmación de descarte sin ejecutar el descarte automáticamente.

**Error de descarte:** informar el fallo confirmado y ofrecer reintentar; si el resultado es incierto, comprobar el estado antes de repetir.

**Integrante de Programa:** puede ver totales de puestos y tareas por equipo en el resumen sin adquirir automáticamente facultades de asignación, modificación o lectura del detalle.

**Detalle para Integrante de Programa:** ofrecer consulta de puestos y tareas; las acciones de modificación dependen de sus facultades y alcance.

**Personas en consulta de Programa:** mostrar el nombre asignado al puesto o responsable de la tarea cuando exista; las notas privadas mantienen sus propios permisos.

**Vivo para Integrante de Programa:** puede recibir una facultad individual expresa para operar; las acciones concretas y el tratamiento del control quedan por definir.

**Integrante habilitado para vivo:** puede iniciar y cerrar la reunión y operar o avanzar actividades, respetando el control único. Cesión, recuperación y secundaria quedan por definir.

**Cesión y recuperación:** siguen reservadas a Responsable de Programa y Administración; la facultad individual de operar no las concede por sí sola.

**Habilitar operación del vivo:** Responsable de Programa y Administración pueden habilitar individualmente a Integrantes de Programa.

**Cesión a Integrante habilitado:** puede recibir el control por cesión de Responsable de Programa o Administración; no adquiere por ello facultades de cederlo o recuperarlo.

**Recibir control:** Integrante de Programa habilitado debe estar confirmado en la reunión para recibirlo por cesión.

**Iniciar el vivo:** Integrante de Programa habilitado debe estar confirmado en la reunión para iniciarla y tomar el control.

**Duración de la facultad de vivo:** permanece habilitada para la persona hasta desactivarla; la confirmación se comprueba por reunión.

**Desactivar operación durante el vivo:** la persona pierde el control, recibe un aviso y se busca otra persona autorizada; si no la hay, se muestra el vivo sin controlador.

**Aviso de pérdida de control:** ventana «Ya no tenés el control» que explica la desactivación de la facultad y el acceso de consulta sujeto a permiso.

**Secundaria:** Integrante de Programa habilitado y confirmado puede ser elegido como secundaria, con aceptación expresa y conectado para recibir el control automáticamente.

**Relevo alternativo:** la búsqueda automática también puede incluir otros Integrantes de Programa habilitados y confirmados; orden y condiciones pendientes.

**Orden del relevo alternativo:** Responsable de Programa, Administración e Integrante de Programa habilitado y confirmado, todos conectados; si no hay elegibles, vivo sin controlador.

**Empate de relevo:** ante varias personas elegibles del mismo nivel, una persona autorizada toma el control manualmente; mientras tanto se indica que el vivo está sin controlador.

**Vivo sin controlador:** Integrante de Programa habilitado y confirmado puede tomar el control manualmente mientras esté libre, sin poder recuperar el control de otra persona.

**Aceptación del relevo alternativo:** la persona elegible encontrada que no aceptó previamente ser secundaria debe aceptar antes de recibir el control. Estado de espera y rechazo pendientes de diseño.

**Esperando relevo:** mostrar «Esperando que se acepte el control» y mantener la consulta sin controles operativos; conservar la excepción de cierre de Administración.

**Rechazo del relevo:** continuar la búsqueda con la siguiente persona elegible; mantener la regla de toma manual cuando haya varias del mismo nivel.

**Plazo de relevo:** esperar dos minutos para aceptar cada ofrecimiento alternativo; si no responde, continuar la búsqueda. Se distingue de los 30 segundos de espera tras desconexión.

**Ofrecimiento vencido:** informar que no se tomó el control y ofrecer ver el estado del vivo; si está libre, una persona autorizada puede tomarlo manualmente.

**Regreso antes del relevo:** si nadie tomó el control, quien lo tenía lo recupera al reconectarse si sigue autorizado y se retira el ofrecimiento pendiente.

**Relevo retirado:** avisar «El relevo ya no es necesario» cuando el controlador original vuelva y recupere el control antes de la aceptación.

**Regreso de Integrante:** si otra persona ya controla, debe esperar una nueva cesión; si nadie tomó el control y sigue autorizado, recupera el suyo al reconectarse.

**Estados y avisos de relevo:** mostrar vivo sin controlador si nadie acepta; avisar a las personas elegibles empatadas para toma manual; permitir un ofrecimiento posterior tras un rechazo fuera de la misma búsqueda; y confirmar en ventana cuando se adquiere el control. Mantener control único y la excepción de cierre de Administración.

**Avisos de relevo:** no mostrar aviso durante la espera inicial de 30 segundos; el ofrecimiento tiene «Aceptar», «No puedo» y plazo de dos minutos. Avisar al recuperar controlador y mantener visible el estado sin controlador cuando corresponda.

**Regreso al vivo:** confirmar control recuperado; si otro controla, Integrante espera cesión y Responsable de Programa o Administración puede recuperar según permiso.

**Mientras espera el relevo:** una persona autorizada puede tomar el control libre; se cancela el ofrecimiento pendiente y se avisa. Rechazo y falta de respuesta quedan en historial autorizado con fecha y hora.

**Historial del relevo:** registrar destinatario y hora del ofrecimiento, toma manual y cancelación; detalle para Responsable de Programa y Administración, sin acceso automático de Integrantes.

**Presentación del historial:** más reciente primero; tres movimientos iniciales y «Ver historial completo», con tipo de acción visible.

**Ventana de ofrecimiento:** mostrar reunión, tiempo restante y facultades de operar y cerrar mientras tenga el control; ofrecer aceptar o rechazar.

**Ofrecimiento: errores y cambios:** reintentar una aceptación vigente tras fallo, comprobar resultados inciertos, informar si otra persona ya controla y retirar el ofrecimiento al cerrar la reunión.

**Elegir secundaria:** permitir elegir una persona elegible sin conexión, mostrar presencia cuando esté comprobada y aceptación pendiente, y permitir cambiar la elección. Para recibir el control automáticamente debe aceptar y estar conectada.

**Secundaria: cambio y presencia:** cancelar y avisar una invitación pendiente reemplazada; conservar la aceptación ante desconexión y distinguir conexión no comprobada. Si ya había secundaria aceptada y disponible durante el vivo, conservarla hasta que la nueva acepte.

**Cambio de secundaria:** estructura ASCII aceptada con secundaria actual, nueva invitación, explicación de continuidad y opciones para elegir otra persona o cerrar.

**Secundaria no elegible:** retirar la designación, avisar a coordinación y permitir elegir otra; mostrar si no hay secundaria aceptada. Una desconexión por sí sola no elimina la designación.

**Secundaria retirada:** avisar a la persona y registrar el cambio en el historial autorizado; mantener la nueva invitación pendiente y no presentarla como aceptación.

**Tareas en consulta de Programa:** mostrar responsable y colaboradores, fecha límite y vencimiento; en propuestas, autoría y «Pendiente de aprobación», sin ampliar el acceso a notas privadas ni edición.

**Consulta de tareas:** filtro por equipo; orden vencidas, pendientes y terminadas; propuestas pendientes de aprobación en un grupo separado.

**Filtro de tareas:** iniciar con todos los equipos autorizados, filtrar tareas, propuestas y cantidades juntas, y conservar la elección al volver del detalle.

**Tareas: vacíos y errores:** diferenciar equipo sin tareas, sin tareas pendientes y fallo de carga con reintento; conservar visibles las propuestas pendientes.

**Orden y grupos de tareas:** pendientes por fecha más cercana y sin fecha al final; terminadas plegadas con cantidad; grupos largos con tres elementos iniciales y opción de ver todos.

**Vista de tareas:** estructura ASCII aceptada con filtro, grupos de estado, propuestas separadas y terminadas plegadas.

**Consulta de puestos de Programa:** filtro por equipo conservado al volver; grupos sin asignar, por confirmar y confirmados con prioridad visible; diferenciar rechazo y reemplazo.

**Necesitan reemplazo:** grupo independiente con persona y respuesta anterior autorizadas; dentro de una misma prioridad precede a «Por confirmar».

**Vista de puestos:** estructura ASCII aceptada con filtro y grupos necesitan reemplazo, sin asignar, por confirmar y confirmados, con prioridad y detalle autorizado.

**Grupos de puestos:** hasta tres por grupo inicialmente, confirmados plegados con cantidad y recuentos actualizados al filtrar.

**Orden de puestos:** críticos, requeridos y opcionales dentro de cada grupo; ocultar grupos comprobados vacíos y conservar el estado específico sin puestos.

**Puestos compactos:** estructura ASCII aceptada con grupos por estado, orden por prioridad, hasta tres visibles y confirmados plegados.

**Formularios:** agregar automáticamente a asignados a quien cierra la tarea; explicar prioridad mediante ayuda desplegable; conservar datos y ventana ante fallo de guardado con reintento.

**Valores iniciales de puestos:** prioridad «Requerido» y cantidad 1, ambas modificables.

**Equipo y función de puestos:** preseleccionar el equipo del filtro y pedir elegir la función expresamente cuando haya varias.

**Agregar puestos:** seleccionar la única función disponible; explicar si no hay funciones y ofrecer agregarlas según permiso; tras guardar, cerrar y mostrar los puestos nuevos sin asignar.

**Consulta de disponibilidad:** el Responsable de equipo inicia la consulta para los días en que se necesitan personas. Distinguir este recorrido del formulario V1 de ausencias personales; falta decidir su continuidad.

**Consulta por lote:** Responsable de equipo puede elegir varios días o un patrón como todos los domingos de enero. Se conserva por separado el registro personal de días no disponibles.

**Fechas por lote:** previsualizar y permitir quitar fechas; mostrar nombre y horario de reuniones existentes y separar varias reuniones del mismo día.

**Lote: destinatarios y avisos:** seleccionar personas para todo el lote con ajuste por día; un aviso agrupado por destinatario; señalar ausencias registradas; el Responsable puede consultar la nota de una persona de su equipo según la decisión posterior.

**Destinatarios:** el Responsable los selecciona expresamente y puede ajustarlos por reunión, incluso con varias en una fecha.

**Ausencia ya registrada:** si la persona destinataria ya marcó el día como no disponible, la consulta toma esa respuesta sin pedirla otra vez; el Responsable de su equipo puede consultar la nota según la decisión posterior.

**Cambios de ausencia:** al quitar la ausencia, la consulta pasa a pendiente; al registrar no disponibilidad tras responder disponible, se aplica la regla de puesto futuro y avisos. Mostrar el origen de la respuesta; el Responsable de su equipo puede consultar la nota según la decisión posterior.

**Nota de ausencia:** el Responsable puede leer la nota de una persona de su equipo, además de la propia persona y Administración; el acceso de otros roles no se amplía por inferencia.

**Ausencia en varios equipos:** la ausencia personal se aplica a las consultas de todos los equipos en los que participa la persona ese día; conservar respuestas separadas por equipo y reunión.

**Ausencia retirada:** si la consulta queda pendiente, avisar solo si el lugar no fue ocupado; conservar una respuesta «No disponible» que la persona haya dado directamente por separado. Precisar ocupación y múltiples plazas.

**Ausencia retirada con reemplazo pendiente:** avisar también a la persona original; la primera aceptación válida ocupa la plaza. Si hay varias plazas y queda alguna libre, enviar el aviso. Mantener separados los estados y el historial.

**Plaza ocupada al abrir aviso:** indicar que está cubierta si no queda una plaza disponible; si queda otra de la misma función, permitir responder para ella.

**Sin puesto o función principal:** avisar igualmente si la consulta pasa a pendiente; si responde disponible, mostrar «Disponible · Puesto pendiente» hasta resolver la asignación.

**Revisión de consulta por lote:** selección masiva expresa con excepciones; resumen previo de fechas, reuniones y cantidad de personas; señalar ausencias con acceso a su nota para el Responsable autorizado.

**Horario posterior a consulta por fecha:** si respondió «Disponible» sin conocer el horario, avisar el nombre y horario de la reunión, pedir confirmación y mostrar «Pendiente de confirmar horario» hasta la respuesta.

**Consulta de reuniones habituales:** explorar bases o recurrencias con día y horario conocidos aunque no haya reunión o borrador; vincular respuestas a la reunión posterior según reglas y permisos.

**Bases habituales reutilizables:** permitir varias y vincular la respuesta solo a su reunión correspondiente; otra reunión el mismo día se consulta por separado. La consulta no crea borradores; las reuniones se crean expresamente.

**Horario de domingo por la mañana:** para la reunión habitual, un cambio dentro de la mañana como 10:00 a 11:30 no genera aviso ni reconfirmación; límites y otros cambios por precisar.

**Consulta y borradores:** consultar una base habitual no crea reuniones ni borradores; se vinculan las respuestas cuando una persona autorizada crea la reunión correspondiente.

**Crear desde base habitual:** elegir la base y resumir las respuestas que se vincularán; al pasar del domingo por la mañana a la tarde, aplicar la regla general de aviso y reconfirmación cuando corresponda.

**Bases: límites:** domingo por la mañana es antes de las 12:00 en Buenos Aires; editar una base afecta consultas nuevas y se advierte un posible duplicado de base y fecha.

**Posible duplicado:** ofrecer ver la reunión existente, crear otra o cancelar; las respuestas de la primera no se duplican en la nueva.

**Bases generales y de equipo:** Programa y Administración gestionan bases generales; Responsables las usan para consultar a su equipo y pueden crear bases propias de este.

**Reuniones propias:** Responsables pueden crear reuniones propias de su equipo, además de bases y consultas; visibilidad y publicación por definir.

**Reuniones de equipo:** Responsable puede crearlas y publicarlas directamente; las ven los integrantes de su equipo, Responsable de Programa y Administración, y puede invitar otros equipos. Las reuniones propias no se publican en la agenda pública; las reglas de invitación se precisan en V2.

**Reuniones de equipo: invitados:** fuera de agenda pública; el Responsable invitado acepta y la reunión se muestra a las personas asignadas de ese equipo, no automáticamente a todos sus integrantes.

**Gestionar equipo invitado:** su Responsable puede ver la reunión sin estar asignado y consultar a su equipo con nombre, fecha y horario. Sin Responsable, Programa o Administración pueden aceptar y organizar.

**Invitación entre equipos:** aviso con datos mínimos, aceptar o rechazar con motivo opcional, y aviso del resultado al organizador.

**Reunión con equipos invitados:** el organizador edita el programa general, cada Responsable invitado organiza su equipo y las notas internas mantienen su privacidad.

**Retiro de equipo invitado:** avisar cancelación pendiente, confirmar retiro tras aceptación y avisar a Responsable y asignados; conservar historial autorizado.

**Efectos de retirar un equipo:** retirar asignaciones y acceso otorgado por la invitación para la reunión futura; conservar historial, tareas y materiales sin borrarlos automáticamente ni afectar otros accesos.

**Tras retirar equipo:** sus tareas pendientes dejan de contar; el organizador puede revisar vinculación de tarea o material a otro equipo según permisos; una nueva invitación requiere aceptación.

**Reingreso y retiro en vivo:** una nueva aceptación no restaura asignaciones ni reactiva tareas automáticamente; se puede retirar un equipo durante el vivo con advertencia especial y efectos por definir.

**Retiro durante el vivo:** conservar lo realizado, mostrar actividades futuras/puestos/tareas afectados antes de confirmar y respetar facultades y control del vivo.

**Actividad al retirar equipo en vivo:** no interrumpir la actual automáticamente; quien controla decide continuar o cancelar. Señalar las futuras afectadas sin cancelarlas automáticamente.

**Actividades futuras afectadas:** señal «Revisar equipo», aviso a controlador y organizador, y vivo continúa mientras están pendientes sin cancelarlas automáticamente.

**Reunión propia de equipo:** si se llega a una actividad pendiente de revisar por retiro de un equipo invitado, quien controla puede iniciarla tras una advertencia. No extrapolar a reuniones principales.

**Advertencia de actividad en reunión de equipo:** identificar actividad y equipo autorizados, permitir iniciar sin segunda confirmación y mantener «Revisar equipo» mientras esté pendiente.

**Seguimiento de equipo pendiente:** quitar la señal al resolver; registrar el inicio con pendiente y dejar «Equipo sin resolver» en historial si llega así al cierre.

**Agenda pública:** las reuniones propias de equipo no se muestran en ella; su publicación es interna.

**Calendario:** identificar las reuniones de equipo, mostrarlas según acceso y dar a Programa y Administración filtro por tipo.

**Publicar reunión de equipo:** reutilizar la ventana de revisión adaptada; avisar a las personas asignadas del equipo invitado. Audiencia del equipo organizador pendiente.

**Avisos de publicación de reunión de equipo:** avisar solo a personas asignadas entre los integrantes del equipo organizador y del invitado, manteniendo separados los avisos de invitación.

**Cambios de asignación publicados:** avisar al agregar o retirar a una persona y agrupar cambios de una actualización en un aviso por persona según acceso.

**Aviso de asignación:** detallar cambios propios; enlazar a la reunión solo si conserva acceso, o mostrar resultado sin enlace restringido si lo perdió.

**Crear reunión de equipo:** preseleccionar el único equipo autorizado o pedir elección entre varios; base habitual opcional; crear borrador interno y publicar después.

**Crear desde base de equipo:** completar nombre y horario editables, mostrar fechas y respuestas correspondientes, y advertir si la fecha queda fuera del patrón sin bloquearla automáticamente.

**Cambios en reunión desde base:** editar solo la reunión; al cambiar fecha buscar respuestas de la nueva; indicar avisos o reconfirmación de horario según reglas acordadas.

**Bases propias:** varios días con horarios distintos; acceso al Responsable del equipo, Programa y Administración sin difusión automática a otros equipos; archivo sin borrar consultas anteriores.

**Gestión de base:** confirmar antes de archivar, permitir reactivar y avisar al editar que las consultas ya enviadas no cambian.

**Archivo y permisos de bases propias:** consultas enviadas siguen activas y vinculables; Responsable propietario y Administración editan, archivan y reactivan; Programa consulta y usa sin modificar por ese acceso.

**Canción y repertorio:** comunicar resultado parcial confirmado, reintentar solo el agregado y comprobar resultados inciertos antes de repetir.

**Entradas de canciones:** agregar al repertorio desde Repertorio, desde un bloque del cronograma o desde una canción de Biblioteca, con destino y permisos explícitos.

**Agregar canción: destino y regreso:** mostrar reuniones autorizadas, preseleccionar el bloque único y conservar el contexto del bloque de entrada; tras agregar, permanecer donde se inició.

**Canciones: confirmación y pendientes:** toast breve de éxito, aviso por duplicado y solicitud de letra ausente; permitir preparar repertorio antes de la reunión y precisar su publicación posterior y audiencias.

**Repertorio anticipado y letra:** al crear la reunión vincular y compartir el repertorio con equipos autorizados; advertir pero permitir repetición intencional en un bloque; advertir letra ausente y recordarla hasta un día antes del programa, con detalles pendientes.

**Recordatorio de letra:** uno solo el día anterior a Responsable de Música y a quien creó el repertorio; opción «No necesita letra» para instrumental.

**Aviso de letras:** uno por destinatario y reunión, con canciones pendientes agrupadas; excluir las resueltas o marcadas sin necesidad de letra antes del envío.

**Hora del recordatorio de letras:** hora personal el día anterior; sin Responsable de Música avisar a Programa y Administración además de la persona creadora; cancelar si se cancela la reunión. La excepción específica para letras ante cambios de hora se acordó después.

**Hora personal y letras:** ajustar el recordatorio aún no enviado; no reenviar uno ya recibido por cambio de preferencia; si el repertorio se crea tarde el día anterior, enviar cuando se cree si todavía corresponde.

**Letras: excepciones:** si la hora nueva ya pasó, enviar al cambiarla si corresponde; si se agrega otra canción sin letra después del aviso, avisar por esa nueva falta; «No necesita letra» se aplica a la canción en todas las reuniones.

**Marca de letra:** avisar al agregar una nueva falta después del recordatorio; «No necesita letra» quita avisos pendientes de esa canción en todas las reuniones y puede modificarlo quien esté autorizado a editarla.

**Avisos de letras en bandeja:** actualizar avisos no leídos, retirando solo la canción resuelta; si se desmarca «No necesita letra» y sigue sin letra, vuelve la advertencia.

**Avisos de letras resueltas:** retirar de bandeja el aviso no leído si queda vacío; conservar leído como antecedente; avisar nuevamente si tras el recordatorio se desmarca la excepción y falta letra.

**Confirmación de marca global:** antes de marcar «No necesita letra», explicar que afecta todas las reuniones y ofrecer confirmar o cancelar.

**Letra e importación:** advertir y recordar si falta la letra escrita, no por falta de enlaces; un enlace no sustituye el texto. Diseñar más adelante la importación de la base de ProPresenter provista por el propietario, sin presumir integración ni sincronización automática.

**Letra corregida y copia:** reflejar correcciones de Biblioteca en repertorios futuros y en curso autorizados; mostrar un icono accesible para copiar la letra completa con confirmación solo tras éxito.

**Letra durante y después:** actualizar la letra en reuniones en curso; preservar la versión de reuniones terminadas.

**Letra corregida durante el vivo:** actualizar la vista abierta con señal discreta, avisar a equipos autorizados agrupando por persona y conservar autor, fecha y versión anterior, incluida la que se usó en actividades ya realizadas.

**Repertorio anticipado:** se prepara cuando se necesita, sin bases de repertorio. Elegir base habitual y fecha o fecha/horario concretos; vincular y compartir con audiencia autorizada al crear la reunión. Los cambios de letra deben avisarse a Multimedia para revisar ProPresenter, sin modificarlo automáticamente.

**Revisión por Multimedia:** avisar a Responsables y personas asignadas de Multimedia; identificar canción, reunión y bloque, comparar letra anterior/nueva y ofrecer «Ya revisé el cambio». Agrupar reuniones autorizadas; no afirmar actualización automática de ProPresenter.

**Seguimiento de letra:** revisión compartida por reunión; nueva corrección vuelve a pendiente; acciones manuales separadas «Revisé la letra» y «Actualicé en ProPresenter». Sin Responsable de Multimedia, avisar a asignados, Programa y Administración.

**Seguimiento Multimedia:** Responsable o asignado autorizado puede marcar revisión y actualización manual en ProPresenter; actualizar también cuenta como revisión; registrar autor y hora; nueva corrección vuelve a pendiente.

**ProPresenter:** no ofrecer «No requiere actualización en ProPresenter»; Multimedia lo usará en el alcance actual y la confirmación de actualización sigue siendo manual.

**Archivos de ProPresenter — pendiente:** el propietario decidió posponer importación/exportación y examen de muestras hasta retomarlo expresamente. Mantener la confirmación manual ya acordada.

**Crear reunión principal:** no mostrar la leyenda de zona horaria; ofrecer vista previa opcional de actividades y tareas de la plantilla, y cantidad y detalle autorizado de respuestas para la base y fecha elegidas. Si falla la lectura, permitir reintentar. Advertir si existe otra reunión vinculada a la misma base y fecha; permitir continuar sin copiarle automáticamente esas respuestas. Personas confirmadas y creación sin plantilla se aclararon posteriormente.

**Crear reunión: serie y personas:** debajo de «Nombre de la reunión», ofrecer «Nombre de la serie» como campo opcional. Permitir crear sin plantilla. No copiar personas desde la plantilla: al vincular respuestas, mostrar a quien confirmó disponibilidad sin puesto como «Disponible · Puesto pendiente» y conservar el puesto concreto confirmado cuando corresponda. Si está ocupado, avisar al Responsable de equipo para resolverlo, sin reemplazar automáticamente.

**Series de reuniones:** el nombre opcional se muestra en cada reunión y permite agrupar y encontrar las reuniones de una misma serie. Quedan por definir creación, selección, cambios y visibilidad autorizada.

**Gestión de series acordada:** nombre del encuentro y nombre de serie son campos distintos; la serie es opcional. Sugerir series existentes, permitir crear una y advertir nombres repetidos. Cambiar la serie de una reunión no altera las demás; renombrar una serie completa requiere mostrar cantidad afectada y confirmar. Mostrar solo reuniones accesibles, con próximas primero y acceso a anteriores; cambio global para Responsables autorizados y Administración.

**Series: alcance y permisos:** renombrar actualiza también reuniones terminadas y registra autor y fecha; pueden hacerlo Administración, Responsables de Programa autorizados y el Responsable de equipo que creó una serie para reuniones de su equipo. Si hay reuniones inaccesibles, impedir cambio global y derivar a Administración sin revelar información privada. Confirmar al quitar una reunión publicada; en borrador guardar sin confirmación adicional. Conservar series vacías para reutilizarlas y no enviar avisos individuales por cambio de nombre.

**Series: consulta y archivo:** tocar la serie desde una reunión lleva a sus reuniones accesibles; el nombre también aparece en la agenda pública de una reunión principal publicada. Sugerir coincidencias aun con diferencias de mayúsculas. Permitir archivar y reactivar; conservar el nombre en reuniones. Mostrar números en las reuniones de la serie; la regla para próximas reuniones se aclaró después. **Pendiente:** futura función para unir series duplicadas; por ahora cambiar la serie de cada reunión individualmente.

**Numeración de series:** mostrar solo el número; asignar por fecha/hora y renumerar al cambiar fecha, insertar o quitar reuniones, conservando el número histórico de las terminadas. Pendiente resolver conflictos entre renumeración automática e histórico fijo.

**Conflicto de número histórico:** si una reunión nueva no puede numerarse cronológicamente sin repetir ni alterar un número terminado, advertir y dejarla sin número hasta que un Responsable resuelva. Pendiente diseñar cómo se resuelve.

**Numeración de series aclarada:** corresponde a la serie y no cambia el nombre de la reunión. Tomar el número de la última reunión finalizada y numerar las próximas por fecha desde ese número más uno; reajustar futuras al agregar, quitar o mover, incluso si sus cronogramas están publicados. Conservar números de reuniones finalizadas; publicar el cronograma no significa finalizar la reunión. El caso excepcional de carga en el pasado queda pendiente.

**Número de serie en pantalla:** mostrar serie y número juntos en la reunión y la agenda pública; sin serie no hay número. Un cambio solo de número no envía aviso individual. Antes de agregar una reunión que renumera otras, indicar la cantidad afectada sin filtrar datos privados. Si coinciden fecha y hora, el Responsable autorizado elige el orden, preservando números finalizados.

**Crear borrador principal:** pedir nombre, fecha y hora; serie, base y plantilla opcionales. Abrir el borrador al crearlo con confirmación breve. Proteger cambios al cerrar y conservar entradas ante errores; verificar resultado incierto antes de repetir. Advertir por posible duplicado con mismo nombre, fecha y hora sin impedir crear otra ni revelar información privada. Pendiente resolver creación si falla la carga de disponibilidad.

**Disponibilidad al crear:** si falla la carga de respuestas, permitir crear el borrador igual con advertencia; no afirmar que no existen ni que se vincularon. La nota persistente y el reintento dentro del borrador se precisaron posteriormente.

**Disponibilidad pendiente:** ofrecer reintento antes de crear; si se crea igual, mostrar nota persistente y botón «Reintentar carga» en Personas y puestos. Al volver, intentar en silencio; retirar la nota solo al vincular correctamente y confirmar con aviso breve. Si falla, conservar nota y cambios. Puesto ocupado: persona disponible y aviso al Responsable de equipo. Permitir publicar con advertencia expresa, excepción a bloqueo general por datos pendientes.

**Disponibilidad después de publicar:** mantener nota y reintento para responsables autorizados; pueden reintentar Programa, Administración y responsables de equipos afectados dentro de su ámbito. Al recuperar respuestas aplicar reglas de puestos y avisar a responsables afectados, sin pedir otra respuesta ni avisar solo por la recuperación. Tras finalizar, conservar advertencia histórica sin modificar asignaciones automáticamente.

**Disponibilidad parcial:** conservar lo recuperado, señalar y reintentar únicamente lo pendiente sin duplicados; detalle limitado al propio equipo y resumen para Programa/Administración según permisos. Avisar a cada Responsable cuando se recupere su equipo. Si la lectura completa confirma cero respuestas, decirlo y retirar error. Si cambia la fecha o base del borrador, consultar la nueva selección y no vincular respuestas de la anterior.

## Consolidación visual y mensajes — 10 de noviembre de 2026

**Fuente funcional:** [V2, sección 21](VERSION-2-ENTREGA-FINAL.md#21-consolidación-de-etapa-1-y-contraste-con-v1--10-de-noviembre-de-2026). Este resumen no sustituye el contrato ni convierte las capturas de referencia en diseño aprobado. La revisión fue estática; el navegador integrado no inició y no se recorrió la app local. Las capturas V1 revisadas son históricas.

| Situación | Presentación acordada o propuesta | Estado |
|---|---|---|
| Crear borrador o agregar canción | Confirmación breve tras guardarse; al agregar canción, regresar o permanecer en el lugar de origen acordado. | Acordado. |
| Copiar letra, guardar manualmente o enviar a revisión | Toast breve con mensaje específico si realmente ayuda. | Propuesta para revisar; no duplicar confirmaciones evidentes. |
| Autoguardado normal | Estado pequeño junto al título, sin toast por cada guardado. | Acordado. |
| Disponibilidad pendiente | Nota persistente en Personas y puestos y reintento; también advertir al publicar si sigue pendiente. | Acordado, incluso después de publicar. |
| Falla, resultado parcial o incierto | Mensaje persistente junto al trabajo con recuperación; comprobar antes de repetir si no se sabe qué se guardó. | Regla funcional acordada; presentación por flujo pendiente. |
| Publicar o confirmar una decisión relevante | Ventana contextual con acción y advertencias visibles; confirmación breve al terminar. Separar publicación guardada de avisos no enviados. | Acordado en esos recorridos. |

V1 ya usa Sonner y algunos toasts, pero no se constató cobertura en todos los recorridos. Evitar que tapen acciones o navegación, respetar lector de pantalla y movimiento reducido; no depender de un toast efímero para mostrar un error o un aviso que exige acción. El detalle de duración y posición se valida en los dispositivos.

```text
Reunión del domingo                      Guardado

Personas y puestos
! Disponibilidad pendiente
  No pudimos cargar las respuestas. [Reintentar carga]

...                              [Publicar]

                  [ Canción agregada ]  ← confirmación breve
```

**Conservación de V1:** el formulario actual incluye tipo, repetición semanal y opción de copiar indicaciones de plantilla. Su omisión en wireframes recientes no autoriza eliminarlos; revisar una presentación progresiva. V1 ya usa series tanto en reuniones como en mensajes: precisar alcance y efectos del cambio de nombre antes de implementar. La agenda pública con nombre/número de serie es una ampliación V2 acordada que requiere pruebas de privacidad. La importación y exportación de archivos ProPresenter continúa pausada; unir series duplicadas permanece pendiente.

**Siguiente paso:** revisar las preguntas de [V2, sección 21.6](VERSION-2-ENTREGA-FINAL.md#216-preguntas-y-riesgos-pendientes-para-revisión); las preguntas sobre cambiar fecha y hora con personas asignadas siguen pausadas hasta retomarlas.

**Revisión de creación y toasts:** conservar tipo y repetición semanal dentro de «Más opciones»; al elegir plantilla, copiar sus indicaciones (falta precisar si también se ofrecerá empezarlas vacías). Si la reunión se creó pero faltó copiar contenido, mostrar nota persistente y reintentar solo lo pendiente. Confirmaciones breves para copiar letra, guardar manualmente y enviar a revisión cuando aporten valor; el autoguardado normal no muestra toasts. Pendiente decidir el efecto del cambio de serie sobre predicaciones vinculadas; no se refiere a conversaciones privadas del Pastor.

**Serie y predicación:** al renombrar la serie compartida, reflejar el nombre en reunión y predicación, sin cambiar el título de la predicación. El propietario señala que repetir la serie en la predicación puede ser redundante; queda pendiente definir herencia y presentación cuando hay o no reunión vinculada.

**Serie sin repetir:** una predicación cargada dentro de una reunión toma automáticamente su serie y no la vuelve a pedir. Si se carga antes de vincularla a una reunión, se permite elegir una serie opcional. Evitar repetir la serie en el cronograma cuando ya se muestra en la reunión; el detalle independiente puede mostrarla. Pendiente resolver diferencias al vincular después.

**Al vincular predicación:** si las series difieren, una ventana permite elegir cuál usar; si solo la predicación tiene serie, proponer agregarla a la reunión; si ninguna tiene, vincular sin pedir más. Un cambio posterior en la serie de la reunión se refleja en la predicación vinculada. Si la reunión está publicada, explicar y confirmar siguiendo el flujo de publicación. Elegir una serie no renombra globalmente otra.

**Aclaración terminológica pendiente:** «predicación» en los apuntes anteriores fue una interpretación del campo «Mensaje» del catálogo de V1, no un campo del formulario de crear reunión ni una denominación confirmada por el propietario. Aclarar su significado y relación con la reunión antes de adoptar los detalles propuestos; no confundirlo con conversaciones privadas del Pastor.

**«Mensaje» aclarado:** el propietario confirmó que en el cronograma identifica la predicación o enseñanza de la reunión. Es distinto de las conversaciones privadas del Pastor. La etiqueta definitiva de interfaz y los casos de vinculación pendientes se revisarán sin inferir respuestas.

**Prioridad de la serie:** el propietario prioriza el nombre de la serie para agrupar y encontrar reuniones. Los nombres de mensajes son buscables y pueden repetirse legítimamente; no generar conflictos ni pasos adicionales solo por repetirlos. Las preguntas hipotéticas sobre un mismo mensaje en varias reuniones no son requisitos aprobados para avanzar.

**Wireframes de resumen revisados:** se aceptó la estructura ASCII para borrador, publicado y publicado con cambios en borrador, junto con ventanas de primera publicación y comparación. Mantener estado de guardado diferenciado de publicación, hasta tres asuntos con expansión y acciones según permiso. Es dirección funcional de baja fidelidad, no aprobación de colores ni certificación de la aplicación.

**Cronograma y horas:** mostrar final previsto; al insertar una actividad recalcular horas posteriores; conservar «Tiempo libre» con duración; los cambios del borrador no alteran el publicado antes de confirmar. Pendiente confirmar el recálculo al modificar la duración de una actividad existente.

**Duración modificada:** al cambiar la duración de una actividad existente en el borrador, recalcular automáticamente las horas siguientes y el final previsto; no modificar el publicado hasta confirmar los cambios.

**Mover bloques:** el propietario prefiere arrastrar; recalcular horarios y mover con el bloque su contenido asociado, conservando accesibilidad por teclado. Sin toast «Deshacer» para reordenar: se vuelve a arrastrar. En fallo de guardado avisar y proteger el trabajo. Deslizar para borrar y hacia abajo para actualizar son propuestas para revisar, con protección de borrador y pruebas táctiles.

**Gestos acordados:** deslizar un bloque hacia la izquierda revela «Borrar» y tocarlo ejecuta la acción; si contiene canciones, tareas o indicaciones, mostrar antes una ventana explicativa de confirmación. Ofrecer «Borrar» también en el menú. No añadir gesto propio de bajar para actualizar: el propietario lo descartó. Probar interacción con actualización nativa del navegador y proteger cambios no guardados. Arrastre por manija y alternativas accesibles se mantienen.

**Borrar bloque:** quitar canciones del bloque conservando Biblioteca; mostrar tareas e indicaciones asociadas y advertir que se quitarán del borrador. Recalcular horas y final previsto; no cambiar el publicado antes de confirmar. Si falla el guardado, avisar y conservar o permitir recuperar contenido. Precisar efecto de referencias y tareas compartidas sin inferir borrado global.

**Tareas al borrar:** si solo pertenecen al bloque, quitarlas de la preparación de esa reunión; si están vinculadas también a otro bloque, conservarlas allí. Mantener historial de tareas terminadas. Bloque sin canciones, tareas ni indicaciones: tocar «Borrar» lo quita directamente sin segunda ventana; respetar borrador/publicado y recuperación ante fallo.

**Agregar actividad:** permitir insertar entre actividades o al final. Abrir ventana para elegir tipo y cargar nombre y duración; dejar datos adicionales para cuando se necesiten. Al agregar, cerrar y ubicar la nueva actividad; al cancelar, no crear una actividad vacía. Recalcular horas posteriores sin modificar el publicado.

**Ventana de actividad:** proponer como nombre el tipo elegido, editable; duración en minutos con opción horas/minutos; errores junto al campo y conservar lo escrito. Si falla conexión, mostrar actividad «Sin guardar» y ofrecer reintentar. Indicar claramente cuando actividades o final previsto caen al día siguiente.

**Programa general y personal — exploración solicitada:** V1 tiene filtros «Todo», «Mío» y «Mi equipo» sobre la consulta de un mismo cronograma para cuentas vinculadas a una persona; código observado, funcionamiento y permisos sin prueba en esta sesión. El propietario quiere revisar una vista general y otra personal. Alcance, presentación y datos del programa personal pendientes de definir; no suponer un cronograma independiente. Las preguntas sobre paralelas quedan pausadas.

**Tres vistas de programa:** «Programa general», «Mi programa» y «Mi equipo». La personal reúne actividades y tareas propias e identifica equipos/funciones; si está vacía ofrece volver al general. Mi equipo muestra también todas las tareas del equipo y permite a integrantes marcar las generales según las facultades correspondientes. Diferenciar tareas generales y particulares; acceso y acciones pendientes de precisar y verificar.

**Mi equipo: misma pantalla:** mostrar todos los equipos de la persona con hasta tres tareas por equipo y expansión de las restantes. Ver estado y persona asignada de tareas particulares del propio equipo; en generales ofrecer «Me encargo» y mostrar quién terminó y cuándo. Si se comprobó que no hay tareas, mostrarlo. Precisar efectos de encargarse, permisos, avisos y concurrencia.

**«Me encargo» en tareas generales:** mostrar quién se encarga y permitirle dejar de hacerlo; si dos personas lo intentan, gana la primera aceptación válida y se avisa a la otra. Otra persona autorizada del equipo puede terminar la tarea y se registra quién y cuándo. Las listas expandidas ofrecen «Ver menos».

**Tareas por equipo:** mostrar pendientes primero y priorizar vencidas o próximas a vencer cuando haya fecha. Abrir detalle sin salir de la reunión. Permitir reabrir tareas generales a persona autorizada conservando historial. Si falla la carga, mostrar error y reintento, no una lista vacía.

**Mi programa: decisiones iniciales:** mostrar el vencimiento de tareas relacionadas aunque sea anterior a la reunión y reunir bajo cada actividad las funciones propias de varios equipos. El propietario pidió wireframes antes de decidir ubicación de tareas, confirmación y explicación de horarios filtrados.

**Mi programa: estructura aceptada por ahora:** tareas vinculadas debajo de la actividad, otras en sección propia, funciones de varios equipos juntas, respuesta pendiente accesible y horas originales con aviso de vista filtrada. Sujeta a revisión del recorrido completo; no es diseño visual final.

**Participación por reunión o bloques:** el propietario plantea que Responsable asigne una función para toda la reunión o para bloques, según el encuentro; revisar también eventos de varios días. V1 documenta como decisión futura eventos que agrupan jornadas y tienen cierre explícito, pero el documento de módulos no los da por implementados. Hay puestos y responsables por actividad en código; diseñar alcance, vista personal, confirmaciones y permisos. Las preguntas previas de confirmación quedan pausadas.

**Participación de jornada y evento:** el Responsable puede elegir toda la reunión o actividades específicas; en eventos, todo el evento o jornadas elegidas. Se desea señalar alcance incluso antes de que exista reunión; si son momentos específicos, elegir bloques cuando se arme. En eventos largos, permitir equipos técnicos por algunos bloques, turnos con cambios de integrantes, bandas distintas por Alabanza y personas invitadas por un día, sin presumir altas permanentes. Detalles de asignación, confirmaciones, privacidad y permisos pendientes.

**Plantillas: equipos técnicos en toda la reunión:** el propietario propone que quien arma el programa pueda predefinir en una plantilla que áreas técnicas participen durante toda la reunión, evitando marcar cada bloque. Cada Responsable técnico puede modificar lo de su área y se notifica al Responsable de Programa. Precisar alcance y permisos; pausar las cinco preguntas anteriores hasta cerrar esta definición.

**Autonomía técnica acordada:** la plantilla indica áreas necesarias toda la reunión sin elegir ni confirmar personas. Cada Responsable técnico organiza turnos, personas y bloques de su propia área directamente, sin aprobación de Programa; se notifica al Responsable de Programa. Cambiar la reunión no modifica la plantilla. Cada Responsable puede modificar directamente la configuración de su área en la plantilla; sus cambios rigen para reuniones nuevas por defecto y anteriores solo con selección explícita autorizada.

**Eventos largos:** mostrar «Falta elegir actividades» cuando se definieron momentos específicos antes de armar el programa. Permitir turnos por horario, bandas distintas por bloque de Alabanza y colaboradores por un día con nombre y función sin cuenta o membresía permanente obligatorias. Pendiente confirmar efecto de agregar actividades a una asignación de toda la reunión.

**Toda la reunión y actividad nueva:** la responsabilidad cubre actividades agregadas después sin reasignar. Si la nueva actividad incluye una canción u otro contenido que la persona responsable deba pasar, enviarle un aviso para que revise. Precisar momento respecto de publicación, relevancia, turnos y destinatarios.

**Avisos de actividad nueva:** notificar al publicar los cambios de borrador o al confirmar el cambio en vivo; agrupar actividades de una publicación por persona y dirigirlas según turno. Para colaboradores sin cuenta, indicar al Responsable que debe avisarles personalmente. Verificar entrega y reintentos.

**Turnos:** se interpretó el «sí» del propietario como acuerdo con las cinco propuestas: vista y edición conjunta por Responsable del equipo; advertir tramos descubiertos; permitir solapamiento; notificar cambios de turno con horarios anterior/nuevo a la persona con cuenta; destacar turno propio en Mi programa. Rectificar si indica otro alcance.

**Cobertura técnica por horario:** advertir tramos sin persona solo donde se necesita el equipo; si hacen falta varias personas, indicar cuántas faltan. Mostrar a Mi equipo y Programa según permisos. Error de lectura se muestra con reintento, nunca como tramo descubierto comprobado. Precisar estados de confirmación y fórmula de cobertura.

**Estados de turnos:** distinguir sin asignar, asignado pendiente y confirmado; al rechazar, dejar tramo disponible para reemplazo e historial. Para dos personas, mostrar por ejemplo «1 confirmada · 1 pendiente de confirmar». Responsable registra confirmación de colaborador sin cuenta con autor y fecha. Precisar cálculo y permisos.

**Confirmación por alcance:** toda la reunión se confirma una vez; varias actividades específicas se agrupan en una ventana con respuestas individuales. Rechazar una no anula las demás. Mostrar funciones coincidentes identificadas por equipo y enviar un aviso agrupado por persona y publicación.

**Eventos de varios días:** se interpretó el «ok» como aprobación de pantalla general con jornadas y programa propio por jornada; vista personal con jornadas asignadas y horarios; aviso a asignados de jornada cambiada sin pedir respuestas de otras; cierres por jornada y cierre explícito del evento. Corregir si el propietario indica otro alcance.

**Jornada de evento:** aceptados los accesos General/Mi programa/Mi equipo, actividades primero, nombres dentro del detalle y programa en preparación sin ocultar turnos/tareas existentes. El propietario propone en Mi equipo de eventos ventanas separadas de Turnos y Tareas que muestren todos los elementos, para evitar pantallas largas; revisar ergonomía móvil y conservar aparte la decisión de tres tareas para reuniones habituales.

**Mi equipo en eventos largos acordado:** equipos en la misma pantalla y ventanas separadas con todos sus turnos o tareas autorizados. En móvil, ventana casi a pantalla completa y desplazable, con título y cierre accesibles. Al cerrar volver al lugar anterior; al regresar del detalle mantener lista. En reuniones habituales conservar por ahora tres tareas por equipo y expansión; precisar cómo distinguir casos.

**Ventana de turnos:** ordenar por hora; Responsable edita persona u horario desde la ventana y puede asignar directamente un tramo descubierto; integrantes consultan sin editar salvo facultad adicional. El propietario pidió un ejemplo de tramos en que el equipo no se necesita; rige la regla general de advertir solo faltantes en horarios necesarios.

**Franjas sin necesidad:** mostrar el horario y «No se necesita [equipo]» cuando esté comprobado; no marcarlo como faltante. Un fallo de lectura no demuestra que el equipo no se necesite.

**Excepción por actividad:** Programa indica equipos necesarios y el Responsable técnico puede marcar para su propia área que no se necesita en una franja aunque la plantilla la incluya toda la reunión; avisar a Programa. Antes de confirmar mostrar personas asignadas afectadas. Al volver a necesitar el equipo, indicar lo pendiente distinguiendo sin asignar de pendiente de confirmar. Efectos concretos sobre turnos y avisos a personas pendientes de definir.

**Efectos de excepción:** ajustar el turno que cubre la franja que deja de necesitarse, avisando horario anterior y nuevo; sin cuenta recordar aviso personal. Si se vuelve a necesitar, dejar franja pendiente de asignación sin restauración automática. Sin persona asignada se puede confirmar y avisar a Programa. Precisar división de turnos interiores y otros casos.

**Pausa en medio de un turno:** registrar que el equipo no se necesita, pero mantener el turno continuo sin dividir ni ajustar y sin avisos por la pausa. Esta decisión del propietario reemplaza la propuesta de dividirlo y notificar; no extrapolarla a pausas al inicio o final. Quedan por definir excepción que cubre todo el turno, varias personas e historial.

**Excepción que modifica turnos:** si cubre todo el turno, retirarlo de la jornada y avisar a la persona; mostrar todas las personas afectadas antes de confirmar y guardar turno anterior y autor en historial. Una pausa interna mantiene el turno y no genera avisos.

**Excepción al comienzo:** ajustar la hora de inicio del turno y avisar a la persona con horarios anterior y nuevo; mantener historial. La pausa interna sigue sin modificar el turno ni generar avisos.

**Agregar turno:** seleccionar integrante o colaborador por un día, permitir horarios libres y final al día siguiente. Validar fecha y hora completas, conservar entradas y mostrar error en el campo. Al guardar confirmado, aviso breve «Turno guardado» y regreso a la lista.

**Asignar turno:** respetar disponibilidad confirmada con horario conocido; si no se conocía, pedir confirmación del horario. Advertir indisponibilidad y mostrar turnos superpuestos para revisión. Colaborador por un día: nombre y función mínimos, otros datos opcionales, sin exigir cuenta ni membresía. Verificar excepciones y permisos.

**Colaborador por un día:** agregar y asignar en una ventana; nombre y función mínimos, mostrar coincidencias autorizadas sin fusionar, reutilizar en turnos del mismo evento. Sin cuenta, indicar al Responsable comunicación personal. Conservar participación histórica sin agregarlo automáticamente al equipo permanente; precisar privacidad y accesos.

**Privacidad de colaborador:** nombre y función visibles para equipo autorizado; teléfono y nota privada solo Responsable del equipo y Administración; indicaciones compartibles se cargan aparte. Si colabora en dos equipos, cada Responsable ve nombre y función. Permitir vincular historial si después se incorpora, sin fusión automática.

**Crear evento:** pedir nombre y agregar jornadas con nombres propios; permitir comenzar con una y agregar más luego. Una nueva jornada inicia en borrador sin modificar las publicadas. Orden automático por fecha/hora, sin arrastre.

**Primera pantalla de evento:** nombre de evento; jornada opcional con nombre propio opcional y, al crearla, fecha y hora requeridas. Advertir coincidencia de jornada sin bloquear. Al crear, abrir el evento y confirmar brevemente. La pantalla de agregar jornadas posteriores se revisa por separado.

**Agregar y copiar jornada:** el propietario acepta agregar jornada desde la pantalla general del evento y quiere que, si la primera tiene contenido, se ofrezca duplicar sus bloques al crear otra. La nueva queda en borrador y se puede adaptar; contenido exacto y personas quedan por definir, sin copiar confirmaciones por inferencia.

**Copiar jornada:** el «ok» se interpretó como copiar nombres, orden, duración, indicaciones y canciones, recalcular horas y elegir jornada de origen; ajustar en borrador. La copia de personas quedó pendiente de elegir entre no copiar o copiar con confirmación pendiente.

**Corrección de copia de jornada:** copiar bloques sin canciones; reemplaza el apunte anterior que incluía canciones. La regla de personas quedó pendiente de aclaración porque el propietario mencionó no copiarlas y también copiarlas con confirmación.

**Personas al crear jornada aclarado:** no copiarlas de la jornada origen; mostrar a las personas previamente asignadas por Responsable y disponibles para la fecha según el alcance de su respuesta. El propietario quiere preguntar si participan en el evento o la reunión para evitar confusiones; falta precisar presentación, momentos y confirmación. No copiar canciones.

**Elegir evento o reunión:** permitir elegir ambos con horarios diferentes y también superpuestos, con advertencia de superposición. Si la disponibilidad se dio sin conocer el evento, presentar la elección y dejar pendiente la participación en el evento hasta responder; no asumir confirmación.

**Corrección de superposición:** encuentros con mismo inicio y fin: elegir solo uno. Evento de todo el día con reunión habitual más corta dentro: permitir elegir ambos. Reemplaza la propuesta general de permitir ambos en cualquier cruce. Otros solapamientos y organización de turnos pendientes.

**Evento y reunión: turnos:** Responsable puede programar turnos antes o después de la reunión; advertir si coinciden mostrando horarios. Permitir elección de ambos ante cruces parciales con advertencia; elegir solo uno ante idénticos inicio y fin. Elegir jornadas de un evento y, al cambiar respuesta, avisar a Responsable y liberar para reemplazo la parte abandonada.

**Consulta de evento:** ventana agrupada por jornada y equipo, con «Puedo», «No puedo» o responder después por cada uno. Permitir respuesta parcial y cambio individual. Si corresponde reconfirmar un horario cambiado, mostrar anterior y nuevo solo para jornada/equipo afectados sin alterar respuestas de otras jornadas.

**Guardar consulta de evento:** guardar selecciones y dejar pendientes las restantes; cerrar sin error si no hay elección. Si falla, conservar selección y ofrecer reintento; al confirmar, aviso breve y regreso al origen. Pendientes accesibles desde Mi programa.

**Publicación por jornada:** cada jornada se publica por separado con ventana de revisión de actividades, pendientes y destinatarios; mostrar estados independientes. Los cambios de una publicada se preparan en su borrador y se revisan para publicar. Agrupar aviso por persona y publicación. Audiencias y agenda pública pendientes.

**Agenda pública de evento principal:** mostrar solo jornadas publicadas con nombre del evento, nombre/fecha/horario de jornada y serie/número si corresponde, conservando límites de privacidad. Jornadas borrador y reuniones propias de equipo no aparecen.

**Cancelación y restauración — pedido acordado:** cancelar jornada independientemente, confirmar consecuencias, retirar publicada de agenda, conservar historial y no alterar otras jornadas. Administración puede restaurar jornada eliminada. Al cancelar/borrar reunión o jornada, esperar 30 minutos antes de avisos de cancelación; si se restaura dentro, evitar notificaciones de cancelación y reactivación. El propietario también pidió avisar al reactivarse: precisar destinatarios y tratamiento después del plazo, cancelación versus eliminación, permisos y efectos durante la espera.

**Corrección: cancelación diferida:** la reunión o jornada publicada sigue en agenda pública durante los 30 minutos; la cancelación se hace efectiva al vencer el plazo, momento en que se retira y se envían avisos. Administración y Responsable de Programa pueden restaurar. Si restauran dentro del plazo, no enviar cancelación ni reactivación; si se restaura después del aviso de cancelación, enviar aviso inmediato de reactivación a los destinatarios correspondientes, una vez por persona. Aplica a reuniones y jornadas sin alterar otras jornadas.

**Urgencia al cancelar:** mostrar cuenta regresiva y Restaurar a Administración/Programa. Si faltan 30 minutos o menos para el inicio de una reunión/jornada aún no iniciada, cancelación y avisos inmediatos; si falta más, espera de 30 minutos. Si falla algún aviso, mostrar pendientes y reintentar sin recancelar. Caso ya iniciado pendiente.

**Restauración:** tras cancelación inmediata, avisar reactivación; restaurar última versión publicada a agenda, conservar asignaciones respetando respuestas cambiadas y dejar pendiente el reemplazo si alguien rechaza. El caso durante el vivo se revisó por separado como interrupción.

**Cancelar durante el vivo:** el propietario eligió revisar este recorrido por separado, no aplicar automáticamente la cancelación inmediata; proteger actividades y tiempos reales y definir cierre, permisos y avisos.

**Interrumpir jornada en vivo:** conservar actividades y tiempos realizados; quien controla elige finalizar o marcar interrumpida la actividad actual; registrar pendientes como no realizadas sin borrarlas y avisar a asignados tras confirmar. Cierre, permisos y posible reanudación pendientes.

**Interrupción: facultad y reanudación:** solo Administración o Responsable de Programa puede interrumpir; propietario pide opción de «renovarla», interpretada como reanudarla. Mostrar estado en agenda autorizada, aviso sin detalles internos y reintento de avisos fallidos. Pendiente coordinar decisión de actividad en curso si controla otra persona.

**Coordinar interrupción:** Administración/Programa inicia; si controla otra persona, solicita que indique fin o interrupción de actividad y luego confirma. Si controla quien interrumpe, una ventana; si no hay respuesta, Administración/Programa resuelve. El vivo sigue mientras la interrupción está pendiente.

**Reanudar jornada:** Administración o Responsable de Programa puede reanudar; conservar tiempos reales y ajustar horarios al continuar. Solo persona autorizada continúa; actividades no realizadas vuelven a pendientes y se avisa a asignados. Precisar horarios ajustados, actividad de continuación y control.

**Continuar tras interrupción:** al dar «Continuar», el cronograma muestra horarios de reloj ajustados desde la reanudación y recalcula el tiempo estimado/final previsto, conservando tiempos reales previos. Precisar proyección a publicado, duración restante y actividad de continuación.

**Continuación acordada:** todas las personas autorizadas ven en el cronograma vivo los horarios recalculados. Persona autorizada elige continuar la actividad o pasar a otra; al continuar se suma tiempo ejecutado antes y después, y si cambia se conserva historial de interrupción. Avisar a asignados con acceso autorizado al vivo.

**Tiempo restante al reanudar:** calcular lo previsto menos lo ya ejecutado; permitir ajuste autorizado. Si hubo exceso, mostrarlo y permitir estimar tiempo adicional. Recalcular enseguida el final y señalar que horas futuras son estimadas; no contar la pausa como ejecución.

**Interrupción pendiente:** esperar dos minutos la respuesta del controlador; al responder avisar a quien solicitó. Actualizar si cambia actividad; cancelar solicitud deja el vivo funcionando sin aviso de interrupción. Registrar solicitante y confirmante. Temporizador distinto del traslado de control.

**Interrumpir no es cerrar:** jornada interrumpida y reanudable no está cerrada; Administración/Programa puede cerrarla definitivamente por acción separada. Conservar pendientes como no realizadas, avisar a asignados y generar feedback 10 minutos después del cierre efectivo, no por pausa reanudable.

**Cierre del evento:** cada jornada conserva estado y cierre propios. Cuando todas estén cerradas o canceladas, Administración/Programa puede cerrar el evento explícitamente tras revisar resumen. Jornadas en vivo o interrumpidas reanudables deben resolverse antes. Precisar borradores y futuras jornadas.

**Confirmar cierre del evento:** resumen con jornadas y estados, resolver borradores y publicadas futuras antes de cerrar; explicar que no se borran programas o historial. Mantener consulta autorizada; ante fallo conservar estado y permitir reintento.

**Reabrir evento:** Administración/Programa puede reabrir tras confirmación. Jornadas conservan sus estados; registrar autor y hora. No enviar aviso general solo por reabrir; cambios posteriores siguen sus reglas de aviso.

**Cancelación pendiente al cerrar evento:** bloquear el cierre mientras se espera cancelación; mostrar estado y tiempo restante, actualizar al restaurar y reintentar si no se puede comprobar una jornada. El propietario aclaró después que la salvaguarda también aplica al evento completo.

**Salvaguarda para evento completo:** el propietario confirmó que también se aplique a eventos, además de reuniones y jornadas. Precisar urgencia, efectos por jornada, avisos, restauración y jornadas en vivo o cerradas; cancelar una jornada no cancela automáticamente el evento.

**Cancelar evento completo:** distinguir acciones «Cancelar jornada» y «Cancelar evento». La próxima jornada aún no iniciada determina espera o inmediatez de 30 minutos. Cancelar jornadas futuras y conservar terminadas; restaurar solo las afectadas por esa cancelación. Un aviso por persona, aunque participe en varias jornadas; resolver interrupción de jornada en vivo antes de cancelar evento.

**Ubicación de acciones de cancelación:** el propietario no quiere «Cancelar jornada» o «Cancelar evento» al lado de «Ver jornada»; deben ser encontrables pero requerir un paso adicional consciente, también en reuniones. Posteriormente aceptó «Más acciones» y se respondieron las preguntas sobre la ventana.

**Cancelar desde Más acciones:** el propietario aceptó acceso visible «Más acciones» en evento, jornada o reunión, con la cancelación de ese ámbito y después ventana de consecuencias y confirmación. Separar de Ver jornada y respetar permisos.

**Cancelar evento: confirmación:** mostrar jornadas afectadas/no afectadas y cantidad de personas sin duplicados; añadir una segunda ventana «¿Estás seguro?» por pedido del propietario. Sin jornadas futuras, indicar que no hay pendientes y no ofrecer cancelar. Aclarar si la mención de 30 minutos mantiene la excepción de inmediatez cercana al inicio.

**Plazo de evento aclarado:** se mantiene la excepción: si la próxima jornada aún no iniciada comienza en 30 minutos o menos, cancelar y avisar inmediatamente; si falta más, esperar 30 minutos.

**Confirmación de cancelación:** segunda ventana «¿Estás seguro?» para reunión, jornada y evento completo; al cancelar una jornada aclarar que las demás no cambian. Durante espera mostrar contador y Restaurar en la pantalla correspondiente a personas autorizadas.

**Lectura consolidada de cancelación:** reunión, jornada y evento acceden por Más acciones, resumen y segunda confirmación. Si faltan más de 30 min para inicio aplicable, espera de 30 min con lo publicado en agenda; con 30 min o menos, inmediata. Restaurar dentro evita avisos; después de cancelación avisada se avisa reactivación. En evento usar próxima jornada no iniciada, afectar futuras y conservar terminadas; resolver vivo por interrupción. Pendientes: distinguir borrar/cancelar, fallos o envíos parciales, simultaneidad y estados no previstos. Revisión documental, no implementación.

**Pendientes de cancelación cerrados:** cancelar conserva para restaurar; eliminar definitivamente es acción distinta solo para Administración, con doble confirmación, y alcance real de borrado pendiente. Si se restaura durante envío, detener cancelaciones no enviadas y avisar reactivación solo a quien recibió cancelación; entrega desconocida requiere revisión sin duplicar. Cancelar evento incluye jornadas futuras en borrador sin avisos de publicación; sin jornadas futuras no ofrecer cancelar. En carrera entre vencimiento y restauración gana una sola operación registrada; resultado incierto se comprueba antes de repetir. Estas son decisiones de diseño sujetas a pruebas.

## Continuidad consolidada — etapa 1

La lectura funcional vigente y los pendientes reales están en [V2, sección 22](VERSION-2-ENTREGA-FINAL.md#22-lectura-consolidada-y-continuidad-de-etapa-1). Este archivo sigue siendo referencia visual, no diseño final. En la próxima sesión, mantener wireframes ASCII de baja fidelidad, reutilizar lo verificado en V1 y distinguir diseño de implementación. Importación/exportación ProPresenter sigue pausada; no reabrir preguntas ya resueltas. Priorizan recorridos completos, permisos, privacidad y comportamiento real de borrador/publicado/vivo.

**Cambio de horario con asignaciones — decisión posterior:** hasta una hora inclusive, avisar es opcional para quien modifica; más de una hora, avisar y pedir nueva confirmación a quienes ya habían confirmado. Conservar historial, preparar el cambio en borrador y comunicarlo al publicar. Precisar fecha, destinatarios y fallos; no asumir implementación V1. Véase la sección 22.4 del documento funcional.

**Cambio de día:** siempre avisar a las personas afectadas, aun si la hora no cambia. La nueva confirmación para este caso queda por aclarar. Continuar con todas las preguntas necesarias y pasar al tema siguiente al cerrar cada consulta.

**Cambio de día y confirmación:** se avisa siempre y quienes ya habían confirmado deben volver a confirmar; la respuesta anterior se conserva en el historial.

**Paralelas independientes:** tienen horarios y cronómetro de vivo propios; la persona asignada las ve en Mi programa y Mi equipo. La habilitación del Responsable de Programa a integrantes de su equipo cubre todas las paralelas de la reunión; se mantiene advertencia por cruces parciales. Diferenciar de un bloque principal con partes como los ejemplos de Bautismo o Santa Cena; detalles y visibilidad general en revisión, véase sección 22.5 funcional.

**Bloques con partes:** secuenciales; duración total suma las partes, con recálculo posterior. En vivo se avanza parte por parte y luego al siguiente bloque. Personas autorizadas pueden crear nombres y guardar plantillas. Se propusieron partes editables para Santa Cena y el propietario aceptó los ejemplos; interpretación provisional sujeta a corrección. Son distintos de actividades paralelas independientes.

**Plantillas de bloques compartidas:** disponibles para quienes pueden preparar programas; cambiar una instancia afecta solo esa reunión. Pueden contener indicaciones y tareas. Editar la plantilla afecta nuevas instancias por defecto; actualizar anteriores requiere selección explícita.

**Tareas de plantilla:** pueden recordar equipo, persona específica y plazo relativo a la reunión. Faltan reglas de aplicación y recuperación ante persona no disponible o cambios de fecha.

**Al aplicar tareas de plantilla:** persona recordada solo sugerida; tarea o nota puede no tener responsable. Si la persona sugerida no está disponible, crear la tarea sin asignar y advertir para elegir otra. El plazo relativo se ajusta al cambiar la fecha de la reunión.

**Tarea general y plazo:** integrante autorizado puede tomarla con «Me encargo» y terminarla. Si el plazo de plantilla calculado ya pasó, se pide elegir otro plazo.

**Plazos pendientes:** permitir «Sin plazo», ajuste individual o común a varias tareas; si se cierra sin resolver, crear sin plazo y dejar pendiente la asistencia indicada por el propietario, cuya presentación requiere aclaración.

**Paralelas y distinción visual:** quienes participan en ambas ven el detalle completo; quien no participa y no tiene habilitación especial solo ve «Otra actividad en curso», sin detalles. Explorar colores distintos como complemento de texto y formas, sin depender solo del color ni revelar contenido; alcance y estados por definir.

**Aclaraciones:** colores asignados automáticamente con señal adicional accesible; mostrar referencia genérica de actividad paralela también antes del vivo. «Asistencia pendiente» en plazos se corrigió a **advertencia pendiente**.

**Idea pendiente: contador de turnos en espacio personal.** Mostrar tiempo hasta el inicio de cada turno o participación y avisar previamente; tres o cuatro horas son ejemplos, no un plazo decidido. Precisar canal, antelación, varios turnos y cambios. «Mi espacio» enlaza a Inicio en el menú V1; el contador no está verificado. Quedó en pausa la consulta sobre control del vivo paralelo.

**Contador de turnos:** para eventos, no reuniones habituales. Aviso previo también con la aplicación cerrada como capacidad futura por diseñar; tres horas por defecto, ajustable por persona. No se decidió todavía cómo resumir varios turnos.

**Varios turnos:** mostrar el más cercano con acceso a los demás; preferencia personal general con excepción por turno. Si la asignación llega dentro del plazo elegido, avisar entonces. Canal y entrega siguen por definir.

**Turno personal:** cambios de horario actualizan el contador y generan aviso, además del recordatorio; cancelación o reasignación retira el turno y avisa a la persona anterior. Durante el turno mostrar «Tu turno está en curso» hasta que termine.

**Vivo paralelo:** cada actividad puede tener controlador propio; Responsable de Programa y Administración pueden intervenir. El programa principal puede terminar mientras la paralela sigue funcionando; precisar cierre definitivo de reunión y feedback.

**Feedback por programa:** reunión en curso mientras siga una paralela; cada programa dispara su propio feedback diez minutos después de su cierre. Responsable de Programa elige controlador. Precisar destinatarios y deduplicación.

**Feedback por participación:** una solicitud separada por cada programa en que participó la persona; cada una consulta solo sobre ese programa. Una paralela cancelada sin realizarse no genera feedback.

**Control paralelo:** cesión a persona habilitada y recuperación siguen las reglas del vivo principal. El control se limita a la actividad autorizada, salvo permisos adicionales.

**Regla rectora de programas paralelos:** independientes, con tiempos propios y la misma metodología e interacción que el programa principal; aviso de existencia sujeto a visibilidad acordada. El principal puede continuar aunque otro se extienda. No introducir reglas ni preguntas duplicadas; aplicar reglas de cruces ya acordadas y conservar feedback y controles independientes. No se decidió un final estimado global.

**Agregar programa paralelo:** dirección aceptada desde la reunión mediante «Agregar programa paralelo», nombre e inicio, y luego el mismo editor que el principal. Respetar privacidad y borrador/publicación; pendiente precisar permisos y estados.

**Eliminación y registro:** Administración puede eliminar cualquier reunión, una jornada o un evento completo con doble confirmación; se conserva un registro histórico. Canciones permanecen en biblioteca. Contenido, acceso y recuperación del registro pendientes de definir.

**Histórico de eliminación:** conserva programa y horarios, asignaciones, tareas y estados y feedback recibido; solo Administración consulta. No permite restaurar la reunión.

**Efectos de eliminación:** avisar a personas asignadas de reunión futura publicada; eliminar una jornada deja intactas las demás; eliminar evento retira todas sus jornadas de la vista y conserva histórico administrativo, incluidas terminadas.

**Eliminación:** cerrar primero una reunión en vivo; esperar 30 minutos para reunión futura publicada; un solo aviso por persona para jornadas afectadas de un evento. Pendientes excepción cercana al inicio y posibilidad de detener la espera.

**Espera de eliminación:** aplicar el mismo recorrido de 30 minutos acordado para cancelación, incluida la excepción cercana al inicio, visibilidad y posibilidad de detenerla. Una vez completada, el histórico es de consulta; no repetir preguntas ya resueltas.

**Histórico y feedback privado:** Administración también puede leer el texto privado conservado; acceso exclusivo de Administración y sin restauración.

**Conservación del histórico:** sin vencimiento automático por ahora; se podrá eliminar posteriormente por decisión del propietario. Quedan por precisar permisos y consecuencias.

**Borrado del historial/histórico:** exclusivo del propietario con doble confirmación. Conservar personas y canciones compartidas; eliminar los demás datos conservados en el histórico. Precisar ámbito y copias antes de implementar.

**Terminología:** historial registra cambios y acciones; histórico conserva la información de la reunión eliminada. Solo el propietario puede borrar cualquiera, con doble confirmación.

**Consulta del historial:** Administración ve todo; cada Responsable ve las acciones relacionadas con su equipo. Solo el propietario puede borrarlo con doble confirmación.

**Plantillas y plazos:** conservar la opción de iniciar sin indicaciones al crear una reunión desde plantilla. Cuando cambia la fecha de la reunión, recalcular también plazos que se habían cambiado manualmente; precisar la fórmula sin asumirla.

**Plazo personalizado:** al mover la fecha de la reunión, se desplaza la misma cantidad de días que la reunión, conservando su distancia respecto de ella.

**Contraste inicial de Programa y creación:** Inicio V1 consulta hasta tres reuniones; el resumen V2 y sus estados requieren diseño y pruebas. El formulario V1 conserva tipo, repetición, plantilla y elección de indicaciones. La creación semanal usa un camino distinto de la individual: verificar con pruebas si copia tareas y respeta la elección de indicaciones; no se ha reproducido fallo. La app local no respondió en esta sesión; el propietario autorizó habilitarla y crear datos ficticios de prueba.

**Prueba local de plantilla:** al elegir «Empezar vacías», la reunión individual quedó sin indicación pero dos reuniones creadas por repetición semanal conservaron la indicación ficticia. Hallazgo reproducido en borradores locales con cuenta Admin; no corregido, no verificado en producción ni con tareas de plantilla. Ver sección 22.9 funcional.

**Tareas y repetición semanal:** una tarea ficticia agregada a la plantilla se copió a una reunión individual, pero no a las dos creadas por repetición semanal, aunque el formulario dice que siempre se copian. Reproducido localmente con Admin; no corregido ni verificado en producción.

## Revisión integral por fases

Seguimiento y alcance en [sección 23 del documento funcional](VERSION-2-ENTREGA-FINAL.md#23-revisión-integral-v1--v2--fases-y-seguimiento). Ocho fases cubren Programa, accesos, disponibilidad, tareas, eventos, repertorio, vivo y cierre/eliminación. Fase 1 en curso; el resto pendiente. Los bocetos ASCII acompañan los recorridos y no son aprobación visual final.

## Recorridos ASCII para revisión integral — 10/11

Bocetos funcionales de baja fidelidad; no son aprobación visual ni evidencia de implementación. Muestran decisiones ya registradas y dejan controles condicionados a permisos efectivos.

```text
1. PROGRAMA                       2. PERSONAS Y ACCESOS
Inicio / Reuniones                Persona ficticia
  → Resumen de reunión              Equipos y niveles autorizados
    Necesitan atención (hasta 3)    Acciones según facultades
    Programa | Puestos | Tareas      → revisar cambio → confirmar
    Publicado / Borrador            Cambios de acceso con historial
    → revisar y publicar

3. DISPONIBILIDAD Y PUESTOS       4. TAREAS Y PREPARACIÓN
Consulta por fecha / equipo        Mi equipo · reunión
  → respuesta (pendiente posible)   Necesarias / opcionales
  → asignación autorizada           Responsable / sin responsable
  → confirmación según alcance      [Me encargo] cuando corresponda
  → conflicto / reemplazo           → terminar / reabrir autorizado

5. EVENTO Y PROGRAMAS              6. REPERTORIO
Evento                             Reunión · bloque
  Jornada 1 → su programa            Buscar canción
  Jornada 2 → su programa            → agregar / advertir repetición
  Turnos por equipo                  → letra / indicaciones permitidas
  Principal | Paralelo               → compartir según acceso
  Cada programa: tiempos propios

7. EN VIVO                         8. CANCELAR / ELIMINAR
Programa A · controlador           Más acciones → ámbito afectado
  → actividad → cerrar               → consecuencias → confirmar
Programa B · controlador             → espera / excepción acordada
  → actividad → cerrar               → restaurar si está permitido
Feedback separado por programa      Histórico solo Administración
```

Si una fuente no carga, comunicarlo y ofrecer reintentar; no mostrar cero por falta de datos. Detalles de audiencia, mensajes, estados intermedios y autorizaciones se rigen por el documento funcional y requieren las pruebas allí señaladas.

**Síntesis actual de la revisión:** las ocho fases ya tienen contraste y evidencia agrupados en [sección 23.4 del documento funcional](VERSION-2-ENTREGA-FINAL.md#234-cierre-de-revisión-evidencia-y-pendientes-concretos). Las entradas anteriores que dicen «pendiente» o «no reproducido» son cronológicas: las pruebas posteriores reproducen los dos fallos de plantillas y otros hallazgos. Que una fase tenga contraste no significa que todas sus pruebas estén completas ni que V2 esté implementada.

**PWA y cambio de cuenta:** tras cerrar sesión y entrar con otra cuenta ficticia, la prueba local recuperó conexión e IndexedDB, pero no reconstruyó el caché del lector offline; al desconectar mostró solo «Sin conexión». No se observó filtración de la cuenta anterior en esa respuesta. Investigar reconstrucción del shell tras logout; no asumir solución ni generalizar a otros navegadores.

**Orden de atención:** el documento funcional reúne en [23.5](VERSION-2-ENTREGA-FINAL.md#235-orden-de-atención-y-pendientes-del-contraste) los riesgos de navegación a otra reunión, revisión obsoleta, resultado incierto de publicación, plantilla semanal, offline y accesibilidad. Es una guía para la siguiente etapa; no autoriza implementación ni afirma defectos remotos.

**Dependencias de la etapa posterior:** el documento funcional recoge en [23.6](VERSION-2-ENTREGA-FINAL.md#236-preparación-de-la-siguiente-etapa-dependencias-y-criterios) el orden de revisión y los criterios de cada unidad, desde seguridad y Programa hasta cancelación e histórico. Es planificación; no habilita código ni despliegue.
