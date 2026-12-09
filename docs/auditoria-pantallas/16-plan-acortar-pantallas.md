# Plan · Acortar las cuatro pantallas largas (aplicado, 06–07/12/2026)

> **Estado (08/12/2026): aplicado.** Personas y Confirmaciones se acortaron (T4a y T5a), Puestos y Confirmaciones se retiraron con redirección (T6), el Cierre se rehízo (T8) y Recursos › Catálogo y Contenido por equipo se acortaron (PR #319). Publicado con los PR #317 (06–07/12/2026) y #319. Lo que sigue abierto está en [PENDIENTES.md](../PENDIENTES.md). El texto de abajo es la propuesta original del 06/12/2026, sin cambios.

Fecha: 06/12/2026 · rama `claude/pasada-roles-1` · **la propuesta original no tocó código** (ver el estado arriba). Sale de `15-prueba-roles.md §4.1` (re-medición con datos del tamaño de Pasada) y de `03-largo-pantallas.md §3` (causa de cada largo).

## Para qué es este plan

Cuatro pantallas de trabajo diario miden entre 6 y 18 pantallas a 360 px con una org real (Admin, claro; oscuro da igual). La regla de `DESIGN.md › Estándar de pantalla` pide que lo frecuente quede primero y a un toque; hoy la persona tiene que scrollear miles de píxeles para llegar a lo que vino a hacer. El plan decide **qué sacar de la vista y qué dejar**, en qué orden, y cómo comprobar que mejoró. No cambia permisos ni datos.

| Pantalla (Admin, 360 px) | Hoy | Meta propuesta |
|---|---|---|
| `/cronograma/<id>/personas` | 14737 px (18,4 p) | ≤ 4000 px (maqueta ≈ 3 760) |
| `/cronograma/<id>/puestos` | 9473 px (11,8 p) | ≤ 4000 px |
| `/confirmaciones?meeting=<id>` | 9075 px (11,3 p) | ≤ 4000 px |
| `/recursos` | 5025 px (6,3 p) | ≤ 2400 px |

Las metas son propuestas: 2400 px es el umbral de «larga» de `medir-largo.mjs`; 4000 px (5 pantallas) es un tope realista para una reunión de 13 puestos y 21 asignaciones sin esconder el trabajo. Las decide el propietario.

## Qué cambiaría

### 1. `personas` de la reunión: mismas secciones, cada una más corta

**Corrección (06/12, después de revisar `DESIGN.md`):** la primera versión de este plan proponía sacar «Respuestas» y «Participantes» a filas que llevan a otra pantalla. **Eso contradice lo decidido el 25/11** («Preparar · Personas en una pantalla»: una sola pantalla con secciones, que reemplazó la «puerta» de enlaces). Se retira. También estaba ya hecho que **los equipos queden plegados** (uno abierto, el resto de 54 px): Personas lo cumple; lo que sobra está en otros bloques.

Desglose medido de los 14737 px: encabezado, resumen y «Estado por equipo» ~1100 · «Puestos por equipo» ~1300 (ya plegado) · Reemplazos 194 + Solapamientos 618 + **Responsables de actividades 2158** · **Respuestas 8263 (56 %)** · Participantes 859.

- **Se mantiene:** el orden y las secciones decididas el 25/11.
- **Cambia:** Reemplazos, Solapamientos y Responsables pasan a una fila plegada con su conteo (como un equipo cerrado). Respuestas pasa de una tarjeta de ~450 px por persona a **una fila por persona** que se abre de a una (patrón aprobado el 03/12 en «Personas del equipo»), 5 a la vista y «Ver las N» (patrón del 04/12 en «Para atender»). Participantes queda plegado.
- **Maqueta:** ≈ 3 760 px (de 14 737). Ver `docs/wireframes/acortar-pantallas/index.html`.
- **Riesgo:** quien hoy ve todas las respuestas apiladas pasa a abrir una fila por persona. Se mide en la Revisión de flujo (toques para confirmar a una persona).

### 2. `puestos`: la regla de Personas, que acá no se aplicó

**Corrección:** la primera versión decía que la pantalla aprobada ya estaba aplicada (`57fb088`). Es falso para esta ruta: ese commit tocó Calendario › Puestos (`/cobertura`) y solo 2 líneas de `/cronograma/<id>/puestos`. Esta pantalla **no** tiene lo de Personas: tiene **los seis equipos abiertos** (5 400 px) y los tres bloques de Reemplazos, Solapamientos y Responsables sin plegar (~3 000 px).

- Un equipo abierto (el que tiene huecos), los demás plegados, y los tres bloques en filas plegadas. Un puesto vacío o pendiente nunca queda cerrado.
- **Maqueta:** ≈ 2 400 px (de 9 473).
- **Decidir antes:** `DESIGN.md` dice que esta ruta sobrevive «hasta que no queden referencias». Hoy la enlazan Resumen («Ver puestos») y Confirmaciones («Gestionar puestos»). Si se la retira hacia Personas, este cambio sobra.

### 3. `confirmaciones`: una fila por persona

Hoy es una tarjeta (430–760 px) por persona con sus botones y formulario a la vista. Aun en «Pendientes» mide 9075 px porque en el Domingo completo casi todos están pendientes.

- La misma fila por persona que en Personas (acá se muestran todas, es la lista): nombre, puesto, estado; abierta de a una con «Confirmar» / «No puedo», «Dejar una nota» e «Historial». Si se arregla el componente de Respuestas, esta pantalla lo hereda.
- **Maqueta:** ≈ 1 950 px (de 9 075).
- Agrupar por equipo cuando hay muchas filas.
- **Pendiente de decidir (ver pregunta final):** qué reunión se abre por defecto. Hoy abre la próxima, y por eso el largo cambia entre 1068 y 9075 px según la reunión; con una reunión chica la pantalla mide poco aunque la org sea grande.

### 4. `recursos`: la lista no puede crecer con la biblioteca

60 canciones = 4400 px; con 600 serían 44000. Ningún rediseño de fila lo arregla (60 filas de 56 px siguen siendo 3360 px).

- Mostrar las primeras 10 más recientes, buscador arriba y «Ver las 60» al final (maqueta ≈ 1 600 px, de 5 025). Alternativa: paginar de a 20. Con «Ver todas» el largo vuelve, pero solo si la persona lo pide.
- Los 51 pliegues por canción pasan a abrirse en la ficha (`/repertorio/<id>`), no en la lista.
- **Riesgo:** quien hoy ubica una canción scrolleando pasa a buscar; se mide con la tarea «encontrar una canción».

## Cómo se aplica (una pantalla por vez, regla del proyecto)

Orden propuesto: **1. `personas`** → 3. `confirmaciones` → 4. `recursos` → 2. `puestos` (al final, porque primero hay que decidir si la ruta se retira). Personas va primero porque la fila de Respuestas se reutiliza en Confirmaciones.

Por cada pantalla, en este orden y mostrando antes de tocar código:

1. **Revisión de flujo** (`DESIGN.md › Revisión de flujo`): entradas, repetidos acá y en otras pantallas, permisos; qué hace cada rol en ella.
2. Aprobación del propietario; el cambio queda en `DESIGN.md` en el mismo commit.
3. Cambio de código con tests (los de la pantalla más los de cada rol que la ve).
4. **Medir:** `medir-largo.mjs` (meta de la tabla), `medir-aire.mjs` (huecos) y `auditar-diseno.mjs --abrir-pliegues`, a 360 px, claro y oscuro.
5. **Probar con todos los roles** (Admin, Coordinación, Responsable, Integrante, Pastor, Solo ve) y los estados (borrador, publicada, cancelada, finalizada, vacío), incluidas las escrituras que esta pasada no probó.
6. `STATUS.md` y `PENDIENTES.md` al día.

**Para medir igual que hoy:** `supabase db reset --local` y `node scripts/fixtures/pasada-android.mjs` (tarda unos segundos); usuarios en `~/.cache/cronounidos/pasada-android-creds.json` (`admin`, `rprog`, `imus`, `pastor`). Misma reunión («Domingo completo») y mismo comando de `medir-largo.mjs` que en `15-prueba-roles.md §4.1`; resultados en `evidencia/f15/pasada/` como línea base.

## Wireframes

`docs/wireframes/acortar-pantallas/index.html`: capturas reales «ahora» y maqueta «después» (misma página real con las secciones reemplazadas), claro y oscuro, a escala y en acercamientos. Se regeneran con `generar.mjs` y `lamina.mjs` de esa carpeta.

## Qué no cubre este plan

- `/mi-area/equipo`, `/repertorio/<id>` y `/administracion/historial` (4–6 pantallas): quedan para una segunda tanda; no son las más pesadas.
- `/demo/sistema`: herramienta interna, no se acorta.
- 768 y 1280 px: a 1280 px `personas` mide lo mismo que a 360; se mira cuando se aplique cada cambio.
- Lo de este plan se apoya en la causa medida el 03/12 y en el código de `personas`. **No volví a abrir `puestos`, `confirmaciones` ni `recursos` para desglosar sus bloques**; ese desglose es el primer paso de cada Revisión de flujo.
