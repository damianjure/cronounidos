# Diagnóstico de código, mantenibilidad y sobreingeniería — 16/12/2026

Solo lectura sobre `origin/main`, commit `34b0923`. No se cambió código, base ni producción.

## Veredicto

El código de la app está **sano**: 0,8 % de código duplicado, 3 avisos de lint, ningún `TODO`, casi sin `any`, y knip solo marca dos exports sobrantes. El problema no es la calidad línea a línea: es que **todo lo que rodea a la app creció como si fuera un producto grande**. Hay casi el doble de líneas en `tests/` (139.000) que de TypeScript en `src/` (86.000), 147 tablas, unas 700 funciones en la base y cuatro documentos que cambian en casi cada commit. Eso hace lento y caro cada cambio. Y hay dos riesgos que no son de código: el respaldo de producción y trabajo sin guardar en la carpeta principal.

**No hace falta una reescritura.** Hace falta frenar lo que crece solo y podar.

## Los 5 puntos principales

1. **Respaldo de producción atrasado.** La única restauración probada y documentada es del 19/10, con 35 migraciones; hoy hay 435. Hay una copia del 05/12 sin probar y no se encontró ningún respaldo periódico. No se miró qué guarda Supabase por su cuenta.
2. **65 archivos sin commitear en la carpeta principal**, en una rama 402 commits atrás. No se comprobó si son trabajo perdido o versiones viejas. No se tocaron.
3. **Los tests cuestan mucho tiempo.** 93 archivos arman la base desde cero con las 435 migraciones. Desde el 12/12 hubo 64 verificaciones completas, unas 6 horas de máquina. Conviene armarla una sola vez, midiendo antes cuánto se gana.
4. **Archivos gigantes que siguen creciendo.** El editor es una función de 1.718 líneas y `globals.css` tiene 9.341. Además, 83 tests leen ese CSS como texto, así que partirlo o retocarlo cuesta más.
5. **Documentación pesada y contradictoria.** `PENDIENTES.md` tiene 337 casillas abiertas y cambió en 389 de los 1.041 commits del último mes. `STATUS.md` dice a la vez «publicada» y «sin aplicar» sobre la gestión de personas.

## El diagnóstico de ayer

Se encontró: es el comentario «Revisión de código (15/12/2026)» del [PR 492](https://github.com/damianjure/cronounidos/pull/492). No está en `docs/`.

| Punto de ayer | Hoy |
| --- | --- |
| Migraciones con fecha futura, Inicio escribía al mostrar, 7 consultas en vivo, código que toleraba migraciones sin aplicar | Resuelto |
| Posible fuga del canal en tiempo real | Resuelto (`src/components/live/use-live-sync.ts:236-258` y `:397-408`) |
| `docs/` de 142 MB, logos descartados, `AGENTS.md` pedía leer todo `docs/`, 43 exports sin usar | Resuelto |
| Errores comparados por texto | En curso en otra rama (no se cuenta acá) |
| Archivos gigantes | **Sigue** (punto 4) |
| Telemetría propia dentro del vivo (`use-live-sync.ts:120`, `:206`) | Sigue |
| Dos canales en tiempo real (`use-live-sync.ts:316` y `:372`) | Sigue |
| Sin CI (GitHub Actions apagado) | Sigue |
| Tests lentos | **Sigue** (punto 3) |

## Hallazgos, por impacto

Tamaño del arreglo: **chico** = una sesión corta; **mediano** = una sesión larga; **grande** = varias sesiones.

### 1. El respaldo de producción está atrasado y no es periódico (riesgo)

- La única restauración probada que está documentada es del 19/10, con **35 migraciones**; hoy hay **435** (`docs/RECUPERACION.md:5-7`).
- En la Mac hay un archivo cifrado más nuevo, del 05/12, «sin probar restauración» (`docs/STATUS.md:316`).
- `docs/RECUPERACION.md:28` deja abierto acordar copia externa y periodicidad. No encontré ninguna tarea que respalde sola.
- **Qué hacer:** confirmar en el panel de Supabase si el plan guarda respaldos automáticos; si no, una copia cifrada semanal, fuera de la Mac, y una restauración de prueba.
- **Costo:** chico o mediano. **Se gana:** no perder los datos de la iglesia.

### 2. La carpeta principal tiene 65 archivos sin commitear (riesgo)

- Rama `feat/migrar-4-pantallas`, **402 commits** detrás de `origin/main`; último cambio en esos archivos, 14/12. 61 difieren de lo que hay en `main` (entre ellos `DESIGN.md`, `package.json`, `globals.css` e íconos).
- No comprobé si es trabajo perdido o versiones viejas de algo ya fusionado.
- **Qué hacer:** revisarlo una vez y guardarlo en una rama de rescate o descartarlo (decide el propietario).
- **Costo:** chico. **Se gana:** nada se pisa ni se pierde.

### 3. La suite de tests cuesta demasiado tiempo

- 855 archivos, 7.248 tests. Con la máquina libre tardó **374 s**; hoy un `verify:push` tardó **1.115 s** compartiendo la máquina.
- En el registro del vigía (desde el 12/12): **64 corridas de verificación completa, 6,2 horas de máquina, 23 con código de error** (algunas incluyen el push).
- **93 archivos** crean una base nueva y le aplican las 435 migraciones; **92 copian el mismo arranque** (5 variantes). Ejemplo: `tests/integration/area-task-claim.test.ts:35-41`. Ya existe `tests/integration/support/`, pero casi no se usa para esto.
- El 94 % del tiempo de la suite es ejecución de tests.
- **Qué hacer:** armar la base una sola vez por corrida y que cada archivo la cargue ya hecha (PGlite permite volcar y cargar el directorio de datos), con un único helper de arranque. **Primero medir** cuánto se va en migraciones.
- **Costo:** mediano. **Se gana:** probablemente la mayor baja de tiempo disponible; la cifra no está medida.

### 4. Pantallas y estilos gigantes, y siguen creciendo

| Pieza | Tamaño hoy |
| --- | --- |
| `MeetingEditor` (`src/components/editor/meeting-editor.tsx:106`) | 1.718 líneas en una función, 25 `useState` |
| `LiveConsole` (`src/components/live/live-console.tsx:85`) | 1.677 líneas en una función |
| `DetailPanel` / `Dashboard` de Inicio | 1.005 / 921 |
| `src/app/globals.css` | 9.341 líneas; cambió en 219 de 1.041 commits del último mes |

- Funciones de más de 400 líneas: **18**; de más de 800: **6**.
- El plan `docs/REFACTOR-ARCHIVOS-GRANDES.md` se midió el 03/11: el CSS tenía 4.294 líneas (se duplicó) y «ocho tests» lo leían (**hoy son 83**).
- **Qué hacer:** partir primero el CSS (mover sin cambiar nada y comparar el CSS compilado), con un helper que lea todos los parciales. Los componentes, solo cuando se vaya a tocarlos: sacar una pieza por vez.
- **Costo:** CSS mediano; componentes grande. **Se gana:** menos conflictos y menos contexto por cambio.

### 5. Muchos tests miran el texto del código, no lo que hace

- **153 archivos** (21.300 líneas) solo leen código fuente como texto, con 517 comparaciones de cadenas; otros 127 mezclan ambas cosas. Clasificación automática: aproximada.
- **83** leen `globals.css` y 63 leen componentes. Ejemplo: `tests/fluidez-tanda1.test.ts:11-20` exige líneas CSS exactas; reordenar una regla lo rompe sin que cambie la pantalla.
- **28 archivos** llevan el nombre de una pasada (`*-revision-08-12`, `auditoria-*`, `ux-*`).
- **Qué hacer:** no sumar más tests de texto para asuntos visuales (eso ya lo cubren `auditar-diseno.mjs` y la medición); al tocar una pantalla, borrar o reemplazar los suyos. Conservar los que cuidan reglas reales (colores solo en tokens, orden de migraciones, peso del repo, permisos).
- **Costo:** chico como regla; mediano la limpieza. **Se gana:** menos roturas falsas; poco tiempo de máquina.

### 6. Documentación que pesa y se contradice

- En el último mes, de 1.041 commits: `PENDIENTES.md` cambió en **389**, `DESIGN.md` en 239, `STATUS.md` en 194, `DECISIONS.md` en 100.
- Los cuatro suman **664 KB** (`DECISIONS.md` 274 KB y 177 secciones; `DESIGN.md` 205 KB). En total, 201 documentos `.md` en `docs/`.
- `PENDIENTES.md`: **337 casillas abiertas**. Una lista así ya no prioriza.
- `STATUS.md` es un diario, no un estado: la línea 71 dice que la gestión de personas está publicada con sus siete migraciones y las líneas 80-88 siguen diciendo «sin fusionar» y «sin aplicar» sobre las mismas tandas.
- **Qué hacer:** `STATUS.md` de una pantalla (qué está publicado y qué falta aplicar), el resto a su historial; en `PENDIENTES.md`, dejar unos 20 reales y pasar el resto a «algún día»; anotar estado una vez por tanda, no por PR.
- **Costo:** mediano (requiere decisiones del propietario). **Se gana:** menos conflictos y mucho menos texto que leer en cada sesión.

### 7. Sobreingeniería en la base y en las herramientas

- **Base:** 147 tablas; unas 714 funciones vivas (conteo por texto); la app llama 311. Muchas tablas son historial, eventos, colas o recibos. Para una sola iglesia es mucho.
  **Qué hacer:** no sumar historial, auditoría ni recibos a funciones nuevas salvo pedido explícito. No borrar lo existente.
- **Herramientas de carga y estrés** (`scripts/load/`, `scripts/stress/`, `scripts/check-team-function-*.mjs`): más de 2.000 líneas de octubre y noviembre, y además tienen tests propios (`tests/stress-harness.test.mjs`). Se citan sobre todo en documentos archivados.
  **Qué hacer:** borrarlas (quedan en git) junto con sus tests. **Costo:** chico.

### 8. Código muerto (poco, fácil de sacar)

- Solo los usan sus propios tests (unas 500 líneas): `src/components/ui/{badge,calendar,card,input,label}.tsx`, `components/admin/approve-role-fields.tsx`, `components/song-links.tsx`, `components/songs/song-key-picker.tsx`, `lib/account-labels.ts`. La dependencia `react-day-picker` solo la usa `ui/calendar.tsx`. knip no lo ve porque cuenta los tests como entrada.
- **9 funciones de la base** que la app no llama siguen ejecutables por cualquier usuario con sesión: `can_manage_church_calendar`, `cancel_invitation_offer`, `confirm_assignment`, `feedback_mention_options`, `get_draft_snapshot`, `list_task_suggestions`, `series_renumber_preview`, `set_person_birthday`, `set_person_note`. No vi un salto de permisos en las dos que abrí; es superficie de más.
- **71 de 907 clases** del CSS no aparecen en `src/` (por ejemplo `.reunion-row`, `.home-todo`, `.directory-summary`). Son candidatas: hay que revisarlas una por una.
- **Qué hacer:** borrar los módulos y sus tests (chico). Las funciones, con una migración que quite el permiso, con tu OK (chico). El CSS, al partirlo.

## Qué NO tocar

- **La lógica en PostgreSQL con RLS y funciones protegidas.** Es mucha, pero es lo que cuida los datos; mudarla sería reescribir la app.
- **Las migraciones ya aplicadas.** No compactarlas: producción las tiene registradas una por una.
- **La duplicación de `src/`** (0,8 %): no justifica abstracciones nuevas.
- **Guardado, versiones y modo en vivo**, salvo con pruebas autenticadas: es lo que se usa durante la reunión.
- **Las guardas de `tests/`** sobre tokens, orden de migraciones, peso del repo y textos de error.
- **Los dos canales en tiempo real**, hasta tener uso real que muestre un problema.

## Qué no pude comprobar

- Nada de producción: ni el esquema aplicado, ni el plan de Supabase, ni sus respaldos. `STATUS.md` dice que `20270218120200` y `20270218120300` están **sin aplicar**.
- No corrí la suite ni el build; los tiempos salen de los registros del vigía.
- No medí cuánto del tiempo de tests son las migraciones: la prueba de un solo archivo quedó en la cola detrás de otra sesión.
- Los conteos de funciones, clases CSS, tipos de test y código muerto son por análisis de texto; antes de borrar, confirmar cada caso.

## Orden sugerido

1. Respaldo (punto 1) y carpeta principal (punto 2).
2. Medir y arreglar el arranque de la base en tests (punto 3).
3. Podar `STATUS.md` y `PENDIENTES.md` (punto 6).
4. Borrar código y herramientas muertas (puntos 7 y 8).
5. Partir el CSS (punto 4) y, de a poco, los tests de texto (punto 5).
