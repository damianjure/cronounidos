# Arquitectura de información actual — Crono US

**Fecha:** 23/10/2026 · America/Argentina/Buenos_Aires.  
**Estado:** mapa AS-IS verificado en código local y contrastado con el análisis competitivo. No es una arquitectura propuesta ni una modificación de la aplicación.  
**Referencia:** [navegación competitiva C1/C2/C3](05-navegacion-competitiva-crono-us-2026-10-23.md).

## 1. Criterio y alcance

Se usa el mismo criterio del estudio competitivo: **L1 = módulo; L2 = objeto/listado o agrupación; L3 = sección interna o siguiente objeto**. Se indican niveles adicionales cuando existen. Un botón, filtro, estado o sección visual no se convierte automáticamente en una pantalla.

Se distinguen dos mapas:

1. **Navegación visible:** qué accesos prioriza realmente el lateral o la barra inferior.
2. **Arquitectura funcional:** módulos y destinos existentes, aunque se acceda desde Más, un atajo o una reunión.

En móvil, Más agrega un nivel de acceso; no crea otra versión de los datos. Por ejemplo, **Más → Personas y equipos → Equipos → equipo → Roles** puede superar L3 aunque el módulo funcional sea Personas y equipos.

**Verificado en esta pasada:** shell, Más, rutas de páginas, pantallas principales, editor, consulta, directorio, en vivo y guards de acceso. **No verificado:** recorrido visual en navegador, estados reales por cuenta, correspondencia exacta entre checkout/Preview/Production o commit actual. El comando Git local falló por falta de herramientas de desarrollo Xcode; no se instaló nada para resolverlo.

Los caminos se expresan relativos a la aplicación: `/inicio`, etc. El código admite el prefijo de despliegue `/crono`; eso no es un nivel adicional de navegación. No se consultaron valores de entorno.

## 2. Navegación principal visible hoy

### Escritorio: siete entradas del lateral

```text
Crono US
├── Inicio
├── Cronograma
├── Calendario
├── Personas y equipos
├── Confirmaciones
├── Mi feedback
└── Configuración
```

Accesos complementarios: campana hacia **Avisos** cuando el componente dispone de sesión/datos; **Mi espacio** lleva a Inicio; logo y pie del lateral llevan a la **Agenda pública**. No son módulos adicionales duplicados.

**Canciones, Disponibilidad, Administración y Reportes no son entradas del lateral principal.** Sus accesos están en otros contextos. Más existe como ruta, pero el lateral desktop no tiene una entrada Más.

### Móvil: cuatro entradas inferiores

```text
Crono US
├── Inicio
├── Cronograma
├── Calendario
└── Más
    ├── Biblioteca de canciones
    ├── Personas y equipos
    ├── Avisos
    ├── Mi disponibilidad
    ├── Confirmaciones
    ├── Mi feedback
    ├── Administración [solo si tiene permiso]
    ├── Configuración
    ├── Mi espacio → Inicio
    └── Agenda pública
```

Cerrar sesión es una acción, no un destino L2. El selector Mobile/Desktop está en Configuración y se ofrece solo bajo las condiciones de escritorio del componente; los temas son preferencias del dispositivo.

**Fuente primaria:** `src/components/shell.tsx`, `src/app/mas/page.tsx`, `src/components/notice-bell.tsx`, `src/components/display-mode.tsx`, CSS del shell.

## 3. L1/L2/L3 de los siete módulos visibles en escritorio

| L1 | L2 actual | L3 / profundidad adicional | Qué tipo de nivel es |
|---|---|---|---|
| **Inicio** | Tus asignaciones; próximos encuentros; próximo paso; cuenta; primeros pasos cuando aplica | Responder → Confirmaciones de esa reunión; encuentro → consulta; preparar reunión; disponibilidad; accesos administrativos autorizados | Secciones de un panel que enlazan a módulos existentes, no subapps. |
| **Cronograma** | Reunión seleccionada; Nueva reunión; Tipos y plantillas; Contenidos | Reunión → consulta, editor, puestos/reemplazos o en vivo. Catálogos y contenidos tienen sus propias categorías | Núcleo operativo y destinos contextuales. Próximas/Historial y Estado son vistas/filtros del mismo listado. |
| **Calendario** | Mes y selección de reunión; Matriz de cobertura | Reunión → consulta. Matriz → equipos/roles contra fechas como proyección de datos | Mes/día son contexto de selección; las celdas no se cuentan como páginas sin enlace confirmado. |
| **Personas y equipos** | Personas; Equipos; Invitaciones y accesos [administración] | Persona → ficha. Equipos → equipo seleccionado → Integrantes/Roles en un nivel adicional. Invitaciones y accesos → Administración | Algunas navegaciones se implementan con parámetros y paneles, no con nuevas rutas. |
| **Confirmaciones** | Reunión seleccionada | Persona → asignaciones, respuestas e historial. Gestión de puestos/reemplazos enlazada para quien corresponde | Persona/asignación son agrupaciones de contenido; confirmar/rechazar son acciones. |
| **Mi feedback** | Solicitud por reunión; Panel de feedback [administración] | Solicitud → respuesta propia. Panel → reunión → respuestas del equipo | La lectura administrativa es distinta del envío personal. |
| **Configuración** | Preferencias de este dispositivo; Conexión y puesta en marcha | Apariencia, visualización, zona mostrada e instalación PWA | Secciones/controles de la misma página; la zona mostrada no es un selector editable. |

### 3.1 Cronograma: niveles reales de una reunión

```text
Cronograma
├── Listado: Próximas / Historial [vistas, no módulos]
├── Nueva reunión [formulario]
├── Reunión seleccionada
│   ├── Ver cronograma [consulta]
│   │   └── Actividad
│   │       └── Equipo, canción o recurso asociado [detalle contextual]
│   ├── Abrir editor
│   │   ├── Datos de la reunión
│   │   └── Actividad seleccionada
│   │       ├── Actividad
│   │       ├── Equipo / responsables
│   │       ├── Canciones
│   │       ├── Mensaje
│   │       ├── Anuncios
│   │       ├── Recursos
│   │       └── Avanzado
│   ├── Puestos y reemplazos
│   │   ├── Solapamientos
│   │   ├── Responsables de actividades
│   │   └── Equipo → puestos → persona / historial
│   └── Modo en vivo / Ver ejecución
│       ├── Ahora y Sigue / Prepararse
│       ├── Planificado vs. real
│       ├── Vista escenario
│       └── Mensajes y acciones operativas [según permiso]
├── Tipos y plantillas
│   ├── Tipos de actividad → definición y campos
│   └── Plantillas de reunión → definición y aplicación selectiva
└── Contenidos reutilizables
    ├── Series
    ├── Canciones
    ├── Anuncios
    ├── Mensajes
    └── Recursos
```

El árbol combina destinos y secciones, identificados explícitamente; no afirma que todos sean pestañas o páginas. En escritorio los accesos de sección del editor saltan dentro del **detalle de la actividad seleccionada**. No equivalen a pestañas globales Programa/Equipo/Setlist de toda la reunión.

Consulta y edición están separadas: el listado abre consulta (`/cronograma/[id]/ver`), mientras el editor usa `/cronograma/[id]`. La consulta informa publicado/borrador según el acceso; editar no equivale a publicar. Guardar, publicar, duplicar, cancelar e imprimir son acciones.

El editor acotado de equipo (`/cronograma/[id]/equipos/[teamId]`) es un recorrido alternativo autorizado para contenido del propio equipo. No es una nueva entrada L1 ni acceso al editor global.

**Mensajes requiere desambiguación:** en Contenidos son mensajes/predicaciones reutilizables; en En vivo son comunicaciones operativas. **No es un chat general equivalente al módulo Messages de WorshipTools.**

### 3.2 Personas y equipos: un nivel más que conviene mostrar

```text
Personas y equipos
├── Personas
│   └── Persona → datos/contactos/equipos y gestión autorizada
├── Equipos
│   └── Equipo
│       ├── Integrantes → persona y funciones habituales
│       └── Roles → rol y gestión autorizada
└── Invitaciones y accesos [admin]
    └── Gestionar invitaciones y accesos → Administración
```

Integrantes/Roles son pestañas en móvil; en escritorio se presentan ambos contenidos sin esa conmutación. Persona, cuenta de acceso y función operativa son conceptos distintos. La ficha no supone acceso a contactos ni a datos de cuenta sin autorización.

## 4. Destinos existentes sin entrada propia en el lateral

| Destino funcional | Entrada comprobada | Estructura interna / L2-L3 equivalente |
|---|---|---|
| **Biblioteca de canciones** | Más → Biblioteca; Cronograma → Contenidos → biblioteca | Lista/búsqueda → información inline de canción, BPM, última vez y enlaces. **No existe una página `/canciones/[id]` en el árbol actual.** Gestionar canciones lleva a Contenidos con permiso de edición. |
| **Avisos** | Campana; Más → Avisos | Aviso → respuesta/confirmaciones, cronograma o puestos según clase y permiso. Reemplazos/intercambios son flujos contextuales, no un módulo principal propio. |
| **Mi disponibilidad** | Inicio → Tu cuenta; Más → Mi disponibilidad | Agregar días y Días marcados. La misma ruta admite persona autorizada distinta mediante parámetro; no es una agenda pública. |
| **Administración** | Inicio → Administrar accesos; Personas → Invitaciones y accesos; Más [admin] | Solicitudes pendientes; alta/invitación; accesos solicitados desde Personas; cuentas y permisos; enlace a Reportes. |
| **Reportes** | Administración → Reportes | Cobertura por equipo; carga por persona; puntualidad → detalle de reunión/actividades. Son secciones del informe, no tres módulos L1. |
| **Matriz de cobertura** | Calendario → Ver matriz de cobertura | Mes → equipos/roles y reuniones; vista de datos agregados. No se confunde con el módulo de personas. |
| **Panel de feedback** | Mi feedback → Panel de feedback [admin] | Reunión → estadísticas/respuestas autorizadas. No está dentro de Reportes por la ruta actual. |

**Importante:** un destino puede tener varias entradas sin duplicar su modelo. Tampoco todo destino funcional debe contarse como L1 visible: distinguir ambas cosas permite comparar correctamente con la competencia.

## 5. Capa pública y de acceso

```text
Agenda pública (/)
└── Reunión publicada (/reuniones/[id])
    └── Actividades, horarios y duración

Ingreso
├── Registro
├── Recuperación / actualización de clave
└── Pendiente de aprobación [estado de acceso]
```

La agenda pública usa un cliente/proyección pública; no es la consulta interna abreviada con datos privados ocultados visualmente. No publica personas, notas, canciones ni archivos internos. Las rutas de demo y la salida de sesión se registran como auxiliares, no como módulos principales de trabajo.

La navegación del shell es principalmente estática: que un enlace aparezca no acredita permiso para leer o modificar el destino. `requireAccess` envía al anónimo a Ingresar y a la cuenta pendiente a Pendiente; las pantallas y RPC/RLS aplican autorización adicional. Administración, feedback ajeno y reportes exigen permiso administrativo. Biblioteca global exige lectura global de contenidos; las canciones de una actividad pueden tener otro alcance autorizado.

## 6. Comparación usando exactamente las referencias de C1/C2/C3

Esta tabla reutiliza el documento competitivo del 23/10; **no es una nueva verificación remota**. C2 sigue teniendo mapa global pendiente y evidencia histórica del interior de un servicio; C3 sigue siendo la interpretación Planning by WorshipTools.

| Dimensión | Crono actual | C1 Planning Center | C2 Tecnoiglesia | C3 WorshipTools |
|---|---|---|---|---|
| Objeto central | Cronograma → reunión | Plans → tipos/fechas/plan | Servicio | Services → servicio |
| Entrada personal | Inicio con asignaciones + Confirmaciones + Disponibilidad + Avisos | My Schedule explícito | No se confirmó L1 personal | No se confirmó equivalente exacto en el mapa anterior |
| Programa y detalles | Consulta/editor separados; detalles por actividad | Order y otras secciones del plan | Programa/Equipo/Setlist/Recursos/Notas históricos | Order/People/Rehearse/Charts |
| Personas | L1 desktop Personas y equipos; Personas/Equipos adentro | People y Teams | Equipo dentro del servicio; global pendiente | People con roles/grupos |
| Canciones | En Más; gestión dentro de Contenidos; consulta inline | Songs como módulo principal documentado | Setlist y biblioteca contextual históricos | Songs como módulo principal documentado |
| Calendario/cobertura | Calendario como entrada principal; matriz contextual | Planes/Matrix documentados | No se confirmó organización equivalente | Services con Scheduling Matrix |
| Confirmaciones | Entrada propia desktop y accesos desde Inicio/Avisos | Dentro del recorrido de agenda/equipos | Capacidad anunciada | Dentro de asignación por servicio |
| En vivo | Dentro de una reunión, con escenario y comunicación operativa | Services LIVE contextual | No se verificó equivalente suficiente | La continuidad de suite no prueba una consola equivalente |
| Feedback | Mi feedback visible desktop; panel privado admin | No se confirmó equivalente exacto de feedback privado en el informe | Retroalimentación editorial no prueba módulo | No se confirmó equivalente exacto |
| Recursos | Contenidos y actividad; no Media global separado | Media y archivos del plan | Recursos dentro del servicio (histórico) | Adjuntos y ecosistema Presenter |
| Capacitación/producción técnica | No son módulos actuales | No equiparar ayuda con un módulo operativo | Cursos/asesorías/Stage Plot/Input List en oferta | Ecosistema de planificación/música/proyección |

### Interpretación de la arquitectura actual

1. **Crono comparte el núcleo de los tres:** reunión, programa, personas, canciones y recursos.
2. **Crono prioriza explícitamente coordinación y seguimiento:** Calendario, Confirmaciones y Mi feedback tienen presencia en el lateral; no son todos absorbidos por la reunión.
3. **La experiencia personal está distribuida**, no reunida bajo un módulo llamado Mi agenda: Inicio, Avisos, Confirmaciones y Disponibilidad participan en ella.
4. **La biblioteca musical tiene menor prioridad en el menú visible** que Songs en C1/C3, aunque el dominio exista.
5. **El interior de la reunión no copia la estructura de C2/C3:** Crono separa consulta/edición/operación y organiza contenido por actividad. Eso es una diferencia estructural, no prueba de que sea mejor o peor.
6. **Mi feedback es una diferencia de visibilidad comprobada**, no una exclusividad de mercado validada.
7. El roadmap v2 de vistas por tarea y relevancia contextual es una dirección documentada; **no se incorpora a este AS-IS como si ya fueran destinos implementados**.

No se propone eliminar, agregar o renombrar módulos en esta entrega. Comparar arquitecturas no autoriza cambiar permisos, datos ni navegación.

## 7. Trazabilidad local

| Evidencia | Qué respalda |
|---|---|
| `src/components/shell.tsx`, `src/app/mas/page.tsx`, `src/app/globals.css` | Menú desktop/móvil, Más y accesos complementarios. |
| `src/app/(interno)/inicio/page.tsx` | Panel, asignaciones, reuniones, cuenta y atajos. |
| `src/app/(interno)/cronograma/page.tsx` | Listado, vistas, creación, catálogos/contenidos y accesos de reunión. |
| `src/app/(interno)/cronograma/[id]/page.tsx`, `ver/page.tsx`, `puestos/page.tsx`, `equipos/[teamId]/page.tsx` | Editor, consulta, puestos y edición acotada. |
| `src/components/editor/meeting-editor.tsx`, `src/components/agenda/agenda-view.tsx` | Detalle de actividad, secciones y niveles contextuales. |
| `src/app/(interno)/personas/page.tsx`, `src/components/directory/directory-view.tsx`, `team-panels.tsx` | Personas/equipos/accesos, fichas y pestañas móviles. |
| `src/app/(interno)/calendario/page.tsx`, `cobertura/page.tsx` | Calendario y matriz contextual. |
| `src/app/(interno)/confirmaciones/page.tsx`, `avisos/page.tsx`, `disponibilidad/page.tsx` | Respuestas, avisos e indisponibilidad. |
| `src/app/(interno)/canciones/page.tsx`, `cronograma/contenidos/page.tsx`, `cronograma/catalogos/page.tsx` | Biblioteca inline, contenidos y plantillas. |
| `src/app/(interno)/feedback/page.tsx`, `feedback/admin/page.tsx` | Feedback propio y panel privado. |
| `src/app/(interno)/administracion/page.tsx`, `administracion/reportes/page.tsx` | Accesos administrativos e informes. |
| `src/components/live/live-console.tsx`, `src/app/(interno)/en-vivo/[id]/page.tsx` | Consola, escenario y acciones contextuales. |
| `src/app/page.tsx`, `src/app/reuniones/[id]/page.tsx`, `src/lib/auth.ts`, `src/lib/app-path.ts` | Público, acceso, guards y prefijo. |

**Entrega documental:** este archivo y actualización de índice/STATUS. Sin aplicación, SQL, datos, permisos, cuentas, instalaciones ni despliegues. Sin nueva suite de tests, inspección visual o PDF exportado. La etapa 7 queda documentada en código local, no cerrada como validación visual/remota; el análisis competitivo mantiene sus límites anteriores.

## Key Learnings:

1. El L1 visible no coincide con todos los dominios funcionales: siete entradas desktop y cuatro móviles, con Más como agrupador.
2. Los niveles más profundos están dentro de reunión/actividad y equipo/persona; no todo detalle tiene una ruta independiente.
