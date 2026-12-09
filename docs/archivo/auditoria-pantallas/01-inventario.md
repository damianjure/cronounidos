# Auditoría de pantallas · Fase 1 · Inventario

Fecha: 02/12/2026 · rama `feat/jerarquia-piloto` · solo lectura (no se tocó código de la app ni datos).

**Cómo leer este documento.** Todo lo de «roles» sale de leer el código (`src/lib/nav.ts`, guardas de cada `page.tsx`, `DESIGN.md › Menú por rol`). **Ninguna pantalla se abrió en un navegador en esta fase** (el servidor de la app no estaba levantado: `127.0.0.1:3000` no respondió). Lo marcado «no verificado» hay que comprobarlo en Fase 2 (medición) o 3 (cotejo).

## 1. Conteo

| Qué | Cantidad |
| --- | --- |
| `page.tsx` en `src/app` (`find src/app -name page.tsx`) | **60** |
| Filas en la tabla de la sección 4 | **60** (A 17 · B 9 · C 6 · D 8 · E 20) |
| Rutas que son solo redirección (no dibujan pantalla) | 4: `/canciones`, `/repertorio`, `/cronograma/contenidos`, `/disponibilidad/equipo` |
| Rutas con redirección condicional (a veces dibujan, a veces redirigen) | 2: `/disponibilidad`, `/confirmaciones` |
| Pantallas reales que entran al Estándar | **24** (22 de la lista EXACT que dibujan + 2 de DETAIL) |
| Rutas EXACT que nunca dibujan (son redirección) | 2: `/canciones`, `/repertorio` |
| Pantallas propias con clase propia | 2: `/inicio` (`.vista-inicio`), `/cronograma/[id]/personas` (`.vista-personas-reunion`) |
| Handlers sin pantalla (`route.ts`, fuera del inventario visual) | 11 (lista en la sección 9) |

`src/lib/pantalla-estandar.ts`: EXACT = 24 entradas; DETAIL = `/personas/[id]` y `/repertorio/[id]`. El shell agrega la clase `estandar` a `<main>` por la ruta (`src/components/shell.tsx:196`).

## 2. Roles de referencia

Vocabulario vigente (DESIGN.md): Admin · Responsable de equipo · Integrante · Pastor · «Solo ve» (persona aprobada sin equipo ni permisos). Los estados guardados de Playwright usan nombres viejos (**Colabora** = Integrante, **Consulta** = Pastor).

| Columna de este documento | Qué es en el código | Usuario local de prueba (verificado en la base) |
| --- | --- | --- |
| **Admin** | permiso `administer` / rol especial `admin` | `rol-admin@cronounidos.invalid`, `admin@pasada.invalid` |
| **Coord-R** | Programa · Responsable («Coordinador de reunión») | `rprog@pasada.invalid` |
| **Coord-I** | Programa · Integrante | `iprog@`, `iprogvivo@`, `suplente@pasada.invalid` |
| **Resp** | Responsable de otro equipo (no Programa) | `rol-responsable@cronounidos.invalid` (equipo «Media»); `rmus@`, `rmulti@`, `rsonido@`, `rtrans@`, `rsstream@pasada.invalid` |
| **Integ** | Integrante de un equipo (Música, Multimedia, Sonido…) | `rol-colabora@cronounidos.invalid`; `imus@`, `imusfac@`, `juan1@`, `juan2@`, `idos@pasada.invalid` |
| **Pastor** | `pastor_access` (en el menú es «consulta») | `rol-consulta@cronounidos.invalid`, `pastor@pasada.invalid`; `pastormus@` = Pastor + Integrante de Música |
| **Solo ve** | aprobado, sin equipo ni permisos (perfil «unassigned» del menú) | `rol-solo-ve@cronounidos.invalid`, `nueva@pasada.invalid` |

Música, Multimedia y Sonido no son un rol aparte: son **equipos** (`area_key` `music`, `multimedia`, `sound`). Cambian lo visible solo en: pestañas Música/Material de «Preparar» (`musicaMaterialTabs`), `/repertorio/[id]`, `/material/[id]` y la biblioteca de Recursos. Se anotan donde cambian.

## 3. Menú por rol (de `src/lib/nav.ts`, verificado en el código)

Barra de abajo = Inicio · Avisos · acceso de trabajo · Más. Si hay una reunión publicada hoy que la persona puede seguir, «En vivo» (`/en-vivo/<id>`) reemplaza el tercero. Siempre presentes en «Más»/lateral: Calendario (o Cobertura), Recursos, Mi cuenta.

| Rol | 3.er acceso (barra) | Además en «Más» / lateral |
| --- | --- | --- |
| Admin | Crono | Notas y pedidos · Personas y equipos · Historial · Administración |
| Coord-R | Crono | Mi servicio · Notas y pedidos · Personas y equipos · Historial |
| Resp | Equipo (`/mi-area/equipo`) | Crono · Mi servicio · Notas y pedidos · Personas y equipos · Historial |
| Coord-I | Mi servicio | Crono · Notas y pedidos · Personas y equipos |
| Integ | Mi servicio | Notas (sin pedidos) · Personas y equipos (solo lectura) |
| Pastor | Pedidos | Crono (no ve Personas) |
| Solo ve | Crono | Notas y pedidos (pestaña pedidos) |

Notas verificadas en `nav.ts`:
- «Calendario» pasa a llamarse/agruparse como **Cobertura** para Admin, Coord-R, Coord-I y Resp (`coverage: true`); apunta a `/calendario` y marca también `/cobertura`.
- **`/mi-area` no está en ningún menú.** Se llega desde Inicio (`inicio/page.tsx:477, 576, 950`) y desde las acciones. El menú manda a `/mi-servicio` (Mi servicio) y `/mi-area/equipo` (Equipo).
- **`/en-vivo` sin id no existe** (solo hay `/en-vivo/[id]`); `destinations.enVivo.href = "/en-vivo"` solo se usa reemplazado por la reunión de hoy.
- Si el rol es desconocido (falla la lectura) el menú cae en el perfil «unknown»: Crono + Notas + Personas.

## 4. Tabla de rutas

Leyenda de **Estándar**: `EXACT` / `DETAIL` = entra por `pantalla-estandar.ts`; `propia` = clase propia; `no` = no entra; `redir` = solo redirige. «Guarda» = qué decide la visibilidad (la ruta siempre pasa antes por `requireAccess` del layout `(interno)`: sin sesión va a `/ingresar`, sin aprobar va a `/pendiente`).
Estados: **V** vacío · **D** con datos · **S** sin permiso de gestionar/ver · **E** error/carga fallida. «local» = armable con datos locales (sección 6).

### Bloque A · Inicio, En vivo, Cronograma y reunión (17)

| Ruta | Archivo | Estándar | Quién la ve (guarda) | Estados a ver |
| --- | --- | --- | --- | --- |
| `/inicio` | `(interno)/inicio/page.tsx` | **propia** `.vista-inicio` | Todos los aprobados; si falta el perfil redirige a `/completar-perfil`. Contenido cambia por rol: Admin (`canAdmin`), Coord-R (`isProducer`, ve áreas), «personal» (resto), Pastor (`special === "consulta"`) | V, D por rol (Admin, Coord, Resp, Integ, Pastor, Solo ve), E (`permissionsFailed`) · local |
| `/cronograma` | `(interno)/cronograma/page.tsx` | EXACT | Todos los aprobados; pastilla «Mis reuniones · Todas»; acciones de crear/«Ajustes» según permiso de editar reuniones | V (`rol-*`, sin reuniones), D (Pasada), S, historial · local |
| `/cronograma/nueva` | `…/nueva/page.tsx` | EXACT | `can_edit_meetings`, o Resp con equipo de ensayo; si no, 404 (`notFound`) | D, S (404) · local |
| `/cronograma/catalogos` | `…/catalogos/page.tsx` | EXACT | `can_edit_meetings` (si no, 404). Vistas `?vista=tipos` y por defecto | V, D, S (404) · local |
| `/cronograma/[id]` | `…/[id]/page.tsx` + `editor-content.tsx` | no | Editor completo para `can_edit_meetings`; Resp dueño de un ensayo lo ve en modo simple; el resto 404 | D (borrador, publicada, finalizada, cancelada), S (404) · local |
| `/cronograma/[id]/ver` | `…/[id]/ver/page.tsx` | no | Quien lee el programa (vista de consulta; «Programa» abre aquí si no edita) | D, cancelada, finalizada, S · local |
| `/cronograma/[id]/personas` | `…/[id]/personas/page.tsx` | **propia** `.vista-personas-reunion` | `hasPersonasScreen`: `canStaff` o `canPlan` o `canConfirm`; o Resp que gestiona el ensayo | V, D, S (sin acceso), E · local |
| `/cronograma/[id]/puestos` | `…/[id]/puestos/page.tsx` | no | Quien ve el tablero de puestos (si no hay tablero: 404) | V, D, E · local |
| `/cronograma/[id]/participantes` | `…/[id]/participantes/page.tsx` | no | Tablero de participantes (si no: 404) | V, D · local |
| `/cronograma/[id]/participacion` | `…/[id]/participacion/page.tsx` | no | no verificado qué permiso exacto (lee participación de la reunión) | no verificado |
| `/cronograma/[id]/resumen` | `…/[id]/resumen/page.tsx` | no | `forbidden` ⇒ 404; el resumen es completo o «de equipo» (`scope`) | D, S (404), reunión terminada · local |
| `/cronograma/[id]/cierre` | `…/[id]/cierre/page.tsx` | no | Momento «cierre»: `canPlan` o reunión `finished` (`visibleMoments`). Recap/asistencia solo si terminó; feedback solo con lectura completa (Admin) | D (finalizada), no terminada, S · local |
| `/cronograma/[id]/en-vivo` | `…/[id]/en-vivo/page.tsx` | no | Momento «envivo»: reunión publicada y no cancelada, o `canPlan`. Observaciones si no está cancelada | publicada, borrador, finalizada · local |
| `/cronograma/[id]/observacion` | `…/[id]/observacion/page.tsx` | no | Enviar: cualquiera con acceso. Leer lo enviado: solo Programa/Admin (la base responde «Forbidden») | D, S · local |
| `/cronograma/[id]/compartir` | `…/[id]/compartir/page.tsx` | no | `canShareProgram` (`canShare` + publicada + no cancelada); si no, estado propio de `loadShareProgram` | listo, no compartible · local |
| `/cronograma/[id]/equipos/[teamId]` | `…/equipos/[teamId]/page.tsx` | no | Notas de equipo para esa reunión; edita quien `snapshot.canEdit`; sin snapshot 404 | V, D, solo lectura · local |
| `/en-vivo/[id]` | `(interno)/en-vivo/[id]/page.tsx` | no | Solo reuniones **publicadas** y usuarios autorizados; borrador ⇒ aviso; denegado ⇒ 404 | consola, borrador, 404 · local |

### Bloque B · Personas, Equipos, Mi área, Disponibilidad, Cobertura (9)

| Ruta | Archivo | Estándar | Quién la ve (guarda) | Estados a ver |
| --- | --- | --- | --- | --- |
| `/personas` | `(interno)/personas/page.tsx` | EXACT | Pestañas: `personas`+`equipos` si `can_view_people`; `por-aprobar`+`invitaciones` solo Admin. Sin ninguna pestaña ⇒ 404 (Solo ve/Pastor). Integ: solo lectura (`readOnly` en el menú) | V, D, S (404), por aprobar, invitaciones · local |
| `/personas/[id]` | `…/personas/[id]/page.tsx` | DETAIL | `canView` o `canAdmin` (si no, 404); acciones de asignar según `canAssign(team)` | D, S (404), Admin vs lector · local |
| `/mi-area` | `…/mi-area/page.tsx` | EXACT | Todos los aprobados; `privileged` (= `isProducer`: Admin o Coord-R) ve todos los equipos y la bandeja de revisiones; `canPropose` si es Programa; `canManage` por tarea. **No está en el menú** | V (sin equipo), D, S, bandeja, propuestas · local |
| `/mi-area/equipo` | `…/mi-area/equipo/page.tsx` | EXACT | Equipos que devuelve `list_manageable_teams` (Admin, Resp, Coord-R). Sin equipos gestionables ⇒ 404 (`!area`). Pestañas Personas · Formaciones · Disponibilidad | D, S (404), solo Admin crea equipos · local |
| `/disponibilidad` | `…/disponibilidad/page.tsx` | no (condicional) | Con `?persona=<otra>` dibuja `AvailabilityView`; sin ella o con la propia persona **redirige** a `/mi-servicio?tab=disponibilidad` | solo la vista «de otra persona» · local |
| `/disponibilidad/equipo` | `…/disponibilidad/equipo/page.tsx` | redir | Siempre redirige a `/mi-area/equipo?tab=disponibilidad` | — |
| `/cobertura` | `…/cobertura/page.tsx` | EXACT | `coverage_matrix` «Forbidden» ⇒ 404. La pestaña «Personas» solo con `can_edit_meetings` | V (mes sin reuniones), D, S (404) · local |
| `/cobertura/personas` | `…/cobertura/personas/page.tsx` | EXACT | Igual: «Forbidden» ⇒ 404; mes vacío sin permiso de planificar ⇒ 404 | V, D, S (404) · local |
| `/calendario` | `…/calendario/page.tsx` | EXACT | Todos los aprobados. Sin permiso de agenda/planificación **no hay 404**: muestra un aviso «Necesitás permiso…» y las tarjetas de enlaces | V, D, S (aviso), mes inválido (404) · local |

«Equipos» no tiene ruta propia: vive en `/personas?view=equipos` y en `/mi-area/equipo`.

### Bloque C · Música: Canciones, Repertorio, Recursos/Materiales (6)

| Ruta | Archivo | Estándar | Quién la ve (guarda) | Estados a ver |
| --- | --- | --- | --- | --- |
| `/recursos` | `…/recursos/page.tsx` | EXACT | Todos los aprobados. Pestañas `?tab=canciones` (todos) · `materiales` (todos) · `contenidos` solo si `can_edit_meetings`; pestaña no permitida cae en Canciones | V, D, S (sin pestaña Contenidos), escribir letra (Música) vs solo leer · local |
| `/canciones` | `…/canciones/page.tsx` | redir (está en EXACT, no dibuja) | Redirige a `/recursos?tab=canciones` | — |
| `/repertorio` | `…/repertorio/page.tsx` | redir (está en EXACT, no dibuja) | Redirige a `/recursos?tab=materiales` | — |
| `/cronograma/contenidos` | `…/cronograma/contenidos/page.tsx` | redir | Redirige a `/recursos?tab=contenidos` | — |
| `/repertorio/[id]` | `…/repertorio/[id]/page.tsx` | DETAIL | Pestaña «Música» de la reunión: tiene `musicaMaterialTabs`; edita el equipo Música; el resto lee | V, D (solo `Domingo con cambios` tiene canciones), S · local |
| `/material/[id]` | `…/material/[id]/page.tsx` | **no** | Pestaña «Material»: equipo Multimedia edita; el resto lee | V, D (solo `Domingo completo`), S · local |

`/recursos/[id]/route.ts` es un handler (descarga), no pantalla.

### Bloque D · Administración, Feedback, Notas, Pedidos (8)

| Ruta | Archivo | Estándar | Quién la ve (guarda) | Estados a ver |
| --- | --- | --- | --- | --- |
| `/administracion/reportes` | `…/administracion/reportes/page.tsx` | EXACT | Solo Admin (`requireAdminPage`: sin `administer` ⇒ 404) | D, V, S (404), E · local |
| `/administracion/historial` | `…/administracion/historial/page.tsx` | EXACT | Admin lee todo; un Resp solo sus equipos (la base decide; «Forbidden» ⇒ 404). Las `AdminTabs` solo se dibujan para Admin. En el menú: Admin, Coord-R, Resp | D, V, S, filtros · local |
| `/administracion/diagnostico` | `…/administracion/diagnostico/page.tsx` | EXACT | Solo Admin | D, V, S (404), E · local |
| `/administracion/iglesia` | `…/administracion/iglesia/page.tsx` | EXACT | Solo Admin | D, S (404) · local |
| `/feedback/admin` | `…/feedback/admin/page.tsx` | EXACT | Solo Admin (`administer`); `?meeting=` inválido o sin reunión elegida ⇒ 404 | V, D, S (404) · local |
| `/notas` | `…/notas/page.tsx` | EXACT | Todos los aprobados (el menú la ofrece a todos menos Pastor); lista de `list_team_notes` | V (`rol-*`), D (5 notas en Pasada), E · local |
| `/notas/[id]` | `…/notas/[id]/page.tsx` | **no** | Quien puede leer esa nota; si no, 404 | D, S (404) · local |
| `/pedidos` | `…/pedidos/page.tsx` | EXACT | Todos los aprobados; `canSend` según `pastor_recipients` (quién puede escribirle a Pastor); carpetas | V, D (2 pedidos en Pasada), solo lectura · local |

### Bloque E · Cuenta, Mi servicio, Avisos, Más, auth/login y públicas (20)

| Ruta | Archivo | Estándar | Quién la ve (guarda) | Estados a ver |
| --- | --- | --- | --- | --- |
| `/cuenta` | `app/cuenta/page.tsx` | EXACT | Aprobados; sin aprobar ⇒ `/completar-perfil`; anónimo ⇒ `/ingresar`. Fuera del grupo `(interno)` | D, perfil sin completar · local |
| `/mi-servicio` | `…/mi-servicio/page.tsx` | EXACT | Todos los aprobados (en el menú solo Coord-R, Coord-I, Resp, Integ). Pestañas `fechas` · `disponibilidad` · `funciones` | V (sin persona/sin fechas), D, E (`ErrorState`) · local |
| `/respuestas` (menú «Avisos») | `…/respuestas/page.tsx` | EXACT | Todos los aprobados. Pestañas (p. ej. `confirmar`) | V, D, E · local |
| `/avisos` (menú «Notificaciones») | `…/avisos/page.tsx` | EXACT | Todos los aprobados; hasta 50 avisos propios | V, D, E · local |
| `/confirmaciones` | `…/confirmaciones/page.tsx` | no (condicional) | Dibuja solo si la persona gestiona asignaciones de **otras**; si no, redirige a `/respuestas?tab=confirmar` | solo caso «gestiona a otros» · local |
| `/mas` | `app/mas/page.tsx` | EXACT | Todos; anónimo ⇒ `/ingresar`, pendiente ⇒ `/pendiente`. Lista = `navigation.more` del rol (sección 3) | uno por rol · local |
| `/ingresar` | `app/ingresar/page.tsx` | no (shell de auth) | Público | normal, `?error=`, sesión vencida · local |
| `/registro` | `app/registro/page.tsx` | no (shell de auth) | Público | normal · local |
| `/recuperar` | `app/recuperar/page.tsx` | no (shell de auth) | Público | normal · local |
| `/actualizar-clave` | `app/actualizar-clave/page.tsx` | no (shell de auth) | Solo con enlace válido; si no ⇒ `/ingresar?error=enlace` | **no se puede armar** (sección 7) |
| `/confirmar-enlace` | `app/confirmar-enlace/page.tsx` | no (shell de auth) | Solo con enlace; sin enlace ⇒ `/ingresar?error=enlace` | **no se puede armar** (sección 7) |
| `/salida` | `app/salida/page.tsx` | no (shell de auth) | Con sesión: botón «Cerrar sesión»; sin sesión: `LogoutCleanup` | con y sin sesión · local |
| `/unirse` | `app/unirse/page.tsx` | no | no verificado qué guarda lleva (usa `searchParams`) | no verificado |
| `/pendiente` | `app/pendiente/page.tsx` | no | Quien está pendiente/suspendido; aprobado ⇒ `/inicio`; anónimo ⇒ `/ingresar` | pendiente, suspendido, ya pidió · local (`rol-pendiente@`, `suspendida@pasada`, `pendiente@pasada`) |
| `/completar-perfil` | `app/completar-perfil/page.tsx` | no | Con sesión sin perfil completo; completo ⇒ `/inicio` | D, con `?equipos=` · local |
| `/` | `app/page.tsx` | no (agenda pública) | Público; con sesión muestra otro encabezado | V, D (reuniones publicadas), sin configurar · local |
| `/reuniones/[id]` | `app/reuniones/[id]/page.tsx` | no | Público; solo reuniones publicadas, si no 404 | D, 404 · local |
| `/demo/sistema` | `app/demo/sistema/page.tsx` | no | `requireDemoSession`: 404 en producción y sin sesión | herramienta interna, no es pantalla de usuario |
| `/demo/editor` | `app/demo/editor/page.tsx` | no | idem | idem |
| `/demo/cronograma` | `app/demo/cronograma/page.tsx` | no | idem | idem |

## 5. Estándar de pantalla: dónde NO entra (para Fase 3)

Pantallas reales que **no** pasan por el Estándar (según `pantalla-estandar.ts`): `/inicio` y `/cronograma/[id]/personas` (clase propia, a medir aparte), las 11 subrutas de `/cronograma/[id]/…` incluido el editor, `/en-vivo/[id]`, `/material/[id]`, `/notas/[id]`, `/disponibilidad` y `/confirmaciones` (cuando dibujan), las auth, `/pendiente`, `/completar-perfil`, `/unirse`, `/` y `/reuniones/[id]`. Que no estén en el Estándar **no** quiere decir que estén mal: la decisión de si deben entrar es del propietario (duda 1 en la sección 8).

Discrepancia ya vista: `/repertorio/[id]` entra por DETAIL pero su hermana `/material/[id]` (misma familia, pestaña «Material») no.

## 6. Datos locales para resolver rutas dinámicas (verificado en la base local, solo lectura)

Dos organizaciones útiles:

- **«Iglesia Demo Pasada»** `e1559391-3c9c-40dc-a1b6-2f556be35e3f`: 24 membresías, 20 reuniones, 31 personas, 60 canciones, 5 notas, 2 pedidos, 6 equipos (`program`, `music`, `multimedia`, `sound`, `sound_stream`, `stream`).
- **«Organización de demostración»** `10000000-0000-4000-8000-000000000001`: 6 membresías, **0 reuniones**, 7 personas, 1 canción, 0 notas. Es la org de los 5 usuarios `rol-*`.

Reuniones de Pasada (id · estado · bloques · asignaciones · puestos requeridos):

| Reunión | id | Estado | Bloq. | Asig. | Puestos |
| --- | --- | --- | --- | --- | --- |
| Domingo completo (06/12) | `f8ff3c35-bd1b-4ea8-aa53-134dfe536898` | publicada | 12 | 21 | 13 |
| Domingo con cambios (13/12) | `1d9fff92-3089-4ccd-a59c-b05c1a6f97d4` | publicada | 24 | 20 | 0 |
| Ensayo de mañana (01/12) | `17c5629c-549a-4766-a2d0-1165098b2624` | publicada | 1 | 1 | 1 |
| Reunión pasada (24/11) | `4c17088d-f080-4e0a-94a9-4b09b887d9b7` | publicada | 6 | 8 | 0 |
| Auditoría local · Encuentro de equipos (21/12) | `b73033a3-4de0-4322-be4d-b020ff319365` | **finalizada** | 4 | 3 | 3 |
| Reunión cerrada hace 10 min (30/11) | `08256e4b-6c99-40d4-82e4-289bd69fe8a4` | finalizada | 1 | 0 | 0 |
| Reunión cancelada (20/12) | `c1e469e5-b8a0-4e63-9422-98aaaf8b5425` | **cancelada** | 1 | 0 | 0 |
| Ensayo del jueves (03/12) | `27b0ac01-baba-44ff-9bcf-38804fe950b7` | borrador vacío | 0 | 0 | 0 |
| Auditoría local · Desde reunión habitual (31/12) | `080fa52d-0376-409e-b525-da83e86ea048` | borrador vacío | 0 | 0 | 0 |
| Reunión al límite (26/12) | `062b66fa-bf5e-487f-86ff-32e8f8475494` | borrador, 200 bloques | 200 | 0 | 0 |
| Niños (06/12) | `e82ac7e3-a1dd-4ed3-a0a8-6b30619e5aa0` | borrador, hija de otra (`parent_meeting_id`) | 0 | 0 | 0 |

(Hay 9 reuniones más en la base: «Ensayo a 2 días», «Ensayo a 7 días», «Ensayo confirmado», «Ensayo con «No puedo»», «Encuentro · día 1/2», «Auditoría local · Programa desde cero», «Auditoría local · Desde plantilla», «Cerrada hace 50 h».)

Resolución de cada patrón dinámico:

| Patrón | Valores locales (id) | Cubre |
| --- | --- | --- |
| `/cronograma/[id]` y sus subrutas | los de la tabla anterior | borrador vacío, borrador lleno, publicada, finalizada, cancelada, 200 bloques, hija |
| `/cronograma/[id]/equipos/[teamId]` | reunión `f8ff3c35…` o `17c5629c…` + equipo Multimedia `543cdee1-afb4-4507-bde8-d37ce11ca8a5`, Música `ce212350-ae94-4596-afdc-aef461d60b6f`, Sonido `a62f5838-bf26-436d-8006-f1d393c46f2a`, Programa `ad62ce3e-2959-4453-90c1-7542048fe485` | no verificado si cada equipo tiene nota para esa reunión |
| `/en-vivo/[id]` | `f8ff3c35…` (publicada); borrador `27b0ac01…` para el aviso | consola y borrador |
| `/repertorio/[id]` | con canciones: `1d9fff92…` (4 canciones). Sin canciones: `f8ff3c35…` | D y V |
| `/material/[id]` | con material: `f8ff3c35…` (2 filas en `material_state`, 1 nota de material). Sin material: `1d9fff92…` | D y V |
| `/notas/[id]` | `279e21d6-7d9f-4438-9dfc-338e9666b03f`, `0384ec5c-d01e-4bbe-9d9e-53c11d4ab6b9`, `d41f4539-318d-46c3-961a-8f6f93d69c52`, `95822a7f-34b2-43db-992f-23afa4363f0a`, `4c073405-c95d-4f88-9064-539853e171b3` | solo en Pasada; no verificado qué equipos/personas las pueden leer |
| `/personas/[id]` | p. ej. Alma `294a69b0-b3ad-4dc8-ab92-472428c83e07`, Andrés `98952bbb-355b-49b7-ab88-da0d66a570f8`, Camila `d0e6215e-36b6-409f-bb17-2e5e42544100` | ficha; no verificado cuál tiene cuenta/contacto |
| `/reuniones/[id]` | cualquier publicada: `f8ff3c35…`, `1d9fff92…` | agenda pública |

### Estados guardados de Playwright (directorio de scratchpad de la sesión madre)

Verificado: las cookies de cada archivo pertenecen a este usuario y existe una sesión no revocada con refresh token en `auth.sessions` / `auth.refresh_tokens` para los 7. **No verificado en navegador** que sigan entrando (el access token guardado ya venció; debería refrescarse con el refresh token al primer pedido).

| Archivo | Usuario | Org | Rol real (de la base) | Sirve para |
| --- | --- | --- | --- | --- |
| `estado-rol-admin.json` | `rol-admin@cronounidos.invalid` | Demostración (0 reuniones) | Admin | **solo pantallas sin id** (todo vacío); rutas dinámicas darían 404 |
| `estado-rol-responsable.json` | `rol-responsable@…` | Demostración | Responsable del equipo «Media» (no es Programa) | idem |
| `estado-rol-colabora.json` | `rol-colabora@…` | Demostración | Integrante de «Media» | idem |
| `estado-rol-consulta.json` | `rol-consulta@…` | Demostración | Pastor | idem |
| `estado-rol-solo-ve.json` | `rol-solo-ve@…` | Demostración | sin equipo ni permisos | idem |
| `estado-pasada-admin.json` | `admin@pasada.invalid` | Pasada (20 reuniones) | Admin | **todas** las rutas dinámicas con datos |
| `estado-pasada-iprogvivo.json` | `iprogvivo@pasada.invalid` | Pasada | Programa · **Integrante** (Coord-I) | rutas dinámicas con permisos de Coord-I |

Consecuencia: con lo guardado hoy, **Admin** y **Coord-I** se pueden ver con datos reales; **Coord-R, Resp, Integ, Pastor y Solo ve solo se ven vacíos** (org Demostración). Para verlos con datos en Pasada hay que generar estados nuevos con los usuarios que ya existen allí (`rprog@`, `rmus@`/`rmulti@`/`rsonido@`, `imus@`/`juan1@`/`idos@`, `pastor@`, `nueva@pasada.invalid`); los scripts `login.mjs` / `login2.mjs` del scratchpad muestran cómo se hizo (no se abrió `creds.json`). Esto es trabajo de Fase 2, no se hizo acá.

## 7. No se puede probar con datos locales

1. **`/actualizar-clave` y `/confirmar-enlace` con enlace válido**: requieren un enlace de correo/OTP real de Supabase Auth. Sin él, solo se ve el redirect a `/ingresar?error=enlace`.
2. **Login con Google** (botón de `/ingresar`, `/registro`, `/completar-perfil`): no hay proveedor Google en la base local. No verificado si el botón se dibuja en local.
3. **`/pendiente` «ya pidió acceso» / «necesita Admin» con invitación**: depende de invitaciones; no verificado que exista el dato.
4. **Estado «sin configurar»** (`SetupNotice`, sin variables de Supabase): habría que levantar la app sin `.env`.
5. **Estado de error/carga fallida (E) de cualquier pantalla**: no hay datos que lo provoquen; solo se arma bajando Supabase o forzando la RPC. Se puede probar bajando la base local un momento; es destructivo para la sesión, no para los datos. Decidir en Fase 2.
6. **Sin conexión / offline** (`offline.css`, `OfflineBanner`): requiere cortar red en el navegador.
7. **Roles en la org Demostración con reuniones**: no hay ninguna reunión; solo Pasada tiene datos (ver sección 6).
8. **Resp dueño de un ensayo** (editor en modo simple de `/cronograma/[id]`): existen «Ensayo de mañana» y similares, pero no se comprobó qué equipo es el dueño de cada uno.
9. **Pastor con «pedidos» de otra persona**: Pasada tiene 2 `meeting_requests`; no verificado quién los envió/recibió.
10. **Calendario con enlaces de suscripción** (`calendar_subscription_status`): depende de una migración; el código la trata como opcional. No verificado si está aplicada en la base local.
11. **Rutas `/demo/*`**: se bloquean en producción; en local entran solo con sesión. Son herramientas, no pantallas de usuario (decidir si se auditan).

## 8. Rutas que no pude clasificar / dudas para el propietario

No clasificadas (falta leer más código o abrirlas):
- `/cronograma/[id]/participacion`: no verificado qué permiso decide quién la ve.
- `/unirse`: no verificado quién la ve y desde dónde se llega.
- `/cronograma/[id]/compartir`: la guarda real está dentro de `loadShareProgram` (no se leyó).
- `/notas/[id]` y `/personas/[id]`: guarda real en RPC; el 404 por caso no está probado.

Dudas (para anotar, no corregir):
1. ¿Las subrutas de la reunión (`ver`, `puestos`, `participantes`, `resumen`, `cierre`, `en-vivo`, `observacion`, `compartir`, `equipos/[teamId]`), el editor `/cronograma/[id]`, `/en-vivo/[id]`, `/material/[id]` y `/notas/[id]` deben entrar al Estándar o tienen formato propio a propósito? Hoy ninguna entra; solo `/repertorio/[id]` lo hace.
2. `/canciones` y `/repertorio` están en la lista EXACT pero solo redirigen: son entradas muertas de la lista (no dañan, pero engañan al contar «24 pantallas»).
3. `/mi-area` (pantalla de 916 líneas con tareas, bandeja y propuestas) **no está en ningún menú**; se llega solo desde Inicio. ¿Es intencional?
4. `/calendario` muestra un aviso sin 404 cuando falta permiso, mientras `/cobertura` y `/cobertura/personas` dan 404 por lo mismo. ¿Debe ser igual?
5. «Solo ve» tiene `Crono` como acceso de trabajo y «Notas y pedidos» en su menú, pero `/personas` le da 404. Revisar en Fase 3 que sus estados vacíos no mientan.
6. El menú de Pastor trae «Pedidos» como acceso de trabajo y «Crono»; no trae Notas ni Personas, pero `/notas` no lo bloquea por código (no verificado si la base lo deja leer).
7. `AdminTabs` solo se dibuja para Admin en `/administracion/historial`, pero Coord-R y Resp tienen «Historial» en el menú: verificar cómo se ve para ellos sin pestañas.
8. Los estados guardados usan «Colabora»/«Consulta»; el vocabulario vigente es «Integrante»/«Pastor». Solo es nombre de archivo, pero conviene unificarlo al informar.

## 9. Fuera del inventario visual (handlers, sin pantalla)

`(interno)/recursos/[id]/route.ts`, `api/calendario/feed/[token]/route.ts`, `api/calendario/mis-asignaciones/route.ts`, `api/client-event/route.ts`, `api/internal/feedback-email/route.ts`, `api/latido/route.ts`, `api/offline/snapshot/route.ts`, `auth/callback/route.ts`, `auth/confirm/route.ts`, `demo/entrar/route.ts` (login local de pruebas, bloqueado fuera de la base local), `offline.css/route.ts`.

Layouts: `app/layout.tsx`, `(interno)/layout.tsx` (exige `requireAccess`), `salida/layout.tsx`, `cronograma/[id]/not-found.tsx`.

## 10. Bloques para las fases siguientes

| Fase | Bloque | Rutas |
| --- | --- | --- |
| 2/3/4 | **A** | 17: Inicio, En vivo, Cronograma y todas las subrutas de reunión, catálogos |
| 2/3/4 | **B** | 9: Personas (+ficha), Mi área, Equipo, Disponibilidad (2), Cobertura (2), Calendario |
| 2/3/4 | **C** | 6: Recursos, Repertorio/[id], Material/[id] y las 3 redirecciones |
| 2/3/4 | **D** | 8: Administración (4), Feedback, Notas (2), Pedidos |
| 2/3/4 | **E** | 20: Cuenta, Mi servicio, Avisos, Notificaciones, Confirmaciones, Más, auth y cuenta pendiente (9), públicas (3: `/unirse`, `/`, `/reuniones/[id]`), demo (3) |
