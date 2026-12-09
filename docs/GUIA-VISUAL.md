# Guía visual propuesta — Crono Unidos · v1

> **Vigencia 20/10/2026:** los wireframes de este documento siguen siendo propuesta histórica. El contrato implementado y las mejoras actuales están en la actualización operativa al final, [DESIGN.md](../DESIGN.md) (sistema de diseño único, vigente) y [cierre UX](archivo/UX-HARDENING-2026-10-20.md). No se sustituyó la fuente de la app ni se migraron bibliotecas.

**18/10/2026 · Propuesta para revisión, no diseño aprobado ni implementación en la app.**

## Entregables y apertura

- Guía interactiva: `docs/design/visual-guide-v1/index.html` (servir la carpeta con un servidor local; los iconos SVG externos pueden estar restringidos al abrir con file://).
- Secciones: guía visual, cronograma, equipos, calendario y flujo de uso.
- Seis vistas principales: tres áreas × desktop/mobile. Tema claro, oscuro y sistema; el selector de formato pertenece al estudio, no añade un selector al móvil de la app.
- Capturas claras/oscuras en `docs/design/visual-guide-v1/screenshots/`; láminas comparativas en `docs/design/visual-guide-v1/boards/`.
- Datos ficticios locales: no se consultaron ni cambiaron reuniones, personas, equipos, cuentas, correos, Supabase o Vercel.

## Dirección de diseño

**“Un mismo plan. Menos fricción para servir.”** Evolucionar la identidad existente, no cambiarla por un dashboard genérico ni por una web institucional de marketing. Priorizar horarios, títulos y personas; quitar competencia entre bordes, etiquetas y acciones.

Conservar petróleo/celeste y modos claro/oscuro/sistema. Proponer una fuente única y consistente entre plataformas. Usar filas estructuradas para actividades, tarjetas para equipos y una grilla solo cuando existe espacio suficiente. No sumar gráficos, indicadores de presencia, fotos o métricas inventadas.

## 1. Color y semántica

| Token / función                      | Claro             | Oscuro            |
| ------------------------------------ | ----------------- | ----------------- |
| Fondo                                | #F1F5F7           | #101E29           |
| Superficie                           | #FFFFFF           | #192C39           |
| Texto                                | #19384B           | #EEF5F8           |
| Texto secundario                     | #526B7A           | #A4BAC8           |
| Acento / foco                        | #165C7D           | #87D3EF           |
| Texto sobre acción primaria          | #FFFFFF           | #101E29           |
| Superficie seleccionada              | #E8F2F6           | #213C4D           |
| Divisor decorativo                   | #D9E3E9           | #365060           |
| Borde funcional de inputs, propuesto | #6F8794           | #7598AC           |
| Confirmado: texto / fondo            | #176348 / #E7F4ED | #9BDFBC / #183B31 |
| Pendiente: texto / fondo             | #805409 / #FFF2D6 | #F1CE7B / #40351F |
| Error/rechazo: texto / fondo         | #A82B3A / #FCE9EC | #FFA2B0 / #452B35 |

Los divisores decorativos no identifican por sí solos un control; los inputs llevan borde funcional más contrastado. No usar solo color para transmitir estado. Diferenciar estado editorial, confirmación y cobertura; no reutilizar “verde” como supuesto de que todo está aprobado.

**Cobertura se conserva como fue aprobada:** requeridos confirmados / requeridos; rojo <60%, amarillo 60–89%, verde >=90% solo si todos los críticos están confirmados. Sin posiciones: gris. Con 90–100% pero crítico sin confirmar, no mostrar verde; explicitar el pendiente. No inferir confirmación de una mera pertenencia al equipo.

Medición matemática de 14 combinaciones elegidas en `contrast.json`: todas cumplen sus objetivos, 4.5:1 para texto y 3:1 para bordes funcionales. Ejemplos: acción clara 7.34:1, acción oscura 10.16:1, texto secundario claro sobre fondo 5.11:1. No equivale a certificar accesibilidad integral ni todas las combinaciones posibles.

## 2. Tipografía e interlineado

**Propuesta a aprobar: Source Sans 3** (humanista, una sola familia; 400/600/700). Sustituiría la pila Avenir/Segoe de la app únicamente si el propietario la aprueba. Los wireframes sí la usan, con WOFF2 locales y licencia OFL; sin solicitudes a Google Fonts. Fallback: Segoe UI y sans-serif.

| Uso                  | Desktop: tamaño / interlineado | Mobile: tamaño / interlineado | Peso         |
| -------------------- | ------------------------------ | ----------------------------- | ------------ |
| Título de página     | 32 / 38 px                     | 28 / 34 px                    | 600          |
| Sección              | 24 / 30 px                     | 22 / 28 px                    | 600          |
| Actividad / nombre   | 17–18 / 24 px                  | 17 / 24 px                    | 600          |
| Cuerpo y formularios | 16 / 24 px                     | 16 / 24 px                    | 400          |
| Ayuda / metadata     | 14 / 20 px                     | 14 / 20 px                    | 400          |
| Etiqueta breve       | 13 / 20 px                     | 13 / 20 px                    | 600          |
| Hora de actividad    | 19 / 24 px                     | 17 / 24 px                    | 600, tabular |

No usar texto diminuto para ganar densidad; entradas editables de al menos 16 px. Horarios y cantidades con cifras tabulares. Párrafos legibles, alineados a la izquierda; etiquetas próximas al dato; pesos por jerarquía, no por decoración. Nunca cargar todas las variantes o fuentes remotas sin necesidad.

## 3. Espaciado y componentes

- Escala 4/8 px: 4, 8, 12, 16, 20, 24, 32, 40 y 48. Separación entre secciones 24–32 px; dentro de un grupo 8–16 px.
- Pantalla: 16 px lateral mobile, 32 px desktop. Una columna en móvil; desktop con sidebar 228 px, centro flexible y detalle 320 px. Adaptar densidad, no comprimir textos a cualquier ancho.
- Radios 8 px en controles, 12 px en paneles, 16 px en detalles flotantes. Sombra solo para capas superpuestas, no para cada fila.
- Objetivos táctiles mínimos 44×44 px; separar acciones adyacentes. Inputs y minutos con ancho reservado; nunca permitir que handle o foco invadan el horario.
- Una acción primaria por contexto. Acciones secundarias en outline/ghost y ⋯. Destructivas con confirmación. No esconder información esencial detrás de hover.
- Iconos Lucide consistentes y decorativos fuera del nombre accesible; los controles sin texto tienen etiqueta.
- Carga: skeleton con espacio reservado. Vacío: explicación + acción válida según permisos. Error: mensaje humano y salida concreta. Offline: aviso visible; no fingir persistencia ni encolar operaciones en vivo.
- Separar “Borrador guardado” de “Cambios publicados”. En fallos, rollback o conservación explícita del trabajo según operación.

## 4. Animaciones

| Interacción             | Duración propuesta    | Regla                                              |
| ----------------------- | --------------------- | -------------------------------------------------- |
| Hover/feedback de botón | 0–150 ms              | Respuesta inmediata; no cambiar ancho/alto         |
| Abrir/cerrar detalle    | 180–200 ms            | Opacidad + desplazamiento corto, sin grandes zooms |
| Pasar a equipo y volver | 180 ms                | Mantener contexto; foco y scroll restaurados       |
| Reordenar actividad     | 150–200 ms            | Anticipar destino y asentar al soltar; solo handle |
| Mensaje de guardado     | Inmediato             | Persistente lo suficiente; anuncio discreto        |
| Relojes en vivo         | Sin efecto decorativo | Instantes reales, sin animación por segundo        |
| Movimiento reducido     | 0 ms no esencial      | Sin traslaciones, shimmer ni efectos en cascada    |

No introducir GSAP o motion libraries para estos efectos. Dnd-kit y CSS bastan para evaluar una implementación futura. La propuesta no implica que el drag táctil o las transiciones completas estén implementados en el HTML demostrativo.

## 5. Wireframes por área

### Cronograma

**Desktop:** cabecera con estado y fecha, permiso explicado, editar separado. Timeline lineal con columnas estables hora/actividad/duración; panel lateral de consulta para no perder la lista. Responsable y equipo visibles; selección con superficie suave, no borde pesado en cada bloque.

**Mobile:** horario a la izquierda, actividad y responsable al centro, duración a la derecha. Toda la fila abre consulta, nunca arrastra. Detalle casi a pantalla completa; equipo designado abre otro nivel, Atrás vuelve a la actividad. Solo mostrar canciones/notas/recursos cuando existen y el usuario puede leerlos. Un recurso de video se representa como enlace seguro; no se promete reproducción embebida.

**Edición:** entrada explícita; handle exclusivo siempre disponible. Flechas visibles en desktop; alternativa de teclado/lector en móvil sin flechas permanentes. Guardar y publicar separados; Opciones avanzadas al final. La versión publicada no se altera por reordenar el borrador.

### Equipos

**Desktop:** pestañas Personas/Equipos/Invitaciones y accesos. Cuadrícula de equipos con nombre, descripción breve, integrantes y roles de servicio. Este estudio abre Equipos para mostrar el área; no cambia el default Personas desktop de la app.

**Mobile:** Equipos primero; filas/tarjetas de ancho completo, búsqueda arriba, detalle con Integrantes/Roles. Personas se consultan antes de editar. Agregar integrantes selecciona personas existentes; no duplica vínculos, crea Auth ni envía invitaciones.

No mostrar cuentas, correo ni panel administrativo a quien no esté autorizado. Directorio ≠ acceso, activo ≠ conectado, rol de servicio ≠ permiso global. Las cantidades/avatares de iniciales del estudio son ilustraciones, no un reflejo de la base remota.

### Calendario

**Desktop:** mes con etiquetas de estado y hora; selección abre contexto lateral con “Ver cronograma”. Alternativa Agenda para leer sin grilla. Hoy y fecha seleccionada son señales distintas.

**Mobile:** semana compacta + agenda legible desde la fecha elegida, evitando celdas minúsculas. Abrir evento va a consulta, no a editar. Zona Argentina y formato 24 h. El estudio ilustra octubre 2026 y desarrolla únicamente la reunión del día 25; los otros eventos se identifican como ejemplos.

La implementación futura puede evaluar Schedule-X, pero este wireframe no migra el calendario ni prueba su integración. También es posible aplicar buena parte de estas mejoras al calendario actual.

## 6. Flujo de usabilidad

Acceso previo: ingresar con cuenta existente o invitación; cuenta nueva confirma correo cuando corresponda y requiere aprobación. La agenda pública es un circuito independiente y limitado.

1. **Consultar:** Inicio/Cronograma/Calendario → reunión publicada → actividad → equipo o contenido → Atrás al mismo bloque. Borrador inicial solo para usuario autorizado; acceso público limitado a actividades/horario/duración.
2. **Planificar:** crear o duplicar desde plantilla → editar borrador → ordenar por handle → asignar → revisar conflictos/cobertura → guardar → publicar explícitamente. Duplicar reinicia confirmaciones.
3. **Equipos:** directorio → equipo → integrantes/roles → seleccionar personas existentes → confirmar → mismo equipo. Alta de cuentas/invitaciones es otro circuito administrativo.
4. **Confirmar:** responder por persona → conservar rechazo/reemplazo e historial → revisar críticos y cobertura → resolver conflictos o justificar excepción.
5. **Operar:** iniciar con permiso → tiempo real/ETA → recuperar conexión si falla → cerrar explícitamente. Nunca transiciones offline encoladas.
6. **Aprender:** cierre efectivo +10 minutos → solicitud idempotente y aviso → respuesta propia → revisión privada solo admin.

El diagrama visual de estas etapas está en la pestaña **Flujo de uso**. Los recorridos menos frecuentes permanecen descritos, sin inventar nuevas pestañas implementadas.

## 7. Skills aplicadas y criterio

- **frontend-design:** dirección propia, tipografía y densidad basadas en una herramienta operativa existente.
- **UI/UX Pro Max:** se consultaron design-system, tipografía, foco y responsive. El generador volvió a proponer elementos de landing/marketing; se descartaron donde no encajaban. Las recomendaciones son apoyo, no autoridad sobre PRD ni decisiones.
- **Web Design Guidelines / Interfaces:** controles semánticos, foco, nombres, legibilidad, movimiento reducido y ausencia de acciones por hover exclusivamente. Referencia: https://github.com/vercel-labs/web-interface-guidelines y https://github.com/raunofreiberg/interfaces.
- **React best practices:** futura composición de presentación sin acoplar el diseño a consultas privadas; no un motivo para refactorizar servidor ahora.
- **PWA development:** safe areas, conectividad y revisión física pendiente. Sus ejemplos de caché privada/next-pwa no se adoptan.
- **Taste:** no aplicada como patrón de dashboard; la propia skill actual se orienta a marketing.

## 8. Verificación y límites

Guía aislada: HTML/CSS/JS, fuentes e iconos locales; sin dependencias nuevas de la aplicación, sin llamadas de datos y sin modificar `src/`, esquema, permisos, publicación o Production. La tipografía y tokens nuevos viven solo aquí; `design-system/MASTER.md` no se reemplaza sin aprobación.

QA del estudio en el navegador integrado:

- Se revisaron visualmente cronograma, equipos y calendario en claro/oscuro, desktop 1440×1100 y mobile 390×844. Capturas y láminas guardadas junto a la guía.
- Segunda comprobación de las seis vistas a 1280×1000 y 375×812: sin desbordamiento horizontal; controles principales visibles de al menos 44×44 px, fuentes locales cargadas (`qa-viewports.json`). No cubre todos los diálogos ni equivale a una auditoría WCAG.
- Se recorrió actividad → equipo → volver → cerrar; búsqueda de equipo; calendario → consulta; edición separada → mover con botón → guardar borrador simulado → volver a publicada con orden original. No se escribió dato remoto.
- Sin errores de consola observados en el recorrido. `node --check` y lint del repositorio aprobados. Una primera comprobación de sintaxis detectó un cierre de template string faltante y se corrigió antes de la revisión visual.
- Revisión manual de criterios Web Design Guidelines/Interfaces: etiquetas, foco, targets, estados, contraste y movimiento reducido; sin afirmar auditoría automática integral o review independiente.
- La simulación de publicación, formularios de alta y edición de actividad no guardan datos; drag táctil y gestos del sistema no se verificaron. No hubo testing físico, remoto multirol o nueva CI de la app.

Pruebas completas anteriores de la app siguen siendo evidencia anterior, no un test automático de este nuevo diseño. Fuente y tokens de la propuesta no se aplicaron a la aplicación.

**Antes de implementar:** aprobar familia tipográfica, densidad y jerarquía; decidir qué mejoras se aplican sobre las piezas actuales y cuáles justifican integración de bibliotecas; verificar tablet, zoom, teclado y lectores, Android/iPhone físicos y regresiones existentes. No prometer preparación para Production por contar con un wireframe.

## 9. Continuidad de pantallas — 18/10/2026

A pedido del propietario, el estudio ahora incluye **13 pantallas adicionales**, en desktop y mobile: Inicio, Confirmaciones, Matriz de cobertura, En vivo, Mi feedback, Administración, Configuración, Acceso/Google, Biblioteca de canciones, Recursos, Crear reunión, Tipos y plantillas, Puestos/reemplazos. Se eligen en **Más pantallas del estudio**; mantienen los tokens y los límites de privacidad del PRD.

- Inicio prioriza consulta y pendientes; editar no es el acceso por defecto.
- Matriz: tabla de tres reuniones en escritorio; selección de una reunión y lista de roles en mobile. En el ejemplo mobile solo está desarrollado el domingo 25. La función real ya existe; el estudio no la construye otra vez.
- Confirmaciones y reemplazos distinguen respuesta propia, coordinación autorizada e historial conservado.
- En vivo separa reloj real/plan/ETA y muestra restricción offline; el cronómetro es estático ilustrativo.
- Feedback diferencia respuesta propia y panel administrativo: se muestran juntos solo para explicar ambos estados, no como permiso de lectura para integrantes.
- Acceso contempla Google sin omitir aprobación. Se presenta dentro del marco del estudio para mantener navegación; no es una sesión autenticada ni una pantalla de acceso real.
- Bibliotecas y recursos separan referencias externas, permisos del proveedor y archivos privados. No prometen importar contenido ni conexiones de cuentas.

**Evidencia nueva:** `screenshots/continuidad/qa.json` registra 52 combinaciones: las 13 vistas en desktop/mobile claro (1440/390 px) y oscuro compacto (1280/375 px), sin overflow horizontal en esos recorridos. 26 capturas claras y 6 oscuras de matriz/acceso/bibliotecas. Láminas comparadas y dos resúmenes en `boards/continuidad-*`. Las láminas claras de las 13 vistas se revisaron visualmente; consola sin errores/advertencias capturados en el recorrido final. No equivale a auditoría WCAG, QA física ni visual completa de todos los estados oscuros.

Las acciones nuevas de guardar/confirmar/Google/subida/permisos son **ilustrativas** y abren el aviso del estudio; inputs y búsquedas de esas pantallas no persisten ni prueban la funcionalidad de la app. La navegación entre pantallas sí funciona. No se aprueban ni conceden permisos desde este prototipo.

Ver [lista de cierre a producción](archivo/PRODUCCION-CHECKLIST.md), [Google](GOOGLE-AUTH.md) y [recursos/canciones](RECURSOS-Y-CANCIONES.md) para distinguir propuesta de implementación y configuración pendiente.

## Estado implementado — actualización 20/10/2026

Esta guía conserva las propuestas originales; no confundir Source Sans 3 propuesta con la app actual Avenir Next/Segoe UI. La pasada implementada y sus seis ajustes de recuperación/foco/tema están en [el cierre UX](archivo/UX-HARDENING-2026-10-20.md). La identidad existente se conserva. Campos inválidos combinan texto explicativo, borde peligro y atributos accesibles: no dependen solo del color. Campos obligatorios: asterisco rojo en la etiqueta y leyenda al principio del formulario; los opcionales dicen «(opcional)» (ver DECISIONS, 26/10/2026). Datos se preservan ante fallo; éxito y error se anuncian sin competir con avisos anteriores. En móvil, el teclado aparece al tocar un campo, no al abrir el selector; tema navegador alineado al fondo efectivo.

### Seguimiento exploratorio — 20/10/2026

El catálogo reutiliza el contrato de formularios recuperables: error junto al campo, foco al inválido, conservar título/artista/enlaces/tipo/checkbox y sección expandida; limpiar solo altas exitosas. No redirigir por validación. Los avisos de subida/eliminación y limpieza pendiente conservan su significado. «Mi espacio» lleva a Inicio protegido, no al formulario de login. Inicio prioriza una acción: preparar reunión para quien puede editar, consultar cronograma para el resto; administración solo con permiso real. Sin nueva paleta, tipografía, animaciones ni biblioteca.

### Navegación y Configuración — 20/10/2026

El selector de visualización ya no pertenece al header: se ubica en preferencias de Configuración únicamente en navegador desktop. Barra global de espera sin palabra «Abriendo…», transición de llegada 160 ms y versión estática con movimiento reducido. Instalación guiada inline con pasos, cancelación y confirmación nativa cuando disponible; no confundir aceptación con instalación. [Contrato y límites](archivo/NAVIGATION-SETTINGS-2026-10-20.md).


## Patrón implementado de contactos — 20/10/2026

Sin cambiar paleta, fuentes ni navegación: desktop usa Gestionar → Editar contacto; móvil, detalle de persona → Editar contacto. Campos opcionales con etiqueta estable, ayuda separada, errores vinculados y foco al campo inválido. Conservar valores ante error y anunciar éxito solo tras persistencia. No presentar contacto como cuenta o invitación enviada. Implementado en Preview, evidencia en [Contactos](CONTACTOS-DIRECTORIO.md).


## Extensión visual a toda la app — 21/10/2026

[Wireframes y revisión integral](archivo/UX-WIREFRAMES-INTEGRALES-2026-10-21.md): 27 pantallas/tareas con antes/después desktop/móvil. Propuesta pendiente de revisión, no modifica requisitos aprobados ni declara implementados Alta unificada, Editor o funciones múltiples. Se conservan marca, permisos, publicación y privacidad. Sprints históricos sin cambios; no hay despliegue en esta pasada.


## Evolución aprobada — checkpoint local 21/10/2026

Dirección de alta unificada aprobada. T1 Editor/contactos separado y T2 funciones habituales normalizadas implementados **solo localmente**; [contrato Editor](producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y pruebas](producto/FUNCIONES-EQUIPO-2026-10-21.md). Editor puede elegir responsables existentes dentro del cronograma, no administrar directorio/contactos/cuentas/permisos; los grants anteriores no se revocan al aprobar otro preset. Planificador conserva contactos vía `manage_contacts`; responsable mantiene lectura de su equipo.

Alta unificada, selector múltiple, invitación recuperable y resto de mejoras visuales aún pendientes; no hay nueva UI de funciones ni cambio de tokens. Ver `STATUS.md` para el cierre local 385 tests/41 suites y 127 E2E aplicables. Tres migraciones locales, ninguna compartida/remota; Production intacta y aceptación física PWA/piloto pendiente.

## Alta y recuperación — implementación 21/10/2026

Ficha completa al tocar Agregar persona, agrupada en Datos y contacto / Equipos y funciones / Acceso solicitado. Funciones múltiples por equipo no equivalen a permisos. Guardar persona es la acción primaria sin correos; Guardar e invitar… abre revisión y mueve el foco a confirmación. Cancelar conserva los campos y recupera foco. Error inline vinculado; éxito impide reenviar el alta y ofrece ver persona/recuperar acceso.

Calendar desktop ancho: mes + agenda lateral; móvil apilado. Acciones de reunión separadas, fechas en español. Canciones: búsqueda del catálogo completo antes de paginar. Feedback: borrador solo en memoria durante esta página, nunca en almacenamiento persistente. Consultar [contrato y evidencia](archivo/CIERRE-UX-2026-10-21.md).
