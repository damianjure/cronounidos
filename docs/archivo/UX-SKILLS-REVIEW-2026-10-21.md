# Revisión UX/UI del dashboard

**Fecha:** 21/10/2026. **Alcance:** Personas, equipos, invitaciones/accesos, calendario y listado de cronogramas. Fuente de aplicación auditada `0bcb024`; documentación previa `56545d2`. Preview autenticada en Brave, lectura sin enviar formularios. No se modificaron código de aplicación, Supabase, secretos, cuentas o Production. El editor de una reunión DEMO se abrió únicamente para inspección, sin cambiar bloques.

## Skills utilizadas y evidencia

- **Impeccable:** `context` sobre Personas; auditoría técnica del código; detector mecánico en superficies relevantes. Salida `[]`: no detectó coincidencias; no implica ausencia de problemas UX, cobertura TSX completa ni certificación de contraste. `shape` consolidó el brief, **pendiente de confirmar la composición antes de implementar**.
- **Dashboard UX/UI Reviewer:** recorrido de tareas, jerarquía, formularios, estados y acciones; hallazgos priorizados debajo.
- **UI/UX Pro Max:** búsquedas locales `forms progressive disclosure errors` y `date input`; recuperación, labels estables y formatos locales. La consulta específica de calendario no tuvo coincidencias; se reintentó una vez con `date input`. Las conclusiones de calendario vienen del código y la pantalla, no de una recomendación ficticia de esa base.
- **Supabase:** revisión de RLS, relación de equipos/funciones y grants existentes; separación de directorio/Auth y de transacción SQL frente a provisión/envío externo. Sin migración nueva.
- Impeccable no encontraba `PRODUCT.md`: se capturó el producto existente y las decisiones confirmadas en la conversación. No se eligió una estética nueva ni un default global de generación de imágenes. Esta superficie de aplicación sigue el código/sistema existente; configuración de futuras landings sin decidir y sin guardar.
- Capturas: `qa/skills-review-2026-10-21/`. Formulario de acceso capturado únicamente cuando sus campos estaban vacíos; no se copiaron datos de cuentas a evidencias.

## Diagnóstico general

La fricción principal no requiere rediseñar toda la app: está en la fragmentación del alta y la ambigüedad entre funciones y permisos. El alta actual solo recibe nombres/activo; contacto, equipos y acceso requieren circuitos separados. El calendario ya permite elegir un día y crear incluso si tiene reuniones; el listado ya separa consulta de editor. Esas capacidades se conservan. Editor y funciones múltiples son requisitos nuevos, no funcionalidades ya entregadas ni vulnerabilidades demostradas de la versión actual.

## Problemas críticos / alta prioridad

No se verificó ningún **P0**. Cuatro **P1** de flujo/contrato para completar la mejora solicitada:

1. **P1 — Alta fragmentada.**
   - Evidencia: `src/components/directory/directory-form.tsx:51–106` y captura `person-create.png`; explícitamente manda guardar primero y editar contactos después. No permite equipo/función/acceso en ese alta.
   - Impacto: una tarea se convierte en varias y es fácil dejar datos incompletos.
   - Solución: superficie única con secciones personales/equipos/acceso y persistencia consistente. Comandos: shape → harden.
2. **P1 — Editor no puede ser un simple renombrado de Planificador.**
   - Evidencia: `supabase/migrations/20261020195416_directory_contacts.sql:15–32` autoriza `plan` para contactos; `20261014033407_foundation.sql:68–85` ofrece admin/planner/leader/member, no editor. `src/lib/auth-validation.ts` mantiene esos presets. Además, `src/lib/editor/server.ts:7–23` y `private.editor_allowed` requieren la combinación de planificación, contenidos, personas y asignación: no basta quitar `assign` para obtener un Editor funcional. La asignación global también habilita CRUD nominal de personas (`foundation.sql:309–311`), por lo que hay que separar operaciones y no solo labels.
   - Impacto: dar `plan` al nuevo Editor sin separar contactos incumpliría el alcance confirmado. No se afirma una fuga actual: Editor aún no existe.
   - Solución: contrato granular para contactos y Editor, migración de compatibilidad y tests RLS positivos/negativos; no solo ocultar campos.
3. **P1 — Falta relación habitual persona/equipo/función.**
   - Evidencia: `team_memberships` vincula equipo/persona, `roles` define funciones y `assignments` vincula funciones a reuniones concretas. No hay relación habitual equivalente en las migraciones revisadas.
   - Impacto: el nuevo selector de varias funciones no tendría dónde persistir correctamente fuera de una reunión.
   - Solución: relación normalizada con organización, pertenencia y función aplicable validadas; no custom fields ni asignaciones artificiales.
4. **P1 — Recuperación fragmentada de errores de invitación.**
   - Evidencia de código: `src/app/(interno)/administracion/actions.ts:32–87`, errores con redirects; página con campos no controlados y mensaje genérico. No se reprodujo un envío remoto para esta revisión.
   - Impacto: pérdida del contexto escrito y reintentos ambiguos si Auth/membresía ya se creó parcialmente.
   - Solución: errores por campo, conservar datos no secretos, resultado parcial exacto e intento idempotente. Mantener la protección existente que NO borra identidades ante respuestas inciertas. Comando: harden.

## Problemas medios

1. **P2 — Contraseña visible en modo invitar.** `administracion/page.tsx:134–172`, corroborado en Brave: modo `invite`, campo contraseña visible y CTA «Crear acceso pendiente». Mostrar contraseña solo para alta directa; explicar el envío y usar CTA acorde al método. No se ingresaron credenciales. Comando: clarify.
2. **P2 — Acciones de cronograma pegadas.** `cronograma/page.tsx:149–168`, captura `schedules.png`: Ver cronograma y Abrir editor carecen de separación visual entre botones. Agrupar en una toolbar con separación/tamaño táctil consistente sin alterar destinos ni jerarquía consulta→edición. Comando: layout.
3. **P2 — Agenda del día demasiado abajo en desktop.** `calendar-month.tsx:150–198`, captura `calendar.png`: calendario ocupa la mayor parte del viewport y el detalle/crear día queda debajo. Proponer detalle lateral en ancho suficiente; conservar apilado móvil y selector accesible. No se considera fallo la creación en un día ocupado: **ya existe** desde el día seleccionado. Comando: layout/adapt.
4. **P2 — Consultas de permisos por cada equipo.** `personas/page.tsx:156–178`: dos RPC por equipo, después de cargar datos. Con seis equipos son doce RPC adicionales, aunque se lanzan en paralelo. Medir antes de optimizar; estudiar lote o evitar redundancia bajo permiso global comprobado, manteniendo denegaciones y grants de equipo. No se midieron nuevos milisegundos ni se promete mejora porcentual. Comando: optimize.

## Mejoras visuales menores

1. **P3 — Fechas ISO en presentación.** `cronograma/page.tsx:136`, `calendario/page.tsx:164`: mostrar fecha localizada en español; mantener `dateTime` ISO y URLs/valores de formulario canónicos. Comando: clarify/typeset.

## Recomendaciones de layout

- Personas: una superficie amplia con tres secciones, sin saltar a otras páginas para completar la misma alta.
- Móvil: detalle casi completo, una columna y pie de acciones sin tapar campos/teclado; no reordenamiento por tocar cualquier parte.
- Calendario desktop: evaluar mes y agenda seleccionada en paralelo, conservando la implementación actual como autoridad.
- Cronograma: toolbar por reunión; evitar que Cancelar compita con Consultar/Editar.

## Revisión de formularios

- **Campos faltantes en el alta:** contacto, equipos, funciones múltiples y acceso opcional (solo administración).
- **Campos confusos:** contraseña en invitación; perfil de app vs función en equipo; alcance de grants acumulados.
- **Validaciones necesarias:** misma organización/equipo/función, destinatario confirmado, permisos revalidados, varios roles sin duplicados, combinación de equipo/perfil válida.
- **Estados faltantes del flujo unificado:** cancelación con cambios, guardado transaccional del directorio, envío parcialmente fallido sin duplicar persona, invitación pendiente sin afirmar aprobación o entrega.

## Revisión de tablas

- Mantener nombre, activo, equipos visibles y estado de cuenta autorizado. No convertir la lista completa en una exposición de contactos para todos.
- Funciones habituales bajo cada equipo; no confundirlas con ocupación de puestos de una reunión.
- Conservar búsqueda por nombre, equipo y estado; no meter correos/teléfonos en la URL ni en el almacenamiento de filtros.
- Acciones por fila: Ver persona / Editar datos / Gestionar acceso (solo admin), con permisos reales y CTA primario inequívoco.

## Estados faltantes

- **Loading:** el indicador global existe; el nuevo formulario necesita carga/errores de sus opciones sin perder lo escrito.
- **Empty:** la app tiene vacíos de lista/calendario; el alta requiere estados sin equipos o sin funciones, sin bloquear un alta nominal válida.
- **Error:** conservar entradas no secretas y enfocar error; tratar fallo de invitación como tal, no como fallo total ficticio del directorio.
- **Success:** distinguir persona guardada, invitación solicitada y cuenta pendiente; SMTP aceptado no prueba recepción.
- **Disabled:** controles de acceso restringidos a administración; doble envío prevenido. Deshabilitar visualmente no sustituye la autorización del servidor.

## Matriz de evidencia técnica — Impeccable

| Dimensión | Resultado de esta pasada |
|---|---|
| Accesibilidad | Labels/foco/estados inspeccionados; no nueva medición integral Axe/contraste. No certificar WCAG. |
| Performance | Patrón por-equipo identificado en código; sin perfilado de red nuevo. |
| Theming | Inspección visual desktop oscuro, sin sustitución de tokens; no nueva auditoría clara/oscura completa. |
| Responsive | Contratos y evidencia previa revisados; sin nueva prueba física/táctil ni nuevo recorrido móvil en esta pasada. |
| Integridad | Producto y flujos concretos coherentes; fragmentación y requisitos nuevos pendientes verificados. Detector sin coincidencias, no prueba exhaustiva. |

**No se publica un número global sobre 20:** mezclar inspección parcial con mediciones no ejecutadas daría una precisión falsa. Las nueve observaciones anteriores indican su evidencia y naturaleza. Lo que se conserva: consulta antes de edición, día seleccionado, separación publicado/borrador, RLS y preservación de identidad existente.

## Tareas concretas para desarrollo

### Alta prioridad

- [x] T1 (local; activación compartida pendiente): separar el contrato de contactos de `plan` y crear Editor limitado sin revocar accesos legítimos silenciosamente.
- [x] T2 (modelo local; UI pendiente): relación normalizada de funciones habituales por persona/equipo, con RLS y pruebas cross-org.
- [ ] T3: alta unificada con transacción del directorio y pruebas de recuperación/doble envío.
- [ ] T4: invitación explícita con perfil solicitado conservado sin aprobar, resultado parcial e idempotencia.

### Media prioridad

- [ ] T5: métodos/CTA/contraseña condicional y mensajes por campo en accesos.
- [ ] T6: separación de acciones de cronograma y evaluación de agenda lateral desktop.
- [ ] T7: medir y, si lo confirma, optimizar consultas por equipo sin relajar guardas.

### Baja prioridad

- [ ] T8: presentación de fechas localizada.
- [ ] Cierre: Impeccable polish y repetir audit/Axe/E2E sobre la implementación, no dar esta auditoría como reparación.

## Verificación ejecutada

`npm run check` nuevamente aprobado: **364 tests en 38 suites, lint, tipos y build**. Incluye RLS y permisos actuales; **no prueba el futuro Editor ni funciones habituales todavía inexistentes**. No se repitieron los 125 E2E del checkpoint anterior: permanecen como evidencia histórica de esa fuente, no como corrida nueva. Recorrido Preview desktop: alta, calendario, listado y formulario administrativo y apertura de editor DEMO; sin guardar, reordenar ni invitar. Sin cambios de aplicación o despliegues.

## Veredicto

**Continuar por una mejora funcional acotada, no un rediseño global.** Primero contrato Editor/contactos y funciones, luego alta/invitación y finalmente layout/calendario. El flujo propuesto está en [brief de alta unificada](../briefs/ALTA-UNIFICADA-2026-10-21.md); pendiente de confirmar la composición antes de implementar. La situación actual de Production no se reclasifica como fallida por requisitos nuevos aún no implementados.


## Seguimiento de implementación — 21/10/2026

Propietario aprobó avanzar tras ver los wireframes. T1 y T2 locales verificados; no modifica la evidencia histórica de auditoría. Alta unificada/invitación/layout no están terminados. [Editor](../producto/EDITOR-CONTACTOS-2026-10-21.md), [funciones y cierre de pruebas](../producto/FUNCIONES-EQUIPO-2026-10-21.md), [estado vigente](../STATUS.md).

## Cierre de implementación T3–T8 — 21/10/2026

T3/T4/T5 conectados localmente; T6/T8 implementados; T7 elimina llamadas redundantes bajo permisos globales comprobados, sin afirmar latencia no medida. Funciones T2 conectadas. Búsqueda de canciones, feedback recuperable e Inicio operativo añadidos. La evidencia final y activación no se infieren de la auditoría histórica: [cierre](CIERRE-UX-2026-10-21.md) y STATUS.
