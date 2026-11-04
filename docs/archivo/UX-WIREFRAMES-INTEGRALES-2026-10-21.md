# UX/UI integral — comparación antes/después

**21/10/2026 · Propuesta para conversar, no implementada.** Aplicación base `0bcb024`, documentación inicial `e240064`. Continúa la [auditoría enfocada](UX-SKILLS-REVIEW-2026-10-21.md); no sustituye ni cierra sus pendientes. Sin cambios de aplicación, datos, permisos, secretos, despliegues o Production.

## Qué se entrega

27 pantallas/estados de tarea, cada una con **Ahora y Propuesta**, escritorio y móvil, estados con datos/vacío/error. El «Ahora» es un esquema de media densidad basado en código y evidencias anteriores, **no una captura exacta ni una nueva prueba visual de cada ruta real**. «Propuesta» expresa una dirección, no una prestación ya disponible. Datos ficticios; guardar, invitar, acceder, mover e instalar son simulaciones sin efectos externos.

Estudio interactivo de esta conversación: `/Users/damian/.codex/visualizations/2026/10/14/01a13875-e04c-7bf2-bb28-d14d56c0f218/crono-us-wireframes-integrales.html`. El selector de formato pertenece al estudio; no agrega un selector a la app móvil.

## Skills y criterios aplicados

- Impeccable audit/shape y contexto de producto: continuidad del diagnóstico anterior, tareas antes que decoración. No se ejecutaron comandos de modificación sobre la app.
- Dashboard UX/UI Reviewer y UI/UX Pro Max: alta, roles, estados, recuperación, jerarquía y densidad. Las consultas locales y sus límites están en el informe enfocado.
- Frontend Design e Interfaces/Rauno: navegación, consistencia, interacción, foco, objetivos táctiles y movimiento reducido.
- Web Design Guidelines: reglas oficiales revisadas desde `vercel-labs/web-interface-guidelines/main/command.md` el 21/10. No equivale a certificación WCAG ni a una nueva corrida Axe de la app.
- React Best Practices: revisión del renderizado/consultas y límites de búsqueda; no se atribuye una mejora de rendimiento sin medirla.
- Supabase: revisión de permisos, contratos y datos normalizados que condicionan la propuesta. Sin ejecutar migraciones.
- PWA Development se consultó para delimitar alcance: no corresponde ejecutar implementación PWA en un estudio de requisitos. Se conserva la guía de instalación ya existente.
- No se ejecutan indiscriminadamente skills de AWS, finanzas, medios u otros productos: no aportan a este alcance.

## Inventario y comparación

| Pantalla del estudio | Ruta actual / alcance | Conservar ahora | Propuesta |
|---|---|---|---|
| Alta de persona | `/personas?view=personas` | Nombre, apellido, activo; contactos separados | Una superficie con contactos, equipos, varias funciones y acceso opcional |
| Personas | `/personas?view=personas` | Búsqueda, filtros, contactos privados | Resumen por persona y acciones claras sin mezclar cuenta/directorio |
| Equipos y funciones | `/personas?view=equipos` | Miembros y catálogo de roles | Funciones habituales visibles por integrante; permisos separados |
| Invitaciones y accesos | `/administracion` | Aprobación explícita y guards | Diferenciar cuenta/invitación/aprobación; preservar datos ante error |
| Inicio | `/inicio` | Primer paso según permisos | Priorizar próxima reunión y acciones propias; requiere consulta autorizada nueva |
| Cronogramas | `/cronograma` | Publicado/borrador, consulta separada de edición | Estado y acción principal más legibles |
| Consulta | `/cronograma/[id]/ver` | **Ya existen** detalle de bloque, equipo y retorno | Jerarquía de lectura y recursos más clara; nunca forzar edición |
| Editor | `/cronograma/[id]` | Borrador separado, avanzadas abajo, handle móvil | Alinear acciones y densidad sin cambiar reglas de publicación |
| Nueva reunión | `/cronograma/nueva` | Formulario recuperable, tipo/serie/plantilla | Agrupar campos y resumir antes de crear; sin recurrencias nuevas |
| Calendario | `/calendario` | Selección de día y crear en días con reuniones | Agenda junto al mes en desktop, debajo en móvil; acciones sin colisión |
| Matriz | `/cobertura` | Matriz desktop, alternativa móvil y cálculo vigente | Priorizar vacantes/críticos y acceso a resolución |
| Puestos y reemplazos | `/cronograma/[id]/puestos`, `/equipos/[teamId]` | Excepción con motivo e historial | Contexto del puesto y acción de reemplazar inequívoca |
| Confirmaciones | `/confirmaciones` | Individual/masiva por persona e historial | Resumen y confirmación del alcance masivo; menos acciones repetidas |
| En vivo | `/en-vivo/[id]` | Instantes reales, Realtime, guards, cierre explícito | Ahora/próximo, estado de conexión y transiciones jerarquizadas |
| Canciones | `/canciones` | Biblioteca y links Spotify/YouTube | Referencias visibles y búsqueda escalable |
| Recursos y archivos | `/cronograma/contenidos` | Storage privado, links y confirmaciones | Agrupar biblioteca; proveedor/permiso del link claros |
| Anuncios y mensajes | `/cronograma/contenidos` | Entidades diferenciadas | Separar tareas sin inventar integraciones externas |
| Tipos y plantillas | `/cronograma/catalogos` | Versiones y selección explícita para instancias anteriores | Resumen del alcance y divulgación progresiva |
| Mi feedback | `/feedback` | Valoración y texto privado para administración | Conservar borrador en errores; estado de envío claro |
| Feedback administrativo | `/feedback/admin` | Acceso admin y respuestas identificadas | Lectura más escaneable, sin ampliar lectores del texto |
| Configuración | `/configuracion` | Tema, formato solo desktop y **guía de instalación existente** | Preferencias primero; información técnica separada |
| Más | `/mas` | Navegación secundaria móvil | Mostrar destinos según autorización para evitar callejones sin salida |
| Ingresar | `/ingresar` | Sesión/errores y Google solo Preview aprobado | Claridad de acciones y recuperación; no ampliar OAuth |
| Registro | `/registro` | Aprobación posterior obligatoria | Explicar qué sucede tras registrarse |
| Pendiente | `/pendiente` | Sin acceso operativo antes de aprobación | Explicar espera, correo y siguiente paso |
| Recuperar / actualizar clave | `/recuperar`, `/actualizar-clave` | Contratos Auth y no revelar existencia | Mensajes y recuperación consistentes |
| Agenda pública | `/reuniones/[id]` | Solo actividades, horario y duración publicados | Mejor lectura, sin responsables/contactos/notas/recursos privados |

`/` es entrada/redirección y `/salida` un flujo de salida, no nuevas pestañas. `/demo/cronograma` y `/demo/editor` son demostraciones: no requieren una dirección visual distinta; heredan los componentes. Las 27 propuestas agrupan rutas/variantes, no significan 27 páginas reales nuevas.

## Prioridad y contratos que faltan

### Primero: alta, funciones y acceso

Se mantienen los cuatro P1 del informe enfocado. No son cuatro vulnerabilidades nuevas demostradas: son brechas de tarea/contrato para entregar el alcance solicitado.

1. Alta unificada recuperable y consistente: persona/contactos/membresías/funciones en unidad SQL autorizada; provisión Auth y envío son fases externas con resultado explícito e idempotente.
2. Varias funciones habituales por persona/equipo: entidad normalizada pendiente. No confundir catálogo del equipo con funciones asignadas a la persona ni con puestos de una reunión.
3. Editor limitado: `plan` actual autoriza contactos, y el editor actual necesita `assign`; separar contratos antes de añadir el preset. No renombrar Planificador ni simplemente quitar `assign`.
4. Invitación/acceso: reintentar sin duplicar, no vincular automáticamente por correo ni aprobar cuentas; no borrar cuentas existentes cuando una fase falle. Los presets de aprobación actuales agregan grants: el cambio de perfil requiere revocación controlada, no solo agregar otro preset.

### Después: claridad operativa y robustez

- **P2, calendario y acciones:** conservar capacidades existentes, resolver composición y objetivos táctiles; comprobar 320/390/desktop y teclado en la app real.
- **P2, confirmaciones:** demasiadas acciones equivalentes y navegación extensa por reuniones; dar alcance inequívoco al cambio masivo sin romper historial/versión esperada.
- **P2 condicional al crecimiento, canciones:** la consulta limita 500 antes del filtro local. Búsqueda autorizada/paginada antes del límite, con entradas escapadas. No se verificó una biblioteca actual de más de 500 ni una canción real faltante.
- **P2, feedback y otros formularios nativos:** revisar preservación del texto ante redirección de error. La propuesta de conservar el borrador es una tarea de recuperación; no se ejecutó una falla real de envío en este turno.
- **P2, navegación Más:** el destino administrativo puede aparecer para quien luego es rechazado por el servidor; ocultar destinos no autorizados mejora orientación, **no reemplaza guards/RLS**.
- **P2, catálogos/contenidos:** separar tareas y reducir longitud antes que sumar bibliotecas o APIs. Mantener confirmación de reemplazo/eliminación y versiones.
- **P3, fechas/copy/configuración:** fechas locales, etiquetas de función frente a permisos y diagnóstico técnico plegado. Variables presentes no prueban Auth/SMTP/migraciones correctas.
- Inicio operativo es una mejora propuesta, no un fallo actual: necesita consulta de próximas reuniones limitada por permisos.

## Reglas visuales que no se negocian

Petróleo/celeste, tipografía vigente y temas claro/oscuro/sistema. Densidad mayor desktop; lectura por tarea en móvil. Acciones primarias limitadas, labels estables, errores junto al campo y recuperación sin perder datos. No depende de color/hover. Movimiento breve y `prefers-reduced-motion`; ninguna animación se considera solución a latencia de servidor.

No modificar el contrato de contactos (administración/planificación global; responsables solo equipo autorizado), los borradores, la agenda pública mínima, roles críticos/cobertura, feedback privado, cierre explícito o drag solo desde handle en móvil. En desktop conservar alternativa accesible de reordenamiento.

## Verificación de este entregable

- Prototipo: **162 combinaciones** (27 pantallas ×2 formatos ×3 estados), sin desbordamiento del contenedor ni controles fuera de sus límites en 1040px/390px. Otros **27 estados normales a 320px** sin desbordamiento horizontal. Evidencia `qa/wireframes-integrales-2026-10-21/layout-checks.json`.
- Interacciones comprobadas: cambio de perfil conserva nombre/función; invita deshabilitado sin acceso; Mensaje muestra 30 min; equipo → volver → cerrar; guía existente de instalación desplegada. Consola sin errores durante estas comprobaciones.
- Revisión independiente del código del prototipo: tres P2 corregidos (detalle/retorno, fidelidad del Ahora y semántica/calendario); P3 de duración lista/detalle corregido. No equivale a auditoría visual independiente de la app.
- Capturas ficticias de desktop/móvil en la misma carpeta. Son recortes de la ventana, no captura íntegra de cada pantalla. Inspección visual representativa, no certificación de contraste/lector de pantalla.
- Baseline de aplicación **sin repetir en este turno**: `npm run check` 364 tests/38 suites, lint/tipos/build de la pasada anterior. Los 125 E2E aplicables documentados tampoco se repitieron aquí. No se probaron drag real, instalación física, envíos u OAuth mediante el prototipo.

## Skill adicional para analizar, no instalada

[`webapp-testing`, Anthropic](https://github.com/anthropics/skills/tree/main/skills/webapp-testing): guía para pruebas locales con Playwright, screenshots y logs; fuente oficial consultada. Puede estandarizar recorridos de regresión, pero se superpone con el harness Playwright ya existente. **Opcional**, no bloquea y no justifica instalar otro stack. Primero comparar su valor contra los tests actuales; no instalar sin decidirlo.

## Próximo paso

Revisar visualmente Alta/Equipos/Accesos y elegir ajustes. Después implementar por unidades pequeñas: contratos/RLS y tests → formulario unificado → invitaciones → calendario/operación → contenidos/recuperación → regresión móvil/desktop/Axe/build → Preview autorizada. Production queda fuera de esta propuesta. PWA física y piloto Wi-Fi real siguen pendientes de aceptación humana.


## Aprobación y avance — 21/10/2026

El propietario aprobó avanzar con la dirección. T1/T2 base cerrados localmente: Editor/contactos y modelo de funciones, no alta/invitaciones ni rediseño completo. Se conserva la distinción entre wireframe y aplicación. [Estado y nuevas pruebas de app](../STATUS.md); no confundir las 189 comprobaciones del prototipo con los 127 E2E locales actuales.

## Seguimiento de la propuesta — 21/10/2026

Implementados localmente alta unificada/perfiles/funciones/invitación recuperable, método de acceso condicional, separación de acciones, agenda lateral desktop, fechas, próximos encuentros en Inicio, Más con permisos, búsqueda paginada antes del límite y feedback con borrador en memoria. Se conservan pantallas/contratos ya correctos; no se considera cada esquema una feature nueva independiente. [Evidencia y límites](CIERRE-UX-2026-10-21.md).
