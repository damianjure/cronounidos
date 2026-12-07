# Auditoría de pantallas · 15 · Prueba real con los roles

Fecha: 06/12/2026 · rama `claude/pasada-roles-1` (desde `origin/main` 8d34ab0) · **solo lectura**: no se tocó código de la app, no se crearon migraciones, no se tocó ningún Supabase remoto. Solo se cargó el fixture local `scripts/fixtures/demo-local-2026-11-06.sql` en la base local.

## 0. Cómo se hizo y qué NO se pudo probar

- **Método:** Next en modo desarrollo (`npm run dev`, 127.0.0.1:3000) contra Supabase local (354 migraciones). Un recorrido automático (Playwright, Chrome, 360 px) con la sesión de cada rol abrió 63 rutas × 6 roles en claro y 63 × 6 en oscuro. Se anotó destino final, título, estado 404/«sin acceso», alto, botones primarios, acciones visibles, enlaces de vuelta y textos largos. Después `medir-largo.mjs` (6 roles) y `auditar-diseno.mjs --abrir-pliegues` (6 roles claro, 3 oscuro). Crudos en el scratchpad de la sesión; capturas en `evidencia/f15/<rol>/` (claro, parte alta; Admin e Integrante también en oscuro).
- **Roles (usuarios ficticios locales):** Admin = `rol-admin`; Coordinación = `rol-coordinacion` (Programa, permisos plan/publish/assign/confirm…); Responsable = `rol-responsable` (equipo Media); Integrante = `rol-colabora` (Media); Pastor = `rol-consulta` (rol especial «consulta»); Solo ve = `rol-solo-ve`.
- **La org «Iglesia Demo Pasada» ya no existe** en esta base; los datos son los de la «Organización de demostración»: 8 reuniones (1 publicada con 1 bloque, 1 finalizada, 1 cancelada y borradores **vacíos**), 5 canciones, 14 personas, 12 asignaciones, 0 notas, 1 pedido. Por eso **los largos de las secciones 1 a 4 no son comparables en valor absoluto con los del 03/12** (que usaban 60 canciones y 20 reuniones); la re-medición con datos del tamaño de Pasada está en §4.1.
- **NO probado:** (1) ninguna acción de escritura (guardar, publicar, confirmar, mover, asignar): era solo lectura; «puede» sale de los botones visibles, no de pulsarlos. (2) `/notas/[id]` (no hay notas) y `/cronograma/[id]` editor. (3) Borrador **con contenido**: los borradores locales están vacíos; «Reunión al límite», reemplazos activos, solapamientos y confirmaciones pendientes no existen en esta base (por eso «Te proponen un reemplazo ahora» no apareció; el repetido se confirma por código). (4) Pestañas y filtros internos (`/personas?view=equipos`, `/recursos?tab=materiales|contenidos`, filtros de `/administracion/historial`) solo se abrieron en su estado inicial. (5) Oscuro con capturas solo para Admin e Integrante; `auditar-diseno` oscuro solo Admin, Integrante y Pastor. (6) 768 y 1280 px. (7) `/respuestas` y `/mi-servicio` con datos propios de cada persona (los usuarios `rol-*` casi no tienen asignaciones). (8) Estados de error de carga y sin conexión. (9) Pastor con pedidos de otras personas. (10) Estas rutas tuvieron datos pero con dev server: el indicador «N» de Next aparece en las capturas encima de la barra inferior; no es de la app.

## 1. Tabla pantalla × rol (360 px, claro)

Leyenda: `ve · N p` = abre y mide N pantallas (800 px); `prim.` = botones primarios visibles; `sin acceso` = pantalla «No tenés acceso a esto»; `404` = «No encontramos esta reunión/página»; `→ ruta` = redirige. PUB = publicada, FIN = finalizada, CANC = cancelada, BORR = borrador vacío, BORR-MUS = borrador privado de Música.

| Ruta | Admin | Coordinación | Responsable | Integrante | Pastor | Solo ve |
|---|---|---|---|---|---|---|
| `/cronograma/PUB/ver` | ve · 1.2 p | ve · 1.2 p | ve · 1.1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/PUB/personas` | ve · 7.6 p | ve · 7.6 p | ve · 1.6 p | sin acceso | sin acceso | sin acceso |
| `/cronograma/PUB/puestos` | ve · 5.9 p | ve · 5.9 p | ve · 1.7 p | 404 | 404 | 404 |
| `/cronograma/PUB/participantes` | ve · 1.6 p | ve · 1.6 p | 404 | 404 | 404 | 404 |
| `/cronograma/PUB/participacion` | ve · 2.7 p | ve · 1.1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/PUB/resumen` | ve · 1.8 p | ve · 1.8 p | 404 | 404 | 404 | 404 |
| `/cronograma/PUB/cierre` | ve · 2.1 p | ve · 2.1 p | sin acceso | sin acceso | sin acceso | sin acceso |
| `/cronograma/PUB/en-vivo` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/PUB/observacion` | ve · 1.1 p | ve · 1.1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/PUB/compartir` | ve · 1.6 p | ve · 1.6 p | ve · 1.6 p | 404 | 404 | 404 |
| `/cronograma/PUB/equipos/MEDIA` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | 404 | 404 |
| `/cronograma/PUB/equipos/MUSICA` | ve · 2.6 p | ve · 2.6 p | 404 | 404 | 404 | 404 |
| `/en-vivo/PUB` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/FIN/ver` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/FIN/personas` | ve · 4.7 p | ve · 4.7 p | ve · 1.5 p | sin acceso | sin acceso | sin acceso |
| `/cronograma/FIN/resumen` | ve · 1.5 p | ve · 1.5 p | 404 | 404 | 404 | 404 |
| `/cronograma/FIN/cierre` | ve · 5.3 p | ve · 2.3 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/FIN/en-vivo` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/FIN/compartir` | ve · 1.6 p | ve · 1.6 p | ve · 1.6 p | 404 | 404 | 404 |
| `/cronograma/CANC/ver` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cronograma/CANC/personas` | ve · 4.6 p | ve · 4.6 p | ve · 1.4 p | sin acceso | sin acceso | sin acceso |
| `/cronograma/CANC/resumen` | ve · 1.4 p | ve · 1.4 p | 404 | 404 | 404 | 404 |
| `/cronograma/CANC/cierre` | sin acceso | sin acceso | sin acceso | sin acceso | sin acceso | sin acceso |
| `/cronograma/CANC/en-vivo` | sin acceso | sin acceso | sin acceso | sin acceso | sin acceso | sin acceso |
| `/cronograma/CANC/compartir` | ve · 1 p | ve · 1 p | ve · 1 p | 404 | 404 | 404 |
| `/cronograma/BORR/ver` | 404 | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR/personas` | ve · 3.3 p | ve · 3.3 p | 404 | 404 | 404 | 404 |
| `/cronograma/BORR/resumen` | ve · 1.3 p | ve · 1.3 p | 404 | 404 | 404 | 404 |
| `/cronograma/BORR/cierre` | 404 | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR/en-vivo` | 404 | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR/compartir` | ve · 1 p | ve · 1 p | 404 | 404 | 404 | 404 |
| `/cronograma/BORR-MUS/ver` | 404 | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR-MUS/personas` | ve · 3.5 p · 2 prim. | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR-MUS/resumen` | ve · 1.3 p | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR-MUS/cierre` | 404 | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR-MUS/en-vivo` | 404 | 404 | 404 | 404 | 404 | 404 |
| `/cronograma/BORR-MUS/compartir` | ve · 1 p | 404 | 404 | 404 | 404 | 404 |
| `/en-vivo/BORR` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/en-vivo/FIN` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/en-vivo/CANC` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/repertorio/PUB` | ve · 3 p | ve · 1 p | sin acceso | sin acceso | sin acceso | sin acceso |
| `/repertorio/BORR` | ve · 2.8 p | ve · 1 p | sin acceso | sin acceso | sin acceso | sin acceso |
| `/material/PUB` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/material/BORR` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/confirmaciones` | ve · 2.6 p | ve · 2.6 p | → /respuestas | → /respuestas | → /respuestas | → /respuestas |
| `/respuestas` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/respuestas?tab=confirmar` | ve · 1 p | ve · 1.2 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/personas` | ve · 2.8 p | ve · 2.9 p | ve · 1.2 p | ve · 1.3 p | 404 | 404 |
| `/personas/P1` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | 404 | 404 |
| `/recursos` | ve · 1.2 p | ve · 1.1 p | ve · 1.1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cobertura/personas` | ve · 3 p | ve · 2.8 p | 404 | 404 | 404 | 404 |
| `/notas` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/pedidos` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/mi-servicio` | ve · 1 p | ve · 1.1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/cuenta` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/mas` | ve · 1.3 p | ve · 1.3 p | ve · 1.3 p | ve · 1.1 p | ve · 1 p | ve · 1 p |
| `/administracion/reportes` | ve · 1.4 p | 404 | 404 | 404 | 404 | 404 |
| `/administracion/historial` | ve · 4.2 p | ve · 1 p | ve · 1 p | 404 | 404 | 404 |
| `/administracion/diagnostico` | ve · 1 p | 404 | 404 | 404 | 404 | 404 |
| `/administracion/iglesia` | ve · 1 p | 404 | 404 | 404 | 404 | 404 |
| `/feedback/admin` | ve · 1.4 p | 404 | 404 | 404 | 404 | 404 |
| `/` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |
| `/reuniones/PUB` | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p | ve · 1 p |


## 2. Qué ve y qué puede cada rol (pantallas de reunión y otras clave)

Número de acciones visibles (botones, enlaces, pestañas, pliegues dentro de `<main>`) y lo que le falta frente a Admin. Solo lectura: «puede» = lo que se ofrece, no lo que se ejecutó.

| Ruta | Rol | Acciones visibles | Falta frente a Admin (hasta 6) |
|---|---|---|---|
| `/cronograma/PUB/personas` | Admin | 47 | — |
| `/cronograma/PUB/personas` | Coordinación | 47 | nada |
| `/cronograma/PUB/personas` | Responsable | 15 | →Cierre ; →Confirman 1 ; →Pendientes 3 ; →Música Armando · 1 de 4 1 de 4 confirmad ; Guardar ; Reemplazar |
| `/cronograma/PUB/personas` | Integrante | — | (no entra) |
| `/cronograma/PUB/personas` | Pastor | — | (no entra) |
| `/cronograma/PUB/personas` | Solo ve | — | (no entra) |
| `/cronograma/PUB/puestos` | Admin | 31 | — |
| `/cronograma/PUB/puestos` | Coordinación | 31 | nada |
| `/cronograma/PUB/puestos` | Responsable | 12 | →Cierre ; Guardar ; Reemplazar |
| `/cronograma/PUB/puestos` | Integrante | — | (no entra) |
| `/cronograma/PUB/puestos` | Pastor | — | (no entra) |
| `/cronograma/PUB/puestos` | Solo ve | — | (no entra) |
| `/cronograma/PUB/en-vivo` | Admin | 8 | — |
| `/cronograma/PUB/en-vivo` | Coordinación | 8 | nada |
| `/cronograma/PUB/en-vivo` | Responsable | 6 | →Cierre ; →Ver observaciones recibidas |
| `/cronograma/PUB/en-vivo` | Integrante | 5 | →Cierre ; →Ver observaciones recibidas |
| `/cronograma/PUB/en-vivo` | Pastor | 5 | →Cierre ; →Ver observaciones recibidas |
| `/cronograma/PUB/en-vivo` | Solo ve | 5 | →Cierre ; →Ver observaciones recibidas |
| `/cronograma/PUB/compartir` | Admin | 5 | — |
| `/cronograma/PUB/compartir` | Coordinación | 5 | nada |
| `/cronograma/PUB/compartir` | Responsable | 5 | nada |
| `/cronograma/PUB/compartir` | Integrante | — | (no entra) |
| `/cronograma/PUB/compartir` | Pastor | — | (no entra) |
| `/cronograma/PUB/compartir` | Solo ve | — | (no entra) |
| `/cronograma/PUB/ver` | Admin | 11 | — |
| `/cronograma/PUB/ver` | Coordinación | 11 | nada |
| `/cronograma/PUB/ver` | Responsable | 8 | →Editar ; →Cierre ; →Música 1 bloque |
| `/cronograma/PUB/ver` | Integrante | 5 | →Editar ; →Cierre ; →Programa ; →Personas ; →Música 1 bloque |
| `/cronograma/PUB/ver` | Pastor | 5 | →Editar ; →Cierre ; →Programa ; →Personas ; →Música 1 bloque |
| `/cronograma/PUB/ver` | Solo ve | 5 | →Editar ; →Cierre ; →Programa ; →Personas ; →Música 1 bloque |
| `/personas` | Admin | 38 | — |
| `/personas` | Coordinación | 37 | →Por aprobar 2 ; →Invitaciones ; →AE Alex Ejemplo Media · Sin cuenta vincu ; →CV Carolina Vera Intercesión · Sin cuent ; →GP Gonzalo Pereyra Intercesión · Sin cue ; →HC Hernán Cabral Intercesión · Sin cuent |
| `/personas` | Responsable | 22 | Agregar persona ; →Por aprobar 2 ; →Invitaciones ; Todas 18 ; Sin equipo 8 ; →AE Alex Ejemplo Media · Sin cuenta vincu |
| `/personas` | Integrante | 23 | Agregar persona ; →Por aprobar 2 ; →Invitaciones ; Todas 18 ; Sin equipo 8 ; →AE Alex Ejemplo Media · Sin cuenta vincu |
| `/personas` | Pastor | — | (no entra) |
| `/personas` | Solo ve | — | (no entra) |
| `/recursos` | Admin | 20 | — |
| `/recursos` | Coordinación | 19 | nada |
| `/recursos` | Responsable | 17 | →Contenidos ; →Gestionar |
| `/recursos` | Integrante | 2 | →Contenidos ; →Gestionar ; Buscar ; →Todas ; →Música ; →Coro |
| `/recursos` | Pastor | 2 | →Contenidos ; →Gestionar ; Buscar ; →Todas ; →Música ; →Coro |
| `/recursos` | Solo ve | 2 | →Contenidos ; →Gestionar ; Buscar ; →Todas ; →Música ; →Coro |
| `/pedidos` | Admin | 6 | — |
| `/pedidos` | Coordinación | 6 | nada |
| `/pedidos` | Responsable | 6 | nada |
| `/pedidos` | Integrante | 5 | + Pedido |
| `/pedidos` | Pastor | 4 | →Notas ; →Pedidos |
| `/pedidos` | Solo ve | 3 | + Pedido ; →Notas ; →Pedidos |
| `/notas` | Admin | 5 | — |
| `/notas` | Coordinación | 6 | nada |
| `/notas` | Responsable | 5 | nada |
| `/notas` | Integrante | 3 | →Notas ; →Pedidos |
| `/notas` | Pastor | 5 | nada |
| `/notas` | Solo ve | 5 | nada |
| `/confirmaciones` | Admin | 13 | — |
| `/confirmaciones` | Coordinación | 13 | nada |
| `/confirmaciones` | Responsable | — | (redirige) |
| `/confirmaciones` | Integrante | — | (redirige) |
| `/confirmaciones` | Pastor | — | (redirige) |
| `/confirmaciones` | Solo ve | — | (redirige) |
| `/mas` | Admin | 9 | — |
| `/mas` | Coordinación | 9 | →Rol admin Admin · Mi cuenta ; →Personas y equipos 2 por aprobar ; →Administración |
| `/mas` | Responsable | 10 | →Rol admin Admin · Mi cuenta ; →Personas y equipos 2 por aprobar ; →Administración |
| `/mas` | Integrante | 7 | →Rol admin Admin · Mi cuenta ; →Notas y pedidos ; →Personas y equipos 2 por aprobar ; →Historial ; →Administración |
| `/mas` | Pastor | 6 | →Rol admin Admin · Mi cuenta ; →Notas y pedidos ; →Personas y equipos 2 por aprobar ; →Historial ; →Administración |
| `/mas` | Solo ve | 6 | →Rol admin Admin · Mi cuenta ; →Personas y equipos 2 por aprobar ; →Historial ; →Administración |
| `/mi-servicio` | Admin | 3 | — |
| `/mi-servicio` | Coordinación | 4 | nada |
| `/mi-servicio` | Responsable | 3 | nada |
| `/mi-servicio` | Integrante | 3 | nada |
| `/mi-servicio` | Pastor | 3 | nada |
| `/mi-servicio` | Solo ve | 3 | nada |

Lectura:
- **Coordinación = Admin** en todas las pantallas de reunión medidas (mismo número de acciones); la diferencia está en `/cierre` (feedback solo Admin: 5,3 p contra 2,3 p en la finalizada), `/participacion` (2,7 p contra 1,1 p), `/repertorio` y `/administracion/*`, `/feedback/admin` (404).
- **Responsable (Media)** entra a `/personas` y `/puestos` de la publicada, pero con 15 y 12 acciones contra 47 y 31; no entra a `/participantes`, `/resumen`, `/cobertura/personas` ni a `/cronograma/…/equipos/<Música>`. Sí entra a `/compartir` y a `/administracion/historial` (menú «Historial»).
- **Integrante, Pastor y Solo ve ven exactamente lo mismo** en las diez subrutas de reunión: `/ver`, `/participacion`, `/en-vivo`, `/observacion` y las que piden permiso dan «sin acceso» o 404. El Pastor no tiene vista propia: solo `/pedidos` (1 primario) lo distingue de Solo ve, y solo ve `/personas` como 404. El Integrante además ve `/personas` (lectura) y `/cronograma/…/equipos/<Media>`.
- **Borrador:** `/ver` da «No encontramos esta reunión» **a todos, Admin incluido** (es una vista del programa publicado, pero el mensaje dice que la borraron). `/cierre` y `/en-vivo` del borrador también dan 404 a todos. `/personas` del borrador abre para Admin y Coordinación; el borrador privado de Música solo para Admin (Coordinación 404: es privado, por diseño).
- **Cancelada:** `/cierre` y `/en-vivo` dan «No tenés acceso a esto… pedile acceso a una persona con rol Admin» **también a Admin**.

## 3. Entrar por un enlace que no corresponde

| Caso | Qué pasa |
|---|---|
| Sin permiso en `/puestos`, `/participantes`, `/resumen`, `/compartir` (Integrante, Pastor, Solo ve) | Panel «No encontramos esta reunión · Puede que la hayan borrado o cambiado de fecha…» con un solo botón «Ir a Inicio». La reunión existe: el mensaje es falso. |
| Sin permiso en `/personas`, `/cierre`, `/repertorio` | Panel «No tenés acceso a esto · pedile acceso a una persona con rol Admin» + «Volver a Inicio». |
| `/personas` (lista) y `/personas/[id]` para Pastor y Solo ve | «No encontramos esta página» (404). |
| `/administracion/*`, `/feedback/admin` para no Admin | 404, salvo `/administracion/historial` (Coordinación y Responsable lo ven; Integrante, Pastor y Solo ve, 404). |
| `/cobertura/personas` para Responsable, Integrante, Pastor, Solo ve | 404. Coordinación sí entra. |
| `/confirmaciones` para quien no gestiona a otros | Redirige a `/respuestas?tab=confirmar` (Responsable, Integrante, Pastor y Solo ve; Admin y Coordinación dibujan la pantalla). |
| `/en-vivo/<borrador, finalizada o cancelada>` | Para **todos los roles**: «Esta reunión todavía es un borrador. El modo en vivo se activa cuando la publicás.» También en finalizada y cancelada, donde es falso. |
| Reunión inexistente | no probado (solo ids reales). |

Sin errores de carga, sin redirecciones a login y sin desbordes horizontales a 360 px en las 756 cargas (63 rutas × 6 roles × 2 temas), salvo `/recursos` con pliegues abiertos (Admin).

## 4. Largo medido, antes y después del 03/12

| Ruta (rol) | Antes 03/12 (Pasada, peor caso) | Ahora alto / pantallas | Ahora abierto | Cambios de código desde 03/12 |
|---|---|---|---|---|
| `/cronograma/PUB/personas` (Admin) | 17,8 p (14261 px; 42 prim.) | 6118 px / 7.6 p | 17005 | 1 commits |
| `/confirmaciones` (Admin) | 10,3 p (8220) | 2096 px / 2.6 p | 4877 | 2 commits |
| `/recursos` (Admin) | 6,3 p (5025) | 965 px / 1.2 p | 6131 | 0 commits |
| `/cronograma/PUB/participacion` (Admin) | 4,5 p (3564) | 2145 px / 2.7 p | 2145 | 0 commits |
| `/personas` (Admin) | 4,4 p (3553) | 2255 px / 2.8 p | 2432 | 3 commits |
| `/cronograma/FIN/cierre` (Admin) | 4,2 p (3369) | 4221 px / 5.3 p | 4221 | 1 commits |
| `/cobertura/personas` (Admin) | 4,2 p (3332) | 2363 px / 3 p | 2363 | 2 commits |
| `/cronograma/PUB/puestos` (Admin) | 12,2 p (9732) | 4684 px / 5.9 p | 11658 | — commits |

Claro y oscuro dan el mismo alto en 378 de 378 combinaciones ruta × rol (diferencia > 40 px en 0).

**Cómo leerlo:** el «antes» es la línea base del 03/12 (`03-largo-pantallas.md`, org Pasada con 60 canciones y 20 reuniones, commit `1a56152`). El «ahora» es esta base chica; que baje no prueba que la pantalla esté mejor. Lo que sí es comparable: `/cronograma/PUB/personas` sigue siendo la más larga (7,6 p cerrada y **17005 px con pliegues abiertos**, 2,8 veces lo cerrado), seguida de `/puestos` (11658 abierta) y `/cierre` de la finalizada para Admin (5,3 p). El «42 botones primarios» ahora es 1 en `personas` y 2 en el borrador privado de Música, pero esta base no tiene 13 puestos ni 21 asignaciones: **con esta base no se puede decir si se corrigió o solo falta dato**; §4.1 lo resuelve: no se corrigió. Claro y oscuro dan el mismo alto en todas las combinaciones.

### 4.1 Re-medición con una org del tamaño de Pasada (06/12/2026)

Se rehízo la medición cargando en el Supabase **local** la org ficticia «Iglesia Demo Pasada» con `scripts/fixtures/pasada-android.mjs` (tras `supabase db reset --local`): 21 cuentas, 8 personas sin cuenta, 60 canciones, 8 reuniones del plan (Domingo completo, Cambios, encuentro de 2 días, «al límite», etc.). Mismo tamaño de datos que la línea base, pero **no es la misma base**: son ids nuevos y el fixture se rehízo desde cero, así que ±5 % es ruido esperable. Dos pasos del fixture se omitieron solos (`reply_team_note` y `set_participation_lead`, por permisos), sin efecto en estas rutas. Mismo método: `medir-largo.mjs`, 360 px, claro; oscuro y 1280 solo en `personas` y `puestos`. Admin; Coordinación de Programa (`rprog`) da lo mismo ±3 % (`personas` 14973, `puestos` 9739).

| Ruta (Admin, 360 px claro) | 03/12 | 06/12 con Pasada | Diferencia | Abierto 03/12 → 06/12 |
|---|---|---|---|---|
| `/cronograma/<Domingo completo>/personas` | 14261 px (17,8 p) | **14737 px (18,4 p)** | +3 % | 42984 → 36881 |
| `/cronograma/<Domingo completo>/puestos` | 9732 px (12,2 p) | **9473 px (11,8 p)** | −3 % | 23409 → 22501 |
| `/confirmaciones?meeting=<Domingo completo>` | 8220 px (10,3 p) | **9075 px (11,3 p)**; 10196 con «Todos» | +10 % | 19534 → 14103 |
| `/recursos` | 5025 px (6,3 p) | **5025 px (6,3 p)** | 0 | 45622 → 45622 |
| `/cronograma` | 3581 px (4,5 p) | 2909 px (3,6 p) | −19 % | 3667 → 2962 |
| `/cronograma/<Domingo completo>` | 3377 px (Coord-I) | 3138 px (Admin) | −7 % | 4898 → 4793 |

- **Claro y oscuro dan el mismo alto** (`personas` 14737/14737, `puestos` 9473/9473). A 1280 px: `personas` 14777 (antes 13447) y `puestos` 9276 (antes 9513): **a 1280 px no es más corta que a 360**, la lista sigue en una columna.
- **Conclusión: los largos del 03/12 NO se corrigieron.** Con datos de tamaño Pasada, `personas`, `puestos`, `confirmaciones` y `recursos` miden lo mismo que entonces (±10 %). Mi lectura del §4 («1 botón primario, 7,6 p») era un efecto de la base vacía, no una mejora. Queda corregida la lectura anterior.
- Botones primarios en `personas`: **22** con el selector `button/a[class*=primary]` (118 `<details>`, 192 botones en `<main>`). El «42» del 03/12 se contó con un criterio que no está documentado, así que no se compara el número.
- **`/confirmaciones` cambió de forma:** ahora muestra **una reunión por vez** (franja de fechas arriba, «Pendientes» / «Todos» abajo) y por defecto abre la próxima. La pantalla del 03/12 listaba 21 personas de golpe. Con la reunión por defecto del fixture (el ensayo de mañana, 1 persona) mide solo 1068 px; por eso la comparación justa es la del Domingo completo. El largo ahora depende de **qué reunión abre primero**, no del tamaño de la org.
- `/recursos` midió **exactamente** 5025 / 45622 px, igual que el 03/12: 0 commits la tocaron y la lista sigue sin paginar (60 canciones, 51 pliegues).
- Otros roles con Pasada: Integrante de Música (`imus`) ve `/confirmaciones` → `/respuestas` (2912 px) y `/personas` 2504 px; el resto de rutas de reunión le da 404 de 800 px (un panel corto). Pastor: todo 800 px (404 o redirección). Coordinación de Programa: `/mi-area/equipo` 1362 px, `/personas` 3413 px, `/cierre` 3394 px.

Evidencia: `evidencia/f15/pasada/` (una línea JSON por ruta: `admin-light.jsonl`, `rprog-light.jsonl`, `imus-light.jsonl`, `pastor-light.jsonl`, `admin-conf.jsonl`).

## 5. Repetidos: confirmados

| Hallazgo de lectura | Resultado | Evidencia |
|---|---|---|
| `/puestos` y `/participantes` dibujan lo mismo que «Puestos por equipo» y «Participantes» de `/personas` | **Confirmado (app + código)** | Las secciones de `/personas` son «Puestos por equipo»/«Participantes»; los títulos de `/puestos` son los mismos equipos. `personas/page.tsx:132-134` y `puestos/page.tsx:51` usan `loadPositionsBoard`; `participantes/page.tsx:36` y `personas/page.tsx:134` usan `loadParticipantsBoard`. |
| «Te proponen un reemplazo ahora» en `/confirmaciones`, `/respuestas?tab=confirmar` y la sección «Respuestas» de `/personas` | **Confirmado solo por código; no visto en la app** | El texto está en `confirmaciones/page.tsx`, `components/meeting/personas-confirmations.tsx` y `components/respuestas/confirm-tab.tsx`. Sin reemplazos en la base local no se dibuja. |
| `/participacion` repite la asistencia de Cierre y nada la enlaza | **Confirmado** | Ningún `href` a `/participacion` en `src/`; solo `components/cierre/attendance.tsx` importa sus acciones. Además **cualquier rol la abre por URL** (Pastor y Solo ve, 1 p, texto «Quien trabajó parte de la reunión también recibe la solicitud de feedback…»). Tiene 2 fallas `repetido-con-form`. |
| `/resumen` y `/cierre` dibujan `SummaryAttention` y `SummaryLive` | **Confirmado** | `resumen/page.tsx:72,95` y `cierre/page.tsx:130,139`; ambas muestran «Necesitan atención» y «Vivo». |
| `/observacion` y Cierre dibujan `ReceivedObservations` | **Confirmado** | Importado en `cierre/page.tsx` y `observacion/page.tsx`; ambas muestran «Observaciones recibidas». |

## 6. Vueltas y callejones

| Pantalla | Qué hace | Estado |
|---|---|---|
| `/resumen` | Chip dice «Crono» y va a `/cronograma` (`resumen/page.tsx:56`) | **Confirmado**: el resto de la reunión dice «Cronograma» |
| `/compartir` | «Volver al cronograma» → `/cronograma/<id>/ver` | **Confirmado**: dice cronograma pero va a la vista del programa |
| `/equipos/[teamId]` | «Volver al cronograma» → `/cronograma` (lista, no la reunión) | **Confirmado** (`equipos/[teamId]/page.tsx:40`) |
| `/participantes`, `/participacion`, `/observacion` | Sin chip «Cronograma» ni «‹ origen» | **Confirmado**; tampoco `/puestos` ni `/en-vivo` de reunión; solo la barra Preparar · En vivo · Cierre |
| Paneles 404 y «sin acceso» | Un solo botón «Ir a Inicio» / «Volver a Inicio», sin volver a la reunión | Callejón suave: se pierde el contexto |
| `/en-vivo/<id>` (borrador, finalizada, cancelada) | «Volver al cronograma» (lista) y mensaje equivocado | Ver §3 |
| `/repertorio/<id>` y `/material/<id>` | «← Materiales» | Flecha y destino distintos del «‹» y los chips del resto |

## 7. Permisos: preguntas del encargo

- **¿Coordinación ve «No encontramos esta reunión» en `/participantes` o `/cobertura/personas`?** **No.** Ve ambas en la publicada (1,6 p y 3 p). Sí ve 404 en `/personas`, `/resumen` y `/compartir` del borrador **privado de Música** (privado por diseño) y en `/ver`, `/cierre` y `/en-vivo` de **cualquier** borrador.
- **¿Alguien entra a `/puestos` y queda fuera de `/personas`?** **No con estos seis roles.** Entran a `/puestos`: Admin, Coordinación y Responsable (Media); los tres entran también a `/personas`. Integrante, Pastor y Solo ve no entran a ninguna. Las guardas **sí difieren** en otro par: el Responsable entra a `/puestos` pero da 404 en `/participantes`. No probé Responsables de otros equipos ni un Responsable dueño de un ensayo.
- **Coherencia del mensaje:** `/puestos`, `/participantes`, `/resumen`, `/compartir` dan «No encontramos» y `/personas`, `/cierre`, `/repertorio` dan «No tenés acceso» al mismo rol sobre la misma reunión.

## 8. Chequeo automático de diseño (`auditar-diseno.mjs`, 360 px, pliegues abiertos)

| Rol | Fallas (claro) | Dudas | Fallas (oscuro) |
|---|---|---|---|
| Admin | 89 | 114 | 61 |
| Coordinación | 84 | 87 | no medido |
| Responsable | 37 | 23 | no medido |
| Integrante | 37 | 5 | 36 |
| Pastor | 39 | 4 | 39 |
| Solo ve | 39 | 4 | no medido |

- **`texto-titulo` (25–38 por rol, casi todas):** el `h1` del panel «No encontramos…/No tenés acceso…» mide **20 px** y el Estándar pide 28. Es una sola causa (el componente de estado vacío/404), no 38 problemas. Más un `h1` de 16 px en el encabezado de `/en-vivo` y un `h2` de 16 px en la agenda pública.
- **Admin y Coordinación:** `acento-familias` ×10 en `/cronograma/PUB/personas` (más de una familia de color entre pastillas); `elegir-select` ×6 (en `/personas` y `/participantes`, listas largas de personas); `vacio-suelto` ×12 (×20 con pliegues abiertos); `repetido-con-form` ×2 (`/participacion`, `/cierre` de la finalizada); `estructura-tarjeta-en-tarjeta` ×3 (`/cierre` de la finalizada).
- **Sueltas:** `texto-peso` 900 en el resumen «Planificado vs. real» de `/en-vivo`; `campo-sin-caja` y `desborde` (pliegues abiertos) en `/recursos`; `estructura-enlace-subrayado` en `/feedback/admin`.
- No se corrió `medir-aire.mjs`; los huecos no están medidos en este informe.

## 9. Textos largos (> 60 caracteres, a la vista) y nombres

Textos largos más repetidos o más largos:

| Texto | Largo | Dónde |
|---|---|---|
| «Puede que la hayan borrado o cambiado de fecha. Si creés que deberías verla, pedile acceso a Admin.» | 99 | cada 404 de reunión, todos los roles |
| «Quien trabajó parte de la reunión también recibe la solicitud de feedback. Si alguien estaba confirmado y no s…» | 191 | `/participacion` |
| «Los cambios quedan en borrador. Agregar una persona crea una asignación pendiente; quitarla no borra su respue…» | 175 | `/equipos/<Música>` |
| «Al compartir avisamos a Multimedia y al resto de la reunión. Lo que falte no lo frena. Los cifrados y las nota…» | 138 | `/repertorio/<id>` |
| «Culto de… Solo se muestran y editan las notas, campos, enlaces y responsables autorizados de…» | 137 | `/equipos/<id>` |
| «Reuniones cerradas desde el modo en vivo: horario previsto contra el real. Una actividad está a tiempo si duró…» | 145 | `/administracion/reportes` |
| «La biblioteca es para Coordinación, Admin y responsables de equipo. Las canciones de tus actividades se ven de…» | 128 | `/recursos` (Integrante, Pastor, Solo ve) |
| «Llega a Coordinación y Admin. No hay respuesta y no cambia el borrador. No es el feedback posterior a la reuni…» | 127 | `/observacion` |
| «Lo recibido por bloque. «En preparación» hasta que lo marques como preparado…» | 125 | `/material/<id>` |
| «Quién hizo qué y cuándo. Admin ve todo. Es solo de consulta: nadie borra el historial desde la aplicación.» | 106 | `/administracion/historial` |

Aplica «Cómo compactar un texto largo» a: `/participacion`, `/equipos/<id>` (dos frases seguidas), `/repertorio/<id>`, `/material/<id>`, `/recursos` (nota de permisos), `/observacion`.

Nombres inconsistentes vistos en la app:
- **«Crono»** (`/resumen`) frente a **«Cronograma»** (resto).
- `/cobertura/personas` se titula **«Calendario»**.
- `/notas` y `/pedidos` se titulan ambos **«Entre equipos»** (menú: «Notas y pedidos»); `/respuestas` se titula **«Avisos»** (y `/avisos` aparece como «Notificaciones» en el menú).
- `/cronograma/<id>/en-vivo` y `/en-vivo/<id>` se titulan **«Modo en vivo»** o **«En vivo · …»** según el rol/estado.
- `/repertorio/<id>` se titula **«Repertorio»** y su pestaña es **«Música»**; `/material/<id>` es **«Material de Multimedia»**.
- Cuatro estilos de vuelta: «‹ Agenda», «← Materiales», «Volver al cronograma», «Volver a Inicio» / «Ir a Inicio» y el chip «Cronograma».
- Rol «Solo ve» con título «Rol …» en el avatar del usuario ficticio (dato de la semilla, no de la app).

## 10. Hallazgos nuevos (no estaban en la lectura)

1. **Mensaje equivocado en `/en-vivo/<finalizada | cancelada>`:** dice «todavía es un borrador» (para todos los roles).
2. **Admin recibe «Pedile acceso a una persona con rol Admin»** en `/cierre` y `/en-vivo` de una reunión cancelada.
3. **`/ver` de un borrador dice «No encontramos esta reunión»** a todos, Admin incluido; la reunión existe.
4. **El panel 404/«sin acceso» incumple el Estándar** (`h1` 20 px en lugar de 28) y es la causa de casi todas las fallas.
5. **`/participacion` la abre cualquier rol** sin que ningún enlace la ofrezca.
6. Integrante, Pastor y Solo ve ven lo mismo en las subrutas de reunión; el Pastor no tiene vista propia salvo `/pedidos`.

## 11. Cierre

- Probado: 63 rutas × 6 roles × claro y oscuro, a 360 px, solo lectura, sin errores de carga ni desbordes.
- No probado: escrituras, borrador con contenido, notas, reemplazos, pestañas internas, 768/1280, huecos con `medir-aire`, org Pasada solo en 360 px y solo en lectura de largo (lista en §0 y §4.1).
- Hecho el 06/12 (§4.1): re-medición con datos del tamaño de Pasada. Los largos del 03/12 **siguen igual** en `personas` (14737 px), `puestos` (9473), `confirmaciones` (9075 el Domingo completo) y `recursos` (5025).
- Próximo paso sugerido: decidir cómo acortar esas cuatro pantallas (están en `PENDIENTES › Textos largos` / Estándar de pantalla).
