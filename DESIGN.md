---
name: Crono Unidos
description: Sistema de diseño único de Crono Unidos: identidad Tinta y celeste, tokens por función, escalas y reglas de uso. Los valores servidos viven en src/app/tokens.css.
---

# Sistema de diseño: Crono Unidos

Este es el único documento de diseño, UI y UX visual del proyecto. Todo documento que hable de diseño enlaza aquí; las propuestas, auditorías y cierres anteriores se conservan como historial (ver «Documentos relacionados»).

## Cómo leer este documento

Este es el único documento de diseño del proyecto. Está ordenado de lo general a lo particular, como los sistemas de diseño de la industria (fundamentos → reglas → componentes → pantallas → proceso):

| Parte | Qué responde | Quién la usa |
| --- | --- | --- |
| 1 · Principios y fuentes de verdad | ¿De dónde salen los valores y cómo se llama cada cosa? | Todos |
| 2 · Fundamentos visuales | ¿Qué colores, tipografía, escalas, sombras y formas existen? | Diseño y código |
| 3 · Estructura y navegación | ¿Cómo se organiza la app y el menú de cada rol? | Diseño |
| 4 · Estándar de pantalla | ¿Qué cumple toda pantalla y cómo se mide? | Quien toca una pantalla |
| 5 · Componentes, estados y contratos | ¿Qué patrones y contratos de interacción hay? | Código |
| 6 a 10 · Áreas del producto | ¿Cómo es cada pantalla y qué se decidió para ella? | Quien trabaja esa área |
| 11 · Proceso, historial y referencias | ¿Cómo se revisa, qué se auditó y qué queda del historial? | Revisión |

**Cómo se lee.** Cada sección conserva su fecha y su origen (propietario, auditoría, etapa): son los registros de decisión que fundan la regla. Si dos reglas chocan, manda la de fecha más reciente y la más específica del área. Las secciones «UI en el celular, Fase 0 a 7» (Parte 11) son el registro de la primera pasada de noviembre y las reglas de las Partes 1 a 10 las reemplazan donde choquen.

**Cómo se cita.** «DESIGN.md › Estándar de pantalla», con el nombre de la sección tal cual. Los nombres de sección no se cambian al reordenar: los citan documentos, pruebas y comentarios del código.

**Cómo se agrega un cambio.** Un cambio de UI aprobado por el propietario se registra en la Parte de su área, con fecha, en el mismo cambio que lo construye. Los colores y tamaños nuevos van primero a `src/app/tokens.css`, nunca acá solos.

### Índice

- [Parte 1 · Principios y fuentes de verdad](#parte-1--principios-y-fuentes-de-verdad)
  - [Estado y fuentes de verdad](#estado-y-fuentes-de-verdad)
  - [Reglas de uso](#reglas-de-uso)
  - [Vocabulario vigente — 18/11/2026](#vocabulario-vigente--18112026)
- [Parte 2 · Fundamentos visuales](#parte-2--fundamentos-visuales)
  - [Tokens por función](#tokens-por-función)
  - [Paleta «Tinta y celeste» — aprobada el 25/11/2026](#paleta-tinta-y-celeste--aprobada-el-25112026)
  - [Dirección H aplicada — 12/11/2026](#dirección-h-aplicada--12112026)
  - [Typography](#typography)
  - [Escalas](#escalas)
  - [Elevation & Depth](#elevation--depth)
  - [Shapes](#shapes)
- [Parte 3 · Estructura y navegación](#parte-3--estructura-y-navegación)
  - [Layout](#layout)
  - [Menú por rol — 17/11/2026](#menú-por-rol--17112026)
  - [Menú por rol — etapa 2.1](#menú-por-rol--etapa-21)
  - [Escritorio — 07/12/2026](#escritorio--07122026)
- [Parte 4 · Estándar de pantalla](#parte-4--estándar-de-pantalla)
  - [Estándar de pantalla — 02/12/2026](#estándar-de-pantalla--02122026)
  - [Reglas medibles del Estándar (chequeo automático) — 02/12/2026](#reglas-medibles-del-estándar-chequeo-automático--02122026)
  - [Alcance y excepciones del Estándar — 03/12/2026](#alcance-y-excepciones-del-estándar--03122026)
  - [Auditoría de diseño: ajustes del 08/12/2026](#auditoría-de-diseño-ajustes-del-08122026)
  - [Patrones de pantalla — 16/11/2026](#patrones-de-pantalla--16112026)
  - [Listas plegadas: catálogo y contenido de un equipo — 07/12/2026](#listas-plegadas-catálogo-y-contenido-de-un-equipo--07122026)
  - [Elegir personas y equipos — 02/12/2026](#elegir-personas-y-equipos--02122026)
  - [Mejoras visuales, etapa E1 — 07/12/2026](#mejoras-visuales-etapa-e1--07122026)
  - [Mejoras visuales, etapa E2 — 07/12/2026](#mejoras-visuales-etapa-e2--07122026)
- [Parte 5 · Componentes, estados y contratos de interacción](#parte-5--componentes-estados-y-contratos-de-interacción)
  - [Do's and Don'ts](#dos-and-donts)
  - [Contratos de interacción vigentes](#contratos-de-interacción-vigentes)
  - [Pantalla sin conexión — 04/11/2026](#pantalla-sin-conexión--04112026)
  - [Componentes y bibliotecas preparados](#componentes-y-bibliotecas-preparados)
- [Parte 6 · Inicio, Avisos y Mi servicio](#parte-6--inicio-avisos-y-mi-servicio)
  - [Inicio y Avisos: seis arreglos — 04/12/2026](#inicio-y-avisos-seis-arreglos--04122026)
  - [Avisos que necesitan tu decisión — 09/12/2026](#avisos-que-necesitan-tu-decisión--09122026)
  - [Inicio — etapa 5.1 (25/11/2026)](#inicio--etapa-51-25112026)
  - [Mejoras visuales, etapa E3 (Inicio) — 07/12/2026](#mejoras-visuales-etapa-e3-inicio--07122026)
  - [Mejoras visuales, etapa E6 (Avisos) — 07/12/2026](#mejoras-visuales-etapa-e6-avisos--07122026)
  - [Mi servicio — etapa 5.2 (25/11/2026)](#mi-servicio--etapa-52-25112026)
  - [Disponibilidad: función pedida y «Días que puedo» — 24/11/2026](#disponibilidad-función-pedida-y-días-que-puedo--24112026)
- [Parte 7 · Cronograma, Calendario y la reunión](#parte-7--cronograma-calendario-y-la-reunión)
  - [Cronograma y Calendario — 04/12/2026](#cronograma-y-calendario--04122026)
  - [Ajustes de reuniones (`/cronograma/catalogos`) — 03/12/2026](#ajustes-de-reuniones-cronogramacatalogos--03122026)
  - [Crono: encabezado, contadores y filtros — etapa 4.2 (26/11/2026)](#crono-encabezado-contadores-y-filtros--etapa-42-26112026)
  - [Disposición tomada de Tecnoiglesia — 25/11/2026](#disposición-tomada-de-tecnoiglesia--25112026)
  - [La reunión y Puestos — 04/12/2026](#la-reunión-y-puestos--04122026)
  - [Preparar · Personas en una pantalla — etapa 3.1 (25/11/2026)](#preparar--personas-en-una-pantalla--etapa-31-25112026)
  - [Preparar: íconos, «Te toca» y caras — etapas 3.3 y 3.2 (26/11/2026)](#preparar-íconos-te-toca-y-caras--etapas-33-y-32-26112026)
  - [Cierre — etapa 3.4 (26/11/2026), rehecho el 07/12/2026](#cierre--etapa-34-26112026-rehecho-el-07122026)
  - [Mejoras visuales, etapa E4 (La reunión) — 07/12/2026](#mejoras-visuales-etapa-e4-la-reunión--07122026)
  - [Mejoras visuales, etapa E5 (Personas y cobertura) — 07/12/2026](#mejoras-visuales-etapa-e5-personas-y-cobertura--07122026)
  - [Mejoras visuales, etapa E9 (Cierre) — 08/12/2026](#mejoras-visuales-etapa-e9-cierre--08122026)
  - [Pantallas de la reunión: revisión del 08/12/2026](#pantallas-de-la-reunión-revisión-del-08122026)
  - [Compartir una reunión — 09/12/2026](#compartir-una-reunión--09122026)
- [Parte 8 · En vivo](#parte-8--en-vivo)
  - [En vivo siempre oscuro — 08/12/2026](#en-vivo-siempre-oscuro--08122026)
  - [Inicio del vivo en otro día — 03/12/2026](#inicio-del-vivo-en-otro-día--03122026)
  - [Mejoras visuales, etapa E7 (Vivo) — 07/12/2026](#mejoras-visuales-etapa-e7-vivo--07122026)
  - [Vivo, revisión 09/12/2026 y 10/12/2026](#vivo-revisión-09122026-y-10122026)
- [Parte 9 · Música y Recursos](#parte-9--música-y-recursos)
  - [Canciones: letra e íconos — 16/11/2026](#canciones-letra-e-íconos--16112026)
  - [Recursos › Canciones: filtros (aprobado 06/12/2026)](#recursos--canciones-filtros-aprobado-06122026)
  - [Ficha de canción, tramo 2: acordes y tono — etapa 7.4 (27/11/2026)](#ficha-de-canción-tramo-2-acordes-y-tono--etapa-74-27112026)
  - [Alabanza: la tarjeta en el programa y la carga en Música — 27/11/2026 (rama `codex/alabanza`)](#alabanza-la-tarjeta-en-el-programa-y-la-carga-en-música--27112026-rama-codexalabanza)
  - [Setlist, tarjeta de canción, Materiales y «Agregar a…» — 09/12 y 10/12/2026](#setlist-tarjeta-de-canción-materiales-y-agregar-a--0912-y-10122026)
- [Parte 10 · Personas, equipos y agenda pública](#parte-10--personas-equipos-y-agenda-pública)
  - [Ficha de persona: «Equipos» — 03/12/2026](#ficha-de-persona-equipos--03122026)
  - [Equipo (`/mi-area/equipo`) — 03/12/2026](#equipo-mi-areaequipo--03122026)
  - [Mi área (`/mi-area`) — revisada entera el 02/12/2026](#mi-área-mi-area--revisada-entera-el-02122026)
  - [Descripción del rol al elegirlo — etapa 6.2 (25/11/2026)](#descripción-del-rol-al-elegirlo--etapa-62-25112026)
  - [Mejoras visuales, etapa E8 (Agenda pública) — 07/12/2026](#mejoras-visuales-etapa-e8-agenda-pública--07122026)
- [Parte 11 · Proceso, historial y referencias](#parte-11--proceso-historial-y-referencias)
  - [Revisión de flujo — antes de tocar una pantalla (aprobada el 03/12/2026)](#revisión-de-flujo--antes-de-tocar-una-pantalla-aprobada-el-03122026)
  - [Auditoría de CSS y componentes — 20/11/2026](#auditoría-de-css-y-componentes--20112026)
  - [Referencias visuales](#referencias-visuales)
  - [Dudas abiertas del documento — 10/12/2026](#dudas-abiertas-del-documento--10122026)
  - [Documentos relacionados](#documentos-relacionados)
  - [UI en el celular, Fase 0 y 1 — 24/11/2026](#ui-en-el-celular-fase-0-y-1--24112026)
  - [UI en el celular, Fase 2 — 24/11/2026](#ui-en-el-celular-fase-2--24112026)
  - [UI en el celular, Fase 3 — 24/11/2026](#ui-en-el-celular-fase-3--24112026)
  - [UI en el celular, Fase 4 — 24/11/2026](#ui-en-el-celular-fase-4--24112026)
  - [UI en el celular, Fase 5a — 24/11/2026](#ui-en-el-celular-fase-5a--24112026)
  - [UI en el celular, Fase 5b — 24/11/2026](#ui-en-el-celular-fase-5b--24112026)
  - [UI en el celular, Fase 5c — 24/11/2026](#ui-en-el-celular-fase-5c--24112026)
  - [UI en el celular, Fase 6 — 24/11/2026](#ui-en-el-celular-fase-6--24112026)
  - [UI en el celular, Fase 7 — 24/11/2026](#ui-en-el-celular-fase-7--24112026)

## Parte 1 · Principios y fuentes de verdad

Qué es este documento, de dónde salen los valores y con qué palabras se nombra todo.

### Estado y fuentes de verdad

**Identidad vigente (decisión del propietario, 25/11/2026): Tinta y celeste.** Reemplaza Everforest / carbón. Claro: superficies neutras y acento azul. Oscuro: superficies tinta y acento celeste. El lateral sigue compartiendo el fondo de la página; `--doc-blue` sigue siendo exclusivo del papel. Fuente: [DECISIONS.md](docs/DECISIONS.md#paleta-tinta-y-celeste--25112026).

**Estado de implementación:** `src/app/tokens.css` sirve la paleta Tinta y celeste y los tokens violetas del vivo. Las reglas de jerarquía, espacio y texto vigentes están en «Estándar de pantalla»; las pantallas que ya las siguen se listan allí. Las demás conservan el estilo anterior hasta migrarlas.

| Qué | Dónde |
|---|---|
| Valores: colores, sombras, escalas, movimiento; claro (`:root`) y oscuro (`.dark`) | `src/app/tokens.css` |
| Valores que necesita JavaScript (barra del navegador, manifiesto PWA, exportar imagen) | `src/lib/design-tokens.ts`, espejo de `tokens.css` |
| Catálogo vivo de tokens y componentes base | `/demo/sistema` |
| Guardia automática: falla ante un color literal fuera de `tokens.css`/`design-tokens.ts`, un token inexistente o un espejo desalineado | `tests/design-tokens.test.ts` |
| Referencias visuales y PDFs fuente | Retiradas del árbol el 03/11/2026; recuperables con `git show 72af62e:docs/design/crono-azul-pdf/README.md` ([DECISIONS](docs/DECISIONS.md#limpieza-del-árbol--03112026)) |


### Reglas de uso

- Componentes y pantallas solo referencian tokens (`var(--accent)`, `var(--shadow-soft)`…). Nunca escriben un color literal.
- Para cambiar el diseño (por ejemplo, la paleta) se editan los valores en `tokens.css`; el resto de la app se actualiza solo.
- Si un componente necesita un color nuevo, se agrega primero como token con nombre por función, no por apariencia.
- Conservar temas claro, oscuro y sistema, foco visible, movimiento reducido, targets de al menos 44 px y espaciado de 4/8 px.
- Sin fuentes nuevas ni conversión global de clases por esta vía. Las acciones frecuentes no llevan animación ni demora artificial.


### Vocabulario vigente — 18/11/2026

Decidido por el propietario el 16/11/2026; aplicado a los textos visibles el 18/11/2026 (paso 13). Solo cambia lo que ve la persona: rutas, columnas e identificadores (`mi-area`, `area-prep`) no se renombran.

- **«Equipo», nunca «área»:** «Mi equipo», «Equipos listos 1 de 2», «Quitar del equipo», «Responsable del equipo». Lo vigila `tests/vocabulario.test.ts`.
- **«Admin» es el rol** («Hablá con Admin», «Admin revisa tu cuenta»); «Administración» queda solo como título de la sección. No se escribe «administrador».
- **«Planificación» no es un rol ni una sección; «Producción» no es un rol.**
- **«Reunión» para el evento; «Cronograma» es la pantalla** («Buscala en Cronograma»). «Encuentro» no se usa.
- **«Setlist», no «Repertorio» (decidido 09/12/2026):** la pantalla de canciones de una reunión se llama «Setlist»; la ruta `/repertorio/…` y los identificadores no se renombran.
- **Errores:** en impersonal y con una sola fórmula, «No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.» Sin «Supabase», «Auth», «membresía», «migraciones», «instancias» ni nombres de variables; si algo es del servicio, «Avisá a Admin».

- **Un estado, un nombre** (02/12/2026). Estado de una asignación, en tercera persona: **Confirmado · Pendiente · No puede · Aún no sabe**. En primera persona, en la tarjeta de quien responde: «No puedo» («Aún no lo sé» solo para respuestas anteriores al 04/12/2026). No se usan «Confirmó», «Confirmada», «Por confirmar», «Pendiente de confirmar», «Asignado sin responder» ni «No disponible» para una asignación. Lo vigila `tests/vocabulario-estados.test.ts`. «No disponible» y «Sin responder» quedan para la disponibilidad por fecha, que es otro concepto.

**Nombres vigentes desde la etapa 2.2** ([decisión del 25/11/2026](docs/DECISIONS.md#nombres-campana-y-rol-25112026)), sin cambios de permisos:

| Qué se nombra | Texto visible |
| --- | --- |
| El equipo que arma la reunión | Coordinación («queda registrado para Coordinación») |
| Responsable de ese equipo | Coordinador de reunión |
| Integrante de ese equipo | Integrante de Coordinación |
| Pestaña de la reunión con los bloques en orden | Programa (no cambia) |
| Campana y bandeja `/avisos` | Notificaciones |
| Pantalla `/respuestas` | Avisos (no cambia) |
| Barra de abajo (nombres cortos, decisión del 20/11/2026) | Inicio · Avisos · Mi servicio · Equipo · Crono · Pedidos · Más |
| Biblioteca musical y de material | Recursos (pestañas Canciones · Materiales · Contenidos reutilizables) |
| Equipos de formación y estado de preparación | Formaciones · Equipo listo |


## Parte 2 · Fundamentos visuales

Color, tipografía, escalas, profundidad y forma. Todo se define una vez en `src/app/tokens.css`.

### Tokens por función

Los nombres de los tokens se conservan para que sigan resolviendo los consumidores existentes.

| Función | Token | Claro | Oscuro |
|---|---|---|---|
| Fondo | `--bg` | `#f4f5f7` | `#0b1017` |
| Superficie | `--panel` | `#ffffff` | `#18202b` |
| Texto principal | `--text` | `#1c2430` | `#e6ebf2` |
| Texto secundario | `--muted` | `#4a5565` | `#a3adbb` |
| Borde decorativo | `--line` | `#dee0e4` | `#2d3642` |
| Borde de control | `--control` | `#7b8494` | `#6b7687` |
| Acento | `--accent` | `#1d4ed8` | `#6cb6ff` |
| Botón primario (texto/fondo) | `--primary-text` / `--primary-bg` | `#ffffff` / `#1d4ed8` | `#0b1220` / `#6cb6ff` |
| Selección suave | `--wash` | `#f1f4fd` | `#1d2938` |
| Lateral | `--sidebar` | Alias de `--bg` | Alias de `--bg` |
| Confirmado (texto/fondo del chip) | `--status-green` / `--coverage-green-bg` | `#1f7a3a` / `#f2f7f3` | `#7ddc9a` / `#1e2b32` |
| Advertencia (texto/fondo del chip) | `--status-yellow` / `--coverage-yellow-bg` | `#7a4a00` / `#fdebc9` | `#f6c665` / `#4a3a14` |
| Error (texto/fondo del chip) | `--status-red` / `--coverage-red-bg` | `#b42318` / `#f9eded` | `#ff9b94` / `#2a2a33` |
| Sin datos | `--status-gray` | `#4a5565` | `#a3adbb` |
| «Ahora» (fondo/texto/secundario) | `--live-now-bg` / `--live-now-fg` / `--live-now-muted` | `#6d28d9` / `#ffffff` / `#ede5fa` | `#c4a5ff` / `#0b1220` / `#21243b` |
| «Sigue» (fondo/borde/relleno de etiqueta) | `--live-next-bg` / `--live-next-line` / `--live-next-tag` | `#ede5fa` / `#6d28d9` / `#6d28d9` | `#373851` / `#c4a5ff` / `#c4a5ff` |
| «Sigue» (cuerpo y texto de etiqueta) | `--text` / `--live-tag-text` | `#1c2430` / `#ffffff` | `#e6ebf2` / `#0b1220` |
| Tarjeta de énfasis (fondo/texto/borde) | `--emphasis-bg` / `--emphasis-fg` / `--emphasis-edge` | `#243b6b` / `#fdf8ea` / igual al fondo | `#1e3157` / `#fdf8ea` / `#4a6299` |
| Tono de persona N (0–5, fondo/texto) | `--avatar-N-bg` / `--avatar-N-fg` | tintes suaves con texto del mismo tono | tintes oscuros con texto claro del mismo tono |
| Tono de equipo N (0–5, texto/tinte) | `--team-N` / `--team-N-bg` | cian, rosa, azul petróleo, azul, violeta, ciruela | los mismos, aclarados |

- **Derivación del vivo:** mezclas sRGB redondeadas a 8 bits. El secundario de «Ahora» usa 88 % del texto sobre su fondo. «Sigue» usa 12 % (claro) o 18 % (oscuro) del violeta sobre `--panel`. La entrada «En vivo» usa `--live-nav`, alias del mismo violeta.
- **Estados y lateral:** `--danger` y `--sync-offline` son alias de `--status-red`; `--sync-online`, de `--status-green`. Las rayas `--coverage-stripe-*` y los primeros planos de los chips reutilizan los `--status-*` correspondientes. El lateral no tiene una barra de otro color y conserva la separación con `--line`.
- **Contraste:** `tests/design-tokens.test.ts` verifica los pares claros y oscuros (texto ≥ 4,5:1, bordes de control e indicadores ≥ 3:1). Las pruebas calculan contraste de tokens; no reemplazan el recorrido con foco y contenido real en ambos temas.

**Regla de estado:** el acento de marca no sustituye verde, amarillo, rojo ni gris semánticos. Listo/confirmado, pendiente/advertencia, error/crítico y sin datos llevan texto además de color. La cobertura se calcula por puestos requeridos y críticos, no por personas únicas ni por tareas completadas.


### Paleta «Tinta y celeste» — aprobada el 25/11/2026

Los valores y las derivaciones están en «Tokens por función». Hecho en la etapa E7 (07/12/2026): «Ahora» usa `--live-now-*` en `src/app/globals.css` y `--emphasis-*` de Inicio no cambió. El contraste de los tokens lo vigila `tests/design-tokens.test.ts`.


### Dirección H aplicada — 12/11/2026

Editorial, crema y azul marino (claro) / gris azulado claro (oscuro), una sola tarjeta de énfasis por pantalla: oscura en el tema claro, clara en el oscuro (decidido 02/12/2026). Tokens `--emphasis-bg/fg/muted/btn-bg/btn-fg` en `src/app/tokens.css` (claro `#243b6b`/`#fdf8ea`/`#cfd8ec`/`#fdf8ea`/`#243b6b`; oscuro `#b4c2d6`/`#0f141b`/`#2b3646`/`#243b6b`/`#fdf8ea`: texto 10,2:1, secundario 6,8:1, botón 10,4:1; se eligió un tono medio para no encandilar). Contraste AA medido y fijado en `tests/contrast-tokens.test.ts`. «Ahora» ya usa `--live-now-*` (etapa E7, 07/12/2026); los tokens de énfasis de Inicio se conservan. **Los valores oscuros de énfasis de este párrafo (`#b4c2d6`…) los reemplazó la etapa E1 (marino `#1e3157`, ver «Mejoras visuales, etapa E1»); manda la tabla «Tokens por función».** Láminas de referencia: `design/wireframes/v2/`. Aplicada a las láminas 1–8 salvo 3B, 7B y «Pausar» (sin dato o backend); ver `docs/STATUS.md`.


### Typography

Dirección elegida: una sans legible, con títulos de trabajo claros, nombres/personas en segundo nivel, estados inequívocos y detalle secundario sin competir. Usar números tabulares para horas, duraciones, porcentajes y cronómetros.

La app carga Nunito Sans (`src/app/layout.tsx`, variable `--font-sans`) con respaldo Avenir Next / Segoe UI / sans-serif. No se incorpora una fuente nueva por suposición. Las imágenes aprobadas no demuestran su tipografía; tamaño exacto, pesos y escala se validan con texto real, nombres largos y móvil, no midiendo capturas generadas.

El propietario pidió aumentar **solo la fuente de «Abrir reunión»**, sin agrandar el botón ni su tarjeta. Es una decisión local de énfasis, no autorización para aumentar todos los controles.


### Escalas

Definidas en `tokens.css` (30/10/2026). En `globals.css` ya se usan donde el valor coincidía exactamente (sin cambio visual: 248 espaciados, 35 tamaños de fuente, 38 pesos y 43 radios).

| Escala | Pasos | Tokens |
|---|---|---|
| Tipografía | 14, 16, 20, 28 px; 36 px para el `h1` desde 768 px; el título de la reunión, 30 px en todos los anchos (`--text-title`, decisión del 07/12/2026) | `--text-xs/sm/md/lg/xl/2xl` (`xs` = `sm` = 14 px desde el 30/10/2026) |
| Interlínea | 1,15 · 1,3 · 1,4 · 1,55 (títulos · ítems · interfaz · lectura) | `--leading-tight/snug/ui/body` |
| Pesos | 400, 600, 700 | `--weight-regular/strong/bold` |
| Espaciado | 4, 8, 12, 16, 24, 32, 48 px (dentro del componente 8–16, entre componentes 24, entre secciones 32 móvil / 48 escritorio) | `--space-1…7` |
| Radios | 8, 12 px y píldora; modales, hojas y toast comparten `--radius-dialog` | `--radius-sm`, `--radius`, `--radius-pill`, `--radius-dialog` |

**Valores sueltos, ya resueltos uno por uno mirando la pantalla:**

- Espaciado: ya ajustado a la escala. Los valores con un único paso cercano pasaron a él (18→16, 17→16, 22→24, 34→32, 9→8, 7→8, 5→4, 3→4) y los que caían entre dos pasos se redondearon al mayor (20→24, 10→12, 6→8, 14→16). Quedan literales solo dentro de `calc()`/`clamp()`, hairlines de 1–2 px y medidas de componente (`28px`, `40px`, `115px`…).
- Pesos, radios y tamaños de fuente: ya ajustados (30/10/2026). Pesos 650→600 y 800→700; radios 10px y 14px→`--radius`, 6px y 5px→`--radius-sm`; tamaños de 0.9rem a 2rem al paso más cercano de la escala (empates hacia arriba).
- Quedan fuera de la escala, a propósito: `border-radius` de 4px y 16px, `50%`, los `clamp()` y los tamaños en `pt` de impresión.

Los `clamp()` de pantallas grandes (reloj del vivo, portada) quedan fuera de la escala. `share-program.css` (papel e impresión) no se tokeniza.


### Elevation & Depth

Fondos neutros, paneles claros y separación sobria. La profundidad no debe competir con tareas, horarios o controles. No se aprobaron gradientes decorativos, texturas ni sombras concretas: algunos son efectos incidentales de las imágenes. Las sombras vigentes son los tokens `--shadow-*`; hay un solo velo, `--scrim`, para todo modal, hoja y selector. El toast se posiciona con `--toast-top` (debajo de la barra superior). Todo esto se cambia únicamente en `src/app/tokens.css`.


### Shapes

Controles y tarjetas de forma consistente y familiar; selección ligera, con superficie clara y énfasis del acento de marca. No copiar redondeados o alturas píxel a píxel de una imagen generada. Radios vigentes: los de la sección Escalas (`--radius-sm` 8 px, `--radius` 12 px, `--radius-pill` y `--radius-dialog`).

Estado de una fila o tarjeta: un punto de `--dot-size` (10 px) con el color del estado, siempre acompañado de texto o ícono; el anillo vacío marca borrador. No se usan bordes laterales de color de más de 1 px. Las pestañas se marcan con subrayado en el acento (`.meeting-tabs`, `.admin-tabs`, `.directory-tabs`, etc.). La tarjeta de énfasis (`--emphasis-*`) es única por pantalla y lleva la acción principal; los esqueletos de carga usan `--skeleton` y `--skeleton-shine`.

Uso de avisos y capas: el toast confirma una acción ya hecha y no pide respuesta (8 s, arriba al centro, con botón de cerrar; ver `providers.tsx`). El diálogo de confirmación es para acciones que no se pueden deshacer y para responder un turno (04/12/2026). Toda confirmación sale **centrada en la pantalla**, también en celular; desde abajo salen solo las hojas (tarjetas) (04/12/2026). La hoja es para consultar o editar con contexto. No se crea un cuarto patrón sin cambiar este documento. Toda confirmación usa el mismo diálogo (`useConfirm`, `.confirm-dialog`), incluida la de eliminar una actividad; el `<dialog>` propio de ese caso ya no existe. Excepción: el atrás del sistema en una hoja con cambios (`meeting-editor.tsx`, `person-create-panel.tsx`) conserva el confirm del navegador porque el gesto exige una respuesta sincrónica; el aviso de salida por enlace del editor ya usa este diálogo. Verbos: «Eliminar» cuando se pierde el dato, «Quitar» cuando solo se saca de un lugar (equipo, área, borrador), «Cancelar reunión» solo para ese caso; «Borrar» no se usa. Cuando una carga se cuelga (20 s) el aviso lleva título en negrita, una línea de detalle y «Volver a intentar» a ancho completo. Todo «nada por acá» usa `EmptyState` (centrado: ícono en círculo suave, título 20/800, pista de 14 px y, si corresponde, una acción; desde el 07/12/2026), nunca un párrafo gris suelto; «Todavía no hay…» es el primer uso y «No hay…» una búsqueda o un período sin resultados; sin permiso para crear, la pista nombra a quien sí puede. El banner de sin conexión dice de cuándo es la copia que se ve («de hoy 18:40»). Un error no sale como toast: va como aviso fijo (`role="alert"`) junto al trabajo, no se va solo y conserva lo escrito; el toast queda para confirmar lo ya hecho. El botón que sale sin cambiar nada se llama «Cancelar», salvo que nombre la alternativa real («Seguir editando»).

Mantener controles táctiles, foco visible, navegación de teclado y alternativas accesibles a drag. Estados de carga, error, vacío, desconexión y guardado deben diseñarse y probarse: no quedan validados por dibujar el estado normal.


## Parte 3 · Estructura y navegación

Cómo se organiza la app: el menú por rol, el layout y las jerarquías por superficie.

### Layout

#### Navegación

- Mantener menús y pantallas distintos por rol; no volver al menú uniforme ni al selector global de contexto rechazados.
- En móvil, mantener la navegación del rol y «Más» para las opciones secundarias.
- En escritorio, mostrar directamente en el lateral las opciones autorizadas y quitar «Más» cuando hay espacio. Agrupar configuración sin simular nuevos permisos.
- Ver una reunión, pertenecer a un área y tener una tarea asignada no son equivalentes: la disposición nunca amplía la autorización.

#### Mi cuenta — 16/11/2026

Una sola pantalla (`/cuenta`) con cinco bloques en este orden: Mis datos, Equipos y función, Entrar a la aplicación, Avisos y recordatorios, Este dispositivo; «Cerrar sesión» al final. Reemplaza a Configuración, «Cambiar contraseña» y «Tus datos» (las rutas viejas redirigen; el primer ingreso «Completá tus datos» no cambia). La contraseña vive plegada («Agregar» o «Cambiar»). «Probar vista móvil» sigue solo en computadora, dentro de «Este dispositivo». No hay zona horaria, subtítulo decorativo ni explicaciones de lo que el título ya dice; «Estado del sistema» queda solo en Administración → Diagnóstico.

#### Personas y equipos — 17/11/2026

Una sola pantalla (`/personas`) con cuatro pestañas: Personas, Equipos, Por aprobar (con el número de pendientes) e Invitaciones. «Por aprobar» y «Invitaciones» solo las ve Admin; quien no puede usar una pestaña no la ve (nunca una vacía), y con una sola no hay barra. «Por aprobar» lista cada solicitud con «Revisar» (abre su ficha) y «Rechazar» (con confirmación). «Invitaciones» conserva los estados «Invitación enviada», «Esperando que active su cuenta» y «Acceso aprobado» y el «Invitar a alguien», con una sola frase: «Quien recibe una invitación entra directo; sin invitación, la cuenta queda por aprobar.» Una ficha por persona (`/personas/<id>`) con tres bloques: Contacto, Equipos y rol («El rol no da permisos.») y Acceso (solo Admin); «Permisos finos» y «Eliminar cuenta» van plegados en «Avanzado». Administración queda con Reportes, Historial y Diagnóstico. Se sacan los textos que repiten el título o explican lo obvio. Las rutas viejas (`/administracion`, `/administracion/personas` y su ficha) redirigen a la pestaña o ficha correspondiente.

#### Jerarquías aprobadas por superficie

| Superficie | Qué manda | Qué acompaña |
|---|---|---|
| Tareas del área | Títulos de tareas; necesarias y opcionales separadas | Resumen de pendientes intermedio, responsables y estados |
| Detalle de tarea | Título e instrucción de trabajo | Personas asignadas y acción de cierre de quien corresponda |
| Inicio de Producción | Próxima reunión y acceso a ella | Cobertura por puestos, preparación de áreas y pendientes en secciones distintas |
| Vivo móvil | Ahora arriba; Sigue grande debajo con nota visible | Reloj/desfase y controles; detalles secundarios plegados |
| Programa dentro del seguimiento en vivo | Bloque actual y próximos | Cerrados contraídos y reabribles; no cerrar por hora; no trasladar esta consola a la consulta del calendario |
| Cobertura (17/11/2026) | Resumen del mes como porcentaje, luego «Para atender» | Pestañas Calendario, Puestos y Personas en una pantalla (cada una sigue en su ruta); el mes se escribe una vez entre las flechas; leyenda de colores y aclaración de opcionales/críticos plegadas en «Cómo se calcula». Las pestañas que el rol no ve no se dibujan; quien solo ve el calendario no tiene pestañas. Umbrales sin cambios |
| Configuración PDF | Tipo de documento y campos elegibles | Encabezado, Bloques y Pie plegables, un grupo abierto a la vez |
| Entre equipos (16/11/2026) | Una pantalla con pestañas Notas y Pedidos, cada una con su número de pendientes (Notas: no leídas; Pedidos: pendientes que le tocan responder) | Notas: Bandeja y Archivadas; Pedidos: Pendientes y Respondidos. Sin subtítulos: la privacidad de las menciones va junto a «Mencionar a (opcional)» y «La primera respuesta lo cierra.» bajo «Enviar pedido». Vacío: «Nada por ahora». Quien ve una sola pestaña no ve la barra de pestañas. Detalle de nota: «← Entre equipos» |
| Respuestas (17/11/2026) | Una pantalla `/respuestas` con pestañas Confirmar, Disponibilidad y Feedback, cada una con su número de pendientes; al abrir entra en la primera que tenga algo y, si no hay nada, «Estás al día» con «Nada para responder.» | Confirmar: una tarjeta por reunión; cada fila dice «Equipo · Puesto» en negrita (una actividad concreta va debajo en gris) y, si hay, la nota del encargado en un recuadro `.tarjeta-note` con «Nota del encargado»; botones «Confirmar», «Aún no lo sé» (tercer botón, mismo estilo de contorno; desde el 17/11/2026) y «No puedo», y, una sola vez bajo los botones, «Si no podés, tu puesto queda libre y Producción busca a otra persona.»; lo respondido va abajo en «Ya respondidas». Disponibilidad: «Disponible» / «No disponible» en las fechas por responder y lo enviado abajo en «Ya enviadas», solo lectura. Feedback: formulario abierto arriba, luego «Enviadas» y «Te mencionaron». Sin «Participantes» ni «Gestionar puestos». Rutas viejas redirigen; el motivo de «No puedo» es opcional desde el 17/11/2026: «Motivo (opcional)», botón «Confirmar que no puedo» y «Volver»; se puede enviar vacío (máximo 300 caracteres, sin mínimo) y quienes lideran leen «Motivo: Sin motivo» en el aviso, la tarjeta y el historial. «Aún no lo sé» (17/11/2026): la tarjeta muestra la pastilla «? Aún no lo sé» (tono pendiente), el botón queda marcado como estado actual y bajo los botones dice «Te vamos a recordar 7 y 2 días antes de la reunión.»; sigue entre las pendientes y cuenta en el número de la pestaña; quien gestiona lo lee «Aún no sabe» en Confirmaciones, donde cada fila con permiso de asignar suma «Dejar una nota» / «Cambiar la nota» (`.tarjeta-note-form`); desde el 18/11/2026 también lo lee así en Puestos y en el editor del equipo, donde cada puesto y cada responsable suman el mismo «Dejar una nota» / «Cambiar la nota» y la nota vigente en gris («Nota: …»), y el formulario de «Asignar» / «Reemplazar» trae «Nota para la persona (opcional)»; Producción recibe un aviso «<Persona> sigue sin saber si puede» a 2 días (sin estilos nuevos) |

Móvil: lista y detalle en pantallas sucesivas, contenido desplazable sin solapar acciones ni navegación. Escritorio: lista a la izquierda y detalle a la derecha para la adaptación aprobada; no imponer esa distribución a todas las superficies. El ejemplo de escritorio es un Integrante en Sonido, no un panel administrador.

**Nota (10/12/2026):** en la fila «Respuestas (17/11/2026)» el motivo opcional de «No puedo» y el botón «Aún no lo sé» los reemplazó el 04/12/2026: ver «Inicio y Avisos: seis arreglos» › «Responder un turno».

Anchuras, puntos de ruptura y columnas exactas se verifican en código y ventanas reales. La grilla de 4 px y los controles de al menos 44 px son antecedentes de ingeniería a conservar.


### Menú por rol — 17/11/2026

**Registro histórico: la barra de abajo y varios nombres de este párrafo los reemplazó «Menú por rol — etapa 2.1» (25/11/2026).**

Aprobado por el propietario con `docs/informes/wireframe-menu.html`. Barra de abajo: Inicio y «Respuestas» para todos los roles, luego uno o dos ítems de trabajo; «En vivo» ocupa el lugar del último. El lateral de escritorio y «Más» comparten cinco grupos (Reuniones, Entre equipos, Biblioteca, Personas, Cuenta) y solo muestran lo que el rol puede usar; los grupos vacíos no se dibujan. «Cobertura» reemplaza a «Calendario» para quien ve cobertura (Admin, Programa Responsable **e Integrante** y Responsable de equipo) y **abre en la pestaña Calendario**, como pide el wireframe (el ítem apunta a `/calendario` y queda marcado también en Puestos y Personas); el chip del resumen del mes habla solo de los críticos: rojo «Falta 1 crítico», verde «Críticos confirmados»; «Música por reunión» (antes «Repertorio y material») va con Reuniones; «Mi cuenta» y «Avisos» cierran «Más». «Agenda pública» ya no está en el menú. Sin colores ni tokens nuevos: se reutilizan los íconos de `nav-icons.ts` y las clases de «Más». Pendiente: el número de pendientes sobre «Respuestas». Actualización 20/11/2026 (propietario): la barra usa nombres cortos solo ahí (Crono, Fechas, Equipo), «Respuestas» pasó a «Avisos» y los avisos de antes a «Notificaciones»; «Más» lleva tres puntos verticales, como todos los menús de acciones; y «En vivo» usa `--live-nav` para ícono y texto, también cuando es la página actual. Ese token pasó de rojo a violeta en Tinta y celeste.


### Menú por rol — etapa 2.1

Reemplaza la barra del 17/11 según las decisiones del 25/11 ([DECISIONS](docs/DECISIONS.md#menú-desde-una-tabla-por-rol-25112026)). En móvil: Inicio · Avisos · acceso de trabajo · Más. El tercero es «Mi servicio» para Integrantes (también de Coordinación), «Equipo» para Responsables, «Crono» para Coordinador y Admin, y «Pedidos» para Pastor solo. Si combina roles, se usa la barra del rol más alto; Pastor combinado entra a pedidos desde «Notas y pedidos». Sin rol se conserva «Crono». Cuando hay una reunión publicada hoy que la persona puede seguir, «En vivo» reemplaza solo el tercer acceso, que pasa a «Más».

«Más» reúne, sin repetir, los accesos que no están en la barra; el lateral mantiene todos los del rol. «Calendario» (`/calendario`) va a «Más» para todos y conserva las pestañas según los permisos de cada persona. Sale «Próxima». «Mi servicio» abre `/mi-servicio` desde la etapa 5.2 (antes `/mi-area`); «Equipo» abre `/mi-area/equipo`. Los enlaces actuales de recursos se mantienen hasta la etapa 7.1. Se reutilizan los íconos y estilos existentes, sin cambios de datos ni permisos.


### Escritorio — 07/12/2026

Aprobado por el propietario con `docs/informes/wireframes-escritorio/index.html` (capturas reales del antes y después, y wireframes). Todo se limita al escritorio (≥1024 px con puntero fino); en el celular no cambia nada.

**Vigente:**
- **Personas:** la letra separadora encabeza la fila (`grid-column: 1 / -1`) y la grilla tiene dos columnas, nombre y contacto; la flecha vive dentro del enlace del nombre.
- **Personas, filas compactas:** el contacto es una sola línea gris a la derecha (correo · teléfono; si faltan los dos, «Sin correo ni teléfono») y el avatar de la fila mide 40 px. La fila queda en 60 px. «Sin correo ni teléfono» solo lo ve quien administra contactos: para el resto una ficha ausente puede ser una ficha oculta.
- **Personas, fila entera:** toda la fila es el enlace, cambia de fondo al pasar el mouse y la flecha va al final. Los filtros de equipo bajan de línea en vez de cortarse.
- **Calendario, celdas del mes:** la hora va en su propia línea, el punto del tipo pasa a la esquina superior derecha (8 px) y el nombre usa hasta dos líneas (tres con la hora), partiendo con guion en vez de quedar cortado; si no entra, termina en «…». «Sin puestos» baja de línea. Con dos reuniones se ven las dos (hora y nombre); desde tres, el pliegue «3 reuniones». **Desde 1200 px con puntero fino lo reemplaza «Mejoras visuales, etapa E9» (chip de una línea, máximo 2 por celda y «+N más»).**
- **Calendario, leyenda y día elegido:** la leyenda larga va debajo del mes. Con el panel al costado (≥1200 px) queda fijo al desplazar, y su tarjeta de reunión tiene 8 y 12 px de relleno.
- **Calendario sin salto:** el mes junto al día elegido depende de la media query de escritorio (`.shell:not([data-preview="mobile"])`), no del modo que se calcula en el navegador. Antes se dibujaba como celular y se acomodaba después (CLS 0,17 → 0).
- **Calendario sin selector de día:** el día se elige solo tocando la grilla, en celular y en escritorio. El panel del día arranca a la altura de la grilla.
- **Puestos:** la ruta dice «Calendario › Puestos» (y «› Personas»). Las filas de «Para atender» ocupan toda la lista, con la flecha al borde. La tabla se desplaza dentro de su caja con columnas de 128 px; el título, «Equipo y rol» y «Total de la reunión» quedan fijos.
- **Editor de reunión:** el estado se dice una sola vez, en una pastilla bajo el título («Publicada · todo guardado»), igual que en el celular. Los botones de agregar bajan de línea dentro de su panel. Textos: «Clic para cambiar» y «Arrastrá para ordenar, o usá las flechas».
- **Menú lateral desde el servidor:** llega armado con la página (`loadInitialNav`), sin el corrimiento de 248 px (PR #320).

**Aprobado, sin construir** (orden y detalle en `docs/PENDIENTES.md` › «Rediseño de escritorio»): Cronograma y Recursos como tabla compacta (Table de shadcn) con la barra de Recursos en una línea y los formularios armados al abrir; Inicio en dos columnas.


## Parte 4 · Estándar de pantalla

Las reglas que toda pantalla cumple (texto, espacio, estructura, acento), cómo se miden y qué excepciones hay.

### Estándar de pantalla — 02/12/2026

Sale de las dos pantallas migradas, Inicio (`.vista-inicio`) y Preparar › Personas (`.vista-personas-reunion`), y se aplica al resto una por una. Motivo: 14→16 px es 1,14× (menos de 1,2×), cerca del 98 % del texto caía en 14/16 px y el espaciado era 24 px en casi todos lados, así que la jerarquía era plana. Aprobado por el propietario el 02/12/2026; las demás pantallas siguen con el estilo anterior hasta migrarlas.

**Cómo se aplica.** Inicio y Personas tienen su clase propia (`.vista-inicio`, `.vista-personas-reunion`). Las demás entran por la lista `src/lib/pantalla-estandar.ts`: el shell agrega `estandar` a `<main>` y rige el bloque «Page standard» al final de `globals.css` (cabecera en fila con la acción a la derecha, títulos 28/20/16, tarjeta con borde mezclado y relleno 16, 8 entre tarjetas, pastilla de 24 px, pliegue compacto). Migrar una pantalla es agregarla a esa lista y anotarla acá y en `docs/PENDIENTES.md`.

**Migradas (02/12/2026, tanda 1, solo base compartida):** Avisos (`/respuestas`) y Notificaciones (`/avisos`), Mi servicio, Equipo (`/mi-area`), Entre equipos (`/pedidos`, `/notas`), Mi cuenta, Personas y equipos (lista), Cronograma (lista) y la alta «Nueva reunión» / «Nueva reunión de equipo» (`/cronograma/nueva`: título fuera de la tarjeta, las tres preguntas en 16/600, pistas en 14 gris, «Ver los catálogos» como botón de contorno). **Tanda 2 (02/12/2026, base compartida, barrido con `scripts/medir-estandar.mjs`):** Administración (Reportes, Historial, Diagnóstico, Iglesia), Feedback del equipo, Ajustes de reuniones (`/cronograma/catalogos`), Equipo › Disponibilidad (`/mi-area/equipo`), Cobertura (Calendario, Puestos, Personas), Recursos (Canciones, Materiales), Más y la ficha de persona. **Tanda 3 (02/12/2026, una por una):** Repertorio de la reunión (`/repertorio/[id]`: base compartida; el botón «Ver el resumen de letras y enlaces» se acortó porque desbordaba a 360 px; tarjetas a 8 px; «Salir del repertorio» a 16 px; sin la frase repetida de «Equipo del día»). **Repertorio, flujo de carga (aprobado con wireframe el 02/12/2026):** Equipo del día con las personas como pills que se tocan para sumar o sacar (misma píldora que los chips de filtro; ✓ las elegidas, ★ quien lidera) y «Quién lidera» como buscador por inicio de palabra, que suma al equipo a quien se elija; la ayuda larga va en «Cómo funciona». Cada canción muestra «Letra / Sin letra» y «N enlaces / Sin enlaces» (solo Música; «Sin…» en el único acento de estado, el resto en gris) y encima de la lista un resumen «4 canciones · 3 con letra · 2 con enlaces». El cierre es la tarjeta final «Revisar y compartir» (faltantes con carga de letra ahí mismo, aclaración, playlist por enlace y «Compartir repertorio»), sin pliegues aparte; Multimedia sigue viendo canciones y letras en «En preparación». Quedan afuera a propósito En vivo y el editor de la reunión (layout propio). Además (aprobado con wireframe): Cronograma con «+ Crear» y «···» (Ajustes y Contenidos adentro) y su frase de ayuda en «Cómo funciona»; Equipo con el aviso de vacío y los equipos como filas de una sola tarjeta; Personas con «+ Persona» en el título y el buscador a ancho completo; Mi servicio con una tarjeta única (nombre, Este año · Última · Próxima en fila). Pendiente en cada una lo propio del contenido: filas como `TapRow`, acordeones, pliegues «Cómo funciona».

**Texto**
- Escala: 14 detalle (siempre en color atenuado) · 16 texto · 20 título de tarjeta o sección · 28 título de pantalla. Pesos 400 y 600/700; el 13 px lo rechaza `tests/design-tokens.test.ts` (mínimo 14).
- Título de pantalla 28/700, título de tarjeta 20/700, subtítulo y `strong` 16/600. Personas todavía usa 600 en todos los títulos: alinear al migrarla.
- Títulos de grupo: 20/800 (`--text-lg`, `--weight-heavy`) en minúscula, con el total o la acción a la derecha (Inicio desde el 07/12/2026, regla 11). Las pantallas que todavía no migraron conservan el rótulo de 14, mayúsculas y 600 atenuado. La mayúscula queda solo para el rótulo de la tarjeta de énfasis y el vivo.
- Formularios (decidido 02/12/2026): las preguntas de una tarjeta (`legend`) van en 16/600; la etiqueta de cada campo («Fecha», «Título») en 14/600; la pista debajo, en 14/400 atenuado.
- Texto de ayuda largo no va a la vista: va en `details.page-help` cerrado. Primero el estado vacío o la acción, después la explicación.

**Texto explicativo**
- Cada pantalla muestra como máximo una frase que dice qué se hace ahí, con el verbo primero y sin explicar el sistema («Proponé a alguien para cubrir el puesto»).
- El cómo funciona, los casos raros y los «qué pasa si» van en un pliegue cerrado (`details.page-help`), y la explicación siempre después del estado vacío o de la acción.
- El título del pliegue es «Cómo funciona», corto y fijo, siempre. «Cuándo pasa» solo aparece si la pantalla tiene una regla de tiempo real (plazos, recordatorios, caducidad); si no la hay, no se agrega. Sin títulos largos tipo «Cómo se actualizan los puestos y su cobertura».
- No se repite lo que la pantalla ya muestra: si cada fila dice «0 de 2 confirmados», no hace falta una frase que lo cuente.
- Prueba: si quitás el párrafo y se sigue entendiendo qué tocar, se pliega o se borra.

**Cómo compactar un texto largo (aprobado el 03/12/2026 sobre Equipo y la ficha de persona).** Cada texto visible pasa estas preguntas en orden:

1. **¿El botón o la etiqueta de al lado ya dice lo que hace?** Entonces el texto se borra. «Quitar del equipo» no lleva abajo un párrafo que explique que quita del equipo.
2. **¿Agrega algo que no se ve en pantalla** (consecuencia, a quién se avisa, caso raro)? Va a «Cómo funciona», una sola vez por pantalla, como término y explicación (`dl.facts`). Si hay confirmación, la consecuencia se dice ahí y no se repite junto al botón.
3. **¿La acción no se puede deshacer o afecta a otra persona?** Queda a la vista una sola línea con lo que no se recupera o no se borra («No se puede deshacer. El directorio y el historial se conservan.»). El detalle, a «Cómo funciona».
4. **¿Se puede decir con la palabra común?** «Permiso», «Dónde», «Quitar», «Por su cargo», «Sin funciones». La casilla de confirmación dice solo lo que se acepta («Entiendo que es definitivo»).
5. **¿El dato cambia alguna vez?** Si siempre dice lo mismo («Hasta cuándo: Sin vencimiento»), no se muestra.
6. **¿Sigue siendo cierto en todos los casos?** Compactar no puede prometer de más: se coteja con el código cada variante (la casilla anterior decía que se borraban datos de perfil también cuando no se borraban).

Lo que quede a la vista entra en una frase de hasta 100 caracteres (el límite del chequeo automático). Antes de cambiar textos de una pantalla se muestra la tabla de antes y después, con boceto si cambia la disposición; después se aplica a **todos** los textos de esa pantalla, para no volver, y se mide en claro y oscuro.

**Espacio** (tokens `--space-*`)
- 8 entre tarjetas de un mismo grupo, 8 entre rótulo de grupo y su tarjeta, 16 entre cabecera y primer grupo, 32 entre grupos. Dentro de una tarjeta: 16 de relleno, 8 entre sus elementos.
- Una fila de lista mide 44 px o más y no lleva relleno sobrante en la última fila.
- Pastilla de estado 24 px de alto, 14 px de texto; en filas angostas va debajo del texto, no al lado.
- Botón secundario ~44–45 px visibles; el área táctil mínima sigue en 44.

**Estructura**
- Cabecera: «Hola, {nombre}» chico y gris, debajo el título, y la acción principal a la derecha del título, también a 360 px. Sin avatar repetido.
- Tarjeta: fondo `--panel`, borde mezcla de `--control` 45 % y `--line`, radio `--radius`. Una lista de filas es una sola tarjeta con filas separadas por línea fina, nunca tarjeta dentro de tarjeta.
- **Volver:** botón de texto `.back-link` con «‹ destino», en el acento y sin caja (07/12/2026; antes chip de contorno). Ver «Reglas medibles».
- Un enlace suelto subrayado no es una acción y no se deja así: se convierte en fila de lista (`TapRow`, ícono + título + flecha), en botón o en chip (mismo trazo que los chips de filtro: contorno, píldora, activo relleno), según lo que haga. Subrayado solo dentro de un párrafo de texto. Si no se sabe cuál corresponde, se pregunta antes de aplicarlo.
- Contenido repetido por equipo o por día va en acordeón (`details`): abre solo el primero con algo pendiente.
- Una fecha completa no se repite si el recuadro de día ya la muestra; queda solo para lectores de pantalla.

**Acento**
- Acento = relleno: solo lo que hay que atender (rojo o amarillo). Lo que está bien lleva reborde verde sin relleno; los datos, gris.
- Una sola tarjeta de énfasis para «lo que sigue» (azul marino en claro, musgo en oscuro) y un solo botón primario.
- Los colores salen solo de `src/app/tokens.css`.
- **Borde de tarjeta en oscuro (decidido 02/12/2026):** token `--card-edge` oscuro `#5f6b7d` (3,5:1 contra el fondo, 3,0:1 contra la tarjeta); en claro conserva la mezcla anterior. El fondo oscuro global pasó a `#0b1017` (decidido 02/12/2026).

**Antes de dar una pantalla por hecha**
1. ¿Revisé la pantalla entera, de arriba a abajo, y no solo el bloque pedido?
2. ¿Cada bloque sigue Texto, Espacio, Estructura y Acento?
3. ¿Sin scroll horizontal a 360, 768 y 1280 px, en claro y oscuro?
4. ¿Probé cómo funciona (acciones, filtros y estados, también vacíos) con todos los roles? Ver «Tres reglas que van siempre juntas».
5. `npm run build` y contraste AA.

Medido hasta ahora: Personas 11 152 → 3 343 px a 360 px (botón 51→45, pastilla 30→24); Inicio sin scroll horizontal a 360/768/1280, filas de reuniones 91→69 px. Contraste AA sin fallas en 203 textos de Personas, claro y oscuro (oscuro aproximado). Inicio: no medí contraste ni oscuro formalmente.


### Reglas medibles del Estándar (chequeo automático) — 02/12/2026

Cada regla objetiva del Estándar de pantalla se mide en el DOM de cada pantalla (claro y oscuro, 360/768/1280 px). Falla = incumple una cifra de este documento; duda = depende de criterio y se revisa a ojo.

- **Texto:** nada bajo 14 px; títulos 28/20/16; pesos 400 y 600/700 (títulos de pantalla y tarjeta 700, subtítulo y `strong` 600; Personas es una desviación conocida hasta alinearla).
- **Espacio:** huecos 8 / 8 / 16 / 32, relleno de tarjeta 16, filas, botones y pliegues de 44 px o más, pastilla de 24 px.
- **Estructura:** sin tarjeta dentro de tarjeta; sin enlace subrayado fuera de un párrafo; cabecera con la acción a la derecha también a 360 px; ayuda larga en `details.page-help` «Cómo funciona».
- **Botón primario (decidido 02/12/2026):** uno solo fuera de un formulario abierto; las acciones que se repiten por fila van de contorno.
- **Texto explicativo (decidido 02/12/2026):** un párrafo gris de más de 100 caracteres fuera de un pliegue, por tarjeta, se marca como duda (no como falla); se decide caso por caso.
- **Acento (decidido 03/12/2026):** cuentan solo los rellenos rojo y amarillo, y una pantalla usa uno (salvo la urgencia, ver abajo). El reborde verde y el gris no cuentan.
- **Volver (decidido 02/12/2026, estilo cambiado el 07/12/2026):** todo «‹ destino» lleva `.back-link`: botón de texto en el acento, 16/600, sin borde ni fondo, 44 px de alto, flecha «‹» y nombre del destino; nunca un enlace subrayado suelto. Va encima del título o a la derecha de la cabecera, no dentro de un párrafo; desde el 10/12/2026 el «‹ destino» va siempre arriba a la izquierda, con el ícono `ChevronLeft` (ver «Auditoría del recorrido en celular (10/12/2026)»). Falla si un enlace de volver no lleva `.back-link` (el chequeo automático todavía solo reconoce «←»).
- **Elegir personas o equipos:** más de 12 casillas o un `<select>` de personas = falla; ver «Elegir personas y equipos».
- **Contenido repetido:** más de 3 bloques iguales con formulario abierto = falla; va en acordeón.
- **Campo con caja visible:** todo `input`, `textarea` y `select` tiene borde o relleno con contraste 3:1 o más contra su fondo. Falla típica: un `label` que envuelve un campo sin la clase `field` y deja un hueco en blanco.
- **Estado vacío estándar:** un texto «Todavía no hay…», «Sin…» o «No hay…» va dentro de `EmptyState` (título 20/800, una línea gris, acción como botón de contorno), nunca suelto, en una tarjeta de énfasis ni con un enlace subrayado.


### Alcance y excepciones del Estándar — 03/12/2026

Aprobado por el propietario sobre [el informe de la auditoría](docs/auditoria-pantallas/05-informe-final.md). Define qué se va a corregir; las pantallas todavía no cambiaron.

- **Cumplen todo el Estándar:** además de las ya migradas, las subrutas de la reunión, Material, una nota abierta (`/notas/[id]`) y Confirmaciones. Las subrutas se revisan a ojo una por una (lista en `docs/PENDIENTES.md`).
- **Cumplen solo color, campos y enlaces:** editor de la reunión, En vivo, ingreso y registro, agenda pública.
- **Tamaños del editor y En vivo:** conservan los propios (excepción a 28/20/16).
- **Sección vacía:** una tarjeta con título y una línea gris («Todavía no hay…») vale como estado vacío de sección; `EmptyState` queda para la pantalla entera.
- **«No encontramos esta página»:** título de 20 px.
- **Urgencia:** «Requerido» (amarillo) y «Crítico» (rojo) cuentan como un solo acento; las demás pastillas, en gris.
- **Tres niveles de pastilla (aprobado 03/12/2026):**
  - Rellena roja o amarilla (`data-tone="alert"`/`"pending"`, `.st` `bad`/`warn`): hay algo que atender.
  - Reborde verde sin relleno, con ✓ (`data-tone="success"`, `.st` `ok`, puesto confirmado): está bien, solo informa.
  - Gris (`.pill` sin tono, `--status-neutral-*`): es un dato, no un estado (BPM, equipo, cargo).
- **Nada ensancha la pantalla al abrirse (aplicado 03/12/2026):** el panel «···» se corre hacia adentro si se sale por un costado; un botón dentro de un pliegue parte en dos líneas; los selectores de «Avanzado» no pasan su columna.
- **Personas del equipo (aprobado 03/12/2026):** una fila por persona con lo que puede hacer («Solo participa» si no tiene nada extra); se abre una a la vez; adentro, casillas de nombre corto, «Guardar» y «Quitar del equipo» (que pregunta antes); las explicaciones van una sola vez en «Cómo funciona»; con más de 12 personas aparece un buscador.
- **Cobertura en porcentaje:** rojo para lo incompleto; 100 % en gris.
- **Primario por fila en bandejas (decidido 09/12/2026, después de la revisión con celular):** en Avisos (`/avisos`), Pedidos (`/pedidos`) y Notas (`/notas`) cada fila puede llevar su botón primario, porque cada fila es algo para responder. Es una excepción a «Botón primario» (uno solo fuera de un formulario abierto); en el resto de las listas, incluida «Mi área › Equipo» («Marcar listo»), las acciones por fila siguen de contorno.
- **Auditoría del recorrido en celular (10/12/2026):** (1) el aviso «Sin conexión» deja 16 px de aire antes de lo que sigue, en toda pantalla. (2) Una acción que suspende, quita o cierra sin vuelta atrás usa `--danger` en su botón de confirmación (`destructive` en `ConfirmForm`): «Suspender acceso», «Quitar canción», «Cerrar reunión». (3) «‹ destino» va siempre arriba a la izquierda, con el ícono `ChevronLeft`, también en la ficha de persona y en Setlist. (4) El ⋮ de la tarjeta de canción usa filas con ícono (Subir, Bajar) y «Quitar canción» sola, bajo un separador y en rojo, como el ⋮ del vivo. (5) Mi servicio muestra «Última» y «Próxima» en fecha corta («10 dic»). (6) La tarjeta de canción no repite «Sin tono»: si no hay tono, el subtítulo muestra solo el bloque. (7) Quien observa el vivo antes de empezar ve «Por empezar», no «Ahora». (8) «Equipo listo» avisa «Falta 1 puesto. ¿Marcar listo igual?» y su explicación cabe en una línea. El modal de responder un turno pasa de ✕ a «Cancelar». (9) **Recursos › Canciones:** sin el título repetido (queda para lectores de pantalla); buscador y «Filtros» en una fila (con un número cuando hay filtros activos y, debajo, cuáles); un contador «N canciones» con «+ Agregar» a la derecha y, pegado, «El «＋» agrega a {reunión} · Cambiar»; cada fila reserva tres columnas de 44 px (＋ ▷ ⌄) para que alineen, sin el ícono decorativo, con «artista · BPM» y «usada …» en dos líneas y «Sin letra» como chip amarillo visible. Construido 10/12/2026.


### Auditoría de diseño: ajustes del 08/12/2026

- **Caja del campo:** si el campo es transparente y lo envuelve una barra que lo abraza (como el buscador de Canciones), la caja que cuenta es la de la barra. Un panel entero nunca cuenta como caja de un campo.
- **Sección vacía:** la auditoría ya no marca una línea gris («Todavía no hay…», «Sin…») dentro de una tarjeta que tiene su propio título; así lo dice «Sección vacía» más arriba. `EmptyState` sigue siendo para la pantalla entera.
- **Editor en el celular:** el título de la reunión mide 28 px, como el h1 de una pantalla, y el horario del pliegue de datos va en 800, no en 900.
- **«Tus tareas»:** solo la primera tarea con una acción tiene el botón lleno («Terminar» o «Me encargo»); las demás van con borde.
- **Feedback del equipo:** el acceso a la pestaña propia es el botón de contorno «Mi feedback», no un enlace suelto en la cabecera.

- **Un solo primario, persona buscable y reloj en una línea (08/12/2026, «Dale»):** en el editor con la sesión en vivo, «Publicar» es el primario y «Enviar cambios al vivo» va con borde. En la pestaña Programa, «Editar» va siempre con borde, así «Confirmar» de «Te toca» es el único primario cuando existe; sin «Confirmar», la pantalla queda sin primario. «Invitar con acceso» elige la persona con el buscador de pills (`PillPicker` simple, escribís y aparecen las coincidencias), no con una lista de ~30 opciones; «Acceso» sigue siendo un desplegable. En la consola En vivo, el tiempo con horas («+04:03:16») lleva `data-long` y su tamaño sale del ancho de la pantalla, sin cortarse en dos líneas hasta 320 px; el de solo minutos mantiene su tamaño.


### Patrones de pantalla — 16/11/2026

Aprobados por el propietario tras el recorrido completo en el celular (claro y oscuro, 390 px). Todo se resuelve con los tokens y con unas pocas clases compartidas de `src/app/globals.css`: para cambiar cómo se ve un patrón en toda la app, se cambia la clase, no cada pantalla.

**Roles tipográficos** (un rol, un estilo; no se mezclan tamaño y peso al azar):

| Rol | Tamaño / peso | Interlínea | Uso |
|---|---|---|---|
| Título de pantalla (`h1`) | 28/700 (36 desde 768 px) | `--leading-tight` | Uno por pantalla |
| Título de sección (`h2`) | 20/700 | `--leading-snug` | Una sección dentro de la pantalla |
| Título de ítem (`h3` o `strong`) | 16/600 | `--leading-snug` | Fila, tarjeta, actividad |
| Cuerpo | 16/400 | `--leading-body` | Texto que se lee |
| Secundario | 14 | `--leading-ui` | Bajada, fecha, autor, estado, ayuda |

Los niveles de título no se saltan: `h1`, `h2`, `h3` en ese orden. Un rótulo de control que comparte fila con botones (el mes del calendario) lleva 20/600, no es título de sección.

**Aire** (escala 4·8·12·16·24·32·48; **las pantallas migradas al «Estándar de pantalla» usan 16 entre cabecera y contenido y 8 entre tarjetas**; esto rige para las que no): 8 entre título y bajada; 24 entre cabecera y contenido; 12 entre un título de sección y lo que presenta; 16 dentro de una tarjeta y entre una lista y la acción que la cierra; 24 entre tarjetas; 32–48 entre secciones (el aire va encima del título de sección, no una línea más un relleno).

**Clases compartidas** (cambiar aquí cambia todas las pantallas):

| Clase | Qué es | Dónde se usa |
|---|---|---|
| `.page-heading` | Cabecera: `h1` + bajada de 14 px + acción opcional | Todas las pantallas |
| `.heading-link` | Enlace que cuelga 16 px bajo la bajada | Calendario → matriz de cobertura |
| `.section-heading` | `h2` de sección dentro de una pantalla (32 arriba, 12 abajo) | Mi área (reunión elegida) |
| `.item-head` | Título del ítem a la izquierda, chip de estado a la derecha | Ensayos |
| `.item-title` | Título de un ítem de lista: 16/600, sea cual sea su nivel de encabezado (`h2` bajo el `h1`, sin saltar niveles) | Pedidos |
| `.meta-line` | Datos secundarios bajo un título, 14 px muted | Pedidos, Ensayos |
| `.quote-block` / `.quote-block-author` | Respuesta o nota que pertenece al ítem de arriba (filete de 2 px) | Pedidos |
| `.list-action` | Acción que cierra una lista, 16 px debajo | Inicio → «Agregar a mi calendario» |
| `.consult-actions` + `.consult-share` + `.consult-more` | Dos acciones principales a la vista y «···» con el resto | Ver cronograma |
| `.admin-tabs` | Pestañas en una fila que se desliza; la actual se centra sola (`ScrollCurrentIntoView`) | Administración |
| `.editor-insert-row button` | «+» de 24 px con zona táctil de 44 px | Editor |
| `.coverage-stat-main` | Dato principal a ancho completo; el resto en grilla de 2 | Matriz de cobertura |

**Jerarquía por pantalla** (qué manda y qué acompaña):

| Pantalla | Manda | Acompaña |
|---|---|---|
| Inicio | Una sola tarjeta de énfasis con lo más urgente (en vivo, una respuesta que piden, tu participación, tu próxima reunión ya respondida, la reunión que se prepara o «Estás al día»); el título «Ahora» queda solo para lectores de pantalla | «Para hacer» (lo que te piden y hasta 3 pendientes, un punto de color por urgencia, total junto al título), «Próximas» (3 reuniones y «Ver las N» al cronograma) y «Después» plegado (Primeros pasos, Equipos, Tus tareas). Títulos de grupo `.inicio-group-title` (20/800, minúscula) y total `.inicio-count`. Detalle y medidas: «Estándar de pantalla» |
| Calendario | Mes (20/600) y grilla | Bajada de 14 px y enlace a la matriz en la cabecera |
| Matriz de cobertura | «Confirmados» a ancho completo | Reuniones, sin responder, no pueden; «Críticos sin confirmar» pasa a alerta con ⚠ cuando es mayor que 0 |
| Mi área | Título de la reunión elegida (20/700) | El selector sin leyenda cuando se aplica solo; con «Ver» y leyenda si no hay JavaScript |
| Pedidos | Pregunta (título de ítem) | Autor y reunión a 14 px; la respuesta en su propio bloque con quien respondió |
| Ensayos | Nombre del ensayo con su estado como chip | Fecha y hora; quién lo ve (14 px) |
| Puestos / Participantes | `h1` corto de una línea | La reunión como subtítulo de 14 px |
| Ver cronograma | Cronograma; «En vivo» y «Editar cronograma» | «Resumen», «Compartir» y demás dentro de «···»; «Modo consulta» en la línea de datos, sin tarjeta propia |
| Agenda pública | Nombre de la actividad (16/600) | Hora y duración a 14 muted, en columnas alineadas |
| Administración | Contenido de la sección | Cinco pestañas en una fila deslizable |

**Pendiente de este patrón:** el bloque del editor (hora y estado en una línea de 14 px bajo el título) no se aplicó: la hora vive en una columna de la grilla con reglas distintas para escritorio, y moverla se decide aparte.

#### Enlaces en el bloque y Contenidos (17/11/2026)

Aprobados con [wireframe-enlaces](docs/informes/wireframe-enlaces.html) y [wireframe-contenidos](docs/informes/wireframe-contenidos.html). Sin colores nuevos: todo usa tokens existentes.

- **«Recursos y enlaces» del bloque queda siempre cerrada** (no se abre sola) y su primera fila es «+ Pegar un enlace»: enlace, título y nota opcional. El enlace se guarda también en el catálogo y se vincula al bloque al guardar la reunión.
- **Contenidos tiene dos vistas con pestañas** (`.enlaces-tabs`, mismo trazo que las pestañas de Cobertura): «Por reunión» y «Catálogo». «Por reunión» separa Próximas y Pasadas (estas, por mes y sin avisos) y ofrece el filtro «Con faltantes (n)» (`.enlaces-filter`, chips de 44 px).
- **Faltantes** (`.enlaces-missing`, colores `--coverage-yellow-*`): mensaje que falta, sin canciones o canciones sin letra. «Sin enlace» es solo informativo y nunca cuenta como faltante.
- **Catálogo:** cada ítem dice dónde se usa («Usada en 4 reuniones · próxima: …» o «Sin usar todavía»). El mensaje suma el campo «Diapositivas (Canva u otro enlace)» y el recurso, «Nota (opcional)».

#### La reunión por momento (18/11/2026)

Aprobada con [wireframe-reunion-por-momento](docs/informes/wireframe-reunion-por-momento.html). Sin colores nuevos: usa tokens existentes (bloque `.reunion-*` al final de `globals.css`).

- **Encabezado común** de cada pantalla de una reunión: la fecha con un solo botón «Compartir» (antes «Compartir» y «Compartir programa»), tres momentos (`.reunion-tabs`, mismo trazo que las pestañas de Cobertura) y, solo dentro de Preparar, dos chips de 44 px: «Programa» y «Personas» (`.reunion-sub`). **Reemplazado el 07/12/2026 por la fila única de E4** (ver «Mejoras visuales, etapa E4»).
- **Resumen en Puestos (18/11/2026):** la puerta «Cobertura de puestos» de Preparar · Personas dice «5 de 7 confirmados · Faltan Cámara 2 y Streaming» (sin contar lo opcional) para quien ve esa puerta; si la lectura falla, vuelve al texto fijo. El estado por equipo («Todo cargado», «Falta 1 canción») del wireframe queda pendiente.
- **Preparar · Programa** es el editor (o la consulta para quien no edita). **Personas** es una puerta con tres secciones (Puestos con «Ver respuestas», Participantes y Contenido por equipo); cada fila aparece solo si la pantalla de destino respondería.
- **En vivo** muestra «Ahora» y «Sigue», «Abrir en vivo» y, para quien no edita el programa, «Enviar una observación»; quien planifica ve «Ver observaciones recibidas». La consola en vivo vuelve con «Reunión».
- **Cierre** reúne Resumen (quien planifica) y Participación (al terminar). «Confirmaciones» ya no está en la reunión: en Puestos se llama «Ver respuestas».
- Los momentos se ven según lo que cada rol ya veía: En vivo si está publicada (o quien planifica), Cierre para quien planifica o al terminar.
#### Estados de carga de la reunión (etapa 1.2)

En Personas, En vivo y Cierre, una carga fallida de la navegación muestra «No se pudo cargar» con «Reintentar», que vuelve a consultar la ruta actual. Si la reunión está visible en la iglesia actual pero falta permiso para esa pantalla, se usa «No tenés acceso a esto» con «Volver a Inicio». Si no hay una reunión visible de esa iglesia, se mantiene «No encontramos esta reunión», sin distinguir si pertenece a otra iglesia. El encabezado compartido puede mostrar su propio error de carga sin cambiar los permisos ni reemplazar la página. Se reutilizan `ErrorState` y `AccessDenied`, sin clases ni tokens nuevos.

#### Cuenta suspendida y copia local del editor (19/11/2026)

Aprobado por el propietario el 19/11/2026. Sin colores nuevos: solo clases y tokens existentes.

- **Cuenta suspendida (`/pendiente`):** título «Acceso suspendido» y el texto «Tu acceso está suspendido. Hablá con Admin.»; acciones «Ver agenda pública» y «Cerrar sesión». No hay botón de solicitar acceso. Para la cuenta pendiente que ya pidió acceso, el botón queda deshabilitado con el texto «Solicitud enviada».
- **`/completar-perfil`:** sin el enlace «Cambiar o agregar contraseña» (llevaba a una pantalla que la cuenta pendiente no puede ver).
- **Copia local del editor:** dos avisos con `.notice` y `role="status"`, encima de los mensajes de error. «Recuperamos cambios sin guardar de tu última sesión.» con «Restaurar» (primario) y «Descartar» (`outline`); y «Otra persona guardó cambios; tu copia no se puede restaurar.» con «Descartar» (`outline`). Los botones van en `.meeting-row-actions`.
- **Botones `ghost`:** Aceptar y «No puedo» de las tareas en `mi-area` usan `variant="ghost"` (antes eran botones sin clase); el estado de envío («Guardando…», «Enviando…») sale de `SubmitButton`.


### Listas plegadas: catálogo y contenido de un equipo — 07/12/2026

Aprobado con wireframes (`docs/auditoria-pantallas/wireframes-pantallas-largas/`). Patrón `.fold-list` / `.fold-row`: una sola tarjeta con filas cerradas (nombre y, en gris, qué tiene cargado o dónde se usa), de a una abierta; si hay una sola, abierta. Después de guardar queda abierta la misma fila. El «Guardar» de una fila va en contorno; el botón primario queda para agregar.

- **Contenido de un equipo** (`/cronograma/[id]/equipos/[teamId]`, ya en el Estándar): «‹ reunión», un pliegue por momento; adentro Nota interna, campos, «Responsables» con «+ Persona» plegado y «Enlaces» con «+ Enlace» plegado. Las explicaciones van una sola vez, en «Cómo funciona» al pie. Conserva las pestañas de la reunión.
- **Recursos › Contenidos › Catálogo:** chips Series · Anuncios · Mensajes · Recursos en una fila (un tipo por vez, abre Anuncios), cantidad y «+ tipo» en el mismo renglón, las primeras 20 filas y «Ver N más».
- **Canciones se edita solo en Recursos › Canciones:** «Datos de la canción» dentro de la canción abierta, con «Eliminar canción», para quien ya podía editar el catálogo.


### Elegir personas y equipos — 02/12/2026

Regla predeterminada: **nunca una lista larga de casillas ni un desplegable eterno para elegir personas o equipos.** Lo elegido se ve como pills (`.team-pill`, mismo estilo que `.folder-pills a`: contorno, relleno al activarse, 44 px de alto); para sumar o cambiar se escribe y aparecen las coincidencias (por inicio de palabra, sin tildes: «ga» encuentra a Gabriela, no a Quiroga). Componente único: `src/components/pick/pill-picker.tsx` (`PillPicker`, controlado; con `name` emite un hidden por elegido, así sirve dentro de `<form action>`).

- **multi**: hasta 12 opciones se muestran todas como pills para tocarlas (✓ al elegir); con más, solo las elegidas y un buscador que suma el resto.
- **single**: lo elegido es una pill con «Cambiar»; sin elegir, solo el buscador (máx. 6 sugerencias). Nunca un `<select>` con decenas de personas.
- Un solo acento por pantalla: las pills elegidas usan el relleno primario; las marcas extra (★ lidera) son texto, no color.
- Equipos: con pocos (≤ 12) basta el `<select>` o las pills; si crecen, el mismo componente.

Ya aplicado: Alabanza › «Equipo del día» (equipo + quién lidera) y Mi área › tarea (asignados + quién cierra). **Por migrar, de uno en uno** (auditoría 02/12/2026; ver `docs/PENDIENTES.md`):
- Varias personas con casillas: `directory/add-members`, `directory/person-create-panel` (equipos; ya busca), (`editor/new-meeting-form` migrado el 04/12/2026).
- Una persona en `<select>`: `program-invitations`, `participant-target`, `notice-inbox`, `meeting/positions-team` (líder y reemplazo), `positions-replacements`, `positions-leaders`, `respuestas/availability-view`, `editor/team-responsibles`, `cross-team-request`, `mi-area` (persona y usuario, 3 sitios), `personas/access-block`.
- Un equipo en `<select>` (pocos, revisar solo si crecen): `ensayo-invitations`, `cross-team-request`, `team-request-form`, `admin/approve-role-fields`, `cronograma/catalogos`, `personas/[id]`.


### Mejoras visuales, etapa E1 — 07/12/2026

Aprobadas por el propietario el 07/12/2026 sobre el lienzo de mejoras visuales (plan: [docs/PLAN-MEJORAS-VISUALES.md](docs/PLAN-MEJORAS-VISUALES.md)).

- **Tarjeta de énfasis en oscuro:** marino `#1e3157` con borde `--emphasis-edge` (3:1 sobre el fondo), letra y botón crema. Reemplaza a la tarjeta clara `#b4c2d6`, que encandilaba de noche. En claro no cambia.
- **Tres niveles de botón:** principal (`button-primary`, uno por pantalla), secundario (`button-outline`) y de texto (`button-text`, en el acento, sin caja: «Ver más», «Cancelar» al lado de una acción real). `button-ghost` y `button-danger` siguen para sus casos. «Volver» (`.back-link`) es de texto.
- **Tono por persona:** sin foto, cada cara toma uno de seis tonos suaves (`--avatar-N-*`), calculado a partir de sus iniciales (`avatarTone` en `src/lib/avatar.ts`): siempre el mismo para la misma persona. El texto es del mismo tono, ≥ 6:1. Un lugar vacío («··») queda neutro. La foto lo reemplaza.
- **Tonos de equipo:** seis pares `--team-N` / `--team-N-bg` (≥ 4,5:1 sobre panel, fondo y su tinte, en claro y oscuro). Siempre van junto al nombre del equipo, nunca solos. Se asignan en la etapa E5 (ver abajo). **08/12/2026 (propietario):** nunca usan el tono del rojo, el amarillo ni el verde de los estados (≥ 25° de matiz OKLCH; hoy 188, 353, 220, 255, 290 y 325) y se reparten por el orden de los equipos de la iglesia (por nombre), así dos equipos no comparten tono mientras sean seis o menos (`teamTones`; lo vigila `tests/team-tones.test.ts`). **09/12/2026 (propietario, opción B):** los tonos 0 y 1 dejan el oliva (115°, entre amarillo y verde) y el verde azulado (185°, pegado al verde) y pasan a cian (188°: claro `#027972` sobre `#defaf7`, oscuro `#0bbdb3` sobre `#032d2a`) y rosa (353°: claro `#aa3f73` sobre `#feeff4`, oscuro `#eb79ad` sobre `#371d28`); los otros cuatro no cambian.
- **Títulos de sección (regla nueva):** los grupos de una pantalla se titulan en 20/800 (`--text-lg`, `--weight-heavy`), en minúscula, con su acción a la derecha («Ver las 4»). La mayúscula queda solo para el rótulo dentro de la tarjeta de énfasis y en el vivo. Se aplica pantalla por pantalla desde la etapa E3 (Inicio la estrena); hasta migrar cada una, sigue el rótulo de 14/600 en mayúsculas.


### Mejoras visuales, etapa E2 — 07/12/2026

- **Vacíos:** `EmptyState` va centrado, con el ícono de la pantalla (o la bandeja de lucide si no trae uno) en un círculo `--wash` de 56 px, el título en 20/800 (`--text-lg`, `--weight-heavy`), la pista de 14 y la acción debajo. Sin borde punteado; enmarcado, lleva el borde `--card-edge`. Los `.empty` sueltos (avisos de error, párrafos) siguen como fila punteada. Mi servicio › Próximas vacío ofrece «Marcar días que puedo».
- **Esqueletos con forma real:** `SkeletonTapList` copia la fila `.tap-list > .tap-row` (fecha de 48 × 52 y dos líneas). Inicio carga con la tarjeta de énfasis y las filas de fechas, no con paneles genéricos.
- **La respuesta en el lugar de la tarjeta (opción 15, elegida el 07/12/2026):** al responder un turno desde Inicio, la app vuelve con `?respondido=<reunión>` y, donde estaba «Te toca», muestra una fila verde suave con «✓ Confirmaste · <reunión>» o «Avisaste que no podés · <reunión>» y «Cambiar respuesta» (a Respuestas). El estado sale de lo guardado, no de la dirección; si la reunión todavía espera respuesta, no se muestra. El diálogo «¿Confirmás que vas?» no cambia.
- **Medición del 07/12/2026 (aprobada por el propietario):** una lista de fechas vacía en Mi servicio conserva su título («Pasadas») y el primer título bajo las pestañas queda a 16, no a 32. En Personas de la reunión, «Estado por equipo», «Puestos por equipo» y «Respuestas» son títulos de sección de 20/700 en minúscula normal, no etiquetas de 14 en mayúsculas (`reunion-kicker` sigue chico en las demás pantallas). «Todavía no hay participantes» y «Sin cuenta vinculada» van con `EmptyState`, y un enlace subrayado va siempre dentro de un párrafo. Para sumar un participante, la persona se elige con el buscador `PillPicker` (modo single), no con un desplegable del directorio entero.


## Parte 5 · Componentes, estados y contratos de interacción

Qué se hace y qué se evita, cómo responden los formularios y las capas, y qué componentes están disponibles.

### Do's and Don'ts

#### Hacer
- Separar cobertura, preparación y publicación.
- Hacer legibles la tarea, la persona responsable y su estado sin abrir un detalle innecesario.
- Diferenciar responsable de área, responsable de tarea y colaborador.
- Mantener visible la nota de Sigue en el vivo autorizado, sin exponerla al público.
- Usar los presets A56–A57 para el PDF del equipo; solo contenido publicado.
- Registrar entorno y evidencia al verificar: maqueta, aplicación local, E2E y producción no son lo mismo.

#### Evitar
- No usar una barra lateral azul separada del fondo ni usar el acento de marca para todos los estados.
- No convertir una barra de estado en el elemento dominante de todas las páginas.
- No mostrar «Más» en escritorio por copiar el menú móvil cuando cabe todo.
- No dar botones de gestión a un Integrante por tener espacio en el layout.
- No confundir cerrar una tarea con cambiar manualmente el estado global del área.
- No exponer nombres ni bloques internos en el PDF público o enlace anónimo.
- No tomar las maquetas como una app funcional: son referencia de intención.

#### Separación de vistas (A65)

Calendario/elegir reunión abre consulta del cronograma publicado; Editar abre borrador separado; En vivo abre la consola de operación ya iterada. Si una reunión transcurre, el calendario no se transforma en consola. Tocar un bloque publicado permite consultar los datos autorizados de esa versión: la ficha inferior sigue propuesta, y **no se aprobó incluir ahí cronómetros, tiempos reales o controles del vivo**. Publicado no significa público: los límites anónimos siguen vigentes.

#### Excepción local de cabecera (A64)

Solo en Publicado y Borrador: logo pequeño y nombre del usuario en lugar de avatar para reducir altura de cabecera. No es un cambio global de marca ni del resto de pantallas.


### Contratos de interacción vigentes

Trasladados desde la antigua guía `design-system/MASTER.md` (retirada del árbol el 03/11/2026). El detalle de cada uno está en el documento enlazado.

- **Formularios:** mensaje por campo y foco al inválido, entradas conservadas ante fallo y botón pendiente. Selector móvil enfoca Cancelar y no abre teclado sin intención; en escritorio se enfoca búsqueda/nombre por paso. Hover solo con puntero compatible. El catálogo reutiliza el contrato: error junto al campo, conservar título/artista/enlaces/tipo/checkbox y sección expandida, limpiar solo altas exitosas, sin redirigir por validación. ([UX-HARDENING](docs/archivo/UX-HARDENING-2026-10-20.md))
- **Navegación:** sin «Abriendo…» visible junto a pestañas; barra gráfica global acotada a espera real, sin porcentaje inventado. Llegada por opacidad de 160 ms, sin retraso artificial ni remount; movimiento reducido omite la llegada. No introducir un loading boundary que cambie 404 a 200. Selector Desktop/Mobile solo en Mi cuenta → Este dispositivo y en computador con puntero fino, nunca en teléfono, tablet táctil o standalone; preferencia local al navegador. ([NAVIGATION-SETTINGS](docs/archivo/NAVIGATION-SETTINGS-2026-10-20.md))
- **Instalación PWA:** pasos numerados inline, foco y retorno, botón confirmatorio separado del de abrir guía; no mostrar instalada solo por aceptar el prompt.
- **Icono y arranque de la app instalada** (aprobado por el propietario 08/12/2026): el arranque usa fondo oscuro (`background_color` y `theme_color` = `--bg` oscuro) y el icono es el de la marca del encabezado: glifo `Clock` en `--accent` sobre mosaico `--wash`, ambos del tema oscuro. Se regenera con `node scripts/generate-app-icons.mjs`.
- **Inicio** (el orden de «Ahora» lo reemplazó «Inicio y Avisos: seis arreglos», 04/12/2026): prioriza una acción: preparar reunión para quien puede editar, consultar cronograma para el resto; administración solo con permiso real. «Mi espacio» lleva a Inicio protegido, no al login.
- **Filtros y búsqueda:** compartibles sin nombres personales en la URL; los términos de búsqueda viven solo en la pestaña y se limpian al salir. `theme-color` usa el fondo resuelto claro/oscuro.
- **Contacto del directorio:** correo/teléfono en formulario separado de nombres y Auth, con etiqueta `htmlFor/id` estable; ayuda y error enlazados por `aria-describedby`. Error conserva entradas, estado pendiente evita doble envío, éxito requiere persistencia comprobada; lectura y edición según permisos, nunca solo ocultación CSS. ([CONTACTOS-DIRECTORIO](docs/CONTACTOS-DIRECTORIO.md))
- **Consulta antes de editar, detalle por niveles y movimiento desde handle exclusivo:** [MOBILE-UX](docs/MOBILE-UX.md). No introducir snap points automáticamente.
- Publicado y borrador permanecen separados; ninguna caché offline de datos privados ni cola offline de operaciones en vivo.


### Pantalla sin conexión — 04/11/2026

El lector offline conserva los mismos tokens y el tema claro/oscuro/sistema de la aplicación (incluido el cambio desde otra pestaña). `/offline.css` se genera de `src/app/tokens.css` más un layout de lectura; no contiene una paleta mantenida aparte. El service worker guarda ese CSS público junto al HTML y el lector, nunca documentos autenticados. Al cambiar estos recursos o los tokens usados por el lector se debe renovar la versión de caché del worker (ahora `v7`) para actualizar instalaciones anteriores. La escala es de 16 px con los títulos/espaciados de tokens; sin red usa el respaldo Avenir Next / Segoe UI / sans-serif, sin descargar una fuente nueva. Se mantiene la copia de solo lectura, su caducidad y el vínculo estricto con la cuenta.


### Componentes y bibliotecas preparados

Los componentes shadcn y la biblioteca Schedule-X están disponibles (Serwist se quitó el 26/10/2026), pero no se importan en rutas actuales ni se registran nuevos service workers. Antes de usarlos: conectar tokens/contraste y animaciones, traducir etiquetas, revisar teclado/foco/safe areas, tamaños táctiles y validar desktop/mobile en ambos temas. Cualquier migración de calendario o PWA requiere una tarea explícita, pruebas de regresión y conservar los límites de privacidad. Inventario y versiones: [BOOTSTRAP-DESIGN](docs/BOOTSTRAP-DESIGN.md).


## Parte 6 · Inicio, Avisos y Mi servicio

Lo que ve cada persona al abrir la app: qué le toca, qué le piden y cómo responde.

### Inicio y Avisos: seis arreglos — 04/12/2026

Aprobados tras la revisión con las tres reglas; reemplazan lo anterior donde choque.

- **«Ahora»:** reunión en vivo › la asignación propia sin confirmar › pedidos e invitaciones › equipo › próxima reunión. Quien edita reuniones o cubre puestos la ve ahí cuando es de la próxima reunión. Si la asignación ocupa «Ahora», los pedidos e invitaciones van debajo, bajo «También te piden».
- **Bienvenida:** nunca en «Ahora»; es el pliegue «Tu cuenta está lista» en «Después».
- **Pedidos propios:** en Inicio no piden respuesta a quien los mandó (siguen en Entre equipos).
- **Equipos pendientes:** con uno, abre ese equipo; con varios, abre el pliegue «Equipos», una fila por equipo y sin tarjeta dentro de tarjeta.
- **Tarjeta de énfasis:** enlaces y pastillas verde o gris toman el color de la tarjeta.
- **Avisos › Disponibilidad:** al contestar se queda ahí y lo dice.
- **Avisos › Confirmar:** arriba de los turnos van las mismas invitaciones que Inicio (Responsable, equipo, ensayo), cuentan en la pestaña y se contestan ahí mismo.
- **Aceptar o rechazar una invitación (04/12/2026):** igual que responder un turno: «Aceptar» arriba y «Rechazar» abajo, y los dos preguntan en el modal («¿Aceptás ser Responsable de Sonido?») con «Sí, confirmo», sin página aparte. El reemplazo en vivo y las consultas de disponibilidad siguen con un toque.
- **Motivo de un «No puedo»:** se muestra solo si hay uno escrito (los anteriores al 04/12/2026); nunca «Sin motivo».
- **«Agregar a mi calendario» (04/12/2026):** no descarga archivos. Abre una hoja: Google Calendar, Calendario de Apple o «Solo en Crono US»; las dos primeras suscriben el enlace privado y, si ya había uno, preguntan en la misma hoja antes de reemplazarlo. Nunca en la tarjeta que espera tu respuesta: es una fila bajo «Tus próximas fechas» y, en Notificaciones, un botón con ícono (no un menú de una sola opción).
- **Equipos en Inicio (04/12/2026):** se muestran solo en la tarjeta («Equipos listos N de M») y en el pliegue «Equipos · N de M listos»; «Para vos» no los repite. Cada fila del pliegue termina en «Pendiente», «Listo» o «No interviene». «Completar equipos pendientes» va directo si queda un equipo; con varios abre el pliegue.
- **Tu propio pedido:** si ese equipo tiene a alguien más, no te lo pide (queda en «Pedí yo», sin formulario de respuesta); si no hay nadie más, aparece en «Me piden» y en Inicio.
- **Pedidos en Avisos › Confirmar:** «Pedidos para responder», una fila por pedido que abre Pedidos; cuenta en la pestaña. El contador de Pedidos cuenta lo mismo que «Me piden».
- **Enlaces de Inicio y Avisos (04/12/2026):** las reuniones y tareas plegadas son filas enteras; «Ver los N pendientes» y «Panel de feedback» son botones de contorno; «‹ Inicio» es el chip de volver. Filas de lista de 44 px como mínimo; la caja de comentario usa el borde `--control`.
- **Errores de lectura:** se dicen en su lugar, la pantalla sigue en pie y no aparece «Estás al día» encima.
- **En vivo desde Inicio:** la barra aparece para todos; «Abrir en vivo» para quien edita y «Ver en vivo» para el resto.
- **Responder un turno (04/12/2026):** «Confirmar» arriba y «No puedo» abajo, los dos a todo el ancho, con 8 px entre sí; «Deshacer» / «Volver a pendiente» va debajo de ambos. Los dos abren un modal que pregunta «¿Confirmás que vas?» o «¿Confirmás que no podés?» (con el nombre si se responde por otra persona: «¿Confirmás que Ana va?»), con «Sí, confirmo» y debajo «Cancelar» (de contorno); se cierra sin responder con «Cancelar», tocando afuera, con Atrás o con Escape, y ya no lleva ✕ (cambia lo del 04/12; decidido 10/12/2026). Al confirmar se vuelve a la misma página. Un doble toque no responde. Sin motivo y sin «Aún no lo sé» (lo respondido antes se sigue leyendo en su pastilla). Igual en Inicio, la reunión, Avisos, Confirmaciones, Personas y Notificaciones. Reemplaza el «Motivo (opcional)» y el «Aún no lo sé» del 17/11/2026 y la fila de tres botones de Respuestas.


### Avisos que necesitan tu decisión — 09/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **Avisos que necesitan tu decisión (decidido 09/12/2026):** la tarjeta entera lleva el borde en `--accent` (`.notice-item.notice-decide`), sin barra lateral; se agrupan bajo «Necesitan tu decisión». Lo vigila `tests/notice-decide-border.test.ts`.

### Inicio — etapa 5.1 (25/11/2026)

Inicio conserva una sola tarjeta en «Ahora». En vivo sigue primero. «Te piden una respuesta» reúne las invitaciones y los pedidos pendientes que la persona puede responder; cada pedido enlaza a su fila en «Me piden» (`/pedidos?ver=me-piden#pedido-<id>`). Para el Responsable, su asignación pendiente de esa reunión va antes de «Completar puestos», que vuelve cuando ya no ocupa «Ahora». El Pastor sin pedidos ve la próxima reunión visible. Se conservan los tokens `--emphasis-*` de Inicio. Orden derivado: el propietario debe confirmarlo.


### Mejoras visuales, etapa E3 (Inicio) — 07/12/2026

- **Tarjeta de énfasis (opción 1):** muestra tu próxima reunión con el rótulo «Tu próxima reunión · hoy / mañana / en N días» (días contados en Buenos Aires), el título en 20/800, «Dom 13/12 · 10:00» en números tabulares (`.emphasis-when`) y, bajo una línea, «Te toca» con el puesto (`.emphasis-turn`). Sin la ficha de fecha. Mientras falta responder, conserva «Confirmar» y «No puedo»; ya respondida, ofrece «Abrir reunión» (a `/cronograma/<id>/ver?volver=inicio`) y ocupa el lugar de «Estás al día». Sale siempre que «Ahora» no tenga otra tarjeta, aunque «Para hacer» tenga cosas (decisión del 07/12/2026); no sale si falló una lectura. En la reunión, «Te toca» sigue con su forma anterior.
- **Sin hora de llegada ni de fin (decidido por el propietario el 07/12/2026):** la reunión no guarda hora de llegada, y el fin de las asignaciones propias usa 2 h por defecto cuando no hay programa; para no mostrar un dato inventado, la tarjeta dice solo la hora de inicio.
- **«Para hacer»:** junta lo que antes eran «Para vos» y «También te piden». Cada fila empieza con un punto de 10 px (`.todo-dot`) según la urgencia: rojo vencido o crítico, amarillo pendiente, verde listo y azul el resto; el tipo («Tarea», «Asignación») queda como detalle.
- **«Próximas»:** sale de «Después» y muestra las tres primeras reuniones abiertas, con «Ver las N» a la derecha del título cuando hay más.
- **Auditoría:** `scripts/lib/auditar-diseno-reglas.mjs` acepta el peso 800 (`--weight-heavy`), aprobado para títulos y vacíos.

- **Problemas viejos 6 y 7 (08/12/2026):** mientras Inicio carga, el esqueleto deja 16 bajo el título y 32 entre grupos, igual que la pantalla real (`.skeleton-inicio`). En «Primeros pasos» la flecha de cada paso va al borde derecho, alineada con la del pliegue.


### Mejoras visuales, etapa E6 (Avisos) — 07/12/2026

- **Agrupados por día (opción 5):** en «Para saber», los avisos que solo informan se cortan por día con el calendario de Buenos Aires: «Hoy», «Ayer» y después la fecha (`groupRowsByDay`, el mismo corte del historial). El título del día (14/600, gris) suma «· N nuevos» si hay sin leer. Cada día es una sola superficie con separadores finos.
- **La fila:** la hora va a la derecha en números tabulares (el día ya está en el título); solo el título de lo no leído va en negrita (800), con el punto y «Sin leer:» para el lector. Lo que pide una decisión sigue arriba, en tarjetas con sus botones.
- **Un solo «Confirmar» primario (08/12/2026):** los pedidos que esperan respuesta se ordenan por la fecha de la reunión; el de la más cercana va primero y es el único con «Confirmar» primario, y los demás van con borde. «Ver reunión», «Gestionar puestos» y el enlace propio del aviso son botones de texto en una sola fila (`.notice-links`), sin subrayado.
- **Respuestas por día (08/12/2026):** las tarjetas se cortan por el día de la reunión con el mismo título de día de Avisos («Hoy», «Ayer», la fecha; 16/600, gris), sin cambiar el orden por reunión. Reemplaza la nota anterior de que Respuestas no se agrupaba.
- **Un solo «Confirmar» primario en Respuestas (08/12/2026):** como en Avisos, solo la primera reunión pendiente (la más cercana) tiene «Confirmar» primario; en las demás va con borde. Si esa tarjeta se responde puesto por puesto, el primario es solo el del primer puesto.


### Mi servicio — etapa 5.2 (25/11/2026)

`/mi-servicio`: nombre y equipos (★ en la función principal), «Te falta» solo si hay una consulta de disponibilidad sin responder, tres números (veces este año, última fecha, próxima fecha) y las pestañas Mis fechas · Disponibilidad · Funciones. «Veces este año» cuenta las reuniones en las que la persona participó según lo registrado por su equipo (`my_participation_count`, participación real: corrección, confirmada vigente o capturada en el vivo, más la participación fuera de equipo), no las asignaciones confirmadas; las futuras no cuentan y un fallo de esa lectura dice «No se pudo cargar», nunca 0. La disponibilidad personal vive acá; las consultas siguen en Avisos. Reutiliza `account-cover`, `admin-tabs`, `coverage-stats`, `member-list` y las pastillas de estado: sin colores, tokens ni clases nuevas. Derivado: el propietario debe confirmarlo.


### Disponibilidad: función pedida y «Días que puedo» — 24/11/2026
Consultar disponibilidad: fieldset «Para qué función» con un selector por persona (marcada la función principal, «(principal)»). La persona lee «Equipo · como <función>» en la consulta. Pantalla de disponibilidad de la persona: primero «Días que puedo servir» (domingos con casillas, «Otra fecha» y «Marcar los días que puedo»), después «Agregar días que no puedo». El responsable ve «Se ofrecieron», agrupado por fecha. Sin colores ni clases nuevas.



## Parte 7 · Cronograma, Calendario y la reunión

La lista de reuniones, el calendario y las pantallas de cada reunión: Programa, Personas, Cierre y Compartir.

### Cronograma y Calendario — 04/12/2026

Aprobado con boceto y Revisión de flujo; reemplaza lo anterior donde choque.

- **Cronograma:** sin «Cómo funciona» ni frase de estado bajo cada fila. Toda la fila abre la reunión; no se repite «Ver cronograma». «Abrir editor», «Contenido de X», En vivo y Cancelar van en el «⋯», que no se dibuja si queda vacío. Botón de contorno «Calendario» junto a Próximas/Historial (no un enlace subrayado). En «Próximas», «Estado» solo ofrece Borrador y Publicada. La paginación aparece solo si hay otra página. Con la lista vacía, «Crear» no se repite: se ofrece «Ver historial».
- **Calendario:** el título es siempre «Calendario». Orden: pestañas, mes, fila «Ver como lista» (`TapRow`) y el pliegue «Ver en el calendario del teléfono» con los enlaces. Sin «Próximas reuniones» (están en Cronograma). El día elegido no es una tarjeta aparte (separado por una línea) y dice «Sin reuniones» una sola vez. Un único «Cómo funciona» para los dos enlaces.
- **Entrada de un día:** se muestra el título guardado de la reunión (el mismo que en Cronograma); una reunión de equipo agrega el nombre del equipo y no dice «Sin tipo». La cobertura (borde, porcentaje y leyenda) la ven Admin y Coordinación (toda la reunión) y cada Responsable de equipo (solo la de su equipo, y la pantalla lo dice: «de tu equipo»). Al resto los números no le llegan.
- **Enlace del teléfono:** el primero se genera sin preguntar; reemplazar o quitar uno pide confirmación.
- **«Mis reuniones»:** también para Admin cuenta solo las reuniones de equipo de sus equipos.
- **Vuelta de la reunión:** «‹ Inicio», «‹ Calendario» (en su mes) o «‹ Cronograma» según de dónde se abrió (`?volver=`, lista cerrada en `src/lib/back-to.ts`).


### Ajustes de reuniones (`/cronograma/catalogos`) — 03/12/2026

Aprobado con boceto y Revisión de flujo. «Actualizar plantilla» pide confirmación antes de reemplazar; un tipo de actividad no se guarda con un campo escrito sin agregar. Chip «‹ Cronograma». Cada plantilla, tipo, reunión habitual y plantilla de bloque es una fila que abre una hoja con sus acciones; las altas son filas «+ …». Un solo «Cómo funciona» por pestaña. Series se gestiona solo en Recursos › Contenidos (con «Archivar»). Una reunión habitual se edita desde su hoja y solo se ofrece a quien la base deja. «Plantillas de bloque» y «N campos» solo si hay. Los días de la semana van en fila que envuelve (`.weekday-row`). «Guardar como plantilla» deja a la persona en el editor. Medido como Admin a 360 px: 2085 → 968 y 1488 → 890 px, sin desborde ni fallas de contraste en claro y oscuro.



### Crono: encabezado, contadores y filtros — etapa 4.2 (26/11/2026)

Encabezado con «+» redondo (`.icon-button.icon-button-round`, `aria-label` «Nueva reunión») y el ícono «Ajustes de reuniones» (`/cronograma/catalogos`, antes «Tipos y plantillas»), ambos solo con `can_edit_meetings`; el «⋯» conserva Contenidos. Contadores tocables «N próximas · N te tocan» (`.crono-counters`; sin número si la lectura falla, nunca 0). Píldoras «Mis reuniones · Todas · Ensayos» (`.folder-pills`, `?scope=`; «Mis reuniones» solo en Próximas; por defecto «Todas»). La tarjeta lleva caras (`CronogramaFaces`, mismas clases `.faces`/`.face-dot` que el bloque Equipo), un chip «n/m» y la leyenda una vez sobre la lista; solo para quien puede editar reuniones, en reuniones abiertas y próximas. Sin colores ni tokens nuevos. Derivado: el propietario debe confirmarlo (píldora por defecto, «te tocan» solo con asignaciones del plan publicado, los contadores limpian búsqueda y estado).


### Disposición tomada de Tecnoiglesia — 25/11/2026

Aprobada por el propietario (ver `docs/DECISIONS.md`, «Disposición tomada de Tecnoiglesia»). Sin colores ni tokens nuevos todavía; los tokens se definen después.
- *Crono:* encabezado con «Ajustes de reuniones» (ícono) y «+» redondo para quien coordina; dos contadores tocables («N próximas · N te tocan»); píldoras «Mis reuniones · Todas · Ensayos»; tarjeta de reunión con título, estado, fecha y avatares con punto de estado y «n/m».
- *Reunión › Preparar:* pestañas con ícono (Programa · Personas · Música · Material; sin íconos desde la etapa E4, 07/12/2026); «Te toca» arriba; bloque «Equipo» con avatares, chip «N por confirmar» y leyenda de estados.
- *No se toma:* foto de portada; barra de abajo flotante sin etiquetas.


### La reunión y Puestos — 04/12/2026

Aprobado punto por punto por el propietario.

**La reunión (`/cronograma/[id]`)**
- «‹ origen» (Inicio, Calendario, Puestos, Notificaciones; si no, Cronograma) en Programa, Personas, editor y Cierre, y se mantiene al cambiar de pestaña. En vivo no lo lleva.
- Cambiar de pestaña reemplaza la entrada del historial: el gesto de volver de Android sale de la reunión de una vez.
- Cabecera: «13/12 · Publicada» (o «Borrador», «Cancelada», «Finalizada»), botón «Editar» y «⋮» con Compartir programa, PDF y WhatsApp. En las demás pantallas de la reunión «Compartir programa» también va dentro de «⋮»; en el editor, en el «⋮» de la barra de abajo, para no tener dos.
- Una reunión cancelada no tiene «En vivo» ni «Cierre».
- Las tareas van siempre en el pliegue «Tus tareas»: abierto si hay pendientes, cerrado con «todo hecho», sin pliegue si no hay.
- Sin título «Cronograma» sobre la lista ni aviso de «Filtro activo»: la pestaña y el filtro marcado ya lo dicen. Los tres filtros van en una línea a 360 px.

**Puestos (`/cobertura`)**
- Se abre en la próxima reunión del mes, aunque no le falte nada o no tenga puestos; recuerda la elegida al recargar o volver.
- Estado de la reunión: «Completo» con reborde verde, «Falta 1» / «Faltan N» en amarillo, «Sin puestos» en gris. Los opcionales no cuentan.
- «Para atender» abre la pestaña Personas de la reunión; muestra 5 y el resto en «Ver las N».
- El título de las tres pestañas es «Calendario», igual que el menú.
- Sin puestos no hay tarjeta con etiqueta y botón: una sola fila «Sin puestos · Abrir reunión» que se toca entera.
- «Contenido por equipo» (vista y editor) muestra los equipos con bloques; el resto va en «Ver los otros N equipos».


### Preparar · Personas en una pantalla — etapa 3.1 (25/11/2026)

Reemplaza las descripciones de Personas como «puerta» o lista de enlaces (líneas anteriores de este archivo). Personas es una sola pantalla con secciones, en este orden: resumen («5 de 7 confirmados», «N críticos»), tres números filtrables por `?estado=` (Confirman · Pendientes · No pueden; «Aún no lo sé» cuenta en Pendientes; se cuentan todos los puestos, también los opcionales) y «N puestos sin asignar»; «Estado por equipo» con la cobertura existente (no es «Equipo listo», eso es de 6.1); «Puestos por equipo» con Asignar o Reemplazar en la misma fila, reemplazos en vivo, solapamientos y responsables de actividades; «Respuestas» (quien responde por otras personas, sin necesitar permiso de asignar); «Contenido por equipo»; y «Participantes». Cada sección aparece solo si su lectura responde; una que falla dice «No se pudo cargar…» y no se confunde con falta de acceso. Los formularios vuelven a Personas (`back=personas`). No enlaza a `puestos`, `participantes`, `equipos/[teamId]` ni `/confirmaciones`; esas rutas siguen existiendo hasta que no queden referencias. Sin clases ni tokens nuevos. Derivado: el propietario debe confirmarlo (filas como tarjetas de puesto, sin barra de cobertura repetida). **Filas plegadas (06/12/2026, aprobado por el propietario sobre la maqueta `docs/wireframes/acortar-pantallas`):** «Reemplazos», «Solapamientos», «Responsables de actividades» y «Participantes» son filas plegadas de 44 px (la misma de un equipo) que dicen su estado sin abrirse en una píldora que no se parte: verde «ninguno abierto» / «N con excepción» / «todos confirmados», ámbar «N abiertos» / «N por revisar» / «N sin confirmar», gris «ninguno todavía» (un pliegue cerrado nunca esconde un problema). «Respuestas» es una fila por persona (nombre, puesto y actividades, píldora de estado): la primera abierta, o la persona recién guardada, las demás se abren al tocar; se ven 5 y el resto queda tras «Ver las N» (N es el total). No hay acordeón exclusivo: un `name` compartido cerraba la fila recién guardada. Sin colores ni tokens nuevos. Puestos (`/cronograma/[id]/puestos`) conserva los bloques abiertos hasta su turno. Medido a 360 px como Admin: 14 737 → 3 945 px. **Confirmaciones (06/12/2026):** usa la misma fila por persona (componente compartido `PersonResponseRow`): la primera abierta, las demás al tocar, todas a la vista (no hay «Ver las N»: es la lista); 9 168 → 1 970 px. Huecos 16 bajo el título y 8 entre filas. **Línea de estado «Qué falta» (06/12/2026, maqueta `docs/wireframes/estado-reunion`):** en Preparar › Programa, bajo el título y sobre las pestañas, una tarjeta-botón (la `.people-summary` de Personas) dice «Faltan N requeridos» con los primeros puestos y «N crítico(s)», o «Todo cubierto» con «Lista» en verde; es la misma cuenta que «N de M confirmados» de Personas (los opcionales no cuentan; con un crítico pendiente no hay verde). Al tocarla abre la hoja «Qué falta» (`DetailSheet`): «Por resolver» con un enlace por puesto («Resolver» / «Asignar») a su fila de Personas, con el filtro que abre su equipo, y «Ya resuelto» con los equipos completos. Solo la dibuja quien puede leer los puestos (Admin y Responsable de programa en la base de prueba); una lectura que falla la esconde. En Personas no se repite: allí la tarjeta de resumen es la línea. Queda fuera de esta entrega, y no está en la hoja: «Recomendados» (responsable de participación) y «Sin pedidos de reemplazo abiertos».


### Preparar: íconos, «Te toca» y caras — etapas 3.3 y 3.2 (26/11/2026)

**Pestañas.** Programa y Personas llevan un ícono de `lucide-react` de 18 px (`aria-hidden`; el nombre sigue siendo el texto): Programa `LayoutList`, Personas `Users`. Música (`ListMusic`) y Material (`Library`) quedan decididos para 7.2. Son los íconos de `nav-icons.ts`. **Reemplazado el 07/12/2026 (etapa E4): la fila de pestañas de la reunión es solo texto, sin íconos.**

**«Te toca».** Arriba de los momentos, solo en Preparar, es el `AssignmentCard` de «Ahora» de Inicio: solo la asignación propia pendiente, con Confirmar / «No puedo»; vuelve a Respuestas. Si la lectura falla dice «No se pudo cargar tu asignación…».

**Caras.** En Personas, cada equipo muestra `Avatar sm` con iniciales y `.face-dot` con el tono de `answerChip` (verde confirmó, amarillo pendiente, rojo no puede), un chip «N por confirmar» (cuenta personas) y la leyenda con texto; el punto nunca va solo. Reglas nuevas al final de `globals.css` con los tokens existentes (`--dot-size`, `--status-*`, `--panel`). Derivado: el propietario debe confirmarlo (dónde va «Te toca», vuelta a Respuestas, solo iniciales, ícono de Material).


### Cierre — etapa 3.4 (26/11/2026), rehecho el 07/12/2026

Aprobado con Revisión de flujo y boceto. Reemplaza el diseño anterior.

- **Reunión terminada**, en este orden: «Cerró X» bajo el título (solo quien lee toda la reunión), recap (duración, actividades, servidores), «Se pasó de tiempo» y «Para la próxima reunión» si hay, «Participación», «Observaciones recibidas» si hay, «Feedback del equipo» (solo Admin) y el pliegue «Cómo funciona».
- **«Participación»:** una frase («Los confirmados cuentan como presentes. Corregí lo que fue distinto.») y un pliegue cerrado por equipo, más «Participantes» e «Invitados» solo si hay. El pliegue dice cuántas personas y cuántas corregidas. Una fila por persona («puesto · estado») abre una hoja con Estado, Nota, Guardar e Historial. Guardar cierra la hoja, marca «Guardado» en la fila y no mueve la pantalla; un rechazo queda dentro de la hoja (`KeepForm`). Quien no puede registrar ve en el pliegue los puestos, sin formulario.
- **No se muestra al terminar:** «Necesitan atención», «Vivo» ni los bloques vacíos. El Responsable ve «Recap de tu equipo» en una o dos líneas y «Participación de tu equipo» abierto.
- **Antes de terminar** (solo quien planifica): «Necesitan atención», «Por equipo» y «Vivo».
- **Servidores:** solo a quien lee toda la reunión; para el resto el número sería el de los nombres que ve.
- **Sin nada para leer:** «No hay datos de cierre para mostrar» con «Ver el programa».
- **Feedback:** sin tarjetas dentro de la tarjeta; respuestas en lista y los pendientes en «Sin responder (N)».
- **Un solo cierre:** «Ver cierre ›» desde la pestaña En vivo; `/resumen` de una reunión terminada y la vieja `/participacion` llevan a Cierre. Una reunión terminada no ofrece enviar observaciones.
- Cada sección se dibuja solo si su lectura responde; un «Forbidden» no es un error ni «nadie asistió».


### Mejoras visuales, etapa E4 (La reunión) — 07/12/2026

- **Una sola fila de pestañas** (opción 6, `.reunion-tabs`, nombre accesible «Secciones de la reunión»): «Programa · Personas · Música · Material · En vivo · Cierre», solo texto, sin íconos, para que entre a 360 px. Si no entra, la fila se desliza de costado; ninguna pestaña se achica. Ya no hay fila de momentos ni fila de Preparar (`.reunion-sub`).
- **Cada pestaña sale solo si tiene algo que mostrar** (decisión del propietario: «Sí, ocultarlas»):
  - Personas, Música y Material siguen las reglas de antes.
  - «En vivo», desde que la reunión se publica.
  - «Cierre», desde el día de la reunión para quien planifica, y cuando terminó para el resto.
  - En una reunión cancelada no sale ninguna de las dos.
  - La pantalla en la que estás siempre aparece marcada, aunque se llegue por enlace.
  - La regla solo decide la fila: quién puede entrar a En vivo y Cierre no cambia.
- **Los filtros dentro de una pantalla son chips** (`.filter-chips`: contorno, píldora de 44 px, la activa rellena), no botones ni una segunda fila de pestañas. Se aplicó a los dos filtros de Personas («Confirman · Pendientes · No pueden» y «Pendientes · Todos»).
- **Cabecera de la reunión** (opción 2, `MeetingHeading`), la misma en Ver, Personas, En vivo y Cierre:
  - El título va en 30/800. Es una excepción a los 28 px que eligió el propietario («30»); el dibujo pedía 32.
  - Debajo, «Lun 07/12 · 23:30» en números tabulares y el estado con un punto: verde «Publicada», gris «Borrador» o «Finalizada», rojo «Cancelada». Sin hora, solo el día.
  - Las acciones de la pantalla («Editar», «⋮») van en la fila del título, a la derecha. Ya no hay un «⋮» suelto en su propia línea.
  - La hora sale de `start_local_time`: la de la versión publicada y, si no hay, la de la reunión.
- **Menú de abajo dentro de una reunión** (resto de la opción 6): queda marcada la sección desde la que se abrió la reunión, la misma a la que vuelve «‹» (`?volver=`); sin origen, la de Cronograma. Si esa sección no está en la barra, se marca «Más». Fuera de una reunión, el menú no cambió.
- **Programa como línea de tiempo** (opción 3, aprobada el 07/12/2026):
  - Cada actividad crece con su duración: 3 px por minuto, con un mínimo de 56 px y un tope de 180 px (`--block-minutes` en la fila). Los encabezados y lo plegado no cambian.
  - Arriba de la lista, la barra «Armado» con «N de M con responsable». Cuenta las actividades con al menos un responsable; los encabezados y el tiempo libre no cuentan (propietario: «A»). Solo la ve quien puede editar la reunión, porque la base no le muestra a un integrante los responsables de otros y la cuenta le daría 0.
  - El filtro «General · Mi equipo · Mi programa» usa chips en una fila (`.filter-chips.agenda-chips`, botones con `aria-pressed`). No lleva números, como el boceto de la auditoría, porque con números no entra a 360 px. La elección sigue sin pasar a la dirección.
  - Una sola línea vertical: las actividades dentro de una sección ya no suman su propio borde. El color por tipo (música, prédica, foro, descanso) pasa al borde del nodo; el punto que pisaba la hora no se dibuja en la línea de tiempo.
  - Con cinco pestañas, la fila de la reunión usa texto de 14 px para que «Cierre» entre a 360 px; con seis, se desliza de costado.
  - **Símbolo de atención** (propietario, 07/12/2026: «Si hay algo que la persona debe ver pone un símbolo de atención», «Solo si entra y no rompe todo»). Lleva el triángulo amarillo de `StatusPill` lo que la página ya trae: una nota entre equipos sin leer («Sin leer» y «Abrir nota», que la marca como leída) y «Tus tareas» con pendientes. La confirmación de tu turno sigue en «Te toca». Los cambios desde la última visita quedan afuera porque necesitan migración.



### Mejoras visuales, etapa E5 (Personas y cobertura) — 07/12/2026

- **Tono de cada equipo:** sale del id del equipo (`teamTone` en `src/lib/team-tone.ts`), uno de los seis `--team-N`, siempre el mismo y sin migración (lo recomendado en la decisión abierta 1 del plan). Dos equipos pueden compartir tono; por eso el tono va siempre al lado del nombre. **Reemplazado el 08/12/2026 (propietario): los tonos se reparten por el orden de los equipos (`teamTones`, ver «Mejoras visuales, etapa E1»); `teamTone(id)` queda solo de respaldo.**
- **«Estado por equipo» (opción 7; el 08/12/2026 se unificó con «Puestos por equipo» en una sola lista «Equipos», ver «Pantallas de la reunión: revisión del 08/12/2026» › Personas):** cada fila lleva un anillo de 44 px en el tono del equipo con «confirmados/requeridos» en el centro (800, tabular; el lector oye «3 de 4 confirmados»), el nombre, la cobertura en palabras y con su color de siempre («Cobertura completa», «Cobertura baja», etc.: el color nunca va solo) y debajo qué falta («Falta Bajo», «Faltan A, B y 1 más», «Nadie confirmó») junto al estado del contenido. Abajo van las caras de quienes confirmaron (iniciales del avatar) y un hueco punteado por cada lugar requerido sin confirmar; entran cuatro lugares y el resto se cuenta con «+N». Las caras son decorativas: lo que falta ya está dicho en texto. Los puestos opcionales no cuentan, como en la regla de cobertura.
- **Sección de cada equipo:** en Personas de la reunión, el título del equipo lleva delante un punto del mismo tono que su anillo.


### Mejoras visuales, etapa E9 (Cierre) — 08/12/2026

- En escritorio (≥1024 px), los botones de la tarjeta destacada de Inicio tienen su propio ancho, como mínimo 12rem, y no ocupan toda la tarjeta. En el celular siguen apilados a todo el ancho.
- **Calendario, celdas del mes en escritorio (08/12/2026):** desde 1200 px con puntero fino cada reunión es un chip de una línea con solo el nombre y elipsis («● Ensayo de m…»; borde = cobertura, punto = tipo), máximo 2 por celda y la línea «+N más» si hay más. Los chips son texto, no enlaces: toda la celda es el único objetivo (≥ 44 px) que selecciona el día, y su nombre accesible lista la hora, el nombre y el estado de cada reunión. La hora y el resto del detalle viven en el panel del día. Las filas miden unos 78 px para que un mes de 5 semanas entre en 1280×800. En celular no cambia.
- **Un solo «Agregar actividad» en el editor de escritorio (08/12/2026, propietario):** el botón aparece una vez, arriba de «Actividades», junto a «Tiempo libre», «Encabezado» y «Bloque predefinido…». Se quitó el botón con borde que estaba debajo de la lista. El celular no cambia.


### Pantallas de la reunión: revisión del 08/12/2026

- **Programa (/ver):** la fila de una actividad nombra al invitado sin su rol («40 min · Invitado: Ramiro Luque · Programa»); el rol sigue en el detalle de la actividad («Invitado · Predicación»). La altura de cada fila sigue creciendo con la duración (regla de la línea de tiempo). Las notas de una reunión las leen solo quienes confirmaron su lugar en ese equipo.
- **Personas:** una sola lista de equipos («Equipos»). La fila plegada de cada equipo es su tarjeta de cobertura (anillo, nombre, «Equipo listo», cobertura en palabras, lo que falta y las caras); al abrirla se ven sus puestos. Ya no hay «Estado por equipo» aparte de «Puestos por equipo». El nombre del equipo va en una **pastilla de su tono** (opción C: tinte `--team-N-bg`, texto `--team-N`, 20/700). «Reunión cerrada · solo lectura» va arriba, antes del resumen, y «Cómo funciona» al final de los puestos. «Crítico» y «Requerido» son etiquetas de 24 px sin borde. Los títulos plegados van en 700 y su pastilla de estado baja de renglón en vez de partir el título. El referente de un grupo nuevo se elige con el buscador estándar (`PillPicker`), no con una lista de todas las personas.
- **En vivo (seguimiento, propietario, 08/12/2026):** (1) mientras la sesión en vivo corre, el encabezado de la reunión dice «En curso» en lugar de «Publicada» (en todas las pestañas); al terminar vuelve a «Finalizada». (2) El enlace de la tarjeta «Ahora» dice «Abrir el control ›» si la persona puede manejar el en vivo (permiso `operate_live`, no un rol) y «Pantalla completa ›» si no; ambos van a `/en-vivo/[id]`. (3) Bajo la hora, «Sigue: <actividad> · HH:MM» con el inicio recalculado de la próxima actividad; antes de empezar dice «Primero: <actividad> · HH:MM» con la hora planeada, y la línea se omite si no hay próxima. (4) «quedan N min» es una línea chica y gris (14 px, `--muted`) junto a la hora real: «Empezó HH:MM · quedan N min». (5) En «Ver todo el programa» la actividad actual muestra su hora real de inicio, no la planeada; las siguientes conservan la hora recalculada. (6) Antes de empezar, bajo «Todavía no empezó», «Empieza a las HH:MM». «Te toca» y el estado terminado no cambian.
- **Observación (propietario, 08/12/2026):** (1) el encabezado es el de las demás pestañas de la reunión (nombre en el h1, «Dom 20/12 · 10:00 · estado» y las pestañas con En vivo activa); «Enviar una observación» es el título de la tarjeta del formulario. (2) La ayuda («Le llega a Coordinación y Admin. No tiene respuesta.») va dentro de la tarjeta, bajo el título, en gris de 14 px. (3) «Actividad (opcional)» es una lista con «Toda la reunión» primero y las actividades del programa (sin tiempo libre); con el en vivo corriendo viene marcada la actividad en curso. Se guarda el nombre de la actividad, igual que antes. (4) Tras enviar, «Observación enviada.» lleva «Volver a En vivo ›». (5) Con la reunión cerrada el aviso dice «Esta reunión ya terminó.» o «Esta reunión se canceló.» más «Ya no se pueden enviar observaciones.», sin ayuda ni formulario. Sin colores ni tokens nuevos.
- **Compartir programa (propietario, 08/12/2026):** (1) el subtítulo lleva el mismo estado que el encabezado de la reunión («En curso» con el en vivo corriendo, «Publicada», «Finalizada»…), no un «Publicada» fijo. (2) El interruptor bloqueado dice «Nombre del bloque · Fijo» (en gris, en una sola línea hasta 320 px). (3) «El PDF usa solo la versión publicada.» se dice una sola vez, arriba (en el aviso de cambios sin publicar o, sin borrador, en una línea gris); se quitó «Solo programa publicado.» sobre «Ver vista previa». (4) Quien ve la reunión pero no puede compartir y abre /compartir por URL va al programa (/ver); una reunión inexistente o no visible sigue dando «no encontrada». Sin colores ni tokens nuevos.
- **Participantes (pliegue de Personas):** «Cómo cuentan en la cobertura» sin el número en el título; la fila dice la función solo si no se llama igual que el bloque («Bienvenida», no «Bienvenida · Bienvenida»); «Historial de respuestas» aparece desde la segunda respuesta; el motivo se pide como «Si marcó que no podía, ¿por qué participa igual? (opcional)»; el botón dice «Agregar persona» o «Agregar grupo» según lo elegido, y «Crear grupo» va con borde (un solo primario por pliegue). El título de un vacío dentro del pliegue sigue en 800.
- **Fila de participante (propietario, 08/12/2026, «la variante 2»):** cada participante es una fila plegada, en el orden del programa. Arriba va la hora y el bloque en 16/700; abajo, la persona (con la función si no repite el bloque, «Ref.:» del grupo o «sin cuenta») y a su derecha el estado. Al abrirla: «Responder por Camila» con «Confirmó» y «No puede» (los dos con borde, mitad de ancho cada uno), o, si ya respondió, quién y cuándo («Confirmó Martín · 8/12 10:20») y un solo botón «Cambiar a «No puede»» o «Cambiar a «Confirmado»». Abajo, «Nota» plegada (se abre sola si ya tiene texto y se guarda con la respuesta) y «Quitar» en texto rojo a la derecha. Cuando la fila mide menos de 15rem de ancho, la pastilla muestra solo su símbolo (✓ confirmado, ⚠︎ pendiente, ✕ no puede) y la palabra queda para el lector de pantalla. Medido: fila cerrada 65–75 px y abierta 186 px, a 360 y a 320 (antes, la tarjeta medía 343 px).
- **Buscador de personas y equipos (`PillPicker`, toda la app):** un solo rótulo visible, la leyenda («Persona», «Referente (opcional)»); la etiqueta del buscador queda solo para lectores de pantalla.
- **Resumen y Cierre (propietario, 08/12/2026):** (1) en la reunión abierta la fecha aparece una sola vez, en una línea («Lun 07/12 · 20:00 · Publicado»); la fecha larga de las pestañas se quita. (2) Cada asunto de «Necesitan atención» es un enlace a donde se arregla: un puesto sin confirmar lleva a Personas con su filtro de estado, una tarea a «Mi equipo» en esa reunión y «Sin responsable» a la tarjeta de ese equipo en Personas. La fila lleva la pastilla de estado a la izquierda, el título en 600 con el equipo debajo en gris y un › a la derecha; toda la fila se toca. (3) La fila mide unos 56 px (antes 78 a 91). (4) La pastilla dice el estado con colores de estado y 24 px de alto: «Vencida» en rojo (la fecha límite pasó y no está hecha; se decide por la fecha, nunca por el título), «Por confirmar», «Pendiente» y «Sin responsable» en amarillo. (5) «Puestos» y «Tareas» son dos fichas lado a lado, las de «Actividades» y «Servidores» del cierre: rótulo chico, número grande («0/1» confirmados, «0/2» tareas necesarias hechas) y una línea corta («1 pendiente» en amarillo; «necesarias hechas» en gris). Un conteo en cero no se dibuja. (6) Cada ficha es un enlace (› arriba a la derecha) y no hay botón «Ver puestos». (7) La tarjeta se llama «En vivo» y «Abrir en vivo» es un botón con borde. (8) En el cierre, si En vivo no se usó, el número grande es la duración planeada con «planeado · En vivo no se usó» (no «0 min · duración real»). (9) En «Participación», cada equipo es una fila plegada de unos 52 px con su nombre en la pastilla de su tono (`team-tone-pill`, mismo orden que Personas) y el conteo al lado, corto cuando hay correcciones («3 · 1 corregida», «7 · 2 corregidas»; el lector de pantalla oye «3 personas, 1 corregida») y con palabras si no las hay («4 personas», «1 persona»); «Invitados» y «Participantes» llevan pastilla neutra. (10) Dentro de un equipo abierto, cada persona ocupa todo el ancho y el › queda siempre en el borde derecho. (11) «Sin responder (19):» es un solo párrafo con los nombres unidos («A, B y Z.»), no una lista de filas.


### Compartir una reunión — 09/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **Compartir una reunión (decidido 09/12/2026):** una sola pantalla `/cronograma/[id]/compartir` con «Enlace público» («Copiar enlace» y «Compartir por WhatsApp», de contorno) arriba y el PDF debajo, que arranca en «Público»; «Ver vista previa» es el único primario. El ⋮ de «Ver» tiene una sola entrada «Compartir» que lleva ahí. La pantalla sigue el Estándar de pantalla (`usesPageStandard`).

## Parte 8 · En vivo

La consola, el seguimiento y la vista escenario. Siempre en tema oscuro.

### En vivo siempre oscuro — 08/12/2026

Decisión del propietario: «En vivo va siempre oscuro».

- Las dos pantallas de En vivo usan el tema oscuro aunque la app esté en claro. Son la de seguimiento (`/cronograma/<id>/en-vivo`) y la consola (`/en-vivo/<id>`).
- El tema oscuro cubre la página entera: también la barra superior, el menú lateral y la barra de abajo.
- Al salir de En vivo, la app vuelve al tema que eligió cada persona. El tema guardado no cambia.
- Cómo funciona: la página lleva la marca `<ForceDarkTheme />`, y `tokens.css` le aplica los tokens de `.dark` con `:root:has([data-force-dark])`. No hay script ni parpadeo.
- Medido con el tema claro activo, a 360 y a 1280 px, con admin e imus: el contraste da 0 fallas.
- **Excepción a la regla de títulos:** en el celular, el título de la consola («En vivo · Domingo completo») mide 16 px y va en una línea que se corta con «…». La regla general pide 28 px. Lo decidió el propietario el 08/12/2026 (opción B): en el escenario, lo que importa es el reloj, y cada píxel arriba de él cuenta. `scripts/auditar-diseno.mjs` lo sigue marcando como `texto-titulo`; en esta pantalla no es una falla.
- **«Planificado vs. real»** (panel lateral de la consola) es un título de sección: 20 px y peso 800, como pide la regla 11. Antes el `<strong>` dentro del resumen de peso 600 llegaba a 900, que está fuera de la escala. Decisión del propietario del 08/12/2026, opción A.
- **Auditoría, regla 6 (acento):** `scripts/auditar-diseno.mjs` cuenta el amarillo y el rojo como una sola familia, la de urgencia, como pide la sección Urgencia. Ya no marca `acento-familias` en el resumen de Personas. Decisión del propietario del 08/12/2026, opción A.


### Inicio del vivo en otro día — 03/12/2026

Pedido y aprobado por el propietario. Al tocar «Iniciar reunión», si la reunión no es de hoy (zona horaria de la iglesia), la barra de acciones muestra arriba de los botones un aviso a todo el ancho: «Esta reunión es del domingo 13 de diciembre, no de hoy. Una vez iniciada no se puede volver atrás.» Usa los tokens de aviso existentes (`.live-start-warning`); «Confirmar inicio» no cambia de nombre.


### Mejoras visuales, etapa E7 (Vivo) — 07/12/2026

- **«Ahora» en violeta (opción 8):** la actividad en curso usa los tokens `--live-now-*` en lugar del marino de énfasis (dentro de la tarjeta se redefinen las variables `--emphasis-*`, así todo lo que ya pintaba la tarjeta cambia junto). El tiempo que queda va a 64 px en un celular de 360 (`clamp(3rem, 17.8vw, 5rem)`), 800 y tabular; la línea de abajo y la barra no cambian de contenido.
- **Sobretiempo:** la tarjeta conserva el fondo `--live-over-bg` y la letra pasa a `--text`, para que se lea sobre ese fondo claro.
- **Vivo siempre oscuro:** decidido por el propietario el 08/12/2026 («En vivo va siempre oscuro»); ver la sección de abajo.


### Vivo, revisión 09/12/2026 y 10/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **Vivo, revisión 09/12/2026 (decidido):** control: título en una línea y debajo «19:16 · termina 21:01 · En línea»; «Vista escenario» con texto; el reloj dice «quedan 7:59 de 8 min»; en «Sigue» la voz de cada canción solo si hay alguien asignado (nunca «Sin voz»); «Después» alineado con el margen interno de las tarjetas; «Soltar el control» pasa al ⋮ de la barra de abajo. Vista escenario: el desfase dice «+27 min» / «−5 min» para entrar a 360 px. Aire 16 entre secciones en el control y en la pantalla de quien sigue el vivo. Si en la barra de abajo no entra «Siguiente: {actividad}», el botón muestra «» {actividad}» (el nombre accesible sigue diciendo «Siguiente: …»). Cuando la actividad se pasa de tiempo, «AHORA» usa `--live-over-tag-fg` sobre el rojo (blanco en claro, fondo en oscuro) para llegar a 4.5:1; lo que sigue y arranca ya dice «ya», nunca «en 0 min»; «Prepararse» es un recuadro de esquinas chicas (`--radius-sm`), no una pastilla. En la vista escenario, ir atrasado un minuto o más pinta la pastilla de ritmo en rojo (estado «late»), nunca en verde. Construido 09/12/2026. En la vista escenario «Ahora» va en su propio recuadro (fondo `--panel`, borde `--card-edge`, esquinas `--radius`, 16 por dentro; si se pasa de tiempo, borde `--live-over-line`) y «Sigue» queda afuera, más quieto (10/12/2026). **10/12/2026:** en la vista escenario, si la pastilla del ritmo («Pasado 4 h 31 min») no entra junto a «AHORA», baja a su propia línea y se lee entera; nunca se corta. En el ⋮ de la barra, «Cerrar reunión» va sola bajo su propio separador y en `--danger`, y el grupo de «Finalizar actividad sin avanzar», «Sincronizar ahora» y «Soltar el control» lleva el rótulo «Control». Construido 10/12/2026.

## Parte 9 · Música y Recursos

Canciones, Setlist, Alabanza y Materiales.

### Canciones: letra e íconos — 16/11/2026

En `/canciones` cada canción muestra «Con letra» o «Sin letra» (aviso con texto, tono pendiente) y dos íconos de 44 px, Spotify y YouTube, con nombre accesible; sin enlace quedan apagados y sin acción. El enlace de acordes pasa a «Acordes ↗». La letra se despliega en la lista (con «Copiar letra»). Quien escribe música ve «Cargar letra» / «Editar letra» (máximo 20000 caracteres, `save_song_lyrics`); quien solo lee ve «Música tiene que cargarla.». Los íconos usan `currentColor`, sin colores de marca fuera de `tokens.css`. Referencia: `docs/informes/wireframe-canciones.html`.


#### Recursos › Canciones: filtros (aprobado 06/12/2026)

Bajo el buscador va un pliegue «Filtros» (resumen de lo activo o «Ninguno»; abierto si hay filtros) con tres grupos: **Etiqueta** (Todas · Música · Coro), **Letra** (Todas · Con letra · Sin letra) e **Intérprete** (selector + «Aplicar»), y «Limpiar filtros» a ancho completo. No existe la pastilla «Coro y Música»: una canción con ambas etiquetas aparece en Música y en Coro. Las pastillas van centradas; etiqueta de grupo a 16 de lo anterior y 8 de sus pastillas; filtros a 8 del buscador y 16 de la lista. La lista muestra 10 canciones y el resto va en «Ver las N canciones» (se abre sola si la ficha abierta está dentro); la paginación de 50 se mantiene.


### Ficha de canción, tramo 2: acordes y tono — etapa 7.4 (27/11/2026)

La ficha de cada canción (Recursos · Canciones) lleva arriba los chips **Tono · BPM · Etiqueta** —sin chip vacío: si el dato falta, ese chip no se dibuja— y debajo las pestañas **Letra · Acordes · Video · Historial** (`.enlaces-tabs`). La canción abierta y su pestaña viven en la dirección (`?song=` y `?ficha=`), como en «Recursos», y la lista sigue siendo una fila con ▶. «Letra» es lo de siempre (con «Copiar letra» y la edición de Música); «Acordes» muestra el cifrado por secciones y, para Música, el formulario con el **tono en que está escrito**; «Video» reúne Spotify, YouTube y el «Acordes ↗» externo; «Historial», las últimas cinco reuniones publicadas.

**El cifrado es texto de la canción:** acordes entre corchetes dentro de la letra y las secciones en una línea que empieza con `#` («# Intro», «# Verso 1», «# Coro»). Una línea sin corchetes es letra y no se transporta. Los acordes se guardan una sola vez y **cada reunión elige solo el tono**: en el repertorio de la reunión cada canción trae **«Tono de esta reunión»** (los 26 tonos de siempre más «Sin tono») y el cifrado **ya transportado** al tono elegido. Si falta el tono en que está escrito el cifrado o hay un acorde que no se entiende, el cifrado se muestra como está con el aviso de la línea y el corchete culpables: nunca a medias ni con un transporte inventado.

**Privacidad:** los acordes siguen siendo de Música (Responsable, Integrante) y Administración; quien no escribe música ve «Los acordes son de Música.» y ningún formulario, y su portada no muestra el chip de tono. Multimedia, Sonido Stream y la copia compartida del repertorio siguen sin acordes ni tono escrito.

**Sin clases ni tokens nuevos:** se reutilizan `.enlaces-tabs`, `.song-flags`, `.pill`, `.notice` y el `pre` del repertorio; ningún color literal. Derivado a confirmar por el propietario: el formato de secciones con `#`, la regla del acorde sin corchetes y el aviso en vez del transporte cuando falta un tono.


### Alabanza: la tarjeta en el programa y la carga en Música — 27/11/2026 (rama `codex/alabanza`)

Radio de acción: la actividad de alabanza dentro del programa y la pantalla de carga del equipo de Música. Wireframe de referencia: `design/wireframes/alabanza/01-lista-en-la-tarjeta.html` (el propietario eligió la variante A).

- **Tarjeta de la actividad (cerrada):** título («Alabanza y adoración», editable), «Responsable: …» con el nombre que Música marcó para ese día, y **el listado de canciones siempre visible**. Cada línea es el título y lleva una marca **solo si falta algo**: chip destacado «Sin letra» y marca suave «sin voz». Las canciones completas quedan limpias. El pie conserva «N canciones · M sin voz principal» y abre el detalle.
- **Detalle (al tocarla):** responsable del día, equipo, y por canción: título, voces con su nombre corto, si tiene letra y los enlaces de YouTube y Spotify. Es donde se administran las voces: hasta tres por canción, con «+ voz» y el tope visible.
- **Pantalla de carga en Música**, en este orden: 1) «Equipo del día» (quiénes van a estar y quién lidera; opcional, con un aviso que deja hacerlo después, y sin campos obligatorios); 2) las canciones en el orden de siempre; 3) las voces de cada canción; 4) un panel «Antes de salir» **siempre visible** con la falta de letra destacada y el editor de letras ahí mismo, la falta de enlace como línea secundaria y opcional, y una aclaración libre. La salida es un enlace normal: nunca bloquea.
- **En vivo:** la tarjeta «Sigue» muestra la canción y su voz de la misma forma que hoy: nombre corto («Carla D.»), «Voz asignada» cuando hay alguien que quien mira no puede nombrar, y «Sin voz» cuando no hay ninguna.
- **Cómo NO se hace:** no se reconoce la actividad por el título; no se usa `meeting_blocks.kind` (el editor lo reescribe en cada guardado); no se muestra la letra ni los acordes en la tarjeta ni en «Sigue»; no se carga la alabanza desde el programa.



### Setlist, tarjeta de canción, Materiales y «Agregar a…» — 09/12 y 10/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **«Agregar a…» por canción (decidido 09/12/2026):** en Canciones, Recursos y Contenidos cada canción lleva un botón chico «+» (44 px, nombre accesible completo, por ejemplo «Agregar “Canción” a Ensayo de mañana»); la reunión de destino se nombra una sola vez arriba de la lista («Agregar a {reunión} · {fecha}», con «Elegir otra reunión…»). El «+» es un botón fantasma (sin borde), igual de liviano que el ícono de reproducir que tiene al lado; quien no puede agregar no ve ni la línea ni el «+». Construido el 09/12/2026.
- **Setlist, subpantalla de la reunión (decidido 09/12/2026):** la pantalla que se llamaba «Repertorio» se llama «Setlist» y usa la cabecera de subpantalla: «‹ {reunión}» arriba (vuelve a la reunión), `h1` «Setlist» con el ⋮ al lado, una línea chica con fecha y hora y el estado de lo compartido, y sin las pestañas de la reunión. Aire 16 bajo la cabecera, como el resto del Estándar. Construido 09/12/2026.
- **Tarjeta de canción del Setlist (decidido 09/12/2026):** arriba el título con un ⋮ («Subir», «Bajar», «Quitar canción»); debajo los grupos Tono, Voces y Cifrado, con el mismo estilo de rótulo, 8 px dentro de cada grupo y 16 entre grupos; todos los campos de 44 px y el botón de cada fila alineado abajo con su campo; en Voces, «Quitar voz»; un solo «Guardar» para tono y voces. Construido 09/12/2026.
- **Materiales: acceso y estado (10/12/2026):** la pestaña «Material» de la reunión también aparece para Programa y Admin (quienes pueden abrir «Material de Multimedia»), aunque todavía no haya nada cargado, para que puedan cargar el primer enlace; el equipo de Multimedia mantiene su regla de verla solo si hay algo. En Recursos › Materiales, la tarjeta de cada reunión suma, para quien puede abrir el material, «2 bloques nuevos · 1 preparado» a continuación de la fecha. Construido 10/12/2026.

## Parte 10 · Personas, equipos y agenda pública

Fichas de persona, equipos, Mi área y lo que ve quien no tiene cuenta.

### Ficha de persona: «Equipos» — 03/12/2026

Una fila por equipo (nombre, funciones debajo, rol en pastilla gris) que abre una hoja con «Rol», funciones, «Quitar del equipo» y «Ver el equipo»; la última fila es «Agregar equipo». No se listan los equipos sin relación con la persona.

Aprobado el 05/12/2026: «estar en el equipo» y «tener acceso» van juntos. «Quitar del equipo» saca de la lista y también el acceso; sumar a alguien con cuenta le da acceso de Integrante (aquí y en Equipo). Un Responsable solo lo puede quitar quien puede sacarle el rol, y la pantalla lo dice. Cambiar el rol de un Responsable pregunta antes. Cada acción tiene su aviso («Rol guardado.», «Persona sumada al equipo.», «Persona quitada del equipo.», «No había cambios para guardar.»). La hoja de un equipo tiene un solo botón principal. Una confirmación abierta desde una hoja se dibuja **dentro** de la hoja.


### Equipo (`/mi-area/equipo`) — 03/12/2026

- «‹ Mi equipo» arriba, título sin párrafo, pestañas y los equipos como pastillas (`.team-pills`).
- «Personas del equipo» primero; termina en «Agregar persona»: una hoja que pregunta cómo («Ya tiene cuenta», «Invitar por correo», «Enlace o QR»; componente `SheetMenu`).
- Quien está en el equipo sin cuenta aparece al final de «Personas del equipo», con «Sin cuenta» (o «Sin cuenta · invitación pendiente») y sin acciones (aprobado el 03/12).
- «Reuniones habituales» es una fila de «Gestión del equipo» para quien gestiona el equipo y no puede abrir Ajustes de reuniones: solo las de su equipo, sin elegir alcance (aprobado el 03/12; formulario compartido `MeetingBaseForm`).
- «Gestión del equipo»: lo poco frecuente como filas que abren una hoja. Lo vacío no se dibuja y una sola opción no se pregunta.
- Disponibilidad: un solo formulario «Consultar fechas»; el origen de las fechas son pastillas y «Para qué función» va plegado.
- «Quitar como Responsable» pregunta antes («¿Quitar a … como Responsable?», «Quitar»); la persona queda en el equipo como Integrante y el aviso lo dice (aprobado el 05/12).

### Mi área (`/mi-area`) — revisada entera el 02/12/2026

Pantalla revisada de arriba a abajo contra el Estándar de pantalla (antes solo tenía la base compartida): una sola frase bajo el título («Ves todos los equipos porque sos Admin.»), «Tu próximo paso» sin repetir el progreso que ya muestra «Estado del equipo», pastillas «Necesaria», «Opcional», «Pendiente» y el estado del equipo en gris (el único acento es «Vencida», en rojo), tarea vacía sin explicación, textos largos de «Editar» y «Cancelar tarea» en un pliegue «Cómo funciona», «Indicaciones por bloque» sin la frase explicativa, título de reunión a 8 de su primera tarjeta y botón «Guardar» alineado con su campo. Medida a 360 px en claro y oscuro: sin desborde y contraste AA sin fallas.

**Tareas (decidido 02/12/2026).** Cada tarea tiene un solo pliegue, «Editar o cancelar» (o «Editar» / «Cancelar tarea» según el permiso): formulario de edición, luego «Cancelar tarea» y «Eliminar tarea» como bloques separados por una línea fina de 16 de aire, cada uno con su campo «Motivo» a la vista y su botón de contorno, y «Cómo funciona» una sola vez al final. «Editar o cancelar» y «Agregar tarea» son filas de 44 px con línea fina arriba. «Guardar cambios» es de contorno; «Agregar tarea» conserva el botón primario. La opción elegida de «Estado del equipo» se marca como un chip activo (relleno primario), no en amarillo. Una persona sin tareas ve el estado vacío estándar («Sin tareas en esta reunión») con «Ver mis asignaciones» como botón, no un enlace subrayado en la tarjeta de énfasis (tenía contraste 1,45:1).

**Puestos, propuestas e indicaciones (decidido 02/12/2026).** «Indicaciones por bloque» es un pliegue de 44 px por bloque (contenido repetido va en acordeón; los 10 bloques de un domingo pasaron de unos 2000 px a unos 500), con una pastilla gris «Con indicación» si el equipo ya dejó una. En «Puestos», el contador «0/2» y las respuestas «Pendiente» y «Confirmado» van en gris; solo «No puede» conserva el rojo. En «Propuestas de Coordinación», «Aceptar» y «Rechazar» son de contorno, la pastilla «Necesaria» es gris y el aviso de cómo funciona va en un pliegue. Medido en Domingo completo (Multimedia) a 360 px: 3253 → 2056 px con una propuesta, sin desborde, contraste AA sin fallas en claro y oscuro.

**Prueba por rol (05/12/2026).**
- «Tu próximo paso» es solo una tarea de quien mira (primero las necesarias) y su título lleva a la tarea; sin tareas propias no hay tarjeta.
- «vos marcás tus tareas» solo a quien tiene alguna.
- «Cancelar tarea» y «Eliminar tarea» preguntan antes.
- «Proponer a» abre sin nadie elegido y lista solo a quien tiene cuenta; si no hay nadie, lo dice.
- Guardar una indicación vuelve a su bloque, abierto, con el aviso adentro. Ninguna acción suma pasos al «Atrás».
- Un formulario rechazado oculta el aviso de la acción anterior.
- Un equipo no se marca «Lista» con tareas necesarias sin hacer: el botón queda atenuado y abajo dice «Para marcarlo «Lista» falta 1 tarea necesaria.» (o «faltan N tareas necesarias.»). Las opcionales, canceladas o eliminadas no frenan.
- Equipos del selector: los propios primero y después por el nombre que se ve.


### Descripción del rol al elegirlo — etapa 6.2 (25/11/2026)

Debajo de cada selector de rol (nivel por equipo y «Rol especial» en la ficha de la persona; nivel y «Rol especial» en el alta) aparece, al elegirlo, el nombre del rol, su frase y un desplegable «Ver todo lo que puede» con la lista completa. Es texto `muted`; el desplegable usa `.personas-advanced`. El texto sale de `describeRole` (`src/lib/area-roles.ts`), no está escrito en la pantalla. En el área Coordinación se titula «Integrante de Coordinación» / «Coordinador de reunión». Pastor no tiene descripción (no hay frase decidida). Derivado: el propietario debe confirmar la tabla de facultades por rol.


### Mejoras visuales, etapa E8 (Agenda pública) — 07/12/2026

- **Cabecera (opción 16):** la próxima reunión va en la tarjeta de énfasis marino, con el rótulo «PRÓXIMA REUNIÓN» (mayúscula permitida dentro de la tarjeta de énfasis), el día, la hora de inicio y «Agendar» / «Cómo llegar» en la letra de la tarjeta. Sigue sin mostrar cuánto dura la reunión.
- **«El programa» a la vista:** debajo, las actividades públicas de esa reunión con su hora (800, tabular), separadas por líneas finas, y «Ver horario completo» como botón de texto. Salen de la misma lectura pública de antes (`public_agenda`): ni personas ni notas internas. Las reuniones siguientes quedan en una fila cada una.
- **Iglesia, título y serie (08/12/2026):** el rótulo dice «Próxima reunión · {iglesia}»; debajo va el título de la reunión en 20/800, con la serie en gris claro al lado («· Serie»). Salen de `public_meeting_header`, solo de reuniones publicadas; si la lectura falla, la tarjeta queda como antes. «Agendar» usa el título.


## Parte 11 · Proceso, historial y referencias

Cómo se revisa una pantalla, auditorías, referencias, documentos relacionados y el registro de la UI en el celular de noviembre. **Las secciones «UI en el celular, Fase 0 a 7» son de noviembre: lo que choca con una regla posterior (el borde lateral de 3 px de los avisos, «Aún no lo sé», los íconos de pestañas) quedó reemplazado y manda lo de las Partes 1 a 10.**

### Revisión de flujo — antes de tocar una pantalla (aprobada el 03/12/2026)

Pedido del propietario tras Equipo, la ficha de persona y Ajustes de reuniones. Primero se revisa cómo se usa la pantalla; recién después el aspecto (`Estándar de pantalla`) y los textos (`Cómo compactar`). Se responde con evidencia (código y app), en este orden:

1. **Para qué se entra y quién.** La tarea de cada rol que la ve, y cuál es la frecuente. Lo frecuente queda primero y a un toque; lo raro, detrás de una fila o un pliegue.
2. **Cómo se llega y cómo se vuelve.** Todas las entradas (menú, enlaces, redirecciones) y cuántos toques son. Sin entradas muertas ni vueltas a una pantalla distinta de la de origen.
3. **Qué se repite en la pantalla.** El mismo dato, texto o acción dos veces.
4. **Qué se repite en otras pantallas.** Si lo mismo se gestiona en dos lugares, se elige un dueño y el otro enlaza.
5. **Qué sobra o se puede unir.** Bloques vacíos, datos que nunca cambian, formularios siempre abiertos, pasos que pueden ser uno.
6. **Permisos.** Quién ve la entrada, quién entra y quién puede cada acción: tienen que coincidir (nada que termine en «no encontrado» o «sin permiso»). Manda la base, no la pantalla. Si un permiso se otorga o se explica en dos lugares, se unifica.
7. **Nombres.** La misma cosa se llama igual en todas las pantallas (`scripts/mapa/check.mjs`).

**«Nueva reunión» (04/12/2026):** quien edita reuniones y además lidera un equipo elige con chips «General» / «De mi equipo» (un formulario por vez, abre «General»). Arriba, «‹ destino» según el origen (`?volver=inicio|calendario`, si no Cronograma). A la vista, una frase; lo demás en «Cómo funciona» al pie. Un rechazo no borra lo elegido; elegir la reunión habitual pone su horario (editable); con «Repetir cada semana» se rechaza, porque una serie no la guarda. **Avisos (05/12/2026):** fecha pasada, otra reunión a esa hora (en la de equipo, otra del mismo equipo) o empezar dentro de otra no bloquean: se dicen juntos y se confirman con «Crear igual», con «Ver» a la reunión que ya está. El aviso rojo y sus opciones van juntos, justo arriba del botón principal.

**Errores dentro de un panel (05/12/2026, «Ajustes de reuniones»):** un rechazo no cierra el panel ni borra lo escrito; el aviso rojo va dentro del panel, bajo el botón, y dice qué falta («Elegí al menos un día.»). Se usa `KeepForm`. «Cambio guardado» se muestra una vez: no vuelve al recargar. También en Equipo («Crear un equipo», formaciones). Mirando la disponibilidad de un equipo que no se gestiona, el título lo nombra y no se muestran las pestañas «Personas» y «Formaciones».

**Cuando el propietario pide revisar el flujo de trabajo (regla del 04/12/2026)** se recorren los siete puntos completos, y como mínimo se contesta por escrito: **de dónde viene** cada entrada y cada dato (y a dónde se vuelve), qué **se repite en otras páginas**, y qué **callejones sin salida** hay (sin vuelta, vacíos sin acción, enlaces a «no encontrado» o «sin permiso»). Con un punto sin mirar, la revisión se informa como parcial; no se da por hecha. Además, la página se **prueba en la app con cada rol** (Admin, Coordinación, Responsable de equipo, Integrante y Pastor): qué ve, qué puede hacer y qué le pasa si entra por un enlace que no le corresponde; se informa rol por rol.

**Tres reglas que van siempre juntas (regla del propietario, 04/12/2026).** Revisar una pantalla es pasarle, sin que lo pida: (1) esta Revisión de flujo, (2) «Cómo compactar un texto largo» y el resto del Estándar, y (3) la **prueba con todos los roles**. La tercera es probar cómo funciona la pantalla, no solo que cargue: cada acción, filtro, pestaña y estado (borrador, publicada, cancelada, historial, vacío) con Admin, Coordinación, Responsable de equipo, Integrante y Pastor, con datos ficticios que le den a cada rol algo que ver. Un rol o una acción sin probar deja la revisión como parcial y se dice cuál.

**Entregable antes de cambiar código:** hallazgos con su propuesta, boceto si cambia la disposición y tabla de textos antes/después; se dice qué no se verificó. Se cambia lo aprobado y se cierra midiendo la pantalla entera.


### Auditoría de CSS y componentes — 20/11/2026

Revisión completa de `globals.css` (6164 líneas), `share-program.css`, `offline` y de los componentes. Los colores ya los vigila `tests/design-tokens.test.ts`; esta pasada miró lo demás (espaciados, radios, tipografía, pesos, sombras, capas, movimiento, íconos, estilos inline y vocabulario).

**Estado:** espaciados, radios y pesos ya estaban casi todos tokenizados (quedaban unos 25 literales por tramo, no cientos).

**Corregido (reemplazo por token de valor idéntico):** `font-weight: 600` y `400` pasan a `--weight-strong` y `--weight-regular` (11 reglas); `border-radius: 999px` a `--radius-pill` (7); transición de pestañas a `--duration-press` y `--ease-out`; `.enlaces-pill` a `--text-sm` (estaba en 13 px, bajo el piso de 14 px); el menú de acciones de `/cronograma/[id]/ver` ahora usa tres puntos verticales; se quitaron «Supabase» e «instancia» de textos visibles.

**Pendiente de decisión o de refactor con tests (no se tocó):**

| Tema | Detalle | Por qué se difiere |
|---|---|---|
| `44px` / `48px` sin token | ~150 ocurrencias; propuesta `--touch-target` | Unos 14 tests leen el literal como texto (`touch-targets`, `design-tokens`, `editor-phase1`, `calendar-*`, `modal-polish`…); hay que migrar CSS y tests juntos |
| Geometría de sombras y `z-index` literales | `0 8px 24px var(--shadow-medium)` repetida; z-index 1/2/3/4/5/15/19/20/30 sueltos | Proponer `--elevation-*` y una escala `--z-*`; los tests de la barra de acciones leen el 19 |
| Escala de tamaños de ícono | 63 usos de `size={N}` con 12 que se apartan (Clock de marca 25/25/23, Plus 16/18, Monitor 14/18/20, ArrowLeft 18/20) | Es decisión de diseño: solo existe `--icon-size-block` |
| Breakpoints | 700/701/720/767/768/1023/1024/1100/1450 | CSS no admite `var()` en `@media`; los tests leen `(max-width: 700px)` literal. Solo se pueden consolidar y documentar |
| Radio 16px, `outline: 2px`, porcentajes de `color-mix` | repetidos 4-6 veces | Proponer `--radius-emphasis`, `--focus-ring`, `--emphasis-*` |
| Espaciados fuera de escala | 38/42/40/13/10/20 px en `.main`, controles y bloques | Hay que mirarlos en pantalla; cambian el aspecto |
| `.tarjeta-note` con `border-left: 3px` | DESIGN.md pide como máximo 1 px | Cambia el aspecto: decisión del propietario |
| `[aria-invalid="true"] { … !important }` y `.shell:not([data-preview="mobile"])` ×29 | Especificidad forzada | Varios tests dependen de esos selectores |
| ~65 `style={{}}` inline en 29 archivos | ~45 forzados (`listStyle`, `whiteSpace`, `marginTop` 20/24); ~20 dinámicos legítimos | Pasarlos a clases del sistema; `marginTop: 20` fuera de escala es decisión de diseño |
| Vocabulario | «Planificación» usado como rol; «Repertorio» frente a «Música por reunión»; «Agenda pública»; «Supabase Auth» en un aviso de administración | Confirmar con el propietario qué nombre y qué permiso |
| Test del piso de 14 px | `design-tokens` solo detecta `1[0-3]px`, no `rem` | Endurecer el regex para que cubra rem |


### Referencias visuales

Las copias durables, el alcance de aprobación y los PDFs fuente (`docs/design/`, `.impeccable/`) se retiraron del árbol el 03/11/2026 y siguen en el historial de git: `git show 72af62e:docs/design/crono-azul-pdf/README.md` ([DECISIONS](docs/DECISIONS.md#limpieza-del-árbol--03112026)). Cada imagen tenía un sidecar con prompt y alcance. La aprobación de una maqueta no aprueba cada icono, cifra ficticia, sombra o textura incidental generada.

Maquetas aprobadas (archivos de `` en el commit `72af62e`; ya no están en el árbol):

- Tareas B ajustada: `jerarquia-tareas-media-v2.png`.
- Inicio de Producción: `inicio-produccion-media-v3.png`.
- Configuración PDF: `compartir-programa-config-v2.png`.
- Detalle de tarea: `detalle-tarea-media.png`.
- Escritorio sin Más: `tareas-escritorio-media-v2.png`.
- Vivo móvil: Ahora arriba y Sigue debajo según A52; no se adopta la alternativa que ubicaba Sigue arriba.


### Dudas abiertas del documento — 10/12/2026

Lo que la segunda pasada encontró y que no se puede resolver sin una decisión del propietario. No cambian ninguna regla hasta que se decidan.

1. **Título de sección: 20/700 o 20/800.** «Estándar de pantalla» y «Patrones de pantalla» piden 20/700; Inicio, Avisos, los vacíos y «Planificado vs. real» usan 20/800 (etapa E1: «pantalla por pantalla»). Decidir si el 800 pasa a todas.
2. **Borde lateral de 3 px en `.tarjeta-note`** contra la regla de 1 px como máximo (pendiente en «Auditoría de CSS y componentes — 20/11/2026»).
3. **Tabla «Aire» de «Patrones de pantalla»** (24 entre cabecera y contenido, 24 entre tarjetas) contra el Estándar (16 y 8): rige solo para las pantallas sin migrar; falta la lista de las que quedan para retirarla.
4. **`PREPARAR_ICONS` en `src/components/meeting/meeting-nav.tsx`** ya no se usa (las pestañas son de solo texto): ¿se borra?
5. **Historial en otro archivo.** El registro de las Fases 0 a 7 y las etapas E1 a E9 podría pasar a `docs/DESIGN-HISTORIAL.md`, dejando acá solo las reglas vigentes; hoy se cita por nombre de sección y habría que actualizar esas citas.

### Documentos relacionados

Todos son historial o complemento; ninguno define valores ni reglas por su cuenta. Si contradicen este documento, manda este.

| Documento | Rol |
|---|---|
| [MOBILE-UX](docs/MOBILE-UX.md) | Contrato de interacción móvil y consulta, vigente como complemento |
| [GUIA-VISUAL](docs/GUIA-VISUAL.md) (sus imágenes, `docs/design/visual-guide-v1/`, se retiraron del árbol) | Propuesta visual del 18/10, histórica |
| [BOOTSTRAP-DESIGN](docs/BOOTSTRAP-DESIGN.md) (la salida `design-system/reference/ui-ux-pro-max.generated.md` se retiró del árbol) | Skills instaladas y salida del generador (violeta/dorado), **no aprobada** |
| [UX-AUDIT](docs/archivo/UX-AUDIT-2026-10-20.md), [UX-HARDENING](docs/archivo/UX-HARDENING-2026-10-20.md), [UI-SECOND-PASS](docs/archivo/UI-SECOND-PASS.md), [CIERRE-UX](docs/archivo/CIERRE-UX-2026-10-21.md) | Auditorías y cierres de la segunda pasada |
| [UX-EXPLORATION](docs/archivo/UX-EXPLORATION-2026-10-20.md), [UX-FOLLOWUP](docs/archivo/UX-FOLLOWUP-2026-10-20.md), [UX-SKILLS-REVIEW](docs/archivo/UX-SKILLS-REVIEW-2026-10-21.md), [UX-WIREFRAMES-INTEGRALES](docs/archivo/UX-WIREFRAMES-INTEGRALES-2026-10-21.md) | Exploraciones y wireframes |
| [MATRIZ-UI](docs/MATRIZ-UI.md) | Matriz de cobertura y marca «Crono US» |
| [Unificación Códex](docs/UNIFICACION-CODEX.md), [Continuidad](docs/archivo/CONTINUIDAD-CODEX-2026-10-28.md) | Acuerdos A01–A65 y cómo retomar |


### UI en el celular, Fase 0 y 1 — 24/11/2026

Aprobada por el propietario con los wireframes `docs/informes/wireframe-ui-celular-*.html` (cartel «Decisión» de cada pantalla). Plan: [PLAN-UI-CELULAR.md](docs/PLAN-UI-CELULAR.md). Sin colores ni tokens nuevos.

**Piezas comunes** (y de qué biblioteca sale cada una): `DateTile kind="weekday"` («Dom 22», sobre `.date-tile`); `StatusPill`/`ChipPill` con los chips de `src/lib/status-chip.ts` (amarillo pendiente, rojo vencida o no puede, reborde verde confirmado, gris sin dato; ícono de `lucide-react` y texto, nunca solo color); `TapList`/`TapRow` (fila entera tocable con flecha, `next/link` y `lucide-react`, objetivo de 44 px); `RequestCard` (tarjeta de pedido, fecha + título + acciones). No se sumó ninguna dependencia.

**Pantallas:**
- *Cobertura › Puestos* (parte 1, 7, Mi propuesta): una sola tarjeta con el porcentaje, chip del crítico arriba a la derecha, «sin responder» en amarillo y «no pueden» en rojo; «Para atender» en filas tocables con recuadro de fecha, detalle («Faltan 7 · 1 crítico · 1 no puede») y porcentaje en su color.
- *Respuestas › Confirmar* (parte 1, 3, Mi propuesta; cambia lo aprobado el 17/11): tarjeta de pedido; por puesto, «Confirmar» principal y más ancho, «Aún no lo sé» y «No puedo» en la misma fila; «Pendiente» pasa a chip; el historial va una vez, plegado, al final de la tarjeta.
- *Inicio* (parte 1, 1, Mi propuesta): «Para vos» en filas tocables con ícono por tipo y chip (pendiente amarillo, vencida roja); la fecha del próximo bloque se dice una vez (recuadro con el día; la fecha completa queda para lectores de pantalla); la barra de progreso muestra su pista aunque esté en 0 y «Sin empezar» va a la derecha.
- *Inicio del integrante* (parte 2, 1): «Te toca Guitarra · Música» en la tarjeta de participación y «Tus próximas fechas» fuera de «Después», en recuadro con el día y el estado de cada una. No existe la línea «Te lo pidió…».
- *Inicio del responsable* (parte 2, 2): tarjeta del equipo («3 de 5», barra, «Faltan Bajo y Voz 2», «Completar puestos»), con los datos de `coverage_matrix`; su propia respuesta queda en «Para vos».
- *Lista de pendientes*: «Ver todo» pasa a «Ver los N pendientes ›» (solo si hay más de 3) y abre `/inicio?pendientes=1` con todo lo de «Para vos», sin tope. Cambia lo aprobado el 16/11/2026.


### UI en el celular, Fase 2 — 24/11/2026

Parte 1 de los wireframes, pantallas 2, 4 y 6. Sin colores ni tokens nuevos; sin migraciones.

- *Cobertura › Calendario* (parte 1, 2, **Mezcla**): filtros en una fila («Todas · Principales · Equipos», solo para quien puede crear); la grilla del mes con puntos queda en su tarjeta y debajo la leyenda de tipos a la vista (`CalendarTypeKey`: un punto de color por tipo que hay en el mes; el borde del punto sigue siendo la cobertura y su explicación queda en «¿Qué significan los colores?»); el día elegido es una ficha (`DateTile kind="weekday"`, título «Martes, 24 de noviembre», «Sin reuniones» o la cantidad, y la pista «Tocá un día con punto para ver su agenda»); «Crear reunión» solo aparece para quien puede crear (`can_edit_meetings`); (la lista «Próximas reuniones» se retiró el 04/12/2026: ver «Cronograma y Calendario»); «Próximas reuniones» con «Ver todas ›» (a `/cronograma`) en filas tocables con ícono (`lucide-react` Users / Music para ensayo de equipo), fecha y hora y el porcentaje solo en su chip («Sin puestos» en gris). Piezas: `TapList`/`TapRow`, `ChipPill`, `DateTile`. **Ambigüedad resuelta:** el wireframe rotula la leyenda «Principal · Equipo · Otra», pero el punto de la app es el *tipo* de reunión (nombre y color elegidos por el equipo), así que la leyenda lista los tipos reales del mes. «Hoy» se mantiene junto a las flechas del mes.
- *Reunión › Preparar › Programa / editor* (parte 1, 4, **Mi propuesta**; cambia lo aprobado el 17/11): un solo estado de guardado en una línea (`StatusPill`; `editorSaveState` en `src/lib/editor/presentation.ts`): verde «Publicada · todo guardado», amarillo «Guardando…», «Cambios sin guardar», «Cambios sin publicar» o «Borrador · sin publicar». La barra de abajo sigue ese estado: con todo guardado el botón dice «Guardado ✓» y está apagado (con cambios vuelve a «Guardar ahora», principal); «Publicar» es el botón principal solo si hay algo que publicar. La fecha se dice una vez («Dom 29/11 · 10:00–12:17 · 137 min», `compactDate`) y la línea de fecha del encabezado de la reunión se oculta en el celular dentro de Preparar. La duración de cada fila es **texto** («30 min», `durationText`) y se edita en el detalle de la actividad («Editar actividad › Duración (minutos)»; ya no hay campo de minutos en la fila). **Arrastre:** se mantiene la agarradera `⠿` que dibuja la Mi propuesta y la pista «Arrastrá ⠿ para mover · tocá para ver»; el wireframe Mezcla hablaba de «mantener presionada la fila, sin agarradera visible», que no es la opción elegida. Sin cambio en `@dnd-kit` (arrastre por teclado y menú de mover intactos).
- *Reunión › Preparar › Personas* (parte 1, 6, **Mi propuesta** + «+ Asignar persona»): la pestaña Personas (`/cronograma/[id]/personas`) pasa de ser una lista de puertas a ser la lista. Arriba el resumen («5 de 12 confirmados», «Faltan Cámara 2 y Streaming») con `StatusPill` rojo «1 crítico» si hay un crítico sin confirmar; «Puestos por equipo» con una fila por puesto (`Avatar` con iniciales, nombre, «Música · Voz principal» y la respuesta con `ChipPill`/`answerChip`; el puesto vacío muestra el rol y «Asignar»); «+ Asignar persona» al pie. Resumen, lista, «Asignar» y «+ Asignar persona» salen solo si `can_staff_meeting` (el mismo permiso de `/puestos`); todos llevan a `/cronograma/[id]/puestos`, donde siguen los formularios de asignar, reemplazar y solapamientos (sin cambios). «Ver respuestas», «Participantes» y «Contenido por equipo» se conservan como filas; la explicación de reemplazos queda plegada («Cómo funcionan los reemplazos»). Lo que el wireframe dibuja y **no se hizo**: la foto de la persona (la lectura de puestos no trae su foto; hoy solo iniciales) y la hora en «Dom 22/11 · 10:00» (el encabezado de la reunión no la trae).


### UI en el celular, Fase 3 — 24/11/2026

Parte 1, pantalla 5 (**Mezcla**, sin hora por canción). Sin colores ni tokens nuevos; con una migración aditiva (`20261213090000_song_lead_voice.sql`, todavía sin aplicar a ningún Supabase).
- *Reunión › Preparar › bloque abierto*: la fila de una actividad con canciones lleva debajo un acordeón (`<details class="block-songs">`) con el resumen «3 canciones · 1 sin voz principal» (la parte que falta va en el amarillo de estado, `--status-yellow`, como «Sin responsable»). Abierto, lista las canciones numeradas con un selector «Voz principal de …» (primero las personas de esa actividad, después las demás; «Sin voz principal» es la opción vacía). Se cambia sin abrir el detalle. El acordeón vive dentro de la misma fila que mueve dnd-kit: la agarradera ⠿ y el menú ⋮ de mover siguen en la primera línea, así que reordenar no se ve afectado.
- *Reunión › Preparar › Programa / editor* (tira del cronograma; aprobado por el propietario el 02/12/2026): el control de arrastre pasa de botón cuadrado con borde (⠿) a **dos líneas sueltas «≡»** (icono `Equal`, estilo Google Maps), a la izquierda de la fila, sin borde ni fondo, color atenuado y acento mientras se arrastra. Mide 28 px de ancho × 44 px de alto (el alto táctil no se reduce). El texto de ayuda dice «Arrastrá ≡ para mover · tocá para ver». Las filas unidas por divisor quedan pendientes (ver PENDIENTES).
- Dato: `block_songs.lead_person_id` (opcional, FK compuesta con `org_id`). Viaja en el editor como `songLeads` (id de canción → id de persona), igual que `songKeys`, y se copia al duplicar una reunión con canciones. Queda listo para «Sigue» de En vivo (Fase 4).


### UI en el celular, Fase 4 — 24/11/2026

En vivo, tres pantallas. Sin colores ni tokens nuevos (se reutilizan `--coverage-yellow-*`, `--live-next-*`, `--warning-line`, `--wash`) y sin migraciones.
- *Parte 2, pantalla 8 · consola de Programa (Mezcla)*: «Sigue» es la tarjeta de la próxima actividad con su duración y «Responsable: …» (personas del bloque con el rol «Responsable»), el subbloque con las canciones numeradas y la **voz principal** de cada una a la derecha («Carla D.»; «Sin voz» en gris si falta); las canciones se leen del navegador con la sesión de la persona (RLS), así que si una columna o un nombre no se puede leer la tarjeta sigue sin ellos. «Después» queda aparte y más liviana: hora estimada, nombre y duración. La barra de abajo lleva el **⋮ a la izquierda de «Siguiente: …»** (no dentro de la tarjeta); el ⋮ es el `DropdownMenu` de Radix (`radix-ui`) y abre: «Enviar mensaje» y «Ver indicación del bloque» para todos; bajo «Solo Programa y Admin»: «Ceder el control» e «Interrumpir jornada»; y, aparte, lo que ya existía: «Finalizar actividad sin avanzar», «Sincronizar ahora» y «Cerrar reunión». «Enviar mensaje», la indicación, ceder, interrumpir y cerrar abren una hoja (`Dialog` de Radix, estilo de las confirmaciones); la «Indicación para en vivo» ya no va en la tarjeta: se ve desde el menú (del bloque en curso y del que sigue). No hay «Saltar esta actividad» ni «Cambiar la duración»: no existen esos comandos.
- *Parte 2, pantalla 9 · vista del Integrante (Mi propuesta)*, en `Reunión › En vivo`: «Ahora» con los minutos que quedan, «Te toca · hora · en N min» con la actividad y el puesto de la persona y «N canciones · primera: …», «Ver todo el programa» plegable y «Enviar una observación». Con la reunión cerrada muestra «Esta reunión terminó a las HH:MM. Gracias por servir.» y «Ver resumen ›», nunca un error de conexión.
- *Parte 3, pantalla 4 · sin conexión (Mi propuesta)*: un solo aviso ámbar arriba («Sin conexión · lo que ves es de las HH:MM. No podés avanzar hasta volver a conectarte.») con el botón **«Reintentar conexión»**, que vuelve a consultar el estado de la reunión sin esperar el sondeo; el contador se atenúa y dice «estimado», el estado del encabezado pasa a «Sin conexión» y «Siguiente» se reemplaza por «Esperando conexión…» deshabilitado. La franja gris global de «Sin conexión» no se muestra dentro de En vivo para no repetir el aviso.


### UI en el celular, Fase 5a — 24/11/2026

Cinco pantallas de la parte 2 del wireframe. Sin colores ni tokens nuevos (se reutilizan `--panel`, `--line`, `--wash`, `--primary-*`, `--danger`, `--coverage-yellow-fg`) y sin migraciones. Piezas reutilizadas: `TapList`/`TapRow` (fila tocable entera), `Avatar`, `DetailSheet`, `AreaPicker`, `SubmitButton`; librerías `lucide-react` (íconos) y el `<dialog>` nativo.
- *Pantalla 4 · Más (Mi propuesta)*: arriba «quién sos» (foto o iniciales, nombre y rol, sin correo) que abre Mi cuenta; cada grupo es una tarjeta de filas compactas con ícono y flecha; contadores donde hay algo pendiente (Notas sin leer en círculo, «N por aprobar» en Personas y equipos, solo Admin); «Cerrar sesión» es la última fila, en rojo y de un toque. Los contadores se leen aparte y, si fallan, simplemente no se muestran.
- *Pantalla 3 · Mi equipo (Mi propuesta)*: el equipo y la reunión se eligen en pastillas (los selectores siguen ahí, con su rótulo solo para lectores de pantalla), el estado es un control segmentado de tres partes donde se ve el elegido, sin la bajada confusa, y el estado vacío de Tareas explica para qué sirven. El botón «Equipo» pasó a llamarse **«Gestionar equipo»** (la gestión de integrantes de la Responsable sigue ahí).
- *Pantalla 5 · Personas (Mezcla)*: búsqueda y «Agregar» en la misma fila; pastillas con número (Todas, cada equipo, Sin equipo, Inactivas) y «Filtros» plegado con Equipo, Estado y Orden; filas con foto o iniciales, «Música · Coro» y solo se marca lo raro (Inactiva, Sin equipo, cuenta sin vincular, en amarillo); letra de sección al ordenar A–Z. De la mezcla **no se hizo** llamar/escribir desde la fila ni el índice lateral (ver PENDIENTES).
- *Pantalla 6 · Equipo abierto (Mi propuesta)*: «‹ Equipos», nombre, «N integrantes · Responsable: …», «Responsables» arriba y aparte de «Integrantes»; cada fila abre una hoja con la ficha del integrante (función y quitar del equipo) en lugar del desplegable «Gestionar integrante»; «Sin función» en amarillo.
- *Pantalla 7 · Mi cuenta (Mi propuesta)*: portada con foto grande, nombre, correo y «Cambiar foto»; cinco filas con su valor actual («Música · Teclado», «Correo y contraseña», «Tareas el día anterior a las 17:00») y cada una abre su bloque en una hoja (`<dialog>` nativo, el contenido viaja con la página); «Cerrar sesión» al final. Los avisos «Datos guardados» y similares se muestran en la portada porque la hoja se cierra al guardar.


### UI en el celular, Fase 5b — 24/11/2026

Parte 2 del wireframe, pantallas 10 a 13. Sin colores ni tokens nuevos (se reutilizan `--panel`, `--line`, `--accent`, `--primary-*`, `--muted`) y sin migraciones. Librerías: `lucide-react` (íconos) y el `<dialog>` nativo; piezas reutilizadas: `DateTile`, `StatusPill`, `SheetDialog`/`OpenSheetButton` (extraídas de `AccountSheet`), `SubmitButton`, `DraftForm`.
- *Pantalla 10 · Entre equipos › Notas (Mi propuesta)*: «+ Nota» arriba a la derecha, siempre a mano, que abre la hoja «Nueva nota» (mismo formulario y mismo borrador); carpetas en pastillas **Bandeja · Enviadas · Archivadas** (`?ver=`; el enlace viejo `?archivadas=1` sigue). Cada nota es una tarjeta entera tocable: «Para Sonido · Transmisión» en gris y «hace 2 h» a la derecha, el texto en negrita, «Vos · Domingo 22» abajo; la nota sin leer lleva un borde de acento a la izquierda (no un chip amarillo).
- *Pantalla 11 · Entre equipos › Pedidos (Mi propuesta)*: «+ Pedido» abre la hoja «Nuevo pedido» (la reunión más próxima queda elegida primero); pastillas **Me piden · Pedí yo · Resueltos** con número donde hay algo pendiente; cada pedido muestra la ficha de fecha, «Para/A equipo · reunión», el texto y un estado («Esperando», «Sin respuesta», «Resuelto» en verde solo cuando de verdad se resolvió). No se escribe quién lo pidió. «Pedí yo» es todo pedido pendiente que la persona no puede responder: la lista no dice quién envió cada fila.

- *Pantalla 12 · Biblioteca › Canciones (Mezcla)*: se saca la explicación larga; arriba «Canciones» con «Gestionar» (quien edita), un buscador con lupa (Enter busca) y pastillas Todas · Música · Coro · Coro y Música que se deslizan. Una canción es **una fila**: cuadrado con ♪ (sin imágenes ni colores nuevos), título, «Artista · BPM · usada 12 de noviembre», **▶** (abre el primer enlace que exista, Spotify o YouTube) y la fila se despliega con los botones Spotify, YouTube y Acordes ↗, quién la cargó, la letra con «Copiar» y, para Música, el formulario de la letra. Solo se marca lo que falta («Sin letra») o lo raro («Inactiva»). Íconos: `lucide-react`.
- *Pantalla 13 · Biblioteca › Contenidos (Mi propuesta)*: «Por reunión · Catálogo» queda segmentado y el período y el filtro se juntan en una sola fila de pastillas **Próximas · Con faltantes N · Pasadas**; cada reunión es una tarjeta con la ficha de fecha, el título (enlace a la reunión), «Borrador»/«Publicada» y un estado **Faltan N / Completo**, y debajo la lista de lo que hay (✓ Mensaje, ✓ Canciones (4)), lo que falta en amarillo (○ Sin canciones, ○ Falta mensaje, ○ N canciones sin letra) y lo que solo informa (· Anuncios (0), · Recursos (0) (opcional)). Las reuniones pasadas siguen compactas. No hay «Enlace de transmisión» porque ese dato no se calcula hoy.


### UI en el celular, Fase 5c — 24/11/2026

Parte 2 del wireframe, pantallas 14 a 17 (todas «Mi propuesta»). Sin colores ni tokens nuevos, sin migraciones y sin tocar datos, permisos, acciones ni la lógica de sesión. Librerías: `lucide-react` (íconos), `radix-ui` (el `AlertDialog` de `useConfirm`) y `cva` (`Button`); piezas reutilizadas: `TapList`/`TapRow`, `DateTile`, `Avatar`, `SheetDialog`/`OpenSheetButton`, `.folder-pills`, `useConfirm`, `Button`.
- *Pantalla 14 · Historial (Admin)*: «Quién hizo qué y cuándo.» Los tipos de acción son pastillas que se deslizan (**Todo** y los once tipos reales: Asignaciones, Bajas de equipo, Facultades…), las fechas van en una hoja («Fechas», con Desde y Hasta) y la lista son **frases en filas**, agrupadas por día argentino (**Hoy**, **Ayer**, luego la fecha): iniciales de quien lo hizo, «Se creó una asignación · Paula», «Carla · Música · reunión» abajo y la hora a la derecha. Ya no hay tabla ni los dos campos de fecha sueltos. Se mantienen los tabs Reportes · Historial · Diagnóstico y «Anterior/Siguiente».
- *Pantalla 15 · Agenda pública*: la tarjeta «Próxima» muestra solo día, hora y, si hay, «Ahora» y la actividad en curso; **se sacó la duración** (dato interno). «Después» son filas enteras con la ficha de fecha («Mié 2») y la hora. El acceso de servidores quedó chico y abajo («¿Servís en un equipo? Ingresar»). No se expone nada que antes no se expusiera.
- *Pantalla 16 · Cerrar sesión*: un diálogo «¿Cerrar sesión?» («Se borran los datos guardados en este celular. Para volver, entrás con tu correo.») con **Cancelar** en contorno y **Cerrar sesión** en rojo (`button-danger`), el mismo en Más, Mi cuenta y el menú de la cuenta. Un solo toque abre el diálogo y otro confirma; la sesión y la revocación de los datos locales son las de siempre.
- *Pantalla 17 · No encontrado / sin acceso*: dos estados con ícono en círculo: «sin acceso» (candado: de quién es y a dónde ir) y «no existe» (lupa: «Puede que la hayan borrado o cambiado de fecha», botón **Ir a Inicio**). El texto de reunión ya no culpa a la conexión.


### UI en el celular, Fase 6 — 24/11/2026

Parte 3 del wireframe. Sin colores ni tokens nuevos, sin migraciones y sin tocar datos, permisos ni acciones. Librerías: `lucide-react` (íconos) y `cva` (`Button`); piezas reutilizadas: `TapList`/`TapRow`, `OverflowMenu`, `.folder-pills`, `SubmitButton`.
- *Pantalla 1 · Avisos (Mi propuesta)*: título «Avisos» con «Marcar leídos» discreto a la derecha (si hay sin leer), pastillas **Sin leer N · Todos** (por defecto Sin leer; si no hay nada sin leer, Todos) y el calendario en el menú ⋮ («Agregar a mi calendario»). Primero **«Necesitan tu decisión N»**: la asignación que espera tu respuesta (Confirmar / No puedo) o el cambio pendiente de aprobar, con borde amarillo a la izquierda y sus botones; después **«Para saber N»**: cada aviso que solo informa es una fila entera (punto verde si está sin leer, título, detalle de hasta dos líneas y flecha) que abre donde lleva el aviso (puestos, notas, pedidos, la reunión). Los avisos que además tienen una acción propia (cambiar la respuesta, proponer un reemplazo) siguen siendo tarjeta, debajo de las filas. El filtro oculta lo leído pero la decisión de «solo el aviso más nuevo de una asignación se puede responder» se toma sobre la lista completa. No se pudo agrupar por reunión (la mezcla no elegida).
- *Pantalla 2 · Respuestas › Disponibilidad (Mi propuesta)*: un calendario del mes (lunes a domingo, ‹ ›) donde se **tocan los días en que no se puede servir**; los elegidos se pintan en amarillo, los ya guardados quedan tachados en gris (se quitan en «Días marcados») y los pasados no se tocan. Debajo, «Seleccionados: 14 y 21 dic», una sola nota y un solo botón **«Guardar N días»** (deshabilitado sin días). El rango «Desde / Hasta» sigue, plegado, como «Bloquear un rango de fechas» (vacaciones largas). El wireframe elegido es el **calendario**, no la lista de domingos con interruptor (esa era la mezcla). Los días se guardan uno por uno con la misma regla de la base (`add_unavailability`), así que permisos y límite no cambian. Librería: `lucide-react`.
- *Pantalla 5 · Invitaciones a equipos en Inicio (Mezcla)*: cada equipo es una **tarjeta de pedido** (la misma de Inicio: `request-card`) con las iniciales de quien invitó, «Carla Domínguez te invitó a Música» (el equipo va en el título para distinguirlas) y «Como Integrante · vence 19/12». Solo la **primera** tiene «✓ Aceptar» principal; las demás, en contorno; «✕ Rechazar» siempre en contorno. Arriba «Tenés 2 invitaciones» y abajo «Podés dejarlas para después.». Aceptar y rechazar siguen siendo por equipo y sin motivo. Librería: `lucide-react`.
- *Pantalla 6 · Tipos y plantillas (Mi propuesta)*: el título pasa a **«Plantillas»** con dos pestañas, **Reuniones** (plantillas de reunión, tipos de reunión, reuniones habituales y series) y **Tipos de actividad** (los tipos y las plantillas de bloque). Cada plantilla es una fila con su nombre y el resumen «6 actividades · 1 h 15 min» (la suma de lo que dura el cronograma principal); el texto de versión pasa dentro de la fila y ya no hay pastilla «v2». Los dos párrafos de arriba se juntan en una línea al pie («Los cambios valen para reuniones nuevas…»). Guardar o borrar un tipo de actividad vuelve a su pestaña. **No se hicieron** «+ Nueva» (la plantilla se crea desde el editor con «Guardar como plantilla») ni la mezcla («Duplicar», «Usar para una reunión»), que no se eligió.
- *Pantalla 7 · Cierre de la reunión (Mezcla: recap)*: cuando la reunión ya terminó, arriba aparece un resumen: tarjeta con la **duración real** en grande («1 h 15») y «duración real · plan 1 h 15 min» (tokens `--emphasis-*`), dos datos («Actividades 4/4», «Servidores N», este último solo si hay nombres visibles), «Se pasó de tiempo» con una tarjeta por actividad que superó el plan por 1 minuto o más (pastilla amarilla «+6 min» y barra plan/real) y «Para el próximo domingo» con las notas abiertas de esa reunión (hasta 5, con enlace a Notas para el resto). Todo sale de datos que ya existen (`get_live_snapshot` y `list_team_notes`): sin migración ni consulta nueva. Debajo siguen las filas «Resumen» y «Participación». **No se hicieron** «Compartir resumen» ni «Listo».


### UI en el celular, Fase 7 — 24/11/2026

Parte 3 (3 Registro, 8 Ingresar) y parte 4 (las siete pantallas de cuenta). **Autenticación: solo presentación y orden de pasos en el cliente**; las acciones de servidor, los callbacks, el proxy, los guards, la sesión y los mensajes genéricos no cambian. Sin colores ni tokens nuevos. Librerías: `lucide-react` (`Check`, `Circle`, `ChevronLeft`), `cva` (`Button`) y las piezas existentes (`SubmitButton`, `LogoutForm`, `Avatar`, `useHandSubmit`, `useFormFeedback`).
- *Ingresar (Mezcla)*: «Continuar con Google» es el **botón principal** (con «Un toque. Sin contraseña que recordar.» y el aviso de qué comparte Google), luego «o con tu correo» y **primero solo el correo** («Continuar con mi correo»); en el segundo paso el correo queda fijo («Cambiar correo») y aparece la contraseña con «Mostrar» dentro del campo y el botón «Ingresar». Es un paso **del cliente**: no se consulta nada al servidor entre los dos, y el envío es el mismo formulario con los mismos campos (`email`, `password`, `volver`) a la misma acción. Debajo, «Olvidé mi contraseña» (solo en el segundo paso), «¿No tenés cuenta? Crear cuenta» y «Ver agenda de reuniones»; se va el párrafo «¿Primera vez?…».
- *Cuenta eliminada o clave mala (Mi propuesta)*: el mensaje genérico de siempre («No pudimos ingresar. Revisá el correo y la contraseña.») va **debajo del campo de contraseña**, en rojo, con «¿Olvidaste tu contraseña?» al lado; no revela si la cuenta existe, está suspendida o fue eliminada. Sin el doble borde (foco + rojo).
- *Crear cuenta*: «‹ Ingresar», título «Crear cuenta» y botón «Crear mi cuenta» (distintos), una línea de contexto («Admin revisa tu cuenta, salvo que te hayan invitado.»), sin «campos con *» (todos son obligatorios) y pista corta («Mínimo 10 caracteres. Una frase larga es mejor.»). El botón y el mensaje del resultado van juntos en una barra pegada abajo, así el aviso se ve al enviar.
- *Recuperar contraseña*: «‹ Ingresar», «Te mandamos un enlace para elegir una nueva.», el error **debajo del campo y en rojo** (los formularios de cuenta llevan `noValidate`: ya no sale el globo nativo del navegador; el servidor valida igual que antes) y el botón fijo abajo.
- *Nueva contraseña*: «Para lucia@…», «Mostrar» en la fila de la etiqueta, la regla como **dos tildes que se prenden** («10 caracteres o más», «No es común», con la misma política pura del servidor; la prueba de filtraciones sigue al guardar) y un solo enlace de ayuda («¿El enlace venció? Pedí uno nuevo»). Botón «Guardar contraseña».
- *Confirmar correo*: sin «Ingresar» en el encabezado y con «¿No fuiste vos? Podés ignorar este mensaje.». **No muestra el correo**: la página no lo conoce hasta que se gasta el enlace.
- *Registro: completar datos*: «Paso 1 de 2», «Completá tus datos», una línea («Admin los revisa. Podés cambiarlos después.»), **la foto arriba** (opcional), nombre y apellido, teléfono y «Cuenta: …» al final; el cumpleaños pasa a Mi cuenta y solo se omite si no hay uno guardado (guardar nunca lo borra). Sin la leyenda «campos con *».
- *Estamos revisando tu cuenta*: un solo mensaje («Admin tiene que aprobarla. Cuando lo haga, ya podés entrar.»; **no promete correo**: hoy aprobar una cuenta no envía ninguno), la persona en una fila con «Editar», «Ver agenda pública» y «Cerrar sesión» discreto en rojo. Se van «Solicitud registrada» y el botón deshabilitado «Solicitud enviada»; «Solicitar acceso» solo aparece si todavía no se pidió.
- *Cuenta suspendida*: «Tu cuenta está suspendida», el correo y «No podés entrar por ahora. Admin suspendió el acceso. Hablá con tu responsable de equipo o con Admin.». **No** lleva «Pedir que revisen mi caso» (ver PENDIENTES).
