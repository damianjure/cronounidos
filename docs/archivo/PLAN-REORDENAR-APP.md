# Plan de construcción: Crono reordenada (decisiones del 25/11/2026)

Construye las decisiones del 25/11/2026 registradas en [DECISIONS.md](../DECISIONS.md) (desde «Inicio: tu asignación antes que completar el equipo» hasta «Paleta "Tinta y celeste"»). El esquema y los recorridos están en [flujos/app-reordenada-2026-11-25.md](../flujos/app-reordenada-2026-11-25.md); el mapa de pantallas en [referencias/mapa-pantallas.md](../referencias/mapa-pantallas.md).

- **Estado al 21/12/2026:** construido. Cada etapa, de la 0 a la 7.4, tiene su entrada «Crono reordenada, etapa …» en [STATUS-HISTORIAL.md](../STATUS-HISTORIAL.md) (27/11/2026), y en `main` están, comprobadas: 0.3 (`20261215090000_production_cleanup.sql`), 1.2 (`src/components/access-denied.tsx`) y 6.1, 6.3 y 7.1–7.4 (migraciones y pantallas); las demás no se cotejaron una por una contra `main`. Reemplazado: la paleta «Tinta y celeste» (1.1) por «Grafito y Ciruela» (DESIGN.md, 13/12/2026). Abierto: el recuento final de pantallas y la prueba con personas, que se lleva en la etapa 7 de [PLAN-UX-POR-ROL.md](../PLAN-UX-POR-ROL.md) (no hacerla acá). Lo que sigue se conserva como registro de lo decidido, no como lista de tareas.
- **Regla de la obra:** no hay uso real, así que se simplifica sin redirecciones ni capas de compatibilidad (DECISIONS, «Simplificar sin cuidar compatibilidad»). Las migraciones versionadas no se editan: se agrega una nueva.
- **Antes de cada tarea:** `node scripts/mapa/check.mjs <términos>` y leer lo que encuentra (expande Producción → Programa → Coordinación).

## Cómo se trabaja

- **Ramas desde `origin/main` actualizado** (`git fetch origin` antes de abrir cada una). Una rama y un PR por tarea o por grupo chico, de unas 400 líneas.
- **Archivos compartidos con un solo dueño por etapa:** `src/lib/nav.ts`, `src/app/globals.css`, `src/app/tokens.css`, `DESIGN.md` y `docs/PENDIENTES.md` los edita una sola tarea por etapa, o quien fusiona al final.
- **Tareas en paralelo** solo con archivos disjuntos; builds y tests de a uno (no se superponen en la máquina).
- **Cada tarea** corre sus tests: `npm run check` y, si toca datos o permisos, `npm run test:rls`. Antes de fusionar, `npm run verify` y `npm run build` (no hay CI).
- **Permisos y datos (🔒):** migración nueva aditiva o de limpieza, `rls-reviewer`, tests de integración de quién puede y quién no, commit propio. Aplicar al Supabase real solo con OK del propietario y corrigiendo la versión registrada.
- **Diseño:** cada cambio de UI se registra en `DESIGN.md` en el mismo PR.
- **Pantallas que se tocan:** al tocarlas se aplica «No tenés acceso» / «No se pudo cargar» (etapa 1) y se parte el archivo gigante si es el caso.

Tamaño: **S** hasta ~150 líneas, **M** hasta ~400, **L** más de 400 (se parte en PRs).

## Etapa 0 · Limpieza (todo en paralelo, sin dependencias)

| # | Tarea | Archivos principales | Riesgo | Tamaño |
|---|---|---|---|---|
| 0.1 | Borrar rutas que solo redirigen: `/administracion`, `/administracion/personas`, `/administracion/personas/[userId]`, `/configuracion`, `/cambiar-clave`, `/feedback`; apuntar las referencias a `/personas`, `/cuenta` y Avisos → Feedback | esas rutas y quienes las nombran | bajo | S |
| 0.2 | Ocultar `demo/*` fuera de desarrollo y pruebas; sacar el enlace de `setup-notice.tsx` | `src/lib/auth-pages.ts`, `setup-notice.tsx` | bajo (E2E del editor siguen) | S |
| 0.3 🔒 | Sacar el rol «Producción»: selector, tipos y migración que borra filas `special_roles` `production` y las tablas `private.legacy_access_*` | `access-block.tsx`, `area-roles.ts`, `welcome.ts`, `nav-context.ts`, migración nueva | **destructiva**: OK del propietario antes de aplicarla | M |

`nav.ts` no se toca acá: «Próxima» sale en la etapa 2.

## Etapa 1 · Base visual y accesos (en paralelo entre sí)

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 1.1 | ~~Paleta «Tinta y celeste»~~ **REEMPLAZADA por «Grafito y Ciruela» (DESIGN.md, 13/12/2026): no reconstruirla.** Paleta «Tinta y celeste»: valores claro y oscuro, vivo en violeta (`--live-now-*`, `--live-next-*`), un solo rojo y un solo verde, rayas de cobertura como alias | `src/app/tokens.css`, `src/lib/design-tokens.ts`, `tests/design-tokens.test.ts`, `DESIGN.md` (tabla de tokens) | medio: revisar contraste en pantalla, claro y oscuro | M |
| 1.2 | Componente único «No tenés acceso» (reusa `AccessDenied` del vivo) y «No se pudo cargar» con reintento; helper que distingue no existe / sin permiso / falla. Se aplica primero a las pantallas de la reunión (`loadMeetingNav`) | componente nuevo, `src/lib/meeting-nav.ts` | medio: 404 para lo de otra iglesia | M |

## Etapa 2 · Menú y nombres (una sola tarea dueña de `nav.ts`)

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 2.1 | Menú desde una tabla por rol: barras nuevas (Mi servicio, Equipo, Crono, Pedidos), Pastor solo o combinado, «Calendario» para todos, sin «Próxima» (y su lectura en `nav-context.ts`), «Más» como suma | `src/lib/nav.ts`, `src/lib/nav-context.ts`, `src/lib/entre-equipos.ts`, `app/mas`, `tests/nav.test.ts` | medio: cada rol con su test | M |
| 2.2 | Nombres: campana «Notificaciones»; el rol «Programa» pasa a «Coordinación» / «Coordinador de reunión» archivo por archivo (la pestaña «Programa» de la reunión no cambia) | textos en ~22 archivos, `notice-inbox.tsx` | bajo, pero tedioso: no buscar y reemplazar | M |

2.2 va después de 2.1 si comparten archivos; si no, en paralelo. Las barras enlazan a pantallas que todavía no existen (Mi servicio): hasta la etapa 5, «Mi servicio» abre lo que hoy hace sus veces (`/mi-area`).

## Etapa 3 · La reunión

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 3.1 | **Personas** en una pantalla: resumen y estado por equipo, puestos por equipo (asignar y reemplazo en la misma fila), participantes, notas de equipo (`equipos/[teamId]`), lo de `/confirmaciones`. Se borran `puestos`, `participantes`, `equipos/[teamId]` como rutas y `/confirmaciones` | `cronograma/[id]/personas`, `puestos` (905 líneas, se parte), `participantes`, `confirmaciones` | medio: E2E que entran por Puestos | L |
| 3.2 | **«Te toca»** arriba de la reunión (mismo componente que «Ahora» de Inicio) y **caras** con punto de estado en el bloque Equipo | componente compartido con Inicio | bajo | M |
| 3.3 | **Íconos en las pestañas** de Preparar (Programa · Personas · Música · Material) | `meeting-nav` | bajo | S |
| 3.4 | **Cierre** en una pantalla: recap, Necesitan atención, por equipo (puestos, tareas, participación), participantes e invitados, vivo, observaciones y feedback (solo Admin). Se borran `resumen`, `participacion`, `observacion` (pasa a hoja en En vivo) y `feedback/admin` | `cronograma/[id]/cierre` y esas rutas | medio | L |
| 3.5 🔒 | **Responsable ve el resumen de su equipo**: `meeting_summary` filtrado por equipo en la base | migración nueva, `meeting_summary_core` | alto: permisos | M |
| 3.6 🔒 | **Coordinador carga la participación** de equipos sin Responsable, participantes e invitados de un día | migración nueva, `list_participation` / `set_participation` | alto: permisos | M |

3.1 y 3.4 tocan pantallas distintas: van en paralelo. 3.2 y 3.3 después de 3.1 (comparten la cabecera de la reunión). 3.5 y 3.6 antes de terminar 3.4.

## Etapa 4 · Crono

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 4.1 | **Nueva reunión en 3 preguntas** (desde dónde, cuándo, equipos) y lista de pasos Programa · Personas · Publicar. Verificar primero si la reunión guarda qué equipos participan; si no, 🔒 migración aditiva | `cronograma/nueva`, `new-meeting-form.tsx` | medio | L |
| 4.2 | **Encabezado de Crono:** «+» redondo, «Ajustes de reuniones» (hoy `catalogos`), contadores tocables, filtros «Mis reuniones · Todas · Ensayos», caras en la tarjeta | `cronograma/page.tsx`, `catalogos` | bajo | M |
| 4.3 🔒 | **Ensayos unificados:** tarjeta «Ensayo de mi equipo» en Nueva reunión, se ven en la reunión con etiqueta, invitar equipos desde Personas, editor en modo simple. El Responsable edita las reuniones de su equipo. Se borran `ensayos`, `ensayos/nuevo`, `ensayos/[id]` | migración nueva, editor, rutas de ensayos | alto: permisos; depende de 4.1 y 3.1 | L |

## Etapa 5 · Lo de la persona

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 5.1 | **Inicio:** tu asignación antes que completar el equipo, y los pedidos sin responder en «Te piden una respuesta» | `src/lib/home-groups.ts`, `inicio/page.tsx` (1281 líneas, se parte), `tests/home-groups.test.ts` | bajo | M |
| 5.2 | **Mi servicio:** nombre y equipos, «Te falta», tres números, pestañas Mis fechas · Disponibilidad · Funciones. `/disponibilidad` deja de ser pantalla aparte; la barra apunta acá | pantalla nueva, `disponibilidad` | bajo | L |
| 5.3 🔒 | **Calendario con suscripción:** «Mi calendario» por token privado (hash, revocable, regenerar con confirmación) y «Calendario de la iglesia» (solo publicadas, sin borradores, ensayos ni nombres); Admin y Coordinador regeneran el de la iglesia | migración nueva, ruta del feed, `calendario` | alto: credenciales | L |

5.1 y 5.2 en paralelo; 5.3 aparte.

## Etapa 6 · Equipo

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 6.1 🔒 | **Formaciones** y «Consultar a esta formación» (nunca asigna directo) y **«Equipo listo»** con estado en Personas | migraciones nuevas, `mi-area/equipo` | alto | L |
| 6.2 | **Descripción del rol** al elegirlo, derivada de `area-roles.ts` (incluye lo del Coordinador en equipos sin Responsable) | `area-roles.ts`, selectores de rol | bajo | M |
| 6.3 🔒 | **QR en persona:** vale mientras la pantalla está abierta, tope ~10 min, un uso. Solo Administración entrega roles altos (Responsable, Coordinador); el resto, Integrante | migración nueva, `invitaciones-actions.ts`, `unirse` | alto: seguridad | M |

`disponibilidad/equipo` pasa a pestaña de Equipo dentro de 6.1.

## Etapa 7 · Recursos y música

| # | Tarea | Archivos | Riesgo | Tamaño |
|---|---|---|---|---|
| 7.1 | **Recursos** en «Más» con pestañas Canciones · Materiales · Contenidos (solo quien coordina); se borran como entradas `canciones`, `repertorio`, `material`, `contenidos` | rutas de esas pantallas | medio | L |
| 7.2 | **Música y Material dentro de la reunión** según los equipos de la persona (función principal primero) | `meeting-nav`, repertorio por reunión | medio; depende de 3.3 | M |
| 7.3 | **Ficha de canción, tramo 1:** con lo que ya existe (letra, YouTube, Spotify, BPM, historial) | `canciones` | bajo | M |
| 7.4 🔒 | **Ficha, tramo 2:** acordes por canción con transponer; la reunión elige el tono | migración nueva, transpositor con tests | alto | L |

El tramo 3 (pegar letra con acordes) queda fuera hasta que Música lo pida.

## Orden y paralelo

```
Etapa 0 ──► Etapa 1 ──► Etapa 2 ──┬─► Etapa 3 ──► Etapa 4
                                  ├─► Etapa 5
                                  └─► Etapa 6 ──► Etapa 7
```

- Las etapas 3, 5 y 6 pueden correr en paralelo después de la 2: tocan pantallas distintas.
- La 4 necesita la 3 (Personas y la cabecera de la reunión). La 7 necesita la 3.3 (pestañas de la reunión).
- Tareas 🔒: 0.3, 3.5, 3.6, 4.3, 5.3, 6.1, 6.3, 7.4 (y 4.1 si hace falta migración). Cada una en su commit y su PR, con `rls-reviewer`.

## Lo que queda abierto

- **Verificar antes de 4.1:** si una reunión guarda qué equipos participan.
- **Verificar al construir:** quién ve hoy el resumen de un ensayo privado; si la cuenta que entra por enlace queda aprobada o espera a Administración (6.3); el hallazgo del mapa de que `actualizar-clave` la ve una cuenta pendiente.
- **Recuento final (abierto al 21/12/2026):** cuántas pantallas quedan cuando terminen las etapas 0, 3, 4 y 7 (se mide con `scripts/mapa/facts.mjs`).
- **Prueba con personas** (el lugar único para hacerla es la etapa 7 de [PLAN-UX-POR-ROL.md](../PLAN-UX-POR-ROL.md); guion de apoyo: [PRUEBA-USABILIDAD-5-TAREAS.md](../producto/PRUEBA-USABILIDAD-5-TAREAS.md)) después de las etapas 2, 3 y 5: confirma o desmiente los toques estimados.
