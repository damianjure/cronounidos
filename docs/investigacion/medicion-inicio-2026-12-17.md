# Medición de Inicio (servidor) — 17/12/2026

Solo medición: no se cambió código. Los relojes (`performance.now()` + `console.log` con prefijo `[inicio-timing]`) fueron temporales y no están en el repo.

## Cómo se midió

- Build de producción local de `main` (9af00ca) + `next start` en el 3310, `NEXT_PUBLIC_BASE_PATH=/crono`.
- Supabase **local** de otra sesión (`crono-coordinacion-audit`, puerto 55321), con tres migraciones menos que el repo (`20270218120200`–`…0400`, solo códigos de error: no cambian lecturas). El 54321 de la tarea estaba apagado.
- Las contraseñas del archivo de pruebas no servían en esa base. Se crearon 3 cuentas temporales `medir-*@pasada.invalid` con la membresía y los `area_roles` de `rmus`, `rprog` e `imus`, un `people` propio por cuenta y perfil completo. Al terminar se borraron cuentas y filas (consulta final: 0 filas; `auth.users` volvió a 21).
- Playwright (Chrome, 360×780): ingreso, 1 carga de calentamiento y 5 medidas por rol. Medianas y máximos sobre esas 5.
- Ruido: la máquina tenía carga alta (load average ~15) y otras sesiones usaban la misma base; los máximos son poco confiables, la mediana más.

## Mapa de tandas (en orden) y de qué dependen

Línea = `src/app/(interno)/inicio/page.tsx` en 9af00ca. «Viajes» = idas a Supabase en fila dentro de la tanda.

| Tanda | Qué hace | ¿Depende de una anterior? |
|---|---|---|
| A1 `requireAccess` (`auth.ts`) | `getClaims` local + 1 ida (memberships ‖ profiles). El layout lo pide antes; `cache()` lo comparte. 1 viaje | No |
| A2 `resumeMemberLink` | Solo una cookie, sin red | No |
| B `Promise.all` de 8 (l.115) | notificaciones, `can_edit_meetings`, `has_permission administer`, `meeting_list`, `my_assignment_calendar`, `my_welcome`, `profiles`, `list_my_availability_requests`. 1 viaje | Solo de A1 |
| C `loadMeetingAsks` (l.152) | `list_my_asks`. 1 viaje, **sola** | **No**: no usa nada de B |
| D `Promise.all` de 8 (l.178) | `loadNavContext` (4 en paralelo, luego `meeting_list` de en vivo: **2 viajes**), `meeting_live_state`, `onboarding_counts`, `first_steps_dismissals`, `meeting_summary`, `my_open_tasks`, `loadInvitations` (3 en paralelo + `teams`/`area_roles` según resultado: 1-2), `list_requests` | De B solo: `nextLive`/`summary` (usan `upcoming[0]`), `onboarding` (`canAdmin`), `dismissal` (`canEdit`/`canAdmin`). **`roles`, `my_open_tasks`, `invitations` y `list_requests` no dependen de B** |
| E l.239 `area_overview` + `team_ready_board` | Solo Programa/Admin (`seesAreas`) | De `roles` (D) y `upcoming` (B). Entre sí son paralelas |
| F l.269 `list_area_team` | Responsable que no es admin | De `roles` (D). **No depende de G** |
| G l.288 `coverage_matrix` | Responsable que no ve áreas, con próxima reunión | De `roles` (D) y `upcoming` (B) |
| H l.304 `team_stepped_down` | Solo si G encontró reunión | De G (usa `found.meetingId`) |
| I l.364 `loadOwnRows` | Solo con `?respondido=` | De B (`mine`) |
| J l.375 `meeting_teams` + `meeting_required_positions` | Solo con `overview` (Programa/Admin) | De E |
| K l.447 `loadMissing` | `canEdit` y próxima reunión no en vivo: 1 viaje (3 en paralelo) | De `canEdit` (B), `summary` y `nextLive` (D) |
| L l.617 `loadFirstMeeting` | Editor con «Ahora» vacío o preparando. 2 viajes (conteo, luego 5 en paralelo) | De `ahora`, que sale de casi todo lo anterior |
| M l.631 `loadMeetingContents` | Con tarjeta de participación. 2 viajes | De `ahora` y `mine` |
| N l.668 `loadHomeTurn` + `loadDateChange` + contenidos | Con tarjeta destacada | De `emphasized` (sale de `ahora`) y de M |

## Resultados por rol (ms, servidor, 5 cargas)

Medido solo en los tres roles pedidos. «Total» es el tiempo desde que arranca la página hasta antes de armar el HTML (no incluye el layout ni el render).

### rmus — Responsable de Música (Responsable de equipo, sin ver áreas de Programa)

| Tanda | Mediana | Máx | Viajes | Depende de anterior |
|---|---|---|---|---|
| A1 requireAccess | 17,4 | 26,2 | 1 | — |
| B 8 lecturas | 113,5 | 160,2 | 1 | A1 |
| C `list_my_asks` | 26,1 | 40,5 | 1 | **no** |
| D 8 lecturas | 44,2 | 180,9 | 2 | parcial (ver mapa) |
| F `list_area_team` | 17,0 | 26,2 | 1 | roles (D) |
| G `coverage_matrix` | 9,5 | 19,1 | 1 | roles (D) + upcoming (B); **no de F** |
| **Total** | **216,3** | 403,7 | **7 en fila** | |

### rprog — Responsable de Programa (en esta base no entra en `seesAreas`; sí `canEdit`)

| Tanda | Mediana | Máx | Viajes | Depende de anterior |
|---|---|---|---|---|
| A1 | 10,8 | 60,5 | 1 | — |
| B | 112,9 | 133,5 | 1 | A1 |
| C | 27,9 | 65,7 | 1 | no |
| D | 35,3 | 47,3 | 2 | parcial |
| F | 20,3 | 30,5 | 1 | roles (D) |
| G | 30,2 | 58,2 | 1 | roles (D) + upcoming (B) |
| K `loadMissing` | 24,9 | 37,2 | 1 | `canEdit`, `summary`, `nextLive` |
| L `loadFirstMeeting` | 13,1 | 28,6 | 2 | `ahora` |
| **Total** | **310,3** | 380,2 | **10 en fila** | |

### imus — Colaborador de Música

| Tanda | Mediana | Máx | Viajes | Depende de anterior |
|---|---|---|---|---|
| A1 | 7,9 | 10,6 | 1 | — |
| B | 79,0 | 94,9 | 1 | A1 |
| C | 19,7 | 59,5 | 1 | no |
| D | 35,9 | 94,1 | 2 | parcial |
| **Total** | **144,2** | 232,7 | **5 en fila** | |

Referencia del navegador (carga completa, 360 px, mediana): rmus 242 ms, rprog 355 ms, imus 197 ms. El TTFB (~60–100 ms) es menor que el total del servidor, lo que sugiere que parte de la respuesta sale antes (no se verificó por qué); `load` es la cifra comparable.

Cada tanda en paralelo cuesta lo que su consulta más lenta; cuál es no se midió.

## Qué no se midió

- Programa/Admin con `seesAreas` (tandas E y J), `H` (`team_stepped_down`), `I` (`?respondido=`), `M` y `N` (tarjeta de participación / destacada): ninguno de los tres roles las ejecutó, porque sus cuentas temporales no tienen asignaciones (no se pueden copiar: `one_current_assignment_per_position` impide que dos personas tengan el mismo puesto). Las cuentas originales sí ven esas tandas.
- El layout `(interno)/layout.tsx` y el render del HTML, solo su efecto en `load`.
- Tiempos por consulta dentro de B y D.
- Red real: local es ~1 ms por viaje.

## Costo con latencia real por viaje

Modelo: tiempo medido hoy + (viajes en fila × latencia). Es una cota: supone que el trabajo de Postgres no cambia y que cada tanda paga una ida completa.

| Rol | Viajes | Hoy | +30 ms | +60 ms | +100 ms |
|---|---|---|---|---|---|
| rmus | 7 | 216 | ≈ 426 | ≈ 636 | ≈ 916 |
| rprog | 10 | 310 | ≈ 610 | ≈ 910 | ≈ 1310 |
| imus | 5 | 144 | ≈ 294 | ≈ 444 | ≈ 644 |

Cada viaje de menos en fila ahorra casi lo que vale la latencia: a 100 ms, pasar rprog de 10 a 4 viajes ahorra ~600 ms.

## Propuesta (no implementada)

### Juntar tandas sin cambiar lo que se muestra

1. **C a B**: `list_my_asks` es independiente. −1 viaje, sin riesgo.
2. **`roles`, `my_open_tasks`, `loadInvitations` y `list_requests` de D a B**: no usan nada de B. Además la consulta de reuniones en vivo dentro de `loadNavContext` solo necesita el `orgId`, que ya se conoce: va en paralelo con las demás en vez de después. D deja de tener 2 viajes.
3. **D reducida** (`nextLive`, `summary`, `onboarding`, `dismissal`): se pueden pedir sin condición en B o al lado de F/G cuando la condición solo ahorra una consulta barata.
4. **E, F y G en paralelo** en una sola tanda (hoy F y G van una tras otra aunque no se usan entre sí; E sale a otra tanda).
5. **K (`loadMissing`) lanzada de forma especulativa** junto con F/G cuando `canEdit` y hay próxima reunión; se descarta el resultado si la reunión resulta estar en vivo o `summary` fue «forbidden». Cuesta una lectura de más en esos casos.
6. **H junto a G** en una sola función de base de datos (G → H hoy van en fila y H depende de G). Cambia una migración: va aparte.
7. **L, M, N** dependen de `ahora`: mover primero lo demás y dejarlas al final, o precalcular `ahora` con lo que ya se tiene.

Resultado esperado (en viajes en fila): rmus 7 → ~3 (A, tanda grande, F+G), rprog 10 → ~4–5, imus 5 → 2–3. A 100 ms por viaje: rmus ≈ 916 → ≈ 500, rprog ≈ 1310 → ≈ 700, imus ≈ 644 → ≈ 350 (estimación, a confirmar midiendo antes y después en las mismas condiciones, AGENTS.md regla 10).

### `<Suspense>` (solo hay uno en toda la app)

Mostrar primero lo que sale de B: encabezado y saludo (`profiles`), «Ahora» y «Para vos» (`mine`, `asked`, invitaciones). Dejar con `<Suspense>` y esqueleto lo que viene de tandas posteriores y no mueve «Ahora»: «Equipos/Áreas» (E, J), «Primeros pasos» (onboarding, `list_area_team`, `dismissal`), «Próximas reuniones» y «Tu primera reunión» (L). Ojo: «Ahora» y «Para hacer» dependen de `summary`, `loadMissing` y tareas, así que su Suspense debe envolver también esas lecturas; no se puede mostrar un «Ahora» a medias sin cambiar lo que se ve.

## Líneas sugeridas para `docs/STATUS.md` y `docs/PENDIENTES.md` (las escribe la sesión principal)

- STATUS: «17/12 · Medición de Inicio (solo medir): 7–10 viajes en fila en el servidor según el rol, 144–310 ms hoy en red local; informe en `docs/investigacion/medicion-inicio-2026-12-17.md`. Sin cambios de código.»
- PENDIENTES (Velocidad): «Inicio: juntar tandas (C y parte de D en B; E/F/G en paralelo; `loadMissing` especulativa), partir con `<Suspense>`; medir antes/después. Origen: medicion-inicio-2026-12-17.»
- PENDIENTES (Velocidad): «Medir Inicio con Programa/Admin y con asignaciones propias (tandas E, H, J, M, N no medidas).»

## Después: tandas juntadas (rama `perf/inicio-juntar-tandas`)

Se implementaron los puntos 1–5 de la propuesta (no el 6 ni el 7, ni `<Suspense>`):

- **Ronda 1** (`inicio/page.tsx`): además de las 8 lecturas, ahora salen juntas `list_my_asks`, `loadNavContext` (roles), `my_open_tasks`, `loadInvitations`, `list_requests` y `first_steps_dismissals` (se pide siempre; el resultado solo se usa donde antes se pedía).
- **Ronda 2**: lo que necesita algo de la ronda 1 sale junto: `meeting_live_state`, `onboarding_counts`, `meeting_summary`, `area_overview` + estado de equipos + equipos que participan, `list_area_team`, `coverage_matrix` → `team_stepped_down` y `loadMissing` (especulativa: si la reunión está en vivo o falta permiso para el resumen, el resultado se descarta y la tarjeta queda como antes).
- `loadNavContext` (`src/lib/nav-context.ts`): la consulta de reuniones en vivo sale en la misma ronda que los roles, no después.
- Quedan en fila al final, porque dependen de `ahora`: `loadFirstMeeting`, `loadMeetingContents`, `loadHomeTurn` y la consulta de `?respondido=`.

### Medición antes y después

Mismas condiciones que arriba (Supabase local, 360 px, cuentas temporales `.invalid`, ya borradas), pero con **dos builds** (`main` antes del cambio y la rama) corridos de forma alternada: antes, después, antes, después; 2 rondas × 5 cargas = 10 por celda. «Total» = tiempo del servidor hasta antes de armar el HTML. La máquina estaba menos cargada que en la primera medición, por eso «antes» da menos que arriba.

| Rol | Viajes en fila antes → después | Total antes (mediana / máx) | Total después (mediana / máx) | `load` del navegador antes → después (mediana) |
|---|---|---|---|---|
| rmus | 7 → 3 | 104,3 / 138,5 ms | 87,6 / 105,6 ms | 114,5 → 102,0 ms |
| rprog | 10 → 5 | 127,2 / 137,8 ms | 108,7 / 124,8 ms | 136,0 → 119,0 ms |
| imus | 5 → 3 | 94,2 / 104,0 ms | 84,2 / 107,1 ms | 105,5 → 97,5 ms |

Viajes después (por la estructura del código, no medidos uno a uno): rmus = sesión + ronda 1 + ronda 2 (4 si `coverage_matrix` encuentra reunión y se pide `team_stepped_down`); rprog = lo mismo + `loadFirstMeeting` (2 viajes); imus = sesión + ronda 1 + `meeting_live_state`.

En red local el cambio mejora entre 10 y 17 ms (10–16 %), porque aquí cada viaje cuesta ~1–5 ms. Con latencia real por viaje el efecto es la diferencia de viajes por la latencia:

| Rol | +30 ms antes → después | +60 ms | +100 ms |
|---|---|---|---|
| rmus | ≈314 → ≈178 | ≈524 → ≈268 | ≈804 → ≈388 |
| rprog | ≈427 → ≈259 | ≈727 → ≈409 | ≈1127 → ≈609 |
| imus | ≈244 → ≈174 | ≈394 → ≈264 | ≈594 → ≈384 |

Son estimaciones (tiempo medido + viajes × latencia), no mediciones con red real.

### Qué se comprobó y qué no

- Tests: 24 archivos de Inicio, menú y mi-área, 211 pruebas en verde (incluye `home-actions`, `home-admin-page`, `home-first-steps`, `nav-context`). `tests/home-batched-reads.test.ts` ahora fija la estructura de dos rondas.
- Falló una primera corrida (18 pruebas de `home-actions`): `loadNavContext` ponía el filtro de organización después de `.limit()`, y el simulador de esas pruebas no lo admite. Se movió el filtro antes (equivalente en PostgREST).
- **No se pudo comprobar con datos**: las rutas de Programa/Admin con `seesAreas` (`area_overview`, equipos que participan), `team_stepped_down`, `?respondido=`, la tarjeta de participación y `loadMeetingContents`/`loadHomeTurn`, porque las cuentas temporales no tienen asignaciones ni rol de Programa. Esas rutas solo están cubiertas por los tests con simuladores. Conviene recorrerlas con Programa/Admin y con una persona con asignaciones antes de dar el cambio por bueno en producción.
- Costo del cambio: `loadMissing` y `first_steps_dismissals` se piden aunque a veces el resultado se descarte (reunión en vivo, o persona sin esa condición).
