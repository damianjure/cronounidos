# Plan · Acortar las cuatro pantallas largas (propuesta, sin aplicar)

Fecha: 06/12/2026 · rama `claude/pasada-roles-1` · **solo propuesta: no se tocó código.** Sale de `15-prueba-roles.md §4.1` (re-medición con datos del tamaño de Pasada) y de `03-largo-pantallas.md §3` (causa de cada largo).

## Para qué es este plan

Cuatro pantallas de trabajo diario miden entre 6 y 18 pantallas a 360 px con una org real (Admin, claro; oscuro da igual). La regla de `DESIGN.md › Estándar de pantalla` pide que lo frecuente quede primero y a un toque; hoy la persona tiene que scrollear miles de píxeles para llegar a lo que vino a hacer. El plan decide **qué sacar de la vista y qué dejar**, en qué orden, y cómo comprobar que mejoró. No cambia permisos ni datos.

| Pantalla (Admin, 360 px) | Hoy | Meta propuesta |
|---|---|---|
| `/cronograma/<id>/personas` | 14737 px (18,4 p) | ≤ 4000 px |
| `/cronograma/<id>/puestos` | 9473 px (11,8 p) | ≤ 4000 px |
| `/confirmaciones?meeting=<id>` | 9075 px (11,3 p) | ≤ 4000 px |
| `/recursos` | 5025 px (6,3 p) | ≤ 2400 px |

Las metas son propuestas: 2400 px es el umbral de «larga» de `medir-largo.mjs`; 4000 px (5 pantallas) es un tope realista para una reunión de 13 puestos y 21 asignaciones sin esconder el trabajo. Las decide el propietario.

## Qué cambiaría

### 1. `personas` de la reunión: dejar de repetir otras tres pantallas (el mayor ahorro)

Por el código (`personas/page.tsx`), esta pantalla apila **cuatro cosas que ya existen como pantalla propia**: el resumen de cobertura, «Puestos por equipo» (lo mismo que `/puestos`), las respuestas de confirmación (lo mismo que `/confirmaciones`) y «Participantes» (lo mismo que `/participantes`). Por eso mide más que `puestos` y `confirmaciones` por separado. `15-prueba-roles.md §5` ya confirmó esos repetidos.

- **Dejar:** resumen de cobertura + la lista de lo que falta resolver (vacantes y pendientes), con la acción a un toque.
- **Cambiar:** «Respuestas» y «Participantes» pasan a una fila que lleva a su pantalla («Respuestas · 3 pendientes ›», «Participantes · 29 ›»), con «‹ origen» de vuelta. «Puestos por equipo» queda abierto solo para el equipo que tiene huecos (ya existe `firstOpenTeamId`).
- **Ahorro esperado:** el grueso de los 14737 px, sin perder función. Es la estimación a confirmar: hay que medir cuánto aporta cada bloque antes de decidir.
- **Riesgo:** quien hoy resuelve todo en una sola pantalla pasa a dar un toque más. Se mide en la Revisión de flujo (toques para la tarea frecuente: cubrir un puesto vacío).

### 2. `puestos`: abierto solo lo que tiene problema

Ya se aplicó la pantalla aprobada (`57fb088`) y sigue en 9473 px: lo largo no es el diseño, son las filas con su formulario ya montado (85 botones, 83 campos, 66 pliegues cerrados).

- Un equipo = una fila con su estado («Música · 2 vacantes»); abierto solo el que tiene huecos, los demás cerrados con su resumen.
- Dentro del equipo, una fila por puesto (nombre, estado, un botón); el formulario de reemplazo o cambio **dentro de un pliegue** que solo se monta al abrirlo.
- «Responsables de actividades» (~2380 px) y «Música» (~1900 px) se revisan aparte: son los dos bloques más pesados.
- **Riesgo:** esconder un puesto vacío. Regla: un puesto vacío o pendiente nunca queda cerrado.

### 3. `confirmaciones`: una fila por persona

Hoy es una tarjeta (430–760 px) por persona con sus botones y formulario a la vista. Aun en «Pendientes» mide 9075 px porque en el Domingo completo casi todos están pendientes.

- Una fila por persona: nombre, qué puesto, estado y un botón «Confirmar». «No puedo», «Dejar una nota» e «Historial de respuestas» detrás de un pliegue por fila.
- Agrupar por equipo cuando hay muchas filas.
- **Pendiente de decidir (ver pregunta final):** qué reunión se abre por defecto. Hoy abre la próxima, y por eso el largo cambia entre 1068 y 9075 px según la reunión; con una reunión chica la pantalla mide poco aunque la org sea grande.

### 4. `recursos`: la lista no puede crecer con la biblioteca

60 canciones = 4400 px; con 600 serían 44000. Ningún rediseño de fila lo arregla (60 filas de 56 px siguen siendo 3360 px).

- Mostrar las primeras 10 más recientes, buscador arriba y «Ver las 60» al final. Alternativa: paginar de a 20. Con «Ver todas» el largo vuelve, pero solo si la persona lo pide.
- Los 51 pliegues por canción pasan a abrirse en la ficha (`/repertorio/<id>`), no en la lista.
- **Riesgo:** quien hoy ubica una canción scrolleando pasa a buscar; se mide con la tarea «encontrar una canción».

## Cómo se aplica (una pantalla por vez, regla del proyecto)

Orden propuesto: **1. `personas`** → 2. `puestos` → 3. `confirmaciones` → 4. `recursos`. Primero la que repite pantallas, porque su cambio condiciona el de las otras dos (si `personas` deja de mostrar respuestas y participantes, hay que revisar que `confirmaciones` y `participantes` queden bien como destino).

Por cada pantalla, en este orden y mostrando antes de tocar código:

1. **Revisión de flujo** (`DESIGN.md › Revisión de flujo`): entradas, repetidos acá y en otras pantallas, permisos; qué hace cada rol en ella.
2. Aprobación del propietario; el cambio queda en `DESIGN.md` en el mismo commit.
3. Cambio de código con tests (los de la pantalla más los de cada rol que la ve).
4. **Medir:** `medir-largo.mjs` (meta de la tabla), `medir-aire.mjs` (huecos) y `auditar-diseno.mjs --abrir-pliegues`, a 360 px, claro y oscuro.
5. **Probar con todos los roles** (Admin, Coordinación, Responsable, Integrante, Pastor, Solo ve) y los estados (borrador, publicada, cancelada, finalizada, vacío), incluidas las escrituras que esta pasada no probó.
6. `STATUS.md` y `PENDIENTES.md` al día.

**Para medir igual que hoy:** `supabase db reset --local` y `node scripts/fixtures/pasada-android.mjs` (tarda unos segundos); usuarios en `~/.cache/cronounidos/pasada-android-creds.json` (`admin`, `rprog`, `imus`, `pastor`). Misma reunión («Domingo completo») y mismo comando de `medir-largo.mjs` que en `15-prueba-roles.md §4.1`; resultados en `evidencia/f15/pasada/` como línea base.

## Qué no cubre este plan

- `/mi-area/equipo`, `/repertorio/<id>` y `/administracion/historial` (4–6 pantallas): quedan para una segunda tanda; no son las más pesadas.
- `/demo/sistema`: herramienta interna, no se acorta.
- 768 y 1280 px: a 1280 px `personas` mide lo mismo que a 360; se mira cuando se aplique cada cambio.
- Lo de este plan se apoya en la causa medida el 03/12 y en el código de `personas`. **No volví a abrir `puestos`, `confirmaciones` ni `recursos` para desglosar sus bloques**; ese desglose es el primer paso de cada Revisión de flujo.
