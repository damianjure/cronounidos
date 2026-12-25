# Plan: partir los archivos gigantes

Plan de trabajo, no cambios hechos. Medido el 03/11/2026, después de aplicar Prettier.

## Diagnóstico

| Archivo | Líneas | Cómo está compuesto |
| --- | --- | --- |
| `src/components/editor/meeting-editor.tsx` | 1905 | Un solo componente, `MeetingEditor`: 1813 líneas, 16 hooks de React y 32 imports. |
| `src/components/live/live-console.tsx` | 1122 | Un solo componente, `LiveConsole`: 1066 líneas, 19 hooks y 21 imports, más cinco constantes de tiempo (`POLL_MS`, `POLL_WITH_REALTIME_MS`, `BROADCAST_JITTER_MS`, `REALTIME_JITTER_MS`). |
| `src/app/globals.css` | 4294 | Unas 60 secciones (comentarios de bloque) en una sola hoja. Ocho tests la leen como texto. |

Por qué importa: todo cambio del editor, del modo en vivo o de estilos cae en los mismos tres archivos, lo que vuelve las revisiones difíciles y los conflictos probables. El CSS ya rompió el build una vez al fusionar a mano (ver [el historial](STATUS-HISTORIAL.md)).

Dato que ordena el trabajo (03/11/2026): ningún test leía los dos componentes como texto. **Dejó de ser cierto:** el 24/12/2026 había más de una decena; los del editor pasan por `tests/helpers/editor-sources.ts`. Pero tampoco hay pruebas unitarias de su comportamiento: lo cubren los E2E.

## Reglas

1. Cada paso es un PR **sin cambios de comportamiento**: se mueve código, no se reescribe.
2. Red de seguridad **antes** de mover:
   - Tests unitarios (Vitest) para lo que se extrae como lógica o como hook, con temporizadores falsos donde haya tiempo.
   - E2E sin sesión: los de `tests/e2e-auth/demo/editor*.spec.ts` ejercitan el editor sobre `/demo/editor` con una sesión ficticia (`npm run test:e2e:auth:local`; desde A-08 `/demo/*` exige sesión). **Línea de base del 03/11/2026:** toda la suite sin sesión (114 tests, desktop y móvil) da 96 pasan, 18 omitidos y 0 fallan, en 2,1 minutos.
   - E2E autenticados (Docker y Supabase local, `npm run verify -- --e2e-auth`): **obligatorios** para tocar guardado, versiones o el modo en vivo.
3. `npm run verify` completo en cada PR ([CONTRIBUTING](../CONTRIBUTING.md)).

## 1. `globals.css` (primer paso, sin riesgo de comportamiento)

**Hecho el 24/12/2026.** `globals.css` solo importa 18 partes de `src/app/styles/`, todas por debajo de 600 líneas. Son tramos contiguos de la hoja anterior, en el mismo orden: el número del nombre es el lugar en la cascada, y por eso una pantalla puede tener reglas en más de una parte. El CSS compilado quedó idéntico, comparado por hash. Los tests leen la hoja entera con `tests/helpers/app-css.ts`, y `tests/css-valid.test.ts` avisa si una parte queda sin importar. Una regla nueva va en la parte de su pantalla; si tiene que ganarle a otra, en esa misma parte o en una posterior. Plan original:

- Partir la hoja en parciales dentro de `src/app/styles/`, importados con `@import` desde `globals.css` **en el mismo orden**, de modo que la cascada no cambia. Agrupar rangos contiguos por tema: base y tokens, botones y controles, formularios, editor, vivo y escenario, calendario y cobertura, administración y reportes, impresión.
- Los ocho tests que leen la hoja pasan a leer los parciales mediante `tests/helpers/css-rules.ts`.
- **Prueba de neutralidad:** el CSS compilado por `next build` antes y después tiene que ser idéntico, comparado por hash. Si no lo es, el paso no se fusiona.
- Meta: ningún parcial por encima de unas 600 líneas.

## 2. `LiveConsole`

**Hecho el 24/12/2026.** `live-console.tsx` pasó de 1786 a 438 líneas; lo demás quedó en hooks y componentes de `src/components/live/`, todos por debajo de 240. No se creó `useLiveSnapshot`: `useLiveSync` ya hacía ese trabajo. No bajó de 400 porque lo que queda es conectar las piezas. Antes y después: 57 de 60 capturas idénticas y las otras tres con hasta 7 píxeles distintos; los mismos E2E pasan y fallan; la latencia de quien mira fue de 429 y 439 ms (p95). Plan original:

Es lo más sensible: se usa durante la reunión. Antes y después, E2E del vivo y la medición de latencia (`playwright.latency.config.ts`).

1. Lógica de tiempo y sincronización (sondeo, Realtime, desfases) a un hook `useLiveSnapshot`, con tests de temporizadores falsos.
2. Envío de comandos a `useLiveCommands`.
3. Paneles (Ahora, Sigue, «Planificado vs. real», mensajes y vista escenario) a componentes que reciben props.

Meta: `LiveConsole` por debajo de unas 400 líneas.

## 3. `MeetingEditor`

**Hecho el 24/12/2026.** `meeting-editor.tsx` pasó de 1988 a 495 líneas; ninguna parte nueva supera las 289. La cola de guardado está en `use-editor-persistence.ts`. Antes y después: el recorrido de crear, editar, reordenar, guardar y publicar deja los mismos datos, y las 73 capturas salieron idénticas en al menos una corrida (las diferencias, de un píxel de alto, van y vienen). Los paneles de la hoja de detalle siguen en `detail-panel.tsx` (1235 líneas). Plan original:

1. Cola de guardado optimista y vuelta atrás (`persist`, movimientos en cola) a `useEditorPersistence`, con tests.
2. Reordenar por teclado y arrastre (`keyboardDrag`, sensores de dnd-kit) a `useBlockReorder`.
3. Encabezado y barra de acciones.
4. Paneles de la hoja de detalle (Datos, Personas, Canciones, Más); ya están separados en pestañas (`DETAIL_TABS`).

No tocar guardado ni versiones sin los E2E autenticados. Meta: por debajo de unas 500 líneas.

## 4. Inicio, Equipo, ficha de actividad y Nueva reunión

**Hecho el 25/12/2026.** Sin cambios de comportamiento: las lecturas a la base conservan su orden y el estado de cada pantalla sigue en el componente principal.

| Archivo | Antes | Ahora | Dónde quedó lo demás |
| --- | --- | --- | --- |
| `src/app/(interno)/inicio/page.tsx` | 1197 | 173 | `src/lib/home-load.ts`, `src/lib/home-view.ts` y `src/components/inicio/` |
| `src/app/(interno)/mi-area/page.tsx` | 1145 | 237 | `src/lib/area-page-load.ts` y `src/components/area/` |
| `src/components/editor/detail-panel.tsx` | 1235 | 273 | `detail-*.tsx` y `use-detail-responsibles.ts`, en la misma carpeta |
| `src/components/editor/new-meeting-form.tsx` | 1158 | 522 | `new-meeting-*.tsx`, `new-rehearsal-form.tsx`, `base-answers.tsx`, `creation-notices.tsx` y `use-meeting-day.ts`, en la misma carpeta |

Los tests que leen estos archivos como texto usan `tests/helpers/editor-sources.ts` o el archivo nuevo que corresponde.

## Criterio de salida

Ningún archivo de `src/` por encima de unas 600 líneas, `npm run verify` y los E2E en verde, y ningún cambio visible para quien usa la aplicación.
