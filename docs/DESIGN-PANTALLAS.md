---
name: Crono US, diseño por pantalla
description: Especificaciones de cada pantalla de Crono US, con su fecha y origen. Las reglas generales y la identidad vigente (Tinta) están en DESIGN.md; los valores servidos, en src/app/tokens.css.
---

# Diseño por pantalla: especificaciones con fecha

> **Desde el 22/12/2026 las reglas generales viven en [DESIGN.md](../DESIGN.md).** Este archivo es el documento anterior completo: conserva las especificaciones de cada pantalla y las decisiones con su fecha y origen. Sigue vigente para el detalle de una pantalla; si choca con `DESIGN.md`, manda `DESIGN.md`. Los cambios nuevos de una pantalla se anotan acá, en su Parte; una regla que vale para toda la app va en `DESIGN.md`.

**Qué mirar en cada uno (29/12/2026):** los colores, el vocabulario y el menú vigentes están en `DESIGN.md`. Las partes 1 y 2 de este archivo describen la identidad anterior y quedan como historial. Las propuestas, auditorías y cierres anteriores están en «Documentos relacionados».

## Cómo leer este documento

Está ordenado de lo general a lo particular, como los sistemas de diseño de la industria (fundamentos → reglas → componentes → pantallas → proceso):

| Parte | Qué responde | Quién la usa |
| --- | --- | --- |
| 1 · Principios y fuentes de verdad | ¿De dónde salen los valores y cómo se llama cada cosa? | Todos |
| 2 · Fundamentos visuales | ¿Qué colores, tipografía, escalas, sombras y formas existen? | Diseño y código |
| 3 · Estructura y navegación | ¿Cómo se organiza la app y el menú de cada rol? | Diseño |
| 4 · Estándar de pantalla | ¿Qué cumple toda pantalla y cómo se mide? | Quien toca una pantalla |
| 5 · Componentes, estados y contratos | ¿Qué patrones y contratos de interacción hay? | Código |
| 6 a 10 · Áreas del producto | ¿Cómo es cada pantalla y qué se decidió para ella? | Quien trabaja esa área |
| 11 · Proceso, historial y referencias | ¿Cómo se revisa, qué se auditó y qué queda del historial? | Revisión |

**Cómo se lee.** Cada sección conserva su fecha y su origen (propietario, auditoría, etapa): son los registros de decisión que fundan la regla. Si dos reglas chocan, manda la de fecha más reciente y la más específica del área. Las «UI en el celular, Fase 0 a 7» (en `docs/DESIGN-HISTORIAL.md`) son el registro de la primera pasada de noviembre y las reglas de las Partes 1 a 10 las reemplazan donde choquen.

**Cómo se cita.** «DESIGN.md › Estándar de pantalla», con el nombre de la sección tal cual. Los nombres de sección no se cambian al reordenar: los citan documentos, pruebas y comentarios del código.

**Cómo se agrega un cambio.** Un cambio de UI aprobado por el propietario se registra en la Parte de su área, con fecha, en el mismo cambio que lo construye. Los colores y tamaños nuevos van primero a `src/app/tokens.css`, nunca acá solos.

### Índice

- [Parte 1 · Principios y fuentes de verdad](#parte-1--principios-y-fuentes-de-verdad)
  - [Estado y fuentes de verdad](#estado-y-fuentes-de-verdad)
  - [Reglas de uso](#reglas-de-uso)
  - [Vocabulario vigente — 18/11/2026](#vocabulario-vigente--18112026)
- [Parte 2 · Fundamentos visuales](#parte-2--fundamentos-visuales)
  - [Tokens por función](#tokens-por-función)
  - [Paleta «Grafito y Ciruela» ajustada — aprobada el 13/12/2026](#paleta-grafito-y-ciruela-ajustada--aprobada-el-13122026)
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
  - [Reuniones en computadora — 30/12/2026](#reuniones-en-computadora--30122026)
  - [Inicio en computadora — 31/12/2026](#inicio-en-computadora--31122026)
  - [Recursos en computadora — 31/12/2026](#recursos-en-computadora--31122026)
  - [Personas y Equipo en computadora — 31/12/2026](#personas-y-equipo-en-computadora--31122026)
  - [Bandeja y Mi servicio en computadora — 31/12/2026](#bandeja-y-mi-servicio-en-computadora--31122026)
  - [La reunión por dentro en computadora — 31/12/2026](#la-reunión-por-dentro-en-computadora--31122026)
  - [Materiales y Contenidos en computadora — 31/12/2026](#materiales-y-contenidos-en-computadora--31122026)
  - [Mi cuenta, Historial y Administración en computadora — 31/12/2026](#mi-cuenta-historial-y-administración-en-computadora--31122026)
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
  - [Deshacer el último cambio — 12/12/2026](#deshacer-el-último-cambio--12122026)
- [Parte 5 · Componentes, estados y contratos de interacción](#parte-5--componentes-estados-y-contratos-de-interacción)
  - [Do's and Don'ts](#dos-and-donts)
  - [Contratos de interacción vigentes](#contratos-de-interacción-vigentes)
  - [Pantalla sin conexión — 04/11/2026](#pantalla-sin-conexión--04112026)
  - [Componentes y bibliotecas preparados](#componentes-y-bibliotecas-preparados)
- [Parte 6 · Inicio, Avisos y Mi servicio](#parte-6--inicio-avisos-y-mi-servicio)
  - [Bandeja y simplificar por rol — adoptado el 21/12/2026](#bandeja-y-simplificar-por-rol--adoptado-el-21122026)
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
  - [Reunión › Personas: qué falta, quién no respondió y los equipos (22/12/2026)](#reunión--personas-qué-falta-quién-no-respondió-y-los-equipos-22122026)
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
  - [En vivo: nueve arreglos — 27/12/2026](#en-vivo-nueve-arreglos--27122026)
- [Parte 9 · Música y Recursos](#parte-9--música-y-recursos)
  - [Canciones: letra e íconos — 16/11/2026](#canciones-letra-e-íconos--16112026)
  - [Recursos › Canciones: filtros (aprobado 06/12/2026)](#recursos--canciones-filtros-aprobado-06122026)
  - [Ficha de canción, tramo 2: acordes y tono — etapa 7.4 (27/11/2026)](#ficha-de-canción-tramo-2-acordes-y-tono--etapa-74-27112026)
  - [Alabanza: la tarjeta en el programa y la carga en Música — 27/11/2026 (rama `codex/alabanza`)](#alabanza-la-tarjeta-en-el-programa-y-la-carga-en-música--27112026-rama-codexalabanza)
  - [Setlist, tarjeta de canción, Materiales y «Agregar a…» — 09/12 y 10/12/2026](#setlist-tarjeta-de-canción-materiales-y-agregar-a--0912-y-10122026)
- [Parte 10 · Personas, equipos y agenda pública](#parte-10--personas-equipos-y-agenda-pública)
  - [Ficha de persona: «Equipos» — 03/12/2026](#ficha-de-persona-equipos--03122026)
  - [Equipo: lo que falta (`/mi-area`) — 13/12/2026](#equipo-lo-que-falta-mi-area--13122026)
  - [Equipo › Personas, Formaciones y Disponibilidad (`/mi-area/equipo`) — 03/12/2026](#equipo--personas-formaciones-y-disponibilidad-mi-areaequipo--03122026)
  - [Mi área, hoy «Equipo» (`/mi-area`) — revisada entera el 02/12/2026](#mi-área-hoy-equipo-mi-area--revisada-entera-el-02122026)
  - [Descripción del rol al elegirlo — etapa 6.2 (25/11/2026)](#descripción-del-rol-al-elegirlo--etapa-62-25112026)
  - [Mejoras visuales, etapa E8 (Agenda pública) — 07/12/2026](#mejoras-visuales-etapa-e8-agenda-pública--07122026)
  - [Enlace de una reunión — 27/12/2026](#enlace-de-una-reunión--27122026)
- [Parte 11 · Proceso, historial y referencias](#parte-11--proceso-historial-y-referencias)
  - [Revisión de flujo — antes de tocar una pantalla (aprobada el 03/12/2026)](#revisión-de-flujo--antes-de-tocar-una-pantalla-aprobada-el-03122026)
  - [Auditoría de CSS y componentes — 20/11/2026](#auditoría-de-css-y-componentes--20112026)
  - [Referencias visuales](#referencias-visuales)
  - [Dudas abiertas del documento — 10/12/2026](#dudas-abiertas-del-documento--10122026)
  - [Documentos relacionados](#documentos-relacionados)
  - [Historial de la UI en el celular, Fases 0 a 7](#historial-de-la-ui-en-el-celular-fases-0-a-7)
  - [Arreglos antes de los testers — 26/12/2026](#arreglos-antes-de-los-testers-aprobados-el-26122026)
  - [Antes de los testers, tanda 2 — 26/12/2026](#antes-de-los-testers-tanda-2-aprobados-el-26122026)

## Parte 1 · Principios y fuentes de verdad

Qué es este documento, de dónde salen los valores y con qué palabras se nombra todo.

### Estado y fuentes de verdad

**Reemplazado por Tinta el 28/12/2026.** Los valores vigentes están en [DESIGN.md › Fundamentos visuales](../DESIGN.md#fundamentos-visuales) y en `src/app/tokens.css`; lo que sigue se conserva como historial.

**Identidad del 13 al 28/12/2026: Grafito y Ciruela, ajustada** (decisión del propietario). Reemplazó Tinta y celeste (25/11/2026). Claro: superficies grafito claro y acento ciruela. Oscuro: superficies grafito y acento ciruela claro. El lateral sigue compartiendo el fondo de la página; `--doc-blue` sigue siendo exclusivo del papel. Fuente: [DECISIONS.md](DECISIONS.md), «Paleta «Grafito y Ciruela», ajustada — 13/12/2026»; confirmada como identidad de la app el 14/12/2026 ([DECISIONS.md](DECISIONS.md#paleta-grafito-y-ciruela--14122026)).

**Estado de implementación:** `src/app/tokens.css` sirve Tinta desde el 28/12/2026. Las reglas de jerarquía, espacio y texto vigentes están en «Estándar de pantalla»; las pantallas que ya las siguen se listan allí. Las demás conservan el estilo anterior hasta migrarlas.

| Qué | Dónde |
|---|---|
| Valores: colores, sombras, escalas, movimiento; claro (`:root`) y oscuro (`.dark`) | `src/app/tokens.css` |
| Valores que necesita JavaScript (barra del navegador, manifiesto PWA, exportar imagen) | `src/lib/design-tokens.ts`, generado por `npm run design:sync` desde `tokens.css` |
| Catálogo vivo de tokens y componentes base | `/demo/sistema` |
| Guardia automática: falla ante un color literal fuera de `tokens.css`/`design-tokens.ts`, un token inexistente o un espejo desalineado | `tests/design-tokens.test.ts` |
| Referencias visuales y PDFs fuente | Retiradas del árbol el 03/11/2026; recuperables con `git show 72af62e:docs/design/crono-azul-pdf/README.md` ([DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026)) |


### Reglas de uso

- Componentes y pantallas referencian los tokens de color, espacio y tipografía. Los tamaños que cumplen un rol propio, como el escenario de En vivo o la vista impresa, llevan un token de ese contexto.
- `LinkTabs` comparte la navegación por pestañas de Administración, Cobertura, Entre equipos, Personas y Recursos. Cada pantalla define los enlaces que puede mostrar. La selección se comunica con `aria-current`.
- Después de tocar tokens, corré `npm run design:sync` para actualizar la salida para JavaScript. El build comprueba que coincida. La instantánea manual `design/tokens.json` se retiró.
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

- **Un estado, un nombre** (02/12/2026). Estado de una asignación, en tercera persona: **Confirmado · Pendiente · No puede · Aún no sabe**. En primera persona, en la tarjeta de quien responde: «No puedo» (y «Aún no lo sé», de vuelta desde el 13/12/2026). No se usan «Confirmó», «Confirmada», «Por confirmar», «Pendiente de confirmar», «Asignado sin responder» ni «No disponible» para una asignación. Lo vigila `tests/vocabulario-estados.test.ts`. «No disponible» y «Sin responder» quedan para la disponibilidad por fecha, que es otro concepto.

**Nombres vigentes desde la etapa 2.2** ([decisión del 25/11/2026](DECISIONS.md#nombres-campana-y-rol-25112026)), sin cambios de permisos:

| Qué se nombra | Texto visible |
| --- | --- |
| El equipo que arma la reunión | Coordinación («queda registrado para Coordinación») |
| Responsable de ese equipo | Coordinador de reunión |
| Integrante de ese equipo | Integrante de Coordinación |
| Pestaña de la reunión con los bloques en orden | Programa (no cambia) |
| Campana y bandeja `/avisos` | Avisos |
| Pantalla `/respuestas` | Responder |
| Rol especial de quien pastorea | Pastor (nunca «Consulta») |
| Pestaña de `/personas` con las invitaciones | Invitaciones (nunca «Accesos») |
| Barra de abajo (nombres cortos, decisión del 20/11/2026) | Inicio · Responder · Mi servicio · Equipo · Reuniones · Pedidos · Más |
| Biblioteca musical y de material | Recursos (pestañas Canciones · Materiales · Contenidos reutilizables) |
| Equipos de formación y estado de preparación | Formaciones · Equipo listo |


**«Responder» y «Avisos» (aprobado 13/12/2026, sobre capturas):** reemplaza lo escrito antes en este documento cuando dice «Avisos» para `/respuestas` o «Notificaciones» para `/avisos`. Los enlaces que llevan a responder dicen «Responder» (no «Responder en Avisos»), el de una respuesta ya dada «Cambiar respuesta», y en Mi servicio «Ver consultas en Responder». El bloque «Notificaciones» de Mi cuenta (hora del recordatorio de tareas) no cambia.

**Un solo nombre para cada cosa (22/12/2026, aprobado por el propietario):**

- **«Actividad»**, nunca «bloque», para cada renglón del programa: también en plantillas, material, indicaciones, permisos y avisos. Donde este documento dice «bloque» en un texto de pantalla, vale «actividad». Lo vigila `tests/vocabulario.test.ts`.
- **«Publicada»** para la reunión. «Publicado» queda para el programa, el cronograma y el ensayo.
- **«Diciembre de 2026»**: el mes con su año lleva «de» y mayúscula. Sale de `monthTitle` (`src/lib/availability/calendar.ts`).
- **«2 h 17 min»**, nunca «137 min»: desde una hora se dice en horas. Excepciones: el número grande del cierre («1 h 15», boceto aprobado) y las comparaciones cortas («28 de 30 min»).

## Parte 2 · Fundamentos visuales

Color, tipografía, escalas, profundidad y forma. Todo se define una vez en `src/app/tokens.css`.

### Tokens por función

**Reemplazado por Tinta el 28/12/2026.** Los valores vigentes están en [DESIGN.md › Fundamentos visuales](../DESIGN.md#fundamentos-visuales) y en `src/app/tokens.css`; lo que sigue se conserva como historial.

Los nombres de los tokens se conservan para que sigan resolviendo los consumidores existentes.

| Función | Token | Claro | Oscuro |
|---|---|---|---|
| Fondo | `--bg` | `#ebeef2` | `#1c1b20` |
| Superficie | `--panel` | `#f8f9fb` | `#2b2930` |
| Texto principal | `--text` | `#24232b` | `#ece8ed` |
| Texto secundario | `--muted` | `#504953` | `#c9c0cb` |
| Borde decorativo | `--line` | `#d9d5dc` | `#514b56` |
| Borde de control | `--control` | `#756d79` | `#988e9d` |
| Acento | `--accent` | `#71435e` | `#d9a8c3` |
| Botón primario (texto/fondo) | `--primary-text` / `--primary-bg` | `#f8f9fb` / `#71435e` | `#211b20` / `#d9a8c3` |
| Selección de pestañas (texto/fondo) | `--selection-fg` / `--selection-bg` | `#f8f9fb` / `#71435e` | `#211b20` / `#b888a3` |
| Selección suave | `--wash` | `#f1ebf0` | `#3b333b` |
| Lateral | `--sidebar` | Alias de `--bg` | Alias de `--bg` |
| Confirmado (texto/fondo del chip) | `--status-green` / `--coverage-green-bg` | `#1b6932` / `#f2f7f3` | `#7ddc9a` / `#25342d` |
| Advertencia (texto/fondo del chip) | `--status-yellow` / `--coverage-yellow-bg` | `#7a4a00` / `#fdebc9` | `#f6c665` / `#4a3a14` |
| Error (texto/fondo del chip) | `--status-red` / `--coverage-red-bg` | `#b42318` / `#f9eded` | `#fd736a` / `#3d2a2d` |
| Sin datos | `--status-gray` | `#504953` | `#c9c0cb` |
| «Ahora» (fondo/texto/secundario) | `--live-now-bg` / `--live-now-fg` / `--live-now-muted` | `#6d28d9` / `#f8f9fb` / `#e7e0f7` | `#c4a5ff` / `#211b20` / `#352c3b` |
| «Sigue» (fondo/borde/relleno de etiqueta) | `--live-next-bg` / `--live-next-line` / `--live-next-tag` | `#e7e0f7` / `#6d28d9` / `#6d28d9` | `#473f55` / `#c4a5ff` / `#c4a5ff` |
| «Sigue» (cuerpo y texto de etiqueta) | `--text` / `--live-tag-text` | `#24232b` / `#f8f9fb` | `#ece8ed` / `#211b20` |
| Tarjeta de énfasis (fondo/texto/borde) | `--emphasis-bg` / `--emphasis-fg` / `--emphasis-edge` | `#4a2b3f` / `#fbf4f7` / igual al fondo | `#46303e` / `#fbf4f7` / `#8f6f82` |
| Tono de persona N (0–5, fondo/texto) | `--avatar-N-bg` / `--avatar-N-fg` | tintes suaves con texto del mismo tono | tintes oscuros con texto claro del mismo tono |
| Tono de equipo N (0–5, texto/tinte) | `--team-N` / `--team-N-bg` | cian, rosa, azul petróleo, azul, violeta, ciruela | los mismos, aclarados |

- **Derivación del vivo:** mezclas sRGB redondeadas a 8 bits. El secundario de «Ahora» usa 88 % del texto sobre su fondo. «Sigue» usa 12 % (claro) o 18 % (oscuro) del violeta sobre `--panel`. La entrada «En vivo» usa `--live-nav`, alias del mismo violeta.
- **Estados y lateral:** `--danger` y `--sync-offline` son alias de `--status-red`; `--sync-online`, de `--status-green`. Las rayas `--coverage-stripe-*` y los primeros planos de los chips reutilizan los `--status-*` correspondientes. El lateral no tiene una barra de otro color y conserva la separación con `--line`.
- **Contraste:** `tests/design-tokens.test.ts` verifica los pares claros y oscuros (texto ≥ 4,5:1, bordes de control e indicadores ≥ 3:1). Las pruebas calculan contraste de tokens; no reemplazan el recorrido con foco y contenido real en ambos temas.

**Regla de estado:** el acento de marca no sustituye verde, amarillo, rojo ni gris semánticos. Listo/confirmado, pendiente/advertencia, error/crítico y sin datos llevan texto además de color. La cobertura se calcula por puestos requeridos y críticos, no por personas únicas ni por tareas completadas.


### Paleta «Grafito y Ciruela», ajustada — aprobada el 13/12/2026

**Reemplazado por Tinta el 28/12/2026.** Los valores vigentes están en [DESIGN.md › Fundamentos visuales](../DESIGN.md#fundamentos-visuales) y en `src/app/tokens.css`; lo que sigue se conserva como historial.

Aprobada por el propietario sobre los [bocetos por rol](wireframes/ux-por-rol/README.md). Los valores están en «Tokens por función». Se conservan los colores de estado, salvo el rojo del tema oscuro (`#fd736a`, para no confundirse con el ciruela), y el violeta del vivo. No cambian pestañas, tamaños ni aire. El contraste lo vigilan `tests/design-tokens.test.ts`, `tests/contrast-tokens.test.ts` y `tests/team-tones.test.ts`.

Valores que la decisión no fijaba (13/12/2026, aprobados por el propietario el 13/12/2026): caras (`--avatar-N-*`) sin cambios; tonos de equipo (`--team-N`) y verde de confirmación claro oscurecidos por contraste (14/12/2026); fondos de carga `--coverage-*-bg` en claro y amarillo oscuro sin cambios; esqueleto de carga, «Sigue», texto secundario de «Ahora» y fondo de sobretiempo recalculados con las mismas mezclas sobre la nueva superficie; iconos de la app regenerados con el ciruela. El tono rosa de Música queda cerca del acento ciruela (9° de matiz OKLCH): siempre va junto al nombre del equipo.

La selección de pestañas se distingue por fondo y texto, con relleno ciruela más moderado que la acción principal en el tema oscuro. En vivo conserva el violeta propio. El color de cada estado sigue comunicando su función junto al texto. 


### Dirección H aplicada — 12/11/2026

**Los colores de esta sección los reemplazó la paleta del 13/12/2026.** Editorial, crema y azul marino (claro) / gris azulado claro (oscuro), una sola tarjeta de énfasis por pantalla: oscura en el tema claro, clara en el oscuro (decidido 02/12/2026). Tokens `--emphasis-bg/fg/muted/btn-bg/btn-fg` en `src/app/tokens.css` (claro `#243b6b`/`#fdf8ea`/`#cfd8ec`/`#fdf8ea`/`#243b6b`; oscuro `#b4c2d6`/`#0f141b`/`#2b3646`/`#243b6b`/`#fdf8ea`: texto 10,2:1, secundario 6,8:1, botón 10,4:1; se eligió un tono medio para no encandilar). Contraste AA medido y fijado en `tests/contrast-tokens.test.ts`. «Ahora» ya usa `--live-now-*` (etapa E7, 07/12/2026); los tokens de énfasis de Inicio se conservan. **Los valores oscuros de énfasis de este párrafo (`#b4c2d6`…) los reemplazó la etapa E1 (marino `#1e3157`, ver «Mejoras visuales, etapa E1»); manda la tabla «Tokens por función».** Láminas de referencia: `design/wireframes/v2/`. Aplicada a las láminas 1–8 salvo 3B, 7B y «Pausar» (sin dato o backend); ver `docs/STATUS.md`.

Las tarjetas de énfasis usan ciruela profunda en ambos temas y un borde visible en oscuro. Las referencias antiguas de Dirección H documentan el patrón de una tarjeta destacada; sus valores ya no rigen.

### Typography

Dirección elegida: una sans legible, con títulos de trabajo claros, nombres/personas en segundo nivel, estados inequívocos y detalle secundario sin competir. Usar números tabulares para horas, duraciones, porcentajes y cronómetros.

La app carga Nunito Sans (`src/app/layout.tsx`, variable `--font-nunito-sans`). El token `--font-ui` define la familia y el respaldo `--font-system` (Avenir Next / Segoe UI / sans-serif), que usa también la copia sin conexión. No se incorpora una fuente nueva por suposición. Las imágenes aprobadas no demuestran su tipografía; tamaño exacto, pesos y escala se validan con texto real, nombres largos y móvil, no midiendo capturas generadas.

El propietario pidió aumentar **solo la fuente de «Abrir reunión»**, sin agrandar el botón ni su tarjeta. Es una decisión local de énfasis, no autorización para aumentar todos los controles.


### Escalas

Definidas en `tokens.css` (30/10/2026). En `globals.css` ya se usan donde el valor coincidía exactamente (sin cambio visual: 248 espaciados, 35 tamaños de fuente, 38 pesos y 43 radios).

| Escala | Pasos | Tokens |
|---|---|---|
| Tipografía | 14, 16, 20, 28 px; 36 px para el `h1` desde 768 px; el título de la reunión, 28 px en todos los anchos (`--text-title`, decisión del 12/12/2026; antes 30 px desde el 07/12/2026) | `--text-xs/sm/md/lg/xl/2xl` (`xs` = `sm` = 14 px desde el 30/10/2026) |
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

Estado de una fila o tarjeta: un punto de `--dot-size` (10 px) con el color del estado, siempre acompañado de texto o ícono; el anillo vacío marca borrador. No se usan bordes laterales de color de más de 1 px. Las pestañas se marcan con relleno ciruela (`--selection-bg`, esquinas `--radius-sm`) y no llevan línea debajo de la tira (`.meeting-tabs`, `.admin-tabs`, `.directory-tabs`, `.schedule-periods`, `.editor-tabs`, `.detail-section-nav`; propietario, 21/12/2026). El texto lleva 12 px a cada lado dentro del relleno y las pestañas van sin separación entre sí: el relleno ya las separa (propietario, 22/12/2026). En la Bandeja son 8 px, para que sus tres pestañas con número entren a 320 px. La tarjeta de énfasis (`--emphasis-*`) es única por pantalla y lleva la acción principal; los esqueletos de carga usan `--skeleton` y `--skeleton-shine`.

Uso de avisos y capas: el toast confirma una acción ya hecha y no pide respuesta (8 s, arriba al centro, con botón de cerrar; ver `providers.tsx`). Excepción: «Borrador creado» dura 3 s, porque tapa el título del editor (13/12/2026). El diálogo de confirmación es para acciones que no se pueden deshacer y para responder un turno (04/12/2026). Toda confirmación sale **centrada en la pantalla**, también en celular; desde abajo salen solo las hojas (tarjetas) (04/12/2026). La hoja es para consultar o editar con contexto. No se crea un cuarto patrón sin cambiar este documento. Toda confirmación usa el mismo diálogo (`useConfirm`, `.confirm-dialog`), incluida la de eliminar una actividad; el `<dialog>` propio de ese caso ya no existe. Excepción: el atrás del sistema en una hoja con cambios (`meeting-editor.tsx`, `person-create-panel.tsx`) conserva el confirm del navegador porque el gesto exige una respuesta sincrónica; el aviso de salida por enlace del editor ya usa este diálogo. Verbos: «Eliminar» cuando se pierde el dato, «Quitar» cuando solo se saca de un lugar (equipo, área, borrador), «Cancelar reunión» solo para ese caso; «Borrar» no se usa. Cuando una carga se cuelga (20 s) el aviso lleva título en negrita, una línea de detalle y «Volver a intentar» a ancho completo. Todo «nada por acá» usa `EmptyState` (centrado: ícono en círculo suave, título 20/800, pista de 14 px y, si corresponde, una acción; desde el 07/12/2026), nunca un párrafo gris suelto; «Todavía no hay…» es el primer uso y «No hay…» una búsqueda o un período sin resultados; sin permiso para crear, la pista nombra a quien sí puede. El banner de sin conexión dice de cuándo es la copia que se ve («de hoy 18:40»). Un error no sale como toast: va como aviso fijo (`role="alert"`) junto al trabajo, no se va solo y conserva lo escrito; el toast queda para confirmar lo ya hecho. El botón que sale sin cambiar nada se llama «Cancelar», salvo que nombre la alternativa real («Seguir editando»). Un formulario que vuelve a cargar una pantalla larga responde junto a su botón, no arriba de la página («Pedir días», 22/12/2026).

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

Una sola pantalla (`/personas`) con cuatro pestañas: Personas, Equipos, Por aprobar (con el número de pendientes) e Invitaciones. «Por aprobar» y «Invitaciones» solo las ve Admin; quien no puede usar una pestaña no la ve (nunca una vacía), y con una sola no hay barra. «Por aprobar» lista cada solicitud con «Revisar» (abre su ficha) y «Rechazar» (con confirmación). «Invitaciones» conserva los estados «Invitación enviada», «Esperando que active su cuenta» y «Acceso aprobado» y el «Invitar a alguien», con una sola frase: «Quien recibe una invitación entra directo; sin invitación, la cuenta queda por aprobar.» Una ficha por persona (`/personas/<id>`) con tres bloques: Contacto, Equipos y rol («El rol no da permisos.») y Acceso (solo Admin); para dejar entrar a una cuenta, ver «Aprobar una cuenta» abajo; «Permisos finos» y «Eliminar cuenta» van plegados en «Avanzado». Administración queda con Reportes, Historial y Diagnóstico. Se sacan los textos que repiten el título o explican lo obvio. Las rutas viejas (`/administracion`, `/administracion/personas` y su ficha) redirigen a la pestaña o ficha correspondiente.

##### Aprobar una cuenta — 30/12/2026

Aprobado por el propietario sobre el antes y después. Vale para la cuenta que entró sin invitación; la invitada entra directo y no pasa por acá.

- **Una pregunta:** «¿En qué equipo sirve?», con los equipos como botones que se marcan. Entra como Integrante. Debajo, «Aprobar» y «Rechazar», a todo el ancho.
- **Si ya hay alguien cargado sin cuenta** con el mismo nombre o correo, primero pregunta «¿Es Ana Ficticia, de Sonido?». «Sí, aprobar» la une a su ficha y la deja entrar con sus equipos. Si no tiene equipo, o es de Coordinación (que da permisos), el sí lleva a la pregunta del equipo antes de aprobar. «No, es otra persona» muestra los equipos.
- **«Más opciones», cerrado:** Responsable de cada equipo marcado (en Coordinación, «Coordinador de reunión»), Admin, Pastor y «Unir con alguien ya cargado».
- **No se aprueba a nadie sin nada:** hace falta un equipo o un rol. Lo dice en la pantalla y lo exige el servidor, que mira en la base si la cuenta espera aprobación y si el equipo sigue activo: un equipo archivado no alcanza.
- **Cuenta no aprobada o suspendida (31/12/2026, pedido por el propietario):** si no conserva ningún equipo activo ni rol, vuelve por esta misma pregunta, y entra con el equipo elegido en un solo paso. Debajo de «Aprobar» va «Dejarla como está» si el pedido sigue abierto. Si conserva algo, se devuelve con un toque: «Reaprobar acceso».
- El mismo formulario, con «Guardar acceso», atiende la cuenta aprobada que todavía no tiene ficha. «Avanzado» no aparece antes de aprobar.

En Diagnóstico, «Correos con problema» es un pliegue con una lista de dos renglones por correo (qué y para quién; qué pasó y cuándo), no una tabla: a 360 px la fecha quedaba cortada. Solo aparece si hay alguno.

#### Jerarquías aprobadas por superficie

| Superficie | Qué manda | Qué acompaña |
|---|---|---|
| Tareas del área | Títulos de tareas; necesarias y opcionales separadas | Resumen de pendientes intermedio, responsables y estados |
| Detalle de tarea | Título e instrucción de trabajo | Personas asignadas y acción de cierre de quien corresponda |
| Inicio de Producción | Próxima reunión y acceso a ella | Cobertura por puestos, preparación de áreas y pendientes en secciones distintas |
| Vivo móvil | Ahora arriba; Sigue grande debajo con nota visible | Reloj/desfase y controles; detalles secundarios plegados |
| Programa dentro del seguimiento en vivo | Bloque actual y próximos | Cerrados contraídos y reabribles; no cerrar por hora; no trasladar esta consola a la consulta del calendario |
| Cobertura (17/11/2026) | Resumen del mes como porcentaje, luego «Para atender» | Pestañas Calendario, Puestos y Personas en una pantalla (cada una sigue en su ruta; desde el 21/12/2026 «Calendario · Cobertura», ver «Cobertura (`/cobertura`)»); el mes se escribe una vez entre las flechas; leyenda de colores y aclaración de opcionales/críticos plegadas en «Cómo se calcula». Las pestañas que el rol no ve no se dibujan; quien solo ve el calendario no tiene pestañas. Umbrales sin cambios |
| Configuración PDF | Tipo de documento y campos elegibles | Encabezado, Bloques y Pie plegables, un grupo abierto a la vez |
| Entre equipos (16/11/2026) | Una pantalla con pestañas Notas y Pedidos, cada una con su número de pendientes (Notas: no leídas; Pedidos: pendientes que le tocan responder) | Notas: Bandeja y Archivadas; Pedidos: Pendientes y Respondidos. Sin subtítulos: la privacidad de las menciones va junto a «Mencionar a (opcional)» y «La primera respuesta lo cierra.» bajo «Enviar pedido». Vacío: «Nada por ahora». Quien ve una sola pestaña no ve la barra de pestañas. Detalle de nota: «← Entre equipos» |
| Respuestas (17/11/2026) | Una pantalla `/respuestas` con pestañas Confirmar, Disponibilidad y Feedback, cada una con su número de pendientes; al abrir entra en la primera que tenga algo y, si no hay nada, «Estás al día» con «Nada para responder.» | Confirmar: una tarjeta por reunión; cada fila dice «Equipo · Puesto» en negrita (una actividad concreta va debajo en gris) y, si hay, la nota del encargado en un recuadro `.tarjeta-note` con «Nota del encargado»; botones «Confirmar», «Aún no lo sé» (tercer botón, mismo estilo de contorno; desde el 17/11/2026) y «No puedo», y, una sola vez bajo los botones, «Si no podés, tu puesto queda libre y Producción busca a otra persona.»; lo respondido va abajo en «Ya respondidas». Disponibilidad: «Disponible» / «No disponible» en las fechas por responder y lo enviado abajo en «Ya enviadas», solo lectura. Feedback: formulario abierto arriba, luego «Enviadas» y «Te mencionaron». Sin «Participantes» ni «Gestionar puestos». Rutas viejas redirigen; el motivo de «No puedo» es opcional desde el 17/11/2026: «Motivo (opcional)», botón «Confirmar que no puedo» y «Volver»; se puede enviar vacío (máximo 300 caracteres, sin mínimo) y quienes lideran leen «Motivo: Sin motivo» en el aviso, la tarjeta y el historial. «Aún no lo sé» (17/11/2026): la tarjeta muestra la pastilla «? Aún no lo sé» (tono pendiente), el botón queda marcado como estado actual y bajo los botones dice «Te vamos a recordar 7 y 2 días antes de la reunión.»; sigue entre las pendientes y cuenta en el número de la pestaña; quien gestiona lo lee «Aún no sabe» en Confirmaciones, donde cada fila con permiso de asignar suma «Dejar una nota» / «Cambiar la nota» (`.tarjeta-note-form`); desde el 18/11/2026 también lo lee así en Puestos y en el editor del equipo, donde cada puesto y cada responsable suman el mismo «Dejar una nota» / «Cambiar la nota» y la nota vigente en gris («Nota: …»), y el formulario de «Asignar» / «Reemplazar» trae «Nota para la persona (opcional)»; Producción recibe un aviso «<Persona> sigue sin saber si puede» a 2 días (sin estilos nuevos) |

Móvil: lista y detalle en pantallas sucesivas, contenido desplazable sin solapar acciones ni navegación. Escritorio: lista a la izquierda y detalle a la derecha para la adaptación aprobada; no imponer esa distribución a todas las superficies. El ejemplo de escritorio es un Integrante en Sonido, no un panel administrador.

**Nota (14/12/2026, propietario):** en `/respuestas` siempre hay una pestaña marcada: sin nada pendiente se abre en Confirmar, que dice «Estás al día» con «Nada para responder.»; sin marca, las tres pestañas parecían texto suelto.

**Modo práctica (14/12/2026, propietario):** `/practica`, para quien puede armar reuniones, desde «⋮» › «Reunión de ejemplo» en Reuniones. Además, Inicio muestra «Probar con una reunión de ejemplo» bajo el título hasta que se abre una vez en ese dispositivo (14/12/2026) y solo mientras no haya ninguna reunión (18/12/2026). Tres pasos sobre una reunión de ejemplo sin personas: borrador (el editor en modo demostración), publicada (la agenda) y en vivo (actividad actual con reloj y «Sigue»). Nada se guarda ni avisa. 16 entre secciones.

**Nota (10/12/2026):** en la fila «Respuestas (17/11/2026)» el motivo opcional de «No puedo» y el botón «Aún no lo sé» los reemplazó el 04/12/2026: ver «Inicio y Avisos: seis arreglos» › «Responder un turno». El 13/12/2026 volvió «Aún no lo sé»: ver «El integrante responde como quiere».

Anchuras, puntos de ruptura y columnas exactas se verifican en código y ventanas reales. La grilla de 4 px y los controles de al menos 44 px son antecedentes de ingeniería a conservar.


### Menú por rol — 17/11/2026

**Registro histórico: la barra de abajo y varios nombres de este párrafo los reemplazó «Menú por rol — etapa 2.1» (25/11/2026).**

Aprobado por el propietario con [Crono-Docu: informes/wireframe-menu.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-menu.html). Barra de abajo: Inicio y «Respuestas» para todos los roles, luego uno o dos ítems de trabajo; «En vivo» ocupa el lugar del último. El lateral de escritorio y «Más» comparten cinco grupos (Reuniones, Entre equipos, Biblioteca, Personas, Cuenta) y solo muestran lo que el rol puede usar; los grupos vacíos no se dibujan. «Cobertura» reemplaza a «Calendario» para quien ve cobertura (Admin, Programa Responsable **e Integrante** y Responsable de equipo) y **abre en la pestaña Calendario**, como pide el wireframe (el ítem apunta a `/calendario` y queda marcado también en Puestos y Personas); el chip del resumen del mes habla solo de los críticos: rojo «Falta 1 crítico», verde «Críticos confirmados»; «Música por reunión» (antes «Repertorio y material») va con Reuniones; «Mi cuenta» y «Avisos» cierran «Más». «Agenda pública» ya no está en el menú. Sin colores ni tokens nuevos: se reutilizan los íconos de `nav-icons.ts` y las clases de «Más». Pendiente: el número de pendientes sobre «Respuestas». Actualización 20/11/2026 (propietario): la barra usa nombres cortos solo ahí (Crono, Fechas, Equipo), «Respuestas» pasó a «Avisos» y los avisos de antes a «Notificaciones»; «Más» lleva tres puntos verticales, como todos los menús de acciones; y «En vivo» usa `--live-nav` para ícono y texto, también cuando es la página actual. Ese token pasó de rojo a violeta en Tinta y celeste.


### Menú por rol — etapa 2.1

Reemplaza la barra del 17/11 según las decisiones del 25/11 ([DECISIONS](DECISIONS.md#menú-desde-una-tabla-por-rol-25112026)). En móvil: Inicio · Responder · acceso de trabajo · Más. El tercero es «Mi servicio» para Integrantes, «Equipo» para Responsables, «Reuniones» para Coordinación (Responsable e Integrante, cambiado el 13/12/2026) y Admin, y «Pedidos» para Pastor solo. Si combina roles, se usa la barra del rol más alto; Pastor combinado entra a pedidos desde «Notas y pedidos». Sin rol se conserva «Reuniones». Cuando hay una reunión publicada hoy que la persona puede seguir, «En vivo» reemplaza solo el tercer acceso, que pasa a «Más».

«Más» reúne, sin repetir, los accesos que no están en la barra; el lateral mantiene todos los del rol. «Calendario» (`/calendario`) va a «Más» para todos y conserva las pestañas según los permisos de cada persona. Sale «Próxima». «Mi servicio» abre `/mi-servicio` desde la etapa 5.2 (antes `/mi-area`); «Equipo» abre `/mi-area` (desde el 13/12/2026; antes `/mi-area/equipo`). Los enlaces actuales de recursos se mantienen hasta la etapa 7.1. Se reutilizan los íconos y estilos existentes, sin cambios de datos ni permisos.

**Cortes de recorrido (22/12/2026, propietario; vigente):**

- **«Equipo» también para Admin y Coordinación**, en «Más» (en la barra sigue siendo del Responsable). La pantalla ya les mostraba todos los equipos; faltaba el enlace.
- **Grupos del menú (23/12/2026, propietario):** «Equipo» está en el grupo «Personas» del lateral y de «Más», primero de la lista; en la barra de abajo no cambia. «Escribinos por WhatsApp» cierra los dos, en «Ayuda», para quien tiene cuenta aprobada; sin número configurado (`SUPPORT_WHATSAPP`) no se muestra. El chat se abre con el mensaje escrito (27/12/2026, propietario): «Hola, estoy probando Crono US. / Quería hacer: / Pasó esto, o cambiaría: / (Si tenés capturas, mandalas después de este mensaje)». El enlace solo lleva texto: la persona completa, manda y después suma las capturas desde el chat.
- **«Ayuda», tres filas para todos (31/12/2026, propietario, sobre boceto):** «Conocé Crono US», «Paso a paso» y «Escribinos por WhatsApp», tenga uno o tres roles. «Paso a paso» abre `/ayuda` con los recorridos que esa persona puede hacer; si es uno solo, lo abre directo, y sin ninguno no se muestra. En el lateral van «Conocé Crono US» y WhatsApp. Reemplaza a «Cómo se usa Crono US», la guía que estaba fuera de la app. En «Más» van 20 px arriba de cada título de grupo.
- **«Conocé Crono US» (`/conoce`, 31/12/2026, propietario, sobre boceto):** la presentación en historias, pública y sin sesión, fuera de la app (`public/conoce.html`), con fondos de color propios, personas inventadas y sin el rol Pastor. Cada pantalla llega entera desde arriba; solo si lo resaltado no entra, baja por debajo del encabezado hasta un renglón sin texto, para no cortar nada al medio. En un iPhone o un Android, el teléfono dibujado se parece al de la persona y cada rol cierra con «Tenela a mano»: tres pasos para sumar la app a la pantalla de inicio, con las opciones de ese aparato y un enlace para ver las del otro. En la computadora esa pantalla no aparece. Termina con «Compartir» y una salida según de dónde se llegó: «Volver a mi invitación», «Volver a la app» (las dos, también con la X de arriba), volver al correo, o «Entrar a Crono US» si se abrió desde un enlace compartido. No se ofrece a los buscadores.
- **Calendario (23/12/2026, propietario):** el Responsable que no arma reuniones ve «Reunión de equipo» junto al título, igual que en Lista. En Inicio no se agrega.
- **Mi servicio, «Te falta» (23/12/2026, propietario):** lleva el borde de atención. La tarjeta «Ahora» de Inicio queda como está.
- **Hoja de la canción (23/12/2026, propietario):** si no se puede guardar la letra o el cifrado, la hoja queda abierta, con lo escrito y el motivo debajo del botón. Si alguien sale así, se le pregunta igual que con cualquier cambio sin guardar. En la hoja del Setlist (25/12/2026), la X y «Atrás» preguntan «¿Cerrar sin guardar?» si quedó algo cambiado; «Atrás» sobre la pregunta la cierra y la hoja sigue abierta.
- **Reportes, «Carga por persona» (23/12/2026, propietario):** la columna es «Reuniones» y cada reunión cuenta una vez por persona. Arriba dice «N participaciones».
- **Inicio durante el vivo (23/12/2026, propietario):** la tarjeta de la próxima reunión no muestra «Equipos listos», «Sin empezar» ni «Completar equipos pendientes»; queda «Abrir en vivo» o «Ver en vivo».
- **Alta en un solo paso (23/12/2026, propietario):** quien no tiene invitación ve «Guardar y pedir acceso» en «Completá tus datos», sin «Paso 1 de 2», y sale con la solicitud hecha. Con invitación o enlace de equipo sigue «Guardar y continuar». Si el pedido falla, los datos quedan guardados y `/pendiente` ofrece «Solicitar acceso».
- **`/pendiente` dice lo que pasa:** «Falta pedir acceso» hasta que la persona toca «Solicitar acceso»; «Estamos revisando tu cuenta» solo cuando la solicitud existe; «Tu cuenta todavía no tiene acceso» si no se puede pedir.
- **Consola en vivo cerrada:** debajo de los datos del cierre va el botón primario «Ir al cierre».
- **Inicio propio:** la app instalada y «Volver al inicio» del 404 abren `/?ir=inicio`, que lleva a Inicio a quien tiene cuenta aprobada y muestra la agenda pública al resto. El logo lleva a Inicio con sesión aprobada y a la agenda pública sin ella.


**Rediseño de cinco pantallas en celular (22/12/2026, propietario, aprobado con maqueta; vigente):**

- **Reuniones › Lista:** una fila de acciones (buscar, «Crear», «···») y una de filtros («Próximas», «Mías», «Historial» y el paso al calendario). La lista va agrupada por día, con el día como rótulo; cada reunión muestra hora, estado y, si tiene puestos, el avance de confirmaciones.
- **Editor de la reunión:** «Reuniones», «···» y «Publicar» van en una fila sobre el título; no hay barra fija abajo. «Publicar» es el único botón relleno, y solo cuando hay algo para publicar. El estado va bajo el título en una pastilla; el texto «Guardado» no se repite cuando la pastilla ya dice «todo guardado». «Faltan N responsables» es un enlace de texto en color de aviso, de 44 px. Alrededor de las pestañas, 16 px.
- **«Te toca» dentro de la reunión:** una fila sobre panel liso, bajo las pestañas, con el estado y «Responder» (o «Cambiar respuesta»), que despliega las respuestas, todas con borde; la hora del borrador va adentro. Vale también en escritorio y en las otras pestañas de la reunión. Reemplaza la tarjeta «Te toca» sobre las pestañas y la barra de acciones del editor descritas más abajo.
- **Bandeja › Responder:** la tarjeta de una invitación lleva la pastilla de fecha, el título en un renglón, «fecha · función · equipo», la nota de quien pide, dos botones («Confirmar» relleno y «No puedo») y un solo párrafo de ayuda. «Aún no lo sé» queda como botón de texto. Las consultas de fecha van en filas compactas. Con varios puestos en la misma reunión, cada uno lleva sus botones debajo de su nombre; el puesto general dice «Puesto de la reunión». Solo el primero sin contestar va relleno. (23/12/2026)
- **Equipo (`/mi-area`):** el avance de confirmaciones es neutro (texto y barra de acento). El rojo queda para «No puedo» o una función requerida sin cubrir. La sección se llama «Falta responder · N» y solo «Aún no lo sé» lleva etiqueta. El control de Preparación marca el elegido con relleno de acento. «Cambiar» va junto al título de la tarjeta, con una sola flecha.
- **Inicio de quien edita reuniones o administra:** «Para hacer · N» es el número de la Bandeja y sus filas suman N. Lo que la Bandeja no cuenta (puestos que faltan, tareas) va bajo «Además», fuera del número. Las fechas propias pendientes llevan «Responder». «Crear reunión» es relleno solo cuando no hay tarjeta de «Ahora». El Inicio del Integrante no cambió.

No estaban en la maqueta y quedan a confirmar por el propietario: «Además» en Inicio, la regla de «Crear reunión», «Te toca» también en escritorio y «Confirmar» con borde dentro de «Responder».

Medido en la app a 360 px, claro y oscuro, con cuentas de prueba locales. Sin probar en celular real.

### Escritorio — 07/12/2026

Aprobado por el propietario con [Crono-Docu: informes/wireframes-escritorio/index.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframes-escritorio/index.html) (capturas reales del antes y después, y wireframes). Todo se limita al escritorio (≥1024 px con puntero fino); en el celular no cambia nada.

**Vigente:**
- **Calendario, celdas del mes:** la hora va en su propia línea, el punto del tipo pasa a la esquina superior derecha (8 px) y el nombre usa hasta dos líneas (tres con la hora), partiendo con guion en vez de quedar cortado; si no entra, termina en «…». «Sin puestos» baja de línea. Con dos reuniones se ven las dos (hora y nombre); desde tres, el pliegue «3 reuniones». **Desde 1200 px con puntero fino lo reemplaza «Mejoras visuales, etapa E9» (chip de una línea, máximo 2 por celda y «+N más»).**
- **Calendario, leyenda y día elegido:** la leyenda larga va debajo del mes. Con el panel al costado (≥1200 px) queda fijo al desplazar.
- **Calendario sin salto:** el mes junto al día elegido depende de la media query de escritorio (`.shell:not([data-preview="mobile"])`), no del modo que se calcula en el navegador. Antes se dibujaba como celular y se acomodaba después (CLS 0,17 → 0).
- **Cambiar de mes (02/01/2027, propietario):** Calendario y Cobertura llevan el mes a la izquierda y las flechas a la derecha, siempre en el mismo lugar. «Hoy» va antes de las flechas y solo aparece desde otro mes. En pantallas táctiles, deslizar la grilla del Calendario hacia la izquierda trae el mes siguiente y hacia la derecha el anterior; las flechas quedan. El mes vecino entra pegado al dedo y al soltar termina el recorrido; no se prende ninguna flecha ni se vacía la grilla: los días se ven al instante y las marcas llegan después. Con «reducir movimiento» cambia sin deslizarse.
- **Marcas del mes en el celular (02/01/2027, propietario, opción A «El día pintado»):** el número va en un círculo de 34 px, gris si hay reunión y del color de acento si te toca. Un globito de 20 px en la esquina dice cuántas confirmaciones faltan, sumando las reuniones del día, solo para quien ve la cobertura. «Hoy» lleva aro y el día elegido, solo borde. Dos reuniones el mismo día se ven al tocarlo.
- **El día elegido se recuerda (02/01/2027, propietario):** queda en la dirección (`dia`) y al volver de una reunión se ve el mismo día. Cambiar de mes lo suelta.
- **Calendario sin selector de día:** el día se elige solo tocando la grilla, en celular y en escritorio. El panel del día arranca a la altura de la grilla.
- **Puestos:** la ruta dice «Calendario › Puestos» (y «› Personas»). Las filas de «Para atender» ocupan toda la lista, con la flecha al borde. La tabla se desplaza dentro de su caja con columnas de 128 px; el título, «Equipo y rol» y «Total de la reunión» quedan fijos.
- **Editor de reunión:** el estado se dice una sola vez, en una pastilla bajo el título («Publicada · todo guardado»), igual que en el celular. Los botones de agregar bajan de línea dentro de su panel. Textos: «Clic para cambiar» y «Arrastrá para ordenar, o usá las flechas».
- **Menú lateral, alto de cada opción:** 40 px, excepción a los 44 solo con mouse (≥1024 px con puntero fino), para que entren más opciones sin desplazar. En pantallas táctiles siguen los 44.
- **Menú lateral desde el servidor:** llega armado con la página (`loadInitialNav`), sin el corrimiento de 248 px (PR #320).

Personas en dos columnas, Recursos como tabla compacta, Inicio en dos columnas y Cronograma como tabla quedaron reemplazados por las secciones «… en computadora» que siguen.

### Reuniones en computadora — 30/12/2026

Aprobado por el propietario sobre la segunda vuelta de bocetos ([DECISIONS](DECISIONS.md#reuniones-en-computadora--30122026)). Desde 1024 px; en el celular el panel no se dibuja ni se pide. Reemplaza a «Cronograma como tabla compacta».

- **Encabezado:** título, «Lista · Calendario · Cobertura» y las acciones, en la fila de la barra superior. Igual en las tres pantallas. En el celular, las pestañas van en su fila bajo el título.
- **Lista (340 a 400 px, con su propio desplazamiento):** semana, número y día, título, hora, estado y «5 de 12», y la tira del programa (8 px). Los equipos que faltan no van en la fila: están en el panel. La elegida, en tinta.
- **Elegir:** un clic en el título la abre al lado; con ⌘, Ctrl o Mayús abre su página. La elegida queda en `?reunion=`, para volver a ella. Al entrar, la primera.
- **Banda del programa (128 px de alto):** cada actividad mide lo que dura, con 26 px como mínimo; si no entra, se desplaza dentro de la tarjeta. Angosta, el nombre va en vertical y los minutos quedan en el globo de ayuda. Los títulos no llevan bloque. Debajo, las horas que entran sin pisarse, y siempre la del final.
- **«Vos»:** línea de 3 px sobre las actividades propias, una por tramo seguido. El lector de pantalla oye «participás vos».
- **Equipos y Qué falta (quien planifica):** cada puesto dice su estado con ícono y color; el opcional sin nadie no va en rojo. Si la lectura falla se dice, nunca «Sin puestos». Cada puesto suma el nombre de quien lo tiene, y «Qué falta», las tareas vencidas («Tareas sin leer» si no se pudo saber). (31/12/2026)
- **Programa y Tu parte (los demás):** hora, actividad y a cargo; sus actividades y sus canciones.
- **Color:** `--team-2-band`, el fucsia más suave, solo en la tira y en la banda.

### Inicio en computadora — 31/12/2026

Desde 1024 px ([DECISIONS](DECISIONS.md#inicio-y-recursos-en-computadora--31122026)); en el celular no se dibuja ni se pide. Los datos salen de `/api/inicio/semana` con los permisos de quien mira.

- **Quien planifica:** siete columnas, de hoy a seis días, con hora, reunión, tira del programa y estado («5 de 12 confirmados», «1 no puede», «Borrador», «Sin puestos»). Si el conteo no se pudo leer, no se dice nada. Hoy lleva borde. Debajo, «Para hacer» a la izquierda, con un botón por fila, y la tarjeta de «Ahora» a la derecha. «Más adelante»: las tres reuniones siguientes.
- **Quien sirve:** la tarjeta de «Ahora» en tinta a todo el ancho, con sus respuestas en una fila y la banda del programa con «Vos». Debajo, sus fechas, «Para ensayar» (título y enlaces) y el mes con sus fechas marcadas.

### Recursos en computadora — 31/12/2026

Desde 1024 px; en el celular la canción sigue abriendo en su hoja. Título y pestañas en la fila de la barra superior, en las tres pestañas.

- **Tres columnas desde 1280 px** (lista 320 a 400, canción, Setlist 240 a 280), cada una con su desplazamiento. De 1024 a 1279, el Setlist va debajo de la canción.
- **Lista:** diez canciones por página, artista, BPM en su columna, «sin letra» en ámbar, cuándo se usó por última vez, si se usó (31/12/2026), «＋» para sumarla o la tilde si ya está. La elegida, en tinta.
- **Canción:** al entrar, la primera. No tiene botón de cerrar. Con algo escrito sin guardar, elegir otra pregunta antes. Letra en dos columnas si es larga; «Escuchar» arriba.
- **Setlist** de la próxima reunión que la persona puede editar: orden, tono o «Sin tono», y la canción abierta marcada. «＋» suma sin cerrar la canción que se está mirando.

### Personas y Equipo en computadora — 31/12/2026

Desde 1024 px ([DECISIONS](DECISIONS.md#el-resto-de-las-pantallas-en-computadora--31122026)); en el celular no se dibujan ni se piden.

- **Personas:** equipos con su cantidad, lista y ficha, cada uno con su desplazamiento. La lista dice equipo, función y «Última vez»; la elegida, en tinta. La ficha lleva contacto, funciones, próximas fechas con su estado, veces en 30 días, permisos y «Abrir la ficha completa». «Filtros» queda debajo de los equipos.
- **Equipo:** el nombre del equipo y la reunión en la barra superior; el programa dibujado, con las actividades del equipo en su color; debajo, Puestos, Preparación, Indicaciones y Quién puede.
- **Quién puede:** primero quienes ya respondieron; los demás, plegados. Las veces en 30 días se dicen desde una.
- **Datos de asignaciones:** solo para quien ya los ve. Sin permiso no se dice nada, nunca «0 veces» ni «Sin fechas»; si la lectura falla, se dice. Si quien mira no asigna en todos los equipos de la persona, dice «En tus equipos».

### Bandeja y Mi servicio en computadora — 31/12/2026

Desde 1024 px ([DECISIONS](DECISIONS.md#el-resto-de-las-pantallas-en-computadora--31122026)). En el celular no cambian.

- **Bandeja:** la lista a la izquierda, con los días que faltan; lo elegido a la derecha, con su respuesta.
- **«No puede»:** el motivo, si lo dejó, y «Quién puede reemplazar a…», con lo que respondió ese día, «Última vez» y las veces en el mes desde una. «Elegir» asigna ahí mismo; «Ver todo el equipo» queda plegado. Quien no asigna en ese equipo no ve candidatos.
- **Mi servicio:** próximas fechas con hora, función, tira del programa, con quién toca servir y la respuesta; debajo, «Ya serviste». A la derecha, el calendario de dos meses, «Otro día» y «Vacaciones o viaje». «Cargar un viaje» lleva a esa parte.
- **Una lectura que falla**, se dice; nunca aparece como cero ni como lista vacía.

### La reunión por dentro en computadora — 31/12/2026

Desde 1024 px: el programa dibujado arriba, las actividades a la izquierda y la elegida a la derecha. En el celular no cambia.

- **Al entrar** se abre la actividad del enlace; si no hay, la propia, la del equipo o la primera, en ese orden.
- **La actividad:** horario, equipo y quién está a cargo; quiénes están, con su respuesta, y canciones con su tono, solo a quien ya los ve; indicaciones; «Editar actividad» para quien edita.
- **Borrador que lee un Responsable:** la misma vista, sin respuestas ni tonos.
- **Una lectura que falla**, se dice. «En vivo» y las observaciones conservan su disposición.

### Materiales y Contenidos en computadora — 31/12/2026

Desde 1024 px, lista a la izquierda y lo elegido a la derecha; los dos paneles terminan a la misma altura. En el celular no cambian.

- **Materiales:** reuniones con los días que faltan, canciones, novedades y su programa en tira; «Pasadas», plegadas. A la derecha, el Setlist con el tono de cada canción (solo a quien ya lo ve) y Multimedia por actividad, con «Abrir Setlist» y «Abrir Multimedia».
- **Contenidos:** título, tipo, «Abrir», «Editar» y «Dónde se usa» (reunión y actividad). El formulario se abre con «Editar»; lo escrito sin guardar no se pierde al elegir otro.
- **Sin permiso** no se ofrece; una lectura que falla, se dice.

### Mi cuenta, Historial y Administración en computadora — 31/12/2026

Una sola columna de 880 px como máximo (720 los formularios), que empieza donde empieza el título de cualquier pantalla. El resto no cambia.

## Parte 4 · Estándar de pantalla

Las reglas que toda pantalla cumple (texto, espacio, estructura, acento), cómo se miden y qué excepciones hay.

### Estándar de pantalla — 02/12/2026

Sale de las dos pantallas migradas, Inicio (`.vista-inicio`) y Preparar › Personas (`.vista-personas-reunion`), y se aplica al resto una por una. Motivo: 14→16 px es 1,14× (menos de 1,2×), cerca del 98 % del texto caía en 14/16 px y el espaciado era 24 px en casi todos lados, así que la jerarquía era plana. Aprobado por el propietario el 02/12/2026; las demás pantallas siguen con el estilo anterior hasta migrarlas.

**Cómo se aplica.** Inicio y Personas tienen su clase propia (`.vista-inicio`, `.vista-personas-reunion`). Las demás entran por la lista `src/lib/pantalla-estandar.ts`: el shell agrega `estandar` a `<main>` y rige el bloque «Page standard» al final de `globals.css` (cabecera en fila con la acción a la derecha, título de pantalla 28/700, de sección 18/800, de tarjeta 20/700, de ítem 16/600 y de estado vacío 20/800; tarjeta con borde mezclado y relleno 12, 8 entre tarjetas, pastilla de 24 px, pliegue compacto). Migrar una pantalla es agregarla a esa lista y anotarla acá y en `docs/PENDIENTES.md`.

**Migradas el 10/12/2026:** Observación (`/cronograma/[id]/observacion`), Nota (`/notas/[id]`), Material (`/material/[id]`) y Resumen (`/cronograma/[id]/resumen`). Medidas a 360 px, claro y oscuro, sin huecos fuera de regla (16 bajo la cabecera, 8 entre tarjetas, 16 alrededor de las pestañas de la reunión); en Nota se dejó de dibujar la lista de respuestas cuando no hay ninguna.

**Migradas (02/12/2026, tanda 1, solo base compartida):** Avisos (`/respuestas`) y Notificaciones (`/avisos`), Mi servicio, Equipo (`/mi-area`), Entre equipos (`/pedidos`, `/notas`), Mi cuenta, Personas y equipos (lista), Cronograma (lista) y la alta «Nueva reunión» / «Nueva reunión de equipo» (`/cronograma/nueva`: título fuera de la tarjeta, las tres preguntas en 16/600, pistas en 14 gris, «Ver los catálogos» como botón de contorno). **Tanda 2 (02/12/2026, base compartida, barrido con `scripts/medir-estandar.mjs`):** Administración (Reportes, Historial, Diagnóstico, Iglesia), Feedback del equipo, Ajustes de reuniones (`/cronograma/catalogos`), Equipo › Disponibilidad (`/mi-area/equipo`), Cobertura (Calendario, Puestos, Personas), Recursos (Canciones, Materiales), Más y la ficha de persona. **Tanda 3 (02/12/2026, una por una):** Repertorio de la reunión (`/repertorio/[id]`: base compartida; el botón «Ver el resumen de letras y enlaces» se acortó porque desbordaba a 360 px; tarjetas a 8 px; «Salir del repertorio» a 16 px; sin la frase repetida de «Equipo del día»). **Repertorio, flujo de carga (aprobado con wireframe el 02/12/2026):** Equipo del día con las personas como pills que se tocan para sumar o sacar (misma píldora que los chips de filtro; ✓ las elegidas, ★ quien lidera) y «Quién lidera» como buscador por inicio de palabra, que suma al equipo a quien se elija; la ayuda larga va en «Cómo funciona». Cada canción muestra «Letra / Sin letra» y «N enlaces / Sin enlaces» (solo Música; «Sin…» en el único acento de estado, el resto en gris) y encima de la lista un resumen «4 canciones · 3 con letra · 2 con enlaces». El cierre es la tarjeta final «Revisar y compartir» (faltantes con carga de letra ahí mismo, aclaración, playlist por enlace y «Compartir repertorio»), sin pliegues aparte; Multimedia sigue viendo canciones y letras en «En preparación». Quedan afuera a propósito En vivo y el editor de la reunión (layout propio). Además (aprobado con wireframe): Cronograma con «+ Crear» y «···» (Ajustes y Contenidos adentro) y su frase de ayuda en «Cómo funciona»; Equipo con el aviso de vacío y los equipos como filas de una sola tarjeta; Personas con «+ Persona» en el título y el buscador a ancho completo; Mi servicio con una tarjeta única (nombre, Este año · Última · Próxima en fila). Pendiente en cada una lo propio del contenido: filas como `TapRow`, acordeones, pliegues «Cómo funciona».

**Texto**
- Escala: 14 detalle (siempre en color atenuado) · 16 texto · 20 título de tarjeta o sección · 28 título de pantalla. Pesos 400 y 600/700; el 13 px lo rechaza `tests/design-tokens.test.ts` (mínimo 14).
- Título de pantalla 28/700, título de tarjeta 20/700, título de sección 18/800 (decidido 10/12/2026: `.section-heading` y `.section-title > h2`), subtítulo y `strong` 16/600. Personas todavía usa 600 en todos los títulos: alinear al migrarla.
- Títulos de grupo: 18/800 (`--text-section`, `--weight-heavy`) en minúscula, con el total o la acción a la derecha (Inicio desde el 07/12/2026, regla 11). Las pantallas que todavía no migraron conservan el rótulo de 14, mayúsculas y 600 atenuado. La mayúscula queda solo para el rótulo de la tarjeta de énfasis y el vivo.
- Formularios (decidido 02/12/2026): las preguntas de una tarjeta (`legend`) van en 16/600; la etiqueta de cada campo («Fecha», «Título») en 14/600; la pista debajo, en 14/400 atenuado.
- Texto de ayuda largo no va a la vista: va en `details.page-help` cerrado. Primero el estado vacío o la acción, después la explicación.

**Texto explicativo**
- Cada pantalla muestra como máximo una frase que dice qué se hace ahí, con el verbo primero y sin explicar el sistema («Proponé a alguien para cubrir el puesto»).
- El cómo funciona, los casos raros y los «qué pasa si» van en un pliegue cerrado (`details.page-help`), y la explicación siempre después del estado vacío o de la acción.
- El título del pliegue es «Cómo funciona», corto y fijo, siempre. «Cuándo pasa» solo aparece si la pantalla tiene una regla de tiempo real (plazos, recordatorios, caducidad); si no la hay, no se agrega. Sin títulos largos tipo «Cómo se actualizan los puestos y su cobertura».
- No se repite lo que la pantalla ya muestra: si cada fila dice «0 de 2 confirmados», no hace falta una frase que lo cuente.
- Prueba: si quitás el párrafo y se sigue entendiendo qué tocar, se pliega o se borra.

**Cómo compactar un texto largo (aprobado el 03/12/2026 sobre Equipo y la ficha de persona).** **Se usa siempre (propietario, 22/12/2026):** en toda pantalla nueva o que se toque, sin que lo pida, y para todos sus textos: títulos, explicaciones, botones, casillas, confirmaciones, avisos y errores. Cada texto visible pasa estas preguntas en orden:

1. **¿El botón o la etiqueta de al lado ya dice lo que hace?** Entonces el texto se borra. «Quitar del equipo» no lleva abajo un párrafo que explique que quita del equipo.
2. **¿Agrega algo que no se ve en pantalla** (consecuencia, a quién se avisa, caso raro)? Va a «Cómo funciona», una sola vez por pantalla, como término y explicación (`dl.facts`). Si hay confirmación, la consecuencia se dice ahí y no se repite junto al botón.
3. **¿La acción no se puede deshacer o afecta a otra persona?** Queda a la vista una sola línea con lo que no se recupera o no se borra («No se puede deshacer. El directorio y el historial se conservan.»). El detalle, a «Cómo funciona».
4. **¿Se puede decir con la palabra común?** «Permiso», «Dónde», «Quitar», «Por su cargo», «Sin funciones». La casilla de confirmación dice solo lo que se acepta («Entiendo que es definitivo»).
5. **¿El dato cambia alguna vez?** Si siempre dice lo mismo («Hasta cuándo: Sin vencimiento»), no se muestra.
6. **¿El título repite al de arriba?** «1 invitación» y debajo «Invitación a ensayo» dicen lo mismo: queda uno, y el otro solo para lectores de pantalla.
7. **¿La fecha va corta?** En tarjetas, filas y preguntas: «mar 29/12». El año solo en listas de archivo, cuando no es el actual; la fecha larga queda para documentos.
8. **¿Sigue siendo cierto en todos los casos?** Compactar no puede prometer de más: se coteja con el código cada variante (la casilla anterior decía que se borraban datos de perfil también cuando no se borraban).

Lo que quede a la vista entra en una frase de hasta 100 caracteres (el límite del chequeo automático). Antes de cambiar textos de una pantalla se muestra la tabla de antes y después, con boceto si cambia la disposición; después se aplica a **todos** los textos de esa pantalla, para no volver, y se mide en claro y oscuro.

**Confirmación con varias consecuencias (aprobado el 13/12/2026 sobre el diálogo de publicar).** Si una confirmación junta más de dos hechos, no va en un párrafo: primero «Para revisar», una lista con lo que puede frenar la acción (lo más grave arriba; sin pendientes no aparece), y después una línea por consecuencia, atenuada. Se borra lo que ya dicen los botones.

**Aviso de cruce al asignar (aprobado el 13/12/2026).** Si la persona ya está en otra reunión a esa hora, el guardado dice «Cambios guardados. Ojo: {persona} también está en «{reunión}» el {fecha y hora}.»; si quien asigna no puede ver esa reunión, «en otra reunión». Informa, no bloquea.

**Setlist y Nueva reunión (plan UI/UX 17/12/2026, aprobado con maqueta).** *Setlist* (`/repertorio/[id]`): «Equipo del día» es una fila plegada («Equipo del día · 3» y debajo «Lidera {nombre} · {los demás por nombre}») que abre el selector ([propuesta y líder](#setlist-tarjeta-de-canción-materiales-y-agregar-a--0912-y-10122026), 24/12/2026); las canciones son **una sola tarjeta con una fila por canción** (número, título, «Tono X · voces», «Sin letra» solo donde falta —único acento—, flecha); tocar la fila abre una **hoja** con tono y voces (el formulario de siempre), cifrado, letra, nota interna, «Editar acordes» y Subir / Bajar / Quitar canción. «+ Agregar canción» es un botón de contorno que abre la hoja «Agregar canciones» ([detalle](#setlist-tarjeta-de-canción-materiales-y-agregar-a--0912-y-10122026)); **«Compartir setlist» es la única acción principal**, fija sobre la barra inferior (`.live-actionbar`). Pendiente: el asa para arrastrar. *Nueva reunión*: sin «Paso N de M» antes de elegir camino ni al copiar; «Copiar una reunión» abre una hoja con **Pasadas** y **Próximas** (orden de `latestPerMeeting`), 3 filas de cada una y «Ver N más»; en el paso de copia, fecha y hora en una fila, el choque de fecha se dice **una sola vez** bajo la fecha («Ese día ya está «X» (10:00, publicada)») con «Abrir esa reunión» y «Pasar al {dd/mm}» (próxima fecha libre del mismo día de la semana, `nextFreeDate`), «Qué se copia» en una línea con su valor y «Cambiar», y un solo botón principal fijo («Crear copia», o «Crear copia igual» si el día está ocupado). El texto de ayuda de «Abrir esa reunión» es el mismo en todos los avisos. Excepción documentada: las skills de diseño piden 13 px; manda el mínimo de 14 px de este documento. El aviso de un día ocupado lleva el texto completo arriba y el botón en su propio renglón, a todo el ancho (30/12/2026).

**Setlist en el celular: el nombre en su propio renglón (propietario, 29/12/2026).** Debajo del nombre va «D · Carla · Sin letra» en texto chico (sin cargar: «Sin tono», «Voz por elegir»). El tono se cambia dentro de la canción. A 360 px el nombre pasa de 40 a 240 px y la fila, de 156 a 60. Desde 1024 px con mouse, y solo ahí, sigue vigente lo que dice el párrafo siguiente.

**Setlist: el tono se cambia desde la fila (propietario, plan UI/UX del 17/12/2026, Parte B).** Cada canción de quien edita lleva a la derecha un selector de tono («Tono A», 96 × 44 px) junto al botón que abre la hoja; elegir un tono lo guarda (`saveSongKey`, sin «Guardar») y la pantalla vuelve con «Tono guardado.». El texto de la fila queda con las voces («Elena Ruiz», «Voz por elegir»); la hoja conserva voces y nota, y su propio selector de tono. Quien no edita ve «Tono G · voces» como antes. La fila pasa de 56 a 76 px.

**Espacio** (tokens `--space-*`)
- 8 entre tarjetas de un mismo grupo, 8 entre rótulo de grupo y su tarjeta, 12 entre cabecera y primer grupo, 20 entre grupos (`--space-group`). Dentro de una tarjeta: 12 de relleno, 8 entre sus elementos.
- Una fila de lista mide 44 px o más y no lleva relleno sobrante en la última fila.
- **Aire compacto, opción B (decidido por el propietario el 10/12/2026, regla vigente; reemplaza a 16 / 32 / 20 del mismo día):** relleno de tarjeta 12 (antes 16), 12 entre cabecera y primer grupo (antes 16), 20 entre grupos (antes 32, token `--space-group`), títulos de sección 18/800 (antes 20/800, token `--text-section`). Siguen igual: 8 entre tarjetas, filas y botones de 44 px o más, texto mínimo de 14. Aplicado a Inicio, a las pantallas del «Estándar de pantalla» y a `.section-heading`. Quedan por medir con `scripts/medir-aire.mjs` las pantallas ya migradas y la tabla de aire.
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
- **Borde de atención (decidido 10/12/2026, propietario):** lo que todavía necesita a la persona (una nota sin leer, un pedido que espera tu respuesta, un aviso por decidir o sin leer) lleva la tarjeta entera con borde en `--accent` de 2 px, hecho con el borde de 1 px más un anillo interior de 1 px (`box-shadow: inset`) para que nada se corra. Sin barra lateral y sin punto aparte. Cuando se lee, se responde o se hace clic, vuelve al borde normal de 1 px. Es la única excepción a «1 px como máximo»; vale solo para lo que pide atención, no para todo. Aplicada en Pedidos (`.request-item[data-attention]`, los que esperan tu respuesta); las tarjetas de Avisos y Notas que también lo llevaban salieron con la Bandeja (20/12/2026). Los renglones compactos de «Para saber» (`.notice-dot`) no se tocaron.
- Acento = relleno: solo lo que hay que atender (rojo o amarillo). Lo que está bien lleva reborde verde sin relleno; los datos, gris.
- Una sola tarjeta de énfasis para «lo que sigue» (ciruela en claro y en oscuro) y un solo botón primario.
- Los colores salen solo de `src/app/tokens.css`.
- **Borde de tarjeta en oscuro (decidido 02/12/2026):** token `--card-edge` oscuro `#5f6b7d` (3,5:1 contra el fondo, 3,0:1 contra la tarjeta); en claro conserva la mezcla anterior. El fondo oscuro global pasó a `#0b1017` (decidido 02/12/2026). **Desde el 13/12/2026:** `--card-edge` oscuro `#7b7382` y fondo `#1c1b20`.

**Antes de dar una pantalla por hecha**
1. ¿Revisé la pantalla entera, de arriba a abajo, y no solo el bloque pedido?
2. ¿Cada bloque sigue Texto, Espacio, Estructura y Acento?
3. ¿Sin scroll horizontal a 360, 768 y 1280 px, en claro y oscuro?
4. ¿Probé cómo funciona (acciones, filtros y estados, también vacíos) con todos los roles? Ver «Tres reglas que van siempre juntas».
5. ¿Cada texto pasó «Cómo compactar un texto largo», con la tabla de antes y después aprobada?
6. `npm run build` y contraste AA.

Medido hasta ahora: Personas 11 152 → 3 343 px a 360 px (botón 51→45, pastilla 30→24); Inicio sin scroll horizontal a 360/768/1280, filas de reuniones 91→69 px. Contraste AA sin fallas en 203 textos de Personas, claro y oscuro (oscuro aproximado). Inicio: no medí contraste ni oscuro formalmente.


### Reglas medibles del Estándar (chequeo automático) — 02/12/2026

Cada regla objetiva del Estándar de pantalla se mide en el DOM de cada pantalla (claro y oscuro, 360/768/1280 px). Falla = incumple una cifra de este documento; duda = depende de criterio y se revisa a ojo.

- **Texto:** nada bajo 14 px; títulos 28/20/16; pesos 400 y 600/700 (títulos de pantalla y tarjeta 700, subtítulo y `strong` 600; Personas es una desviación conocida hasta alinearla).
- **Espacio:** huecos 8 / 8 / 12 / 20, relleno de tarjeta 12, filas, botones y pliegues de 44 px o más, pastilla de 24 px.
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

Aprobado por el propietario sobre [el informe de la auditoría](auditoria-pantallas/05-informe-final.md). Define qué se va a corregir; las pantallas todavía no cambiaron.

- **Cumplen todo el Estándar:** además de las ya migradas, las subrutas de la reunión, Material, una nota abierta (`/notas/[id]`) y Confirmaciones. Las subrutas se revisan a ojo una por una (lista en `docs/PENDIENTES.md`).
- **Cumplen solo color, campos y enlaces:** editor de la reunión, En vivo, ingreso y registro, agenda pública.
- **Tamaños del editor y En vivo:** conservan los propios (excepción a 28/20/16).
- **Sección vacía:** una tarjeta con título y una línea gris («Todavía no hay…») vale como estado vacío de sección; `EmptyState` queda para la pantalla entera.
- **«No encontramos esta página»** y «No tenés acceso»: son la pantalla entera, con título de pantalla (28, y 36 desde 768 px).
- **Urgencia:** «Requerido» (amarillo) y «Crítico» (rojo) cuentan como un solo acento; las demás pastillas, en gris.
- **Tres niveles de pastilla (aprobado 03/12/2026):**
  - Rellena roja o amarilla (`data-tone="alert"`/`"pending"`, `.st` `bad`/`warn`): hay algo que atender.
  - Reborde verde sin relleno, con ✓ (`data-tone="success"`, `.st` `ok`, puesto confirmado): está bien, solo informa.
  - Gris (`.pill` sin tono, `--status-neutral-*`): es un dato, no un estado (BPM, equipo, cargo).
- **Nada ensancha la pantalla al abrirse (aplicado 03/12/2026):** el panel «···» se corre hacia adentro si se sale por un costado; un botón dentro de un pliegue parte en dos líneas; los selectores de «Avanzado» no pasan su columna.
- **Personas del equipo (aprobado 03/12/2026):** una fila por persona con lo que puede hacer («Solo participa» si no tiene nada extra); se abre una a la vez; adentro, casillas de nombre corto, «Guardar» y «Quitar del equipo» (que pregunta antes); las explicaciones van una sola vez en «Cómo funciona»; con más de 12 personas aparece un buscador.
- **Cuentas y personas (aprobado 14/12/2026):** en «Invitar a alguien», debajo de «Guardar e invitar…» apagado, una línea atenuada dice qué falta. La ficha de una cuenta sin persona se titula con el nombre que cargó, con «Sin persona vinculada» debajo (o «Entró sin invitación», si está por aprobar o no fue aprobada). Al elegir «Solo participa», una línea: «Sigue en el equipo, sin acceso para manejarlo.»
- **Cobertura en porcentaje:** rojo para lo incompleto; 100 % en gris.
- **Primario por fila en bandejas (decidido 09/12/2026, después de la revisión con celular):** en Avisos (`/avisos`), Pedidos (`/pedidos`) y Notas (`/notas`) cada fila puede llevar su botón primario, porque cada fila es algo para responder. Es una excepción a «Botón primario» (uno solo fuera de un formulario abierto); en el resto de las listas, incluida «Mi área › Equipo» («Marcar listo»), las acciones por fila siguen de contorno.
- **Auditoría del recorrido en celular (10/12/2026):** (1) el aviso «Sin conexión» deja 16 px de aire antes de lo que sigue, en toda pantalla. (2) Solo lo que no tiene vuelta atrás usa `--danger` en su botón de confirmación (`destructive` en `ConfirmForm`): eliminar, cancelar y «Cerrar reunión»; «Quitar canción» no, porque se puede volver a agregar (25/12/2026). «Suspender acceso» y «Cerrar sesión» siguen en rojo: dejan a alguien afuera. (3) «‹ destino» va siempre arriba a la izquierda, con el ícono `ChevronLeft`, también en la ficha de persona y en Setlist. (4) El ⋮ de la tarjeta de canción usa filas con ícono (Subir, Bajar) y «Quitar canción» sola, bajo un separador y en rojo, como el ⋮ del vivo. (5) Mi servicio muestra «Última» y «Próxima» en fecha corta («10 dic»). (6) La tarjeta de canción no repite «Sin tono»: si no hay tono, el subtítulo muestra solo el bloque. (7) Quien observa el vivo antes de empezar ve «Por empezar», no «Ahora». (8) «Equipo listo» avisa «Falta 1 puesto. ¿Marcar listo igual?» y su explicación cabe en una línea. El modal de responder un turno pasa de ✕ a «Cancelar». (9) **Recursos › Canciones:** sin el título repetido (queda para lectores de pantalla); buscador y «Filtros» en una fila (con un número cuando hay filtros activos y, debajo, cuáles); un contador «N canciones» con «+ Agregar» a la derecha y, pegado, «El «＋» agrega a {reunión} · Cambiar»; cada fila reserva tres columnas de 44 px (＋ ▷ ⌄) para que alineen, sin el ícono decorativo, con «artista · BPM» y «usada …» en dos líneas y «Sin letra» como chip amarillo visible. Construido 10/12/2026.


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
| Título de sección (`h2`) | 18/800 | `--leading-snug` | Una sección dentro de la pantalla |
| Título de tarjeta (`h2`) | 20/700 | 1.2 | El primer título de una tarjeta |
| Título de estado vacío (`EmptyState`) | 20/800 | `--leading-snug` | «Todavía no hay…» a pantalla entera |
| Título de ítem (`h3` o `strong`) | 16/600 | `--leading-snug` | Fila, actividad, ítem dentro de una tarjeta |
| Cuerpo | 16/400 | `--leading-body` | Texto que se lee |
| Secundario | 14 | `--leading-ui` | Bajada, fecha, autor, estado, ayuda |

Los niveles de título no se saltan: `h1`, `h2`, `h3` en ese orden. Un rótulo de control que comparte fila con botones (el mes del calendario) lleva 20/600, no es título de sección.

**Aire** (escala 4·8·12·16·24·32·48): lo rige «Estándar de pantalla» (12 entre cabecera y contenido, 8 entre tarjetas, 20 entre grupos, relleno de tarjeta 12, 16 alrededor de pestañas y chips). Inicio y Personas de la reunión lo siguen con sus clases propias (`.vista-inicio`, `.vista-personas-reunion`); Cierre y Ver entraron a la lista el 10/12/2026. **Fuera del Estándar a propósito** (decidido el 02/12/2026, layout propio con acciones fijas o tema del vivo): el editor `/cronograma/[id]`, `/cronograma/[id]/en-vivo` y `/en-vivo/[id]`; conservan sus medidas propias. La tabla «Aire» de 24 / 24 se retiró. Alineados con el resto el 10/12/2026 sin migrarlos: el editor muestra el estado de publicación como punto y texto junto a la fecha (en el celular), «Programas paralelos» lleva relleno 12 y campos a ancho completo, el seguimiento en vivo suma «‹ Cronograma» arriba a la izquierda y `/en-vivo/[id]` (borrador) también, con 8 bajo el título.

**Clases compartidas** (cambiar aquí cambia todas las pantallas):

| Clase | Qué es | Dónde se usa |
|---|---|---|
| `.page-heading` | Cabecera: `h1` + bajada de 14 px + acción opcional | Todas las pantallas |
| `.section-heading` | `h2` de sección dentro de una pantalla (32 arriba, 12 abajo) | Mi área (reunión elegida) |
| `.item-title` | Título de un ítem de lista: 16/600, sea cual sea su nivel de encabezado (`h2` bajo el `h1`, sin saltar niveles) | Pedidos |
| `.meta-line` | Datos secundarios bajo un título, 14 px muted | Pedidos, Ensayos |
| `.quote-block` / `.quote-block-author` | Respuesta o nota que pertenece al ítem de arriba (filete de 2 px) | Pedidos |
| `.list-action` | Acción que cierra una lista, 16 px debajo | Inicio → «Agregar a mi calendario» |
| `.consult-share` + `.consult-more` | Dos acciones principales a la vista y «···» con el resto | Ver cronograma |
| `.admin-tabs` | Pestañas en una fila que se desliza; la actual se centra sola (`ScrollCurrentIntoView`) | Administración |
| `.editor-insert-row button` | «+» de 24 px con zona táctil de todo el ancho de la fila y 32 px de alto (el hueco de 32 px entre filas; excepción a los 44 px: uno de 44 px solo cabe pisando a las filas vecinas, que era el defecto) | Editor |

**Jerarquía por pantalla** (qué manda y qué acompaña):

| Pantalla | Manda | Acompaña |
|---|---|---|
| Inicio | Una sola tarjeta de énfasis con lo más urgente (en vivo, una respuesta que piden, tu participación, tu próxima reunión ya respondida, la reunión que se prepara o «Estás al día»); el título «Ahora» queda solo para lectores de pantalla | «Para hacer» (lo que te piden y hasta 3 pendientes, un punto de color por urgencia, total junto al título), «Próximas» (3 reuniones y «Ver las N» al cronograma) y «Después» plegado (Primeros pasos, Equipos, Tus tareas). Títulos de grupo `.inicio-group-title` (20/800, minúscula) y total `.inicio-count`. Detalle y medidas: «Estándar de pantalla» |
| Calendario | Mes (20/600) y grilla | Bajada de 14 px y enlace a la matriz en la cabecera |
| Matriz de cobertura | «Confirmados» a ancho completo | Reuniones, sin responder, no pueden; «Críticos sin confirmar» pasa a alerta con ⚠ cuando es mayor que 0 |
| Mi área | Título de la reunión elegida (20/800) | El selector sin leyenda cuando se aplica solo; con «Ver» y leyenda si no hay JavaScript |
| Pedidos | Pregunta (título de ítem) | Autor y reunión a 14 px; la respuesta en su propio bloque con quien respondió |
| Ensayos | Nombre del ensayo con su estado como chip | Fecha y hora; quién lo ve (14 px) |
| Puestos / Participantes | `h1` corto de una línea | La reunión como subtítulo de 14 px |
| Ver cronograma | Cronograma; «En vivo» y «Editar cronograma» | «Resumen», «Compartir» y demás dentro de «···»; «Modo consulta» en la línea de datos, sin tarjeta propia |
| Agenda pública | Nombre de la actividad (16/600) | Hora y duración a 14 muted, en columnas alineadas |
| Administración | Contenido de la sección | Cinco pestañas en una fila deslizable |

**Pendiente de este patrón:** el bloque del editor (hora y estado en una línea de 14 px bajo el título) no se aplicó: la hora vive en una columna de la grilla con reglas distintas para escritorio, y moverla se decide aparte.

#### Enlaces en el bloque y Contenidos (17/11/2026)

Aprobados con [wireframe-enlaces](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-enlaces.html) y [wireframe-contenidos](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-contenidos.html). Sin colores nuevos: todo usa tokens existentes.

- **«Recursos y enlaces» del bloque queda siempre cerrada** (no se abre sola) y su primera fila es «+ Pegar un enlace»: enlace, título y nota opcional. El enlace se guarda también en el catálogo y se vincula al bloque al guardar la reunión.
- **Contenidos tiene dos vistas con pestañas** (`.enlaces-tabs`, mismo trazo que las pestañas de Cobertura): «Por reunión» y «Catálogo». «Por reunión» separa Próximas y Pasadas (estas, por mes y sin avisos) y ofrece el filtro «Con faltantes (n)» (chips de 44 px).
- **Faltantes** (colores `--coverage-yellow-*`): mensaje que falta, sin canciones o canciones sin letra. «Sin enlace» es solo informativo y nunca cuenta como faltante.
- **Catálogo:** cada ítem dice dónde se usa («Usada en 4 reuniones · próxima: …» o «Sin usar todavía»). El mensaje suma el campo «Diapositivas (Canva u otro enlace)» y el recurso, «Nota (opcional)».

#### La reunión por momento (18/11/2026)

Aprobada con [wireframe-reunion-por-momento](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-reunion-por-momento.html). Sin colores nuevos: usa tokens existentes (bloque `.reunion-*` al final de `globals.css`).

- **Encabezado común** de cada pantalla de una reunión: la fecha con un solo botón «Compartir» (antes «Compartir» y «Compartir programa»), tres momentos (`.reunion-tabs`, mismo trazo que las pestañas de Cobertura) y, solo dentro de Preparar, dos chips de 44 px: «Programa» y «Personas» (`.reunion-sub`). **Reemplazado el 07/12/2026 por la fila única de E4** (ver «Mejoras visuales, etapa E4»).
- **Resumen en Puestos (18/11/2026):** la puerta «Cobertura de puestos» de Preparar · Personas dice «5 de 7 confirmados · Faltan Cámara 2 y Streaming» (sin contar lo opcional) para quien ve esa puerta; si la lectura falla, vuelve al texto fijo. El estado por equipo («Todo cargado», «Falta 1 canción») del wireframe queda pendiente.
- **Preparar · Programa** es el editor (o la consulta para quien no edita). **Personas** es una puerta con tres secciones (Puestos con «Ver respuestas», Participantes y Contenido por equipo); cada fila aparece solo si la pantalla de destino respondería.
- **En vivo** muestra «Ahora» y «Sigue», «Abrir en vivo» y, para quien no edita el programa, «Enviar una observación»; quien planifica ve «Ver observaciones recibidas». La consola en vivo vuelve con «Reunión».
- **Indicaciones de todos los equipos en la pestaña En vivo (20/12/2026, propietario):** quien planifica y recibe las de más de un equipo (Coordinación y Admin) ve la general, «Sigue» y «Abrir el control» (botón de contorno a todo el ancho), y debajo «Indicaciones por equipo · N» plegado. Al abrirlo hay **un recuadro por equipo**, con su nombre y la parte delante de cada indicación. Es la excepción pedida a «sin tarjeta dentro de tarjeta»: sin borde no se distinguía dónde termina un equipo. Quien sirve y el Responsable de equipo siguen viendo las suyas abiertas.
- **Cierre** reúne Resumen (quien planifica) y Participación (al terminar). «Confirmaciones» ya no está en la reunión: en Puestos se llama «Ver respuestas».
- Los momentos se ven según lo que cada rol ya veía: En vivo si está publicada (o quien planifica), Cierre para quien planifica o al terminar.
- **A la misma hora (29/12/2026):** la tarjeta nombra los programas paralelos que la persona puede abrir, con «Servís acá» y «En curso» cuando corresponde. Los que no puede ver se cuentan como «Otra actividad en curso», sin el nombre. El programa paralelo tiene su propio «Iniciar en vivo» y su «Cancelar».

#### Estados de carga de la reunión (etapa 1.2)

En Personas, En vivo y Cierre, una carga fallida de la navegación muestra «No se pudo cargar» con «Reintentar», que vuelve a consultar la ruta actual. Si la reunión está visible en la iglesia actual pero falta permiso para esa pantalla, se usa «No tenés acceso a esto» con «Volver a Inicio». Si no hay una reunión visible de esa iglesia, se mantiene «No encontramos esta reunión», sin distinguir si pertenece a otra iglesia. El encabezado compartido puede mostrar su propio error de carga sin cambiar los permisos ni reemplazar la página. Se reutilizan `ErrorState` y `AccessDenied`, sin clases ni tokens nuevos.

#### Editor de la reunión: «en simultáneo», estado vacío y línea de tiempo (12/12/2026)

Aprobado por el propietario el 12/12/2026 (hallazgos 3, 5, 7, 8 y 9 del informe `docs/auditoria-pantallas/cronograma-id.md`). Sin colores nuevos.

- **Vocabulario:** el subbloque de una actividad se llama «actividad en simultáneo» (antes «actividad paralela»): pliegue «Actividades en simultáneo (N)», «Agregar/Quitar actividad en simultáneo», fila «N en simultáneo», «En simultáneo: …» en el texto compartido y en «Actividades en simultáneo» de la vista. «Programa paralelo» (la reunión hija) no cambia.
- **Estado vacío:** una reunión o ensayo sin actividades usa `EmptyState` («Todavía no hay actividades») con los botones de agregar como acción; en celular no se repiten debajo, y en escritorio los de la cabecera.
- **Pliegue «Actividades en simultáneo»:** abierto cuando el bloque ya tiene actividades en simultáneo; cerrado si no.
- **Textos del editor (hallazgo 6, aprobado con wireframe el 12/12/2026):** se quitan la línea «Arrastrá ≡ para mover · tocá para ver», «La versión publicada no cambia hasta que publiques.» y «Modo simple: actividades y minutos del ensayo.». «Mover» y «Borrador» pasan a un único `details.page-help` «Cómo funciona» al pie de la lista. El aviso de permiso queda a la vista, acortado: «No tenés permiso para publicar; quien publica revisa tu borrador.». «Las actividades en simultáneo no desplazan el cronograma principal.» queda dentro de su pliegue.
- **Tocar una fila en el celular (aprobado 12/12/2026):** abre directo la hoja de edición, sin el resumen de solo lectura en el medio. «Guardar actividad» y «Cancelar» vuelven a la lista; el resumen solo reaparece si la edición se empezó desde él. Medido a 360 px: cambiar los minutos pasó de 5 a 3 toques.
- **Línea de tiempo de la vista (`/ver`):** el color del tipo vive solo en el nodo (`--tone`, una sola tabla); se quitaron la barra de color de la fila y el punto de 14 px.

#### Editor de actividad: «···», minutos de a 5 y canciones con su tono (17/12/2026)

Aprobado por el propietario el 17/12/2026 sobre boceto (plan UI/UX, tanda 5). Sin colores nuevos. **Datos no se pliega**: cada campo sigue a la vista, porque plegarlo costaba un toque más por cambio.

- **«Subir» y «Bajar»** salen de su fila (51 px sobre las pestañas) y pasan al menú «···» de la hoja, primero en la lista, con el mismo nombre accesible («Mover {actividad} arriba/abajo») y sus `disabled` en los extremos. El menú se cierra al mover. El menú ↕ de cada fila del programa no cambia.
- **Nombre y Minutos** (`.name-minutes`; en la hoja del celular, un renglón cada uno desde el 29/12/2026: el nombre pasa de 152 a 324 px a 360): etiquetas «Nombre» y «Minutos»; los minutos llevan «−» y «+» de 44 px que mueven de a 5 (`stepMinutes`, de un valor como 12,5 llega al múltiplo de 5 más cercano; entre 0 y 1440) y el número sigue editable. Los nombres accesibles conservan las palabras largas («Nombre de la actividad», «Duración (minutos)»). El encabezado de sección no tiene minutos y deja el nombre a todo el ancho.
- **Visibilidad:** salió de la actividad el 31/12/2026: se elige al publicar (ver «Agenda pública: se elige al publicar», en la parte 10).
- **Nota para el equipo, a pedido** (29/12/2026; antes «Nota privada»): vacía, es el botón de contorno «+ Nota para el equipo»; con texto, o después de tocarlo, el campo queda abierto (aunque se lo vacíe, hasta cambiar de actividad). Dice quién la lee: «Pueden leerla todo el equipo Música, Coordinación y Admin.». Sin equipo se llama «Nota para Coordinación» y dice «Pueden leerla Coordinación y Admin.». El mismo nombre va en el contenido del equipo y en la vista de la reunión. «Indicación para en vivo» y su ayuda no cambian.
- **Canciones:** «En orden · N» con la misma fila que el Setlist (número, título) y, en cada una, el selector de tono compartido (`SongKeySelect`, con «Sin tono» y los tonos del Setlist; un tono viejo en texto libre se conserva como opción), el asa para arrastrar y «Quitar». «Tono de cada canción (opcional)» desaparece. El catálogo (búsqueda y opciones) queda detrás de «+ Agregar canciones»: se abre solo si la lista está vacía, se queda abierto mientras se agrega («Listo» lo cierra) y vuelve a aparecer si se vacía la lista. «¿En qué parte se toca cada canción?» no cambia. Las voces no están en el editor (se eligen en el Setlist), así que la fila no las dice.
- **Medido a 360 px, claro y oscuro, con 5 canciones:** Datos de 914 a 751 px de contenido, Canciones de 1 416 a 424 px; «+5 minutos y escribir la nota»: de 105 a 0 px de desplazamiento. Costo: abrir el catálogo suma un toque y escribir la primera nota también; la fila de canción es de 52 px con el título en dos líneas, y un nombre largo se corta en su campo (se lee entero en el título de la hoja). Detalle en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`.

#### Cuenta suspendida y copia local del editor (19/11/2026)

Aprobado por el propietario el 19/11/2026. Sin colores nuevos: solo clases y tokens existentes.

- **Cuenta suspendida (`/pendiente`):** título «Acceso suspendido» y el texto «Tu acceso está suspendido. Hablá con Admin.»; acciones «Ver agenda pública» y «Cerrar sesión». No hay botón de solicitar acceso. Para la cuenta pendiente que ya pidió acceso, el botón queda deshabilitado con el texto «Solicitud enviada».
- **Cuenta no aprobada (`/pendiente`, 29/12/2026):** quien nunca tuvo acceso lee «No aprobaron tu cuenta» y «Admin revisó tu pedido y no lo aprobó. Nunca llegaste a tener acceso. Si creés que es un error, pedí que lo revisen.», con las mismas dos acciones: «Pedir que revisen mi caso» y «Cerrar sesión». Quien fue suspendido sigue leyendo «suspendida».
- **Pedido de revisión para Admin (29/12/2026):** va en Bandeja › Responder como una fila: «Ana Ríos pidió que revisen su cuenta» y debajo el correo y «No aprobada el 29/12» (o «Cuenta suspendida»). Abre esa cuenta. Ahí la pastilla dice «No aprobada el 29/12» y pregunta en qué equipo sirve, con «Aprobar» y, solo si el pedido sigue abierto, «Dejarla como está», que vuelve a la Bandeja (ver «Aprobar una cuenta»).
- **Sesión cerrada (`/salida`, 12/12/2026):** tarjeta de acceso centrada (no un estado vacío): ícono en círculo según el estado (saliendo, listo, error), título, una frase que dice si se borró la copia local y los botones apilados a lo ancho («Ingresar», «Ver agenda pública»); 8 entre elementos y 16 antes de los botones. Si falla el borrado, «Reintentar limpieza» pasa a ser el principal.
- **`/completar-perfil`:** sin el enlace «Cambiar o agregar contraseña» (llevaba a una pantalla que la cuenta pendiente no puede ver).
- **Copia local del editor:** dos avisos con `.notice` y `role="status"`, encima de los mensajes de error. «Recuperamos cambios sin guardar de tu última sesión.» con «Restaurar» (primario) y «Descartar» (`outline`); y «Otra persona guardó cambios; tu copia no se puede restaurar.» con «Descartar» (`outline`). Los botones van en `.meeting-row-actions`.
- **Botones `ghost`:** Aceptar y «No puedo» de las tareas en `mi-area` usan `variant="ghost"` (antes eran botones sin clase); el estado de envío («Guardando…», «Enviando…») sale de `SubmitButton`.


### Listas plegadas: catálogo y contenido de un equipo — 07/12/2026

Aprobado con wireframes (`docs/auditoria-pantallas/wireframes-pantallas-largas/`). Patrón `.fold-list` / `.fold-row`: una sola tarjeta con filas cerradas (nombre y, en gris, qué tiene cargado o dónde se usa), de a una abierta; si hay una sola, abierta. Después de guardar queda abierta la misma fila. El «Guardar» de una fila va en contorno; el botón primario queda para agregar.

- **Contenido de un equipo** (`/cronograma/[id]/equipos/[teamId]`, ya en el Estándar): «‹ reunión», un pliegue por momento; adentro Nota para el equipo, campos, «Responsables» con «+ Persona» plegado y «Enlaces» con «+ Enlace» plegado. Las explicaciones van una sola vez, en «Cómo funciona» al pie. Conserva las pestañas de la reunión.
- **Recursos › Contenidos › Catálogo:** chips Series · Anuncios · Mensajes · Recursos en una fila (un tipo por vez, abre Anuncios), cantidad y «+ tipo» en el mismo renglón, las primeras 20 filas y «Ver N más».
- **Canciones se edita solo en Recursos › Canciones (14/12/2026):** un solo pliegue «Editar canción» arriba de las pestañas, para quien carga canciones (Música, Multimedia y Admin): título, artista y etiqueta; Música además los links. «Eliminar canción» sigue la regla de borrado de la base. Coordinar reuniones no alcanza para agregar ni editar.


### Elegir personas y equipos — 02/12/2026

Regla predeterminada: **nunca una lista larga de casillas ni un desplegable eterno para elegir personas o equipos.** Lo elegido se ve como pills (`.team-pill`, mismo estilo que `.folder-pills a`: contorno, relleno al activarse, 44 px de alto); para sumar o cambiar se escribe y aparecen las coincidencias (por inicio de palabra, sin tildes: «ga» encuentra a Gabriela, no a Quiroga). Componente único: `src/components/pick/pill-picker.tsx` (`PillPicker`, controlado; con `name` emite un hidden por elegido, así sirve dentro de `<form action>`).

- **multi**: hasta 12 opciones se muestran todas como pills para tocarlas (✓ al elegir); con más, solo las elegidas y un buscador que suma el resto.
- **single**: lo elegido es una pill con «Cambiar»; sin elegir, solo el buscador (máx. 6 sugerencias). Nunca un `<select>` con decenas de personas.
- Un solo acento por pantalla: las pills elegidas usan el relleno primario; las marcas extra (★ lidera) son texto, no color.
- Equipos: con pocos (≤ 12) basta el `<select>` o las pills; si crecen, el mismo componente.

Ya aplicado: Alabanza › «Equipo del día» (equipo + quién lidera) y Mi área › tarea (asignados + quién cierra). **Por migrar, de uno en uno** (auditoría 02/12/2026; ver `docs/PENDIENTES.md`):
- Varias personas con casillas: `directory/add-members`, `directory/person-create-panel` (equipos; ya busca), (`editor/new-meeting-form` migrado el 04/12/2026).
- Una persona en `<select>`: `program-invitations`, `participant-target`, `notice-inbox`, `meeting/positions-team` (líder; asignar y reemplazar migrados el 12/12/2026, ver «Asignar una persona»; el reemplazo en vivo, el 13/12/2026), `positions-leaders`, `respuestas/availability-view`, `editor/team-responsibles` (los responsables del editor de la reunión, migrados el 14/12/2026), `cross-team-request`, `mi-area` (persona y usuario, 3 sitios), `personas/access-block`.
- Un equipo en `<select>` (pocos, revisar solo si crecen): `ensayo-invitations`, `cross-team-request`, `team-request-form`, `admin/approve-role-fields`, `cronograma/catalogos`, `personas/[id]`.


### Responsables de una actividad: tocar a la persona — 14/12/2026

Aprobado por el propietario el 14/12/2026. En el editor, pestaña Personas, los responsables se eligen de una lista sin escribir.

- **Orden:** «Equipo» (arranca en el equipo principal de la actividad; incluye «Todos»), «Buscar persona», la lista y abajo «Elegidas». Elegidas va debajo para que la lista no se mueva al tocar varias seguidas.
- **Un toque** agrega y otro saca (casilla marcada y fila resaltada). Sin botón de confirmar. El responsable nuevo toma el equipo de la lista; en «Todos», queda sin equipo. Volver a tocar a alguien ya guardado lo recupera como estaba.
- **Grupos y filas:** los de la hoja de asignar (`.assign-row`, «Pueden», «Sin respuesta», «No pueden»). Sin consulta previa o sin datos del equipo, una sola lista. «Todos» no dice «puede»; las ausencias sí se ven. Si falla la lectura: «No pudimos leer quién puede ese día.» y la lista sirve igual.
- **Largo:** hasta 12 filas y «Ver las N»; lo elegido nunca se oculta. Buscar recorre todo el directorio; quien no es del equipo va en «Otras personas».
- **Sin cuenta (aprobado el 31/12/2026 sobre boceto; reemplaza «solo al escribir»):** «+ Sumar a alguien sin cuenta» está siempre a la vista, debajo de «Buscar persona», y lleva puesto lo que ya se escribió. Al tocarlo, un formulario ocupa el lugar del buscador: nombre, «Solo esta vez» (elegida) o «Guardar en el directorio», y «No le llega ningún aviso: avisale vos.». El directorio pide nombre y apellido por separado. Sin permiso para crear personas queda solo «Queda solo en esta actividad.». «Sumar» va con borde: el relleno es «Guardar actividad».
- **Equipo con puestos:** ese botón queda fuera del pliegue «Elegir quién conduce». Suma a la actividad, no a un puesto.
- **Fila del invitado:** nombre y papelera; debajo, a todo el ancho, «Función» y «Guardar en el directorio» (antes «Pasar a persona»).
- **Ausencia:** pide motivo antes de agregar.
- **Rol:** opcional, se elige en «Elegidas». En una asignación ya guardada no se cambia (la reemplazaría y se perdería la confirmación).
- **Aire:** 12 entre campos y lista, 8 entre filas, 20 entre grupos.

### Preguntar a quienes ya se eligió — 14/12/2026

Aprobado por el propietario el 14/12/2026. En «Personas» de la reunión, también en borrador.

- **Un solo botón**, arriba de los equipos: «Preguntar a N personas». N son personas distintas sin preguntar, de lo que maneja quien mira (el Responsable, su equipo; quien planifica, actividades y equipos sin Responsable). Con N = 0 no se dibuja. No se repite en la actividad.
- **Sin cuenta:** no cuenta en N ni se le registra la pregunta; se ve «Sin cuenta» y se la elige como a cualquiera. Cuando tenga cuenta y siga pendiente, pasa a «Sin preguntar».
- **Estados** en el lugar de «Pendiente»: «Sin preguntar», «Esperando respuesta», «Sin cuenta», «Dijo que puede». Ya publicado, se ven los de siempre.
- **La pregunta** lleva solo la fecha: «¿Podés el dom 20/12?», con «Puedo», «No puedo» y «Aún no lo sé», en Inicio («Te preguntan») y en Responder › Disponibilidad. Desde la segunda vez suma «Es por: …». Nunca el título, el programa ni otras personas.

### Asignar por rol: Coordinación pide, el Responsable elige — 19/12/2026

Aprobado por el propietario sobre los bocetos A y B (18/12/2026). Sin cambios de color ni de tokens.

- **Pedir (Personas de la reunión, quien edita roles):** en la tarjeta de un equipo con Responsable, grupo «Pedir a {equipo}» con un botón «Pedir {rol}» por cada rol del equipo, en línea y con salto de renglón. Debajo, «Ya pedidos: Rol (n), …» y «¿Falta uno? Pedíselo a {responsable}.». El formulario de siempre pasa a «Agregar puestos (excepción)» (cantidad y prioridad).
- **Inicio del Responsable:** tarjeta «Falta {rol}» con el equipo, «día · reunión», «Lo pidió {nombre}», «Y N puestos más» y el botón «Elegir quién». Va después de «en vivo» y de lo propio, y antes de «responder». Texto a pleno contraste sobre fondo oscuro (nada en `muted`).
- **Lidera hoy:** reemplaza al desplegable y «Guardar». «Lidera hoy {nombre}» con «Cambiar», o «Falta quién lidere» con «Elegir»; la lista son quienes dijeron «puedo». Sin nadie: «Nadie dijo «puedo» todavía.».
- **Ficha de una actividad con equipo:** sección «{equipo} en esta reunión» con una línea por puesto («Guitarra 1 · Ana · Confirmado», «Guitarra 2 · Falta») y el enlace «Elegir quién» o «Ver en Personas». El encabezado pasa a «Conduce (n)»; lo guardado dice «De antes».
- **Ficha de una actividad cuyo equipo tiene puestos (23/12/2026, propietario):** la lista para elegir personas no está a la vista. Queda plegada en «Elegir quién conduce», y quien ya estaba cargado sigue visible con su botón para quitarlo. Un equipo sin puestos conserva la lista abierta.
- **Ficha de una actividad › enlace de «{equipo} en esta reunión» (19/12/2026, propietario: opción 1, solo en la ficha):** el texto depende de lo que la base deja hacer con ese equipo (`configure` y `canAssign` de `get_meeting_staffing`): «Pedir puestos» a quien solo puede pedir (Coordinación en un equipo con Responsable) o si el equipo no tiene puestos, «Elegir quién» a quien puede elegir mientras falta alguien, «Ver en Personas» si no falta nadie, y sin enlace a quien no puede ni pedir ni elegir. La fila de la actividad no cambia: el puesto es del equipo, no de la actividad.
- **Resumen › «Para atender»:** la fila de un equipo sin quién lidere dice «Falta quién lidere» (antes «Sin responsable»), igual que en Personas. «Sin responsable · Elegir ›» queda solo para la actividad sin nadie en el editor (19/12/2026).
- **Aire:** 12 de cabecera, 8 entre campos y botones, 16 entre grupos dentro de la tarjeta del equipo. Con el resumen justo bajo el título (sin pestañas), 12.

### Mejoras visuales, etapa E1 — 07/12/2026

Aprobadas por el propietario el 07/12/2026 sobre el lienzo de mejoras visuales (plan: [docs/PLAN-MEJORAS-VISUALES.md](PLAN-MEJORAS-VISUALES.md)).

- **Tarjeta de énfasis en oscuro:** marino `#1e3157` con borde `--emphasis-edge` (3:1 sobre el fondo), letra y botón crema. Reemplaza a la tarjeta clara `#b4c2d6`, que encandilaba de noche. En claro no cambia. **Desde el 13/12/2026 la tarjeta es ciruela** (ver «Tokens por función»).
- **Tres niveles de botón:** principal (`button-primary`, uno por pantalla), secundario (`button-outline`) y de texto (`button-text`, en el acento, sin caja: «Ver más», «Cancelar» al lado de una acción real). `button-ghost` y `button-danger` siguen para sus casos. «Volver» (`.back-link`) es de texto.
- **Tono por persona:** sin foto, cada cara toma uno de seis tonos suaves (`--avatar-N-*`), calculado a partir de sus iniciales (`avatarTone` en `src/lib/avatar.ts`): siempre el mismo para la misma persona. El texto es del mismo tono, ≥ 6:1. Un lugar vacío («··») queda neutro. La foto lo reemplaza.
- **Tonos de equipo:** seis pares `--team-N` / `--team-N-bg` (≥ 4,5:1 sobre panel, fondo y su tinte, en claro y oscuro). Siempre van junto al nombre del equipo, nunca solos. Se asignan en la etapa E5 (ver abajo). **08/12/2026 (propietario):** nunca usan el tono del rojo, el amarillo ni el verde de los estados (≥ 25° de matiz OKLCH; hoy 188, 353, 220, 255, 290 y 325) y se reparten por el orden de los equipos de la iglesia (por nombre), así dos equipos no comparten tono mientras sean seis o menos (`teamTones`; lo vigila `tests/team-tones.test.ts`). **09/12/2026 (propietario, opción B):** los tonos 0 y 1 dejan el oliva (115°, entre amarillo y verde) y el verde azulado (185°, pegado al verde) y pasan a cian (188°: claro `#027972` sobre `#defaf7`, oscuro `#0bbdb3` sobre `#032d2a`) y rosa (353°: claro `#aa3f73` sobre `#feeff4`, oscuro `#eb79ad` sobre `#371d28`); los otros cuatro no cambian.
- **Títulos de sección (regla nueva):** los grupos de una pantalla se titulan en 18/800 (`--text-section`, `--weight-heavy`; 20/800 hasta el 10/12/2026), en minúscula, con su acción a la derecha («Ver las 4»). La mayúscula queda solo para el rótulo dentro de la tarjeta de énfasis y en el vivo. Se aplica pantalla por pantalla desde la etapa E3 (Inicio la estrena); hasta migrar cada una, sigue el rótulo de 14/600 en mayúsculas.


### Mejoras visuales, etapa E2 — 07/12/2026

- **Vacíos:** `EmptyState` va centrado, con el ícono de la pantalla (o la bandeja de lucide si no trae uno) en un círculo `--wash` de 56 px, el título en 20/800 (`--text-lg`, `--weight-heavy`), la pista de 14 y la acción debajo. Sin borde punteado; enmarcado, lleva el borde `--card-edge`. Los `.empty` sueltos (avisos de error, párrafos) siguen como fila punteada. Mi servicio › Próximas vacío ofrece «Marcar días que puedo».
- **Esqueletos con forma real:** `SkeletonTapList` copia la fila `.tap-list > .tap-row` (fecha de 48 × 52 y dos líneas). Inicio carga con la tarjeta de énfasis y las filas de fechas, no con paneles genéricos.
- **La respuesta en el lugar de la tarjeta (opción 15, elegida el 07/12/2026):** al responder un turno desde Inicio, la app vuelve con `?respondido=<reunión>` y, donde estaba «Te toca», muestra una fila verde suave con «✓ Confirmaste · <reunión>» o «Avisaste que no podés · <reunión>» y «Cambiar respuesta» (a Respuestas). El estado sale de lo guardado, no de la dirección; si la reunión todavía espera respuesta, no se muestra; desde el 14/12/2026 (propietario) «Confirmaste» ya no se muestra nunca, queda solo «Avisaste que no podés», porque esa reunión deja Inicio y ahí se cambia la respuesta. El diálogo «¿Confirmás que vas?» no cambia.
- **Medición del 07/12/2026 (aprobada por el propietario):** una lista de fechas vacía en Mi servicio conserva su título («Pasadas») y el primer título bajo las pestañas queda a 16, no a 32. En Personas de la reunión, «Estado por equipo», «Puestos por equipo» y «Respuestas» son títulos de sección (18/800 desde el 10/12/2026) en minúscula normal, no etiquetas de 14 en mayúsculas (`reunion-kicker` sigue chico en las demás pantallas). «Todavía no hay participantes» y «Sin cuenta vinculada» van con `EmptyState`, y un enlace subrayado va siempre dentro de un párrafo. Para sumar un participante, la persona se elige con el buscador `PillPicker` (modo single), no con un desplegable del directorio entero.


### Deshacer el último cambio — 12/12/2026

Aprobado por el propietario el 12/12/2026 (variante A de F5.1, sobre las funciones de deshacer de #355). No hay pantalla ni entrada de menú nuevas: el botón vive donde se hizo el cambio.

- **Dónde:** pestaña **Letra** y pestaña **Acordes** de la ficha de canción (debajo del texto, antes del formulario de edición) y arriba del setlist (`/repertorio/[id]`), debajo de los avisos y antes del equipo del día.
- **Qué muestra (`UndoCard`, `src/components/music/undo-card.tsx`):** una tarjeta `.undo-card` (fondo `--panel`, borde `--card-edge`, relleno 12, 8 entre sus elementos, 12 arriba y abajo y 8 si la sigue un panel) de unos 96 px a 360 con «{quién} · {hace n min}» (sin «Último cambio»: lo dice el botón y el `aria-label`, y así entra en una línea aunque el nombre sea largo) y debajo, en una fila, el botón secundario «Deshacer» (44 px) y, solo si hace falta, una línea de aviso a su lado. Todo el texto va en 14 atenuado. El aviso existe únicamente en Letra («Se avisa a Multimedia.», porque afecta a otra persona); en Acordes y en el setlist la tarjeta es solo el estado y el botón. Compactado con las preguntas de «Cómo compactar un texto largo»: lo que el botón ya dice se borró (antes eran dos líneas de 16 px, unos 160 px). Aprobado con recuadro el 12/12/2026; sin recuadro medía 72 px pero quedaba pegada al formulario.
- **Cuándo aparece:** solo si la base dice que se puede (`canUndo`): es el cambio más nuevo de esa canción o reunión, nadie guardó otra cosa en el medio y, en el repertorio, el vivo no empezó (el encabezado ya dice «Bloqueado: el vivo ya empezó»). Quien no escribe en Música (o en letras) no ve la tarjeta ni se le pide la lectura. Si el cambio más nuevo es un «deshizo», no se ofrece deshacerlo: rehacer no existe.
- **Después de tocarlo:** vuelve a la misma ficha (con la búsqueda y la página) o al setlist, con «Letra deshecha», «Cifrado deshecho» o «Se deshizo el último guardado». Si alguien guardó otro cambio justo antes: «Alguien guardó otro cambio después. Revisá lo que hay ahora antes de deshacer.»
- **Descartadas:** una pantalla «Cambios recientes» (prometía una lista cuando solo se puede deshacer el último) y un aviso con «Deshacer» al guardar (se pierde a los pocos segundos).

### Pedidos de alta — 12/12/2026

Aprobado por el propietario. Un equipo con Responsable se marca «Lo habilita su Responsable» en «Agregar persona», se pide solo y el botón dice «Pedir alta» (solo nombre, apellido y nota). La fila de quien responde muestra «Aceptar» y «Rechazar»; el motivo (opcional) aparece recién al tocar «Rechazar», con «Confirmar rechazo» y «Volver». El pedido vence a los 14 días.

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

- **Formularios:** mensaje por campo y foco al inválido, entradas conservadas ante fallo y botón pendiente. Selector móvil enfoca Cancelar y no abre teclado sin intención; en escritorio se enfoca búsqueda/nombre por paso. Hover solo con puntero compatible. El catálogo reutiliza el contrato: error junto al campo, conservar título/artista/enlaces/tipo/checkbox y sección expandida, limpiar solo altas exitosas, sin redirigir por validación. ([UX-HARDENING](archivo/UX-HARDENING-2026-10-20.md))
- **Navegación:** sin «Abriendo…» visible junto a pestañas; barra gráfica global acotada a espera real, sin porcentaje inventado. Llegada por opacidad de 160 ms, sin retraso artificial ni remount; movimiento reducido omite la llegada. No introducir un loading boundary que cambie 404 a 200. Selector Desktop/Mobile solo en Mi cuenta → Este dispositivo y en computador con puntero fino, nunca en teléfono, tablet táctil o standalone; preferencia local al navegador. ([NAVIGATION-SETTINGS](archivo/NAVIGATION-SETTINGS-2026-10-20.md))
- **Instalación PWA:** pasos numerados inline, foco y retorno, botón confirmatorio separado del de abrir guía; no mostrar instalada solo por aceptar el prompt.
- **Icono y arranque de la app instalada:** la regla vigente está en [DESIGN.md](../DESIGN.md), «Logo» e «Icono y arranque de la app instalada» (30/12/2026). Antes llevaba el reloj de la biblioteca de íconos.
- **Inicio** (el orden de «Ahora» lo reemplazó «Inicio y Avisos: seis arreglos», 04/12/2026): prioriza una acción: preparar reunión para quien puede editar, consultar cronograma para el resto; administración solo con permiso real. «Mi espacio» lleva a Inicio protegido, no al login.
- **Filtros y búsqueda:** compartibles sin nombres personales en la URL; los términos de búsqueda viven solo en la pestaña y se limpian al salir. `theme-color` usa el fondo resuelto claro/oscuro.
- **Contacto del directorio:** correo/teléfono en formulario separado de nombres y Auth, con etiqueta `htmlFor/id` estable; ayuda y error enlazados por `aria-describedby`. Error conserva entradas, estado pendiente evita doble envío, éxito requiere persistencia comprobada; lectura y edición según permisos, nunca solo ocultación CSS. ([CONTACTOS-DIRECTORIO](CONTACTOS-DIRECTORIO.md))
- **Consulta antes de editar, detalle por niveles y movimiento desde handle exclusivo:** [MOBILE-UX](MOBILE-UX.md). No introducir snap points automáticamente.
- Publicado y borrador permanecen separados; ninguna caché offline de datos privados ni cola offline de operaciones en vivo.


### Pantalla sin conexión — 04/11/2026

El lector offline conserva los mismos tokens y el tema claro/oscuro/sistema de la aplicación (incluido el cambio desde otra pestaña). `/offline.css` se genera de `src/app/tokens.css` más un layout de lectura; no contiene una paleta mantenida aparte. El service worker guarda ese CSS público junto al HTML y el lector, nunca documentos autenticados. Al cambiar estos recursos o los tokens usados por el lector se debe renovar la versión de caché del worker (ahora `v8`) para actualizar instalaciones anteriores. La escala es de 16 px con los títulos/espaciados de tokens; sin red usa el respaldo Avenir Next / Segoe UI / sans-serif, sin descargar una fuente nueva. Se mantiene la copia de solo lectura, su caducidad y el vínculo estricto con la cuenta.

**Lectura de la copia (25/12/2026).** Arriba van la pastilla «Sin conexión · Solo lectura», el título, «Copia guardada el {fecha}, {hora}. Para responder o ver el vivo necesitás conexión.» (sin copia usable, solo la segunda frase) y «Reintentar». «Lo mío» tiene una tarjeta por reunión con una fila por asignación: actividad, «función · equipo» y estado a la derecha. «Programas guardados» tiene una tarjeta por reunión con hora, nombre y duración en columnas, y el Setlist con canción y artista. Aire: 12 en la tarjeta, 8 entre tarjetas y 20 entre grupos.


### Ingreso: «Tu lugar» — 28/12/2026

Aprobado por el propietario sobre tres bocetos animados ([wireframes/ingreso-animado](wireframes/ingreso-animado/index.html), opción A). Reemplaza en `/ingresar` la tarjeta centrada del 12/12/2026; registro, recuperar, clave nueva y salida siguen con su tarjeta.

- **La idea:** una reunión de ejemplo con ocho personas confirmadas y un puesto vacío, «Vos». Son iniciales inventadas; nunca muestra datos reales. Las letras y su orden los eligió el propietario (30/12/2026): no se cambian ni se reordenan sin su OK. Es un adorno (`aria-hidden`), salvo «Hay un lugar para vos.», que se lee.
- **Celular y tablet (hasta 1023 px):** franja de tinta arriba con la marca, la frase, «Domingo 19:00», «8 de 9 confirmados» y la fila de caras; debajo, el formulario. Marca, frase y formulario comparten una columna de hasta 380 px. El título «Entrá a tu equipo» queda para lectores de pantalla.
- **Escritorio (desde 1024 px):** dos columnas, 1,25 y 1. A la izquierda, el programa en su línea de tiempo; a la derecha, el formulario con su título.
- **Colores (propietario, 28/12/2026, sobre el antes y después; reemplaza la franja ciruela):** la franja usa los tokens de noche en los dos temas, como las tarjetas de tinta: `--ink-surface`, negra en claro y un paso más clara que la página en oscuro. Cada cara va rellena con un tono de noche de equipo (`--team-N`) y letra de tinta; el tinte suave se pierde en 28 px. Las ocho llevan tonos distintos y mezclados, sin dos parecidos al lado (propietario, 30/12/2026; antes, el de su actividad, que dejaba cuatro iguales juntas). En escritorio, el punto de cada actividad lleva el tono de su primera cara. «Vos» va en blanco.
- **Formulario:** correo y contraseña juntos, sin paso intermedio. «Continuar con Google» es el único botón relleno; «Ingresar» va con borde (relleno solo si Google está apagado). Bajo Google: «Google solo nos da tu nombre, correo y foto.» «Olvidé mi contraseña» va en la fila de la etiqueta y el ojo de 44 px, dentro del campo. «Ingresá un correo válido.» sale al tocar «Ingresar».
- **Movimiento:** se dibuja la línea, llegan las ocho caras una por una, la cuenta sube con ellas y el puesto vacío llama dos veces. Las caras caen ya opacas, sin aclararse de a poco, para que sus iniciales tengan contraste en todo momento. Termina antes de 5 s y no se repite. El formulario se usa desde el primer instante y nada lo demora.
- **El puesto responde:** al escribir el correo muestra su primera letra. Mientras se ingresa lleva un tilde y la cuenta dice «Equipo completo» (300 ms después, para que un rechazo inmediato no lo muestre). Si el ingreso falla, vuelve a «8 de 9 confirmados».
- **Si no se puede ingresar, dice qué pasó (propietario, 28/12/2026):** contraseña mal, «No pudimos ingresar. Revisá el correo y la contraseña.»; límite de intentos, «Hubo demasiados intentos. Esperá unos minutos y reintentá.»; cualquier otra falla (servicio caído, limitado o sin red), «El servicio no responde por ahora. No es por tu contraseña: reintentá en un momento.»; correo sin confirmar, «Falta confirmar tu correo. Abrí el enlace que te mandamos. Si no lo encontrás, usá «Olvidé mi contraseña».» Ninguno revela si un correo tiene cuenta: lo de confirmar sale solo con la contraseña correcta, y una cuenta bloqueada responde igual que una contraseña mal.
- **Con «reducir movimiento»** aparece terminado, sin animación.
- **Medidas propias, solo acá:** frase de 36 px en el celular y hasta 64 en escritorio (`--text-login-hero`), caras de 28 y 36 px, puesto de 48. Botones de 44 px y nada bajo 14 px, como en el resto de la app. `medir-aire.mjs` marca sangría porque la franja va de borde a borde: es a propósito.


### Componentes y bibliotecas preparados

El [bootstrap de octubre](archivo/BOOTSTRAP-DESIGN.md) es un registro histórico. Los componentes compartidos que usa la app viven en `src/components/ui/`, con su estilo en los tokens y reglas comunes. El calendario vigente es el de Crono (`src/components/calendar/`). Una futura migración de calendario o PWA requiere su propia revisión de teclado, foco, contraste, ambos temas y privacidad.


### Pantallas de cuenta — 12/12/2026

Ingreso, registro, recuperar y clave nueva. Aprobado por el propietario el 12/12/2026.

- **Ingreso:** desde el 28/12/2026 tiene su propio diseño, «Ingreso: «Tu lugar»» (arriba).
- **Contraseña:** el ojo va dentro del campo (ingreso y clave nueva). El registro conserva la casilla «Mostrar contraseñas».
- **Errores:** el de un campo se dice una sola vez, debajo del campo, y se borra al editarlo. El recuadro del formulario queda para lo que no es de un campo.
- **Recuperar:** al enviar, «Revisá tu correo» reemplaza al formulario, con «Reenviar en 60 s», «Usar otro correo» y «Volver a Ingresar».
- **Respuestas neutras:** recuperar y registro contestan igual exista o no la cuenta.
- **Clave nueva:** avisa que se cierran las sesiones de otros dispositivos.
- **Aviso sobre el formulario:** mismo ancho que la tarjeta.


## Parte 6 · Inicio, Avisos y Mi servicio

### Inicio en itinerario — 28/12/2026

Aprobado por el propietario sobre bocetos ([wireframes/exploracion-ui](wireframes/exploracion-ui/)). Cambia el aspecto y dónde va cada fecha, no qué se muestra a cada rol.

- **La tarjeta de «Ahora» es oscura en los dos temas** y muestra el recuadro del día, el nombre, el puesto y los botones de respuesta.
- **Con dos cosas el mismo día, la tarjeta es el día:** la primera queda abierta con sus botones y la otra va en un renglón (hora, nombre, puesto y respuesta) que la abre. «Tus fechas» no la repite.
- **«Tus fechas» y «Próximas»:** un renglón por fecha con los días que faltan a la derecha.

Lo que ve cada persona al abrir la app: qué le toca, qué le piden y cómo responde.

### Bandeja y simplificar por rol — adoptado el 21/12/2026

Adoptado por el propietario el 21/12/2026 (copia «Simplificar por rol», probada en el Galaxy S23). Detalle y origen en `docs/DECISIONS.md` («Simplificar por rol: copia de prueba»). Donde una sección anterior de este documento habla de Avisos, la campana o Notas y pedidos como pantallas separadas, vale esta.

- **Bandeja, un solo lugar:** «Responder», «Leer» y «Enviado» reemplazan Responder, Avisos y Notas y pedidos. Su número cuenta lo que espera respuesta (reuniones, pedidos, decisiones); no hay campana. Muestra solo lo que la persona puede decidir. Abrir un aviso lo marca leído; la nota propia sin respuestas no cuenta como sin leer. En «Responder» solo la primera reunión va abierta; las siguientes son una fila cerrada («27 de diciembre · 2 por contestar»).
- **Inicio en tres bloques:** las consultas de disponibilidad van primero dentro de «Para hacer»; si la tarjeta de arriba ya pide responder una reunión, la fila de abajo cuenta solo el resto («2 cosas más esperan tu respuesta»). Con fechas propias, «Ver todas las reuniones» en lugar de «Próximas»; con dos puestos en la misma reunión, se nombra el que falta contestar.
- **Consulta de disponibilidad:** una tarjeta por equipo («Música te pregunta») con un renglón por día; cuenta 1 en la Bandeja, la barra, Inicio y Mi servicio. Quien pregunta no se pregunta a sí mismo.
- **Preguntar por varios días:** pastillas de días agrupadas por mes, con «Todo el mes» y «Agregar otro día»; el botón dice cuántos días pregunta («Preguntar 3 días»). Los días siguen a la reunión fija elegida en «¿Para qué reunión?»; sin elegir, son domingos. Las pastillas se acomodan en filas.
- **Disponibilidad del equipo:** «Preguntar por más días» primero; un renglón por fecha con ✓ / ? / ✕ que se abre con los nombres por respuesta; un solo «Recordarles» para todas las fechas. «Faltan responder N personas» cuenta solo a quien tiene cuenta, y aparte: «N sin cuenta: respondé por ellas desde Bandeja › Responder por otras personas.» El aviso dice a cuántas llegó: «Recordatorio enviado a N personas.»
- **«Ya no puedo»:** pregunta qué deja de lo confirmado en esa reunión (puesto y actividades), todo marcado al empezar; con un solo lugar dice cuál deja. El cartel dice qué deja y qué sigue confirmado.
- **Mensaje del Pastor:** quien figura como predicador cambia título y enlace de diapositivas desde la reunión («Tu mensaje»), sin pertenecer a Programa; al guardar, la actividad del programa toma el título nuevo. Las diapositivas pueden ir a Multimedia y Coordinación con una marca por actividad: solo el enlace, nunca el mensaje ni quién predica.
- **Notas:** la nota dice quién la lee desde tu lado («Solo la leen Carla Domínguez y vos»); en «Leer», una nota con respuestas muestra quién respondió último y a qué hora; al mencionar, si un nombre se repite va con su equipo («Juan Pérez · Música»). El hilo (nota, respuestas, caja de respuesta y botones) lleva 8 entre tarjetas.

### Inicio y Avisos: seis arreglos — 04/12/2026

Aprobados tras la revisión con las tres reglas; reemplazan lo anterior donde choque.

- **«Ahora»:** reunión en vivo › la asignación propia sin confirmar › pedidos e invitaciones › equipo › próxima reunión. Quien edita reuniones o cubre puestos la ve ahí cuando es de la próxima reunión. Si la asignación ocupa «Ahora», los pedidos e invitaciones van debajo, bajo «También te piden».
- **Bienvenida (30/12/2026, aprobada sobre boceto; reemplaza el pliegue «Tu cuenta está lista»):** «¿Te muestro lo principal?», bajo el título y antes de «Ahora», una vez por cuenta. Tres pasos: Bandeja, el tercer lugar de la barra («Reuniones» o «Equipo») y «Más»; en la computadora, el último señala «Mi servicio» o «Personas y equipos» en el menú lateral, y Pastor tiene dos. «Primeros pasos» sigue en «Después».
- **Pedidos propios:** en Inicio no piden respuesta a quien los mandó (siguen en Entre equipos).
- **Equipos pendientes:** con uno, abre ese equipo; con varios, abre el pliegue «Equipos», una fila por equipo y sin tarjeta dentro de tarjeta.
- **Tarjeta de énfasis:** enlaces y pastillas verde o gris toman el color de la tarjeta.
- **Avisos › Disponibilidad:** al contestar se queda ahí y lo dice.
- **Avisos › Confirmar:** arriba de los turnos van las mismas invitaciones que Inicio (Responsable, equipo, ensayo), cuentan en la pestaña y se contestan ahí mismo.
- **Aceptar o rechazar una invitación (04/12/2026):** igual que responder un turno: «Aceptar» arriba y «Rechazar» abajo, y los dos preguntan en el modal («¿Aceptás ser Responsable de Sonido?») con «Sí, confirmo», sin página aparte. El reemplazo en vivo y las consultas de disponibilidad siguen con un toque.
- **Motivo de un «No puedo»:** se muestra solo si hay uno escrito (los anteriores al 04/12/2026); nunca «Sin motivo».
- **«Agregar a mi calendario» (04/12/2026):** no descarga archivos. Abre una hoja: Google Calendar, Calendario de Apple o «Solo en Crono US»; las dos primeras suscriben el enlace privado y, si ya había uno, preguntan en la misma hoja antes de reemplazarlo. Nunca en la tarjeta que espera tu respuesta: es una fila bajo «Tus próximas fechas» y, en Notificaciones, un botón con ícono (no un menú de una sola opción).
- **Medidas de la tarjeta de la próxima reunión (01/01/2027, propietario, sobre antes y después):** 12 de aire en los cuatro lados y esquinas de 20, como las demás tarjetas. En el celular su botón ocupa todo el ancho; en computadora conserva el suyo.
- **«Equipos listos» con íconos (28/12/2026, propietario):** en la tarjeta de la próxima reunión cada equipo tiene su ícono: gris si falta, con su color cuando está listo. Debajo dice cuáles faltan («Falta: Multimedia, Música y 2 más»); con todos listos dice «Todos». Reemplaza la barra. Si la reunión no tiene equipos elegidos, cuentan solo los que tienen puestos, tareas o ya están listos.
- **Equipos en Inicio (04/12/2026):** se muestran solo en la tarjeta («Equipos listos N de M») y en el pliegue «Equipos · N de M listos»; «Para vos» no los repite. Cuenta como listo el equipo que su Responsable marcó «Equipo listo»; en «Equipo», el bloque de tareas se llama «Preparación» (14/12/2026). Cada fila del pliegue termina en «Pendiente», «Listo» o «No interviene». «Completar equipos pendientes» va directo si queda un equipo; con varios abre el pliegue.
- **Tu propio pedido:** si ese equipo tiene a alguien más, no te lo pide (queda en «Pedí yo», sin formulario de respuesta); si no hay nadie más, aparece en «Me piden» y en Inicio.
- **Pedidos en Avisos › Confirmar:** «Pedidos para responder», una fila por pedido que abre Pedidos; cuenta en la pestaña. El contador de Pedidos cuenta lo mismo que «Me piden».
- **Enlaces de Inicio y Avisos (04/12/2026):** las reuniones y tareas plegadas son filas enteras; «Ver los N pendientes» y «Panel de feedback» son botones de contorno; «‹ Inicio» es el chip de volver. Filas de lista de 44 px como mínimo; la caja de comentario usa el borde `--control`.
- **Errores de lectura:** se dicen en su lugar, la pantalla sigue en pie y no aparece «Estás al día» encima.
- **En vivo desde Inicio:** la barra aparece para todos; «Abrir en vivo» para quien edita y «Ver en vivo» para el resto.
- **Responder un turno (04/12/2026):** «Confirmar» arriba y «No puedo» abajo, los dos a todo el ancho, con 8 px entre sí; «Deshacer» / «Volver a pendiente» va debajo de ambos. Los dos abren un modal que pregunta «¿Confirmás que vas?» o «¿Confirmás que no podés?» (con el nombre si se responde por otra persona: «¿Confirmás que Ana va?»), con «Sí, confirmo» y debajo «Cancelar» (de contorno); se cierra sin responder con «Cancelar», tocando afuera, con Atrás o con Escape, y ya no lleva ✕ (cambia lo del 04/12; decidido 10/12/2026). Al confirmar se vuelve a la misma página. Un doble toque no responde. Sin motivo. «Aún no lo sé» volvió el 13/12/2026 (ver «El integrante responde como quiere»). Igual en Inicio, la reunión, Avisos, Confirmaciones, Personas y Notificaciones. Reemplaza el «Motivo (opcional)» y el «Aún no lo sé» del 17/11/2026 y la fila de tres botones de Respuestas.


### Inicio del Responsable: «Sin nadie» y «Sin responder» — 31/12/2026

En celular y computadora, en lugar de «Faltan…»: «Sin nadie» nombra los puestos obligatorios sin persona y «Sin responder», los que tienen a alguien que todavía no contestó.

### Inicio del Responsable: quién se bajó — 15/12/2026

Decidido por el propietario («con nombre y puesto»). En la tarjeta del equipo de Inicio, debajo de «Faltan …», una línea más: «Ana Ficticia se bajó de Bajo»; con varios, «Se bajaron: Ana F. (Bajo), Beto G. (Voz 2)» (hasta tres y «y N más»). Solo aparece si hay alguien que se bajó de un puesto que nadie cubrió, en una reunión publicada. Sin tokens ni componentes nuevos: es un `<p>` más dentro de la misma tarjeta. Medido el 15/12/2026 a 360 px con un Responsable de prueba, claro y oscuro: 12 bajo la cabecera y 20 entre grupos (en regla); dentro de la tarjeta, 8 entre cabecera y barra, 0 entre las dos líneas de texto y 8 hasta el botón; `auditar-diseno.mjs`: 0 fallas y 0 dudas.

### Inicio: contestar ahí mismo — 13/12/2026

Bocetos M a P de `docs/wireframes/ux-por-rol/` (etapa 3 de `docs/PLAN-UX-POR-ROL.md`). Reemplaza el «Responder» de la tarjeta de Inicio y el «Abrir reunión» de la confirmada.

- **Turno sin confirmar:** «Confirmar» (principal), «No puedo» y «Aún no lo sé» de contorno, con la misma pregunta y la misma acción que «Responder». Si las filas no se pueden leer, queda el enlace «Responder». Las actividades que se contestan una por una se abren con «Responder cada actividad (N)».
- **Confirmado:** pastilla, puestos, nota del encargado, «Ver programa» (principal), música o material y «Ya no puedo». La línea «Confirmaste · …» sigue apareciendo arriba.
- **Cambio de fecha:** «Cambió la fecha», «Antes» tachado, «Ahora», «Contestá de nuevo: una confirmación vale para un solo día.» y «Confirmar el 27». La fecha anterior sale solo del aviso `schedule_changed` (plan publicado); sin aviso no se muestra nada.
- **Consultas de disponibilidad:** «<Equipo> te pregunta», «¿Podés el dom 27/12?», «Si hay un puesto libre para vos, queda confirmado.», «Puedo» y «No puedo» (un toque). Hasta 3; el resto en «Responder».
- **Si falla al guardar:** se vuelve a Inicio con el aviso fijo y la respuesta anterior.
- Clases nuevas: `.emphasis-dates`, `.emphasis-note`, `.inicio-ask`. Sin tokens nuevos.

### Avisos que necesitan tu decisión — 09/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **Avisos que necesitan tu decisión (decidido 09/12/2026):** la tarjeta entera lleva el borde en `--accent`, sin barra lateral; se agrupan bajo «Necesitan tu decisión». Desde el 10/12/2026 rige la regla general «Borde de atención» (Estándar › Acento); la vigila `tests/attention-border.test.ts`.

### Inicio — etapa 5.1 (25/11/2026)

Inicio conserva una sola tarjeta en «Ahora». En vivo sigue primero. «Te piden una respuesta» reúne las invitaciones y los pedidos pendientes que la persona puede responder; cada pedido enlaza a su fila en «Me piden» (`/pedidos?ver=me-piden#pedido-<id>`). Para el Responsable, su asignación pendiente de esa reunión va antes de «Completar puestos», que vuelve cuando ya no ocupa «Ahora». El Pastor sin pedidos ve la próxima reunión visible. Se conservan los tokens `--emphasis-*` de Inicio. Orden derivado: el propietario debe confirmarlo.

**Lo más cercano primero (propietario, 31/12/2026):** si al equipo le falta alguien en una reunión anterior a la del borrador que le pide puestos, «Ahora» muestra esa reunión y no el borrador. En la misma fecha va el borrador. Esperar una respuesta no cuenta como falta: un puesto sin nadie va antes que uno que espera respuesta en una reunión más cercana.


### Mejoras visuales, etapa E3 (Inicio) — 07/12/2026

- **Tarjeta de énfasis (opción 1):** muestra tu próxima reunión con el rótulo «Tu próxima reunión · hoy / mañana / en N días» (días contados en Buenos Aires), el título en 20/800, «Dom 13/12 · 10:00» en números tabulares (`.emphasis-when`) y, bajo una línea, «Te toca» con el puesto (`.emphasis-turn`). Sin la ficha de fecha. Mientras falta responder, conserva «Confirmar» y «No puedo»; ya respondida, ofrece «Abrir reunión» (a `/cronograma/<id>/ver?volver=inicio`) y ocupa el lugar de «Estás al día». Sale siempre que «Ahora» no tenga otra tarjeta, aunque «Para hacer» tenga cosas (decisión del 07/12/2026); no sale si falló una lectura. En la reunión, «Te toca» sigue con su forma anterior. Desde el 13/12/2026, ya confirmada suma «Ya no puedo». **Desde el 14/12/2026 (propietario):** la tarjeta sigue mostrando primero la que espera respuesta, pero su rótulo pasa a «Te falta responder · hoy / mañana / en N días», porque puede no ser la más cercana; «Tu próxima reunión» queda para la ya respondida. «Tus próximas fechas» va por fecha, hasta tres sin contar la de la tarjeta, y siempre incluye la confirmada más cercana.
- **Sin hora de llegada ni de fin (decidido por el propietario el 07/12/2026):** la reunión no guarda hora de llegada, y el fin de las asignaciones propias usa 2 h por defecto cuando no hay programa; para no mostrar un dato inventado, la tarjeta dice solo la hora de inicio.
- **«Para hacer»:** junta lo que antes eran «Para vos» y «También te piden». Cada fila empieza con un punto de 10 px (`.todo-dot`) según la urgencia: rojo vencido o crítico, amarillo pendiente, verde listo y azul el resto; el tipo («Tarea», «Asignación») queda como detalle.
- **«Próximas»:** sale de «Después» y muestra las cinco primeras reuniones abiertas, con «Ver las N» a la derecha del título cuando hay más.
- **Auditoría:** `scripts/lib/auditar-diseno-reglas.mjs` acepta el peso 800 (`--weight-heavy`), aprobado para títulos y vacíos.

- **Problemas viejos 6 y 7 (08/12/2026):** mientras Inicio carga, el esqueleto deja 12 bajo el título y 20 entre grupos (antes 16 y 32), igual que la pantalla real (`.skeleton-inicio`). En «Primeros pasos» la flecha de cada paso va al borde derecho, alineada con la del pliegue.


### Mejoras visuales, etapa E6 (Avisos) — 07/12/2026

- **Agrupados por día (opción 5):** en «Para saber», los avisos que solo informan se cortan por día con el calendario de Buenos Aires: «Hoy», «Ayer» y después la fecha (`groupRowsByDay`, el mismo corte del historial). El título del día (14/600, gris) suma «· N nuevos» si hay sin leer. Cada día es una sola superficie con separadores finos.
- **La fila:** la hora va a la derecha en números tabulares (el día ya está en el título); solo el título de lo no leído va en negrita (800), con el punto y «Sin leer:» para el lector. Lo que pide una decisión sigue arriba, en tarjetas con sus botones.
- **Un solo «Confirmar» primario (08/12/2026):** los pedidos que esperan respuesta se ordenan por la fecha de la reunión; el de la más cercana va primero y es el único con «Confirmar» primario, y los demás van con borde. «Ver reunión», «Gestionar puestos» y el enlace propio del aviso son botones de texto en una sola fila (`.notice-links`), sin subrayado.
- **Respuestas por día (08/12/2026):** las tarjetas se cortan por el día de la reunión con el mismo título de día de Avisos («Hoy», «Ayer», la fecha; 16/600, gris), sin cambiar el orden por reunión. Reemplaza la nota anterior de que Respuestas no se agrupaba.
- **Un solo «Confirmar» primario en Respuestas (08/12/2026):** como en Avisos, solo la primera reunión pendiente (la más cercana) tiene «Confirmar» primario; en las demás va con borde. Si esa tarjeta se responde puesto por puesto, el primario es solo el del primer puesto.


### Mi servicio — etapa 5.2 (25/11/2026)

`/mi-servicio`: nombre y equipos (★ en la función principal), «Te falta» solo si hay una consulta de disponibilidad sin responder, tres números (veces este año, última fecha, próxima fecha) y las pestañas Mis fechas · Disponibilidad · Funciones. «Veces este año» cuenta las reuniones en las que la persona participó según lo registrado por su equipo (`my_participation_count`, participación real: corrección, confirmada vigente o capturada en el vivo, más la participación fuera de equipo), no las asignaciones confirmadas; las futuras no cuentan y un fallo de esa lectura dice «No se pudo cargar», nunca 0. La disponibilidad personal vive acá; las consultas siguen en Avisos. Reutiliza `account-cover`, `admin-tabs`, `coverage-stats`, `member-list` y las pastillas de estado: sin colores, tokens ni clases nuevas. Derivado: el propietario debe confirmarlo.


### Mi servicio › Disponibilidad: domingos por mes — 21/12/2026

Aprobado por el propietario sobre boceto a 360 px («construilo así»). Reemplaza, en la pantalla de la persona, las casillas, el calendario y los títulos de la sección siguiente.

- **Una sola lista, «¿Qué domingos podés?»:** domingos agrupados por mes. La respuesta vive en el día: un toque «puedo» (✓, relleno `--selection-bg`), dos «no puedo» (✕, `--status-neutral-bg`: no es un error) y tres lo limpia. La ayuda va en un renglón, arriba de los días. ✓ y ✕ siempre acompañan al color. Un día respondido «Puedo» en Inicio o Bandeja se ve como «puedo» (23/12/2026); un «no puedo» de la lista le gana. Salir con días sin enviar pregunta «¿Cerrar sin guardar?».
- **Un botón que dice qué manda:** «Avisar: 2 puedo · 1 no puedo». Sin nada elegido, «Tocá los domingos»; ya enviado, «✓ Avisado» en el mismo lugar. Las dos respuestas se guardan juntas o no se guarda ninguna.
- **«Puedo todos»** por mes («Limpiar» cuando ya están todos).
- **Al final, plegados:** «Otro día», que se suma a la lista, y «Vacaciones o viaje» (desde, hasta, nota y «Avisar estas fechas»: «Avisar que no puedo» queda solo para un turno ya asignado). Los días de un viaje llevan ✕ con borde punteado y se cambian quitando el viaje, en «Vacaciones y viajes», que aparece solo si hay alguno.
- **El resumen** (nombre, equipos y los tres números) queda solo en «Mis fechas», debajo de las pestañas. Sin «Ver consultas en la Bandeja»: alcanza con «Te falta». «Disponibilidad de mi equipo» es una fila al final, solo para quien puede consultar.
- A 360 × 691 los domingos y el botón entran en la primera pantalla.

### Disponibilidad: función pedida y «Días que puedo» — 24/11/2026
Consultar disponibilidad: fieldset «Para qué función» con un selector por persona (marcada la función principal, «(principal)»). La persona lee «Equipo · como <función>» en la consulta. Pantalla de disponibilidad de la persona: primero «Días que puedo servir» (domingos con casillas, «Otra fecha» y «Marcar los días que puedo»), después «Agregar días que no puedo». El responsable ve «Se ofrecieron», agrupado por fecha (desde el 14/12/2026, plegado cuando hay una consulta enviada). Sin colores ni clases nuevas.

### Tanda 1 de la auditoría UX — 14/12/2026
Aprobado por el propietario (textos y boceto del orden).

- **Disponibilidad del equipo, con al menos una consulta enviada:** primero el resultado por fecha; después los dos formularios («Consultar fechas» y «Consultar a esta formación») dentro de un pliegue cerrado «Consultar otra fecha», «Marcaron «no puedo»» y «Se ofrecieron · N» plegado. Sin consultas enviadas, la pantalla queda como antes, con los formularios abiertos.
- **Aviso antes de enviar**, encima del botón: una sola caja, una línea por fecha elegida con reunión en la que falta puesto libre de alguna función pedida (no creado u ocupado): «El 07/03 falta puesto libre de Voz y Guitarra. Quien pueda queda sin puesto.» (cambiado el 15/12/2026; antes, una caja por función).
- **Fila del resultado:** «Se consultó como X», «Con puesto» (también en «Se ofrecieron») y, sin puesto libre, «Falta el puesto. Lo crea Coordinación.». «Asignar» solo con un puesto libre de la función; si no, «Agregar puesto» (lleva a Personas de la reunión) solo para quien puede crear puestos.
- **Personas de la reunión:** quien no planifica ve su equipo aunque no tenga puestos, en una fila: «Música · Sin puestos en esta reunión. Los carga Coordinación.» Si además no hay ningún puesto entre los equipos que ve, no se muestran el resumen ni «Confirman · Pendientes · No pueden»: dirían que la reunión no tiene puestos (15/12/2026).
- **«Ya enviadas»** de la persona: «Disponible · todavía sin puesto».
- **«Te toca» en el editor:** muestra la hora publicada; si el borrador la cambia, debajo «Hora publicada. En el borrador pasa a las 10:30.». Inicio no cambia.
- **«Equipo listo» vacío:** «No hay reuniones por venir con este equipo.»
- **Setlist bloqueado**, según el motivo: «Bloqueado: el vivo ya empezó», «Bloqueado: la reunión terminó.» o «Bloqueado: la reunión se canceló.»; el error al guardar dice el mismo motivo.

### Recortes de pantalla de la revisión independiente — 15/12/2026

Aprobados por el propietario sobre boceto y por pregunta; sin migraciones.

- **«Te toca» dentro de la reunión (editor):** una tarjeta chica: «Te toca Guitarra · 10:00», la nota «Hora publicada. En el borrador pasa a las 10:30.» cuando el borrador la cambia, la respuesta (Confirmar / No puedo, o «Ya no puedo» si ya confirmó) y el estado. **Las respuestas van en una sola fila (propietario, plan UI/UX del 17/12/2026, boceto aprobado):** «Confirmar · No puedo · Aún no sé», una columna cada una, de 44 px o más, sin partir el texto a 360 px (relleno lateral de 4); la tarjeta pasa de unos 217–280 px a 104–154. Solo dentro de la reunión: Inicio sigue con la pila y «Aún no lo sé». El texto largo no entraba en el ancho de una columna (93–95 px), por eso en la reunión es «Aún no sé». Ya no repite la ficha de fecha ni el título, que están arriba, ni los botones «Ver la música» y «Ver el material», que son las pestañas Música y Material de abajo. Inicio no cambia.
- (Reemplazado el 22/12/2026: ver «Reunión › Personas: qué falta, quién no respondió y los equipos».) **Personas de la reunión, «Equipos completos (N)»:** los equipos con todos sus puestos requeridos confirmados **y** marcados «Listo» se pliegan en una fila debajo de los demás. Un equipo que sigue armando, o cuyo estado no se pudo leer, nunca entra al grupo. Si todos están completos se muestran como siempre.
- **Materiales por reunión:** la fecha de cada fila es corta («Lun 14/12»), con el año («Dom 03/01/2027») solo cuando no es el actual.

### Tres detalles de la revisión independiente — 15/12/2026

Aprobados por el propietario sobre boceto.

- **Nueva reunión, paso «Equipos», sin equipos activos:** «Todavía no hay equipos activos. Creá el primero en Equipo.» y, a continuación, el enlace «Crear un equipo» a Equipo (`/mi-area/equipo`), que se abre en otra pestaña para no perder lo escrito.
- **Pedido en Inicio («Te piden una respuesta»):** el detalle de cada fila es «Reunión · Para Equipo», por ejemplo «Domingo completo · Para Multimedia».
- **Inicio del Responsable de equipo, tarjeta de puestos:** habla de la primera reunión por venir (de las próximas cuatro) en la que su equipo tiene un puesto requerido sin confirmar; si no falta nada en ninguna, sigue con la próxima, como antes. «Estás al día» ya no tapa una vacante que está en la segunda reunión o más allá.
- **Agenda pública, «Después»:** el detalle es «10:00 · Título» cuando la reunión tiene título público (el mismo que ya muestra la próxima); sin título, solo la hora. Se leen los títulos de las primeras seis reuniones siguientes.

### Días que no puedo: choque y confirmación — 13/12/2026
Aprobado por el propietario sobre capturas a 360 px. Si un día bloqueado ya tiene un turno propio, entre el calendario y «Días marcados» aparece la tarjeta «Ya tenés algo esos días»: una fila por reunión (título, fecha · función) con «Avisar que no puedo» de contorno, que usa la misma confirmación que «No puedo»; ya avisado, la fila dice «Ya avisaste que no podés.». Recién guardado el día, la pantalla se desplaza hasta la tarjeta, por debajo del aviso flotante. Solo en la disponibilidad propia. «Quitar» un día bloqueado pregunta antes, con el botón sin `--danger`: se puede volver a marcar (25/12/2026).

### Equipo: consultar a una persona y quitar a quien no tiene cuenta — 13/12/2026
Aprobado por el propietario sobre capturas a 360 px, claro y oscuro. En «Personas del equipo», la fila abierta de alguien con cuenta empieza con «Consultar si puede el domingo» y un botón de contorno por cada uno de los tres próximos domingos («13 dic»): tocar la fecha consulta. «Otra fecha» queda plegada, en su propio formulario. Una línea fina separa el bloque de las casillas. Solo lo ve quien puede consultar a ese equipo, y nunca en su propia fila. Quien no tiene cuenta también abre su fila, con «Quitar del equipo» (solo quien maneja integrantes), que pregunta antes; con invitación pendiente, la pregunta avisa que si la acepta vuelve.



## Parte 7 · Cronograma, Calendario y la reunión

### Programa en cápsulas — 28/12/2026

Aprobado por el propietario sobre bocetos. El Programa y el editor muestran lo mismo que antes; cambia cómo se ve cada actividad.

- La hora a la izquierda, la cápsula del color del equipo y, al lado, el nombre, las personas, el equipo y la duración. La cápsula es más alta cuanto más dura la actividad. Va rellena si la persona o su equipo participan.
- Las partes de una actividad se despliegan debajo, como antes.
- Descansos y actividades sin equipo van en gris.

La lista de reuniones, el calendario y las pantallas de cada reunión: Programa, Personas, Cierre y Compartir.

### Cronograma y Calendario — 04/12/2026

Aprobado con boceto y Revisión de flujo; reemplaza lo anterior donde choque.

- **Cronograma:** sin «Cómo funciona» ni frase de estado bajo cada fila. Toda la fila abre la reunión; no se repite «Ver cronograma». «Abrir editor», «Contenido de X», En vivo y Cancelar van en el «⋯», que no se dibuja si queda vacío. El Calendario se abre desde las pestañas «Lista · Calendario · Cobertura» (30/12/2026). En «Próximas», «Estado» solo ofrece Borrador y Publicada. La paginación aparece solo si hay otra página. Con la lista vacía, «Crear» no se repite: se ofrece «Ver historial». **Salvo sin ninguna próxima, para quien puede crear (13/12/2026; ampliado el 14/12/2026):** quedan el título, el menú y una tarjeta arriba con ícono de calendario con «+», «Armá tu primera reunión», «Elegís cuándo es y qué equipos participan.» y «Crear reunión» a lo ancho. Si ya hubo reuniones, el título es «Armá la próxima reunión» y debajo, a 8, va «Ver historial» con contorno y a lo ancho. No se dibujan «Calendario / Lista», «Cobertura del mes», las píldoras ni «Próximas / Historial»: vuelven cuando hay una próxima. Con búsqueda, filtro o «Mis reuniones» sigue la lista. **Ajuste del 10/12/2026 (aprobado por el propietario):** el listado ya no suma sangría (chips, pestañas, buscador y filas arrancan a 16 px como el título); 12 bajo la cabecera, 16 alrededor de las pestañas y entre bloques; buscador y «Filtros» en una sola fila (mismo patrón que Recursos › Canciones); con la lista vacía y sin búsqueda ni filtro activos, no se dibujan ni el buscador ni «Filtros». `scripts/medir-aire.mjs` ahora también falla si un bloque arranca en otro borde izquierdo que el título.
- **Calendario:** el título es siempre «Calendario». Orden: pestañas, mes y el pliegue «Ver en el calendario del teléfono» con los enlaces. El día elegido no es una tarjeta aparte (separado por una línea) y dice «Sin reuniones» una sola vez. Un único «Cómo funciona» para los dos enlaces.
- **Calendario, «El mes y lo que sigue» (26/12/2026, aprobado por el propietario sobre boceto; reemplaza el punto neutro del 10/12 y la salida de «Próximas reuniones» del 04/12):**
  - **Marcas del mes en el celular:** «te toca» pinta el número (círculo de 28 px en ciruela); cada reunión ajena es un punto hueco de 8 px (hasta tres); «!» en el tono de aviso si faltan confirmaciones, solo de hoy en adelante y solo para quien ve la cobertura. Hoy lleva un aro. Los días pasados van atenuados. Una línea bajo el mes explica solo las marcas que ese mes usa. Los tipos y el color de cobertura no se muestran en el celular.
  - **Grilla del celular:** filas de 46 px separadas por una línea, sin cajas. El número y las marcas crecen con la letra hasta un tope (40 y 26 px).
  - **Debajo del mes:** sin día elegido, «Lo que sigue en enero» con cinco reuniones y «Ver las N»; un mes terminado dice «Reuniones de…». La ficha de la fecha va en ciruela si te toca. Al tocar un día se ven sus reuniones, por hora: tu puesto y tu respuesta, y cuántas confirmaciones faltan («Faltan 8 de 13 confirmaciones»), nunca un porcentaje. «Ver lo que sigue» vuelve.
  - Si no se pueden leer tus asignaciones, lo dice; no aparece como «no te toca».
  - **Lo que ya pasó (26/12/2026):** una reunión terminada queda en su día, atenuado, con «Finalizada» en lugar de la cobertura (sin «!», sin color y sin confirmaciones) y no entra en «Lo que sigue», aunque sea de hoy. Un día pasado en el que serviste lleva el número pintado y dice «Te tocó: <puesto>», sin la respuesta. Cobertura no cuenta las terminadas.
  - **Escritorio:** conserva los chips; suma el aro de hoy, el número pintado y «Lo que sigue» en el panel del costado.
- **Entrada de un día:** se muestra el título guardado de la reunión (el mismo que en Cronograma); una reunión de equipo agrega el nombre del equipo y no dice «Sin tipo». La cobertura (borde, porcentaje y leyenda) la ven Admin y Coordinación (toda la reunión) y cada Responsable de equipo (solo la de su equipo, y la pantalla lo dice: «de tu equipo»). Al resto los números no le llegan.
- **Enlace del teléfono:** el primero se genera sin preguntar; reemplazar o quitar uno pide confirmación.
- **«Mis reuniones»:** también para Admin cuenta solo las reuniones de equipo de sus equipos.

### Borrador para el Responsable de equipo (30/12/2026)

Aprobado por el propietario sobre antes y después.

- **En Reuniones:** los borradores generales van en su lugar por fecha, con «Borrador» y sin menú «···». Cuentan en «Próximas»; no aparecen en «Mías» ni en «Historial».
- **Al abrirlo:** la cabecera de siempre con «Borrador», las pestañas que le corresponden, el aviso «Borrador: puede cambiar hasta que Coordinación lo publique.» y debajo Todo / Mi equipo / Lo mío, con «Armado · Faltan N responsables». Sin «Editar», notas ni canciones; en el menú queda «Imprimir».

### Reuniones, Inicio y Cierre — tanda 7 del plan UI/UX (18/12/2026)

Aprobado por el propietario sobre el informe de diagnóstico; reemplaza lo anterior donde choque.

- **Reuniones (Lista):** una sola fila de elección, «Próximas N · Mías N · Historial» (chips de 44 px, la activa rellena); «Mías» solo acompaña a «Próximas» (el historial no la ofrece). Se fue la segunda fila Próximas/Historial y la píldora «Todas». **La cobertura no está en la Lista: vive en su propia pestaña, «Cobertura» (30/12/2026)** (decidido 18/12/2026; la cobertura de cada reunión sigue en su fila). La fila marca solo lo que sale de lo común: «Borrador», «Cancelada», «Finalizada», «Jornada interrumpida» y, solo para quien edita, «Con cambios sin publicar»; **«Publicada» ya no lleva pastilla** (ni «✓»). Con cobertura, la fecha y «N de M confirmaron» van en un mismo renglón; «sin respuesta» ya no se repite (es lo que falta del número) y solo «N no pueden» se agrega. Equipos: pastillas solo de los que faltan y el resto en «N equipos completos».
- **Inicio:** una reunión, un lugar. «Tus próximas fechas» es dueña de las reuniones donde la persona tiene puesto; «Para hacer» no repite esas asignaciones (queda con tareas, feedback y pedidos, y su número cuenta solo eso; sin nada más no se dibuja); «Próximas» muestra solo reuniones donde no tiene puesto y no dice «Publicado» (solo «Borrador»). Las fechas de «Para hacer» van cortas («vie 20 nov»). «Probar con una reunión de ejemplo» solo se ofrece si todavía no hay ninguna reunión. «Ahora» no cambia.
- **Cierre:** la pestaña aparece cuando la reunión **empezó en vivo o terminó**, ya no por la fecha. Una dirección directa antes de eso dice «Todavía no hay nada para cerrar» con «Ir a Personas». Cierre terminada no cambia. Lo que empeora: antes de empezar, quien planificaba ve la pestaña un toque más lejos (Personas).
- **Vuelta de la reunión:** «‹ Inicio», «‹ Calendario» (en su mes) o «‹ Cronograma» según de dónde se abrió (`?volver=`, lista cerrada en `src/lib/back-to.ts`).


### Ajustes de reuniones (`/cronograma/catalogos`) — 03/12/2026

Aprobado con boceto y Revisión de flujo. «Actualizar plantilla» pide confirmación antes de reemplazar; un tipo de actividad no se guarda con un campo escrito sin agregar. Chip «‹ Cronograma». Cada plantilla, tipo, reunión habitual y plantilla de bloque es una fila que abre una hoja con sus acciones; las altas son filas «+ …». Un solo «Cómo funciona» por pestaña. Series se gestiona solo en Recursos › Contenidos (con «Archivar»). Una reunión habitual se edita desde su hoja y solo se ofrece a quien la base deja. «Plantillas de bloque» y «N campos» solo si hay. Los días de la semana van en fila que envuelve (`.weekday-row`). «Guardar como plantilla» deja a la persona en el editor. Medido como Admin a 360 px: 2085 → 968 y 1488 → 890 px, sin desborde ni fallas de contraste en claro y oscuro.



### Crono: encabezado, contadores y filtros — etapa 4.2 (26/11/2026)

Encabezado con «+» redondo (`aria-label` «Nueva reunión») y el ícono «Ajustes de reuniones» (`/cronograma/catalogos`, antes «Tipos y plantillas»), ambos solo con `can_edit_meetings`; el «⋯» conserva Contenidos. Contadores tocables «N próximas · N te tocan» (`.crono-counters`; sin número si la lectura falla, nunca 0). Píldoras «Mis reuniones · Todas · Ensayos» (`.folder-pills`, `?scope=`; «Mis reuniones» solo en Próximas; por defecto «Todas»). La tarjeta lleva caras (`CronogramaFaces`, mismas clases `.faces`/`.face-dot` que el bloque Equipo), un chip «n/m» y la leyenda una vez sobre la lista; solo para quien puede editar reuniones, en reuniones abiertas y próximas. Sin colores ni tokens nuevos. Derivado: el propietario debe confirmarlo (píldora por defecto, «te tocan» solo con asignaciones del plan publicado, los contadores limpian búsqueda y estado).


**Reuniones › Lista: estado junto al título y cobertura resumida (11/12/2026, propietario; reemplaza las caras con punto y «Programa:» / «Equipo:» de arriba).** La tarjeta dice el título con la píldora de estado al lado (verde «✓ Publicada»; borrador con borde punteado y círculo; «Con cambios sin publicar» y la fecha corta «vie 11 dic» debajo). Debajo, la cobertura en tres piezas: una línea «**24 de 52** confirmaron» (con «5 sin respuesta · 4 no pueden» a la derecha) y una barra; los equipos que todavía faltan como chips «Música 11/25» (los que más faltan primero; 4 a la vista y «+N más»); y una línea «✓ N equipos completos» que, al tocarla, suma esos equipos a los chips. Tocar un chip abre una hoja con las personas del equipo (pendientes primero), solo lectura: cada persona con su cara y la respuesta en pastilla de color (verde, ámbar, rojo; sin punto aparte) y, solo en «No puede» y solo si el usuario puede asignar en ese equipo, un acceso «Reemplazar» que lleva a «Personas» de la reunión (reemplazar sigue siendo de cada equipo; este acceso no agrega permisos). La hoja no vuelve a preguntar. Nombres cortos de los chips (`src/lib/team-short-name.ts`): Multimedia «Multi», Música con su ícono, Transmisión «Stream», Sonido Stream «S. Stream», Programa entero (22/12/2026); cualquier otro, las primeras 7 letras. Sin leyenda de colores. La foto sale solo si la persona tildó «Que mis compañeros vean mi foto» (perfil, al subirla o al usar la de Google): con foto, la foto con un aro del color de la persona; sin foto, todo el círculo de su color con las iniciales. El menú de cada tarjeta es el ícono de tres puntos sin caja (`OverflowMenu bare`), con área táctil de 44 px; las filas de la lista llevan 12 de relleno vertical y «Calendario / Lista» queda a 12 bajo la cabecera (medido con `medir-aire`, claro y oscuro). Solo para quien edita reuniones, en reuniones abiertas y próximas. Sin colores ni tokens nuevos. **Ajuste 12/12/2026 (propietario, altura):** la tarjeta mostraba hasta 4 chips y el botón «N equipos completos» en su propia fila, y con 14 equipos medía 408 px (más de la mitad de una pantalla de 780). Ahora muestra 2 chips (los que más faltan) y «+N más», y «N equipos completos» va en la misma fila de chips; los chips siguen en 44 px. Medido a 360 px, «Domingo con cambios» bajó de 408 a 304 px. **Ajuste 23/12/2026 (propietario, un solo número):** la línea dice «24 de 52 puestos confirmados» y cuenta puestos requeridos, igual que Personas y Calendario; los opcionales no cuentan. La hoja del equipo sigue mostrando personas y agrega «1 puesto sin asignar» si falta. Una reunión sin puestos requeridos dice «Sin puestos» (30/12/2026). **Ajuste 02/01/2027 (propietario):** en la hoja del equipo, «2 puestos sin asignar» va en texto normal y, si el usuario puede asignar en ese equipo, debajo va «Completar equipo», que abre ese equipo en «Personas» de la reunión; no agrega permisos.

**Íconos de menú y de mover (11/12/2026; ajuste 13/12/2026, propietario; en toda la app).** Dos glifos con oficios distintos: **tres puntos horizontales** (`MenuIcon`, 18 px) para todo lo que despliega opciones de la pantalla o de un elemento; **tres líneas** (`NavMenuIcon`) solo para navegación, hoy «Más» de la barra de abajo. No se usan las tres líneas para opciones. «Mover» es un ícono de dos líneas (`MoveIcon`, 22 px). Los tres viven en `src/components/ui-icons.tsx`: cambiar el glifo o el tamaño ahí cambia toda la app. El «más opciones» con recuadro dibuja una caja de 38 px (13/12/2026); el área táctil sigue en 44 px.

- **Editor, fila de actividad (12/12/2026, propietario; orden de la fila cambiado con Tinta, 28/12/2026):** al lado de la cápsula, la hora y la duración juntas arriba («10:00 · 5 min»), debajo el nombre y después los responsables, canciones y paralelas, todo desde el mismo borde; la manija de mover va al final de la fila. El texto de ayuda «Arrastrá = para mover» dibuja el mismo ícono de dos líneas que la manija de cada fila. El grupo «Agregar actividad / Tiempo libre / Encabezado» deja 20 px (`--space-group`) antes de lo que sigue; «Datos de la reunión» ya no va ahí en el celular: desde el 29/12/2026 está debajo del título, cerrada. Una actividad con partes secuenciales («Dividir en partes» en el detalle; su duración es la suma de las partes) muestra «N partes ⌄» en la fila, igual que las canciones: al abrirla lista cada parte con su hora de inicio, su nombre, su responsable y su tiempo, y tocar una parte abre el detalle. Debajo de la lista de partes, «+ Agregar parte» (44 px) añade una parte de 1 min con el mismo valor por defecto que el detalle y la duración de la actividad pasa a ser la suma; la parte nueva no abre el detalle, se toca para editarla.

- **Editor › publicar sin conexión (25/12/2026):** «No se pudo publicar» · «No hay conexión con el servidor. No se publicó nada y tus cambios siguen acá.» · «Seguir editando» / «Reintentar».
- **Editor en celular, ajustes (25/12/2026, propietario, aprobado con boceto):** las cuatro pestañas entran enteras a 360 px. El final de la pantalla deja 8 px entre tarjetas también sin enlace a la agenda; el enlace dice «Ver agenda pública». El detalle está en [REVISION-TEXTOS-25-12](REVISION-TEXTOS-25-12.md).
- **En vivo › «¿Soltar el control?» (30/12/2026, propietario):** pregunta antes de soltar: «Nadie dirige el vivo hasta que alguien lo tome.», con «Volver» y «Soltar el control».
- **Cancelar una invitación pregunta antes (30/12/2026, propietario):** «¿Cancelar la invitación?», «Deja de servir. Para sumarla, hay que mandar otra.», con «Volver» y «Cancelar invitación». Vale en Invitaciones, la ficha y el equipo.
- **En vivo › «¿Interrumpir la reunión?» (25/12/2026, propietario, aprobado con boceto; decía «la jornada» hasta el 30/12/2026):** lista con viñetas en lugar de un párrafo, sin ✕, con «Pedir la interrupción» y «Volver».
- **Editor › agregar: campo rápido y hoja «Agregar» (12/12/2026, propietario; etapa 1 de armar el cronograma en dos pasadas):** se van los tres botones grandes («Agregar actividad», «Tiempo libre», «Encabezado») y el menú «Bloque predefinido…». Al final de la lista hay un campo «Escribí una actividad y Enter» (44 px) con un botón «+» y chips de tipos (4 como máximo y «Más ⌄»; 44 px, en dos filas a 360 px). Enter agrega la fila al final con 5 min, sin abrir el detalle ni avisar con un aviso por cada una, y el foco queda en el campo para la siguiente; un nombre que coincide exacto con un tipo toma ese tipo (y sus campos), cualquier otro es una actividad personalizada. «Más» y el «+» entre filas abren la misma hoja: arriba «Dentro de «X»» con **Parte** (una después de otra, suman el tiempo; si la actividad no tenía partes la divide en dos y abre «N partes ⌄») y **Paralela** (al mismo tiempo), solo si arriba hay una actividad (no encabezado ni tiempo libre); después «Tipo de actividad…» (el selector completo), «Tiempo libre», «Encabezado» y las predefinidas y plantillas. En escritorio el encabezado de «Actividades» lleva un solo botón «Agregar» que abre la hoja. Ensayo (modo simple) conserva su botón directo. Pendiente de las etapas 2 y 3: chips de duración en la fila, tiempo total por encabezado y aviso «Para completar».
- **Editor › duración desde la fila (12/12/2026, propietario; etapa 2):** el tiempo de la fila («5 min») es un botón de 44 px (su zona táctil crece hacia arriba y nunca tapa el nombre, 01/01/2027) que abre, debajo de la fila, chips de 44 px con 5, 10, 15, 25 y 30 min más «Otro…»; el vigente va marcado. Elegir uno cambia la duración de esa fila (y mueve las horas de las siguientes) y cierra; «Otro…» cambia los chips por un campo de minutos enfocado (Enter o «Listo»; acepta 12,5). Escape cierra sin cambiar. Una actividad con partes, un encabezado y el modo simple del ensayo siguen con el tiempo como texto (en las partes es la suma).
- **Editor › total por sección y «Para completar» (12/12/2026, propietario; etapa 3):** la fila de un encabezado dice el tiempo y las actividades de su sección («10 min · 2 actividades»; el tiempo libre suma tiempo pero no cuenta como actividad); sin actividades sigue diciendo «Sin tiempo». Arriba de la lista, una línea de 44 px «Faltan N responsables ›» («Falta 1 responsable ›»; antes «Para completar: N sin responsables», cambiado el 21/12/2026) en el color de aviso de «Sin responsable» (`--status-yellow`) cuenta las actividades sin responsable ni invitado (nunca encabezados ni tiempo libre; la Alabanza con responsable compartido cuenta como cubierta); cada toque lleva a la siguiente actividad y le da foco. Desaparece cuando no falta ninguna.
- **Editor › canciones dentro de una parte (12/12/2026, propietario; etapa 4):** una canción del bloque puede quedar asignada a una de sus partes. En el detalle, pestaña «Canciones», si la actividad tiene partes y canciones aparece «¿En qué parte se toca cada canción? (opcional)» con un selector por canción («Toda la actividad» o una parte). La fila muestra «♪ nombre» bajo el título de la parte en el desplegable «N partes ⌄». La canción sigue siendo de la actividad: Alabanza, biblioteca y vivo la ven igual. Una parte no tiene canciones propias en otra tabla.
- **Vista de lectura › partes (12/12/2026, propietario):** la fila de una actividad con partes las muestra debajo, sin plegar, separadas por una línea fina: hora, título, persona, «♪ canción» y duración (texto de 14). Sin notas ni indicaciones por área. Van dentro de la misma tarjeta (tocarla abre el detalle).
- **Vista de lectura › canciones de Alabanza (22/12/2026, propietario):** el detalle de la actividad lista los títulos que compartió Música, en orden y sin tono; la fila dice «♪ N canciones». Con canciones preparadas y sin compartir: «Música todavía no compartió las canciones.» en texto apagado. Un elemento del detalle que solo tiene título es texto, sin flecha ni toque; con enlace, texto o archivo, se abre. Aire del detalle: 20 entre grupos; el rótulo no suma nada sobre una lista (las filas ya traen 12) y deja 8 antes de una frase.
- **Invitación a ensayo (22/12/2026):** en Bandeja es la tarjeta de énfasis, con 12 de relleno y 8 entre sus elementos. En Inicio va dentro de la tarjeta de respuestas, sin tarjeta propia y con el rótulo solo para lectores de pantalla («1 invitación» ya lo dice). La fecha va corta: «mar 29/12». «Equipos invitados» (Personas de la reunión) es una tarjeta con título 20/700, 8 entre sus partes y el selector debajo de su etiqueta, a todo el ancho.

**Cara de una persona (11/12/2026, propietario).** Donde hay foto y nombre juntos, la foto va dentro de un aro del color de la persona (`avatarTone`, `.avatar-photo`); sin foto, el círculo entero lleva ese color con sus iniciales. Donde hay solo el círculo y ningún nombre se dejan las iniciales. La foto es privada: se muestra solo si la persona la autorizó (`profiles.photo_shared`, apagado por defecto) y entonces la ven todas las cuentas de su organización.

### Disposición tomada de Tecnoiglesia — 25/11/2026

Aprobada por el propietario (ver `docs/DECISIONS.md`, «Disposición tomada de Tecnoiglesia»). Sin colores ni tokens nuevos todavía; los tokens se definen después.
- *Crono:* encabezado con «Ajustes de reuniones» (ícono) y «+» redondo para quien coordina; dos contadores tocables («N próximas · N te tocan»); píldoras «Mis reuniones · Todas · Ensayos»; tarjeta de reunión con título, estado, fecha y avatares con punto de estado y «n/m».
- *Reunión › Preparar:* pestañas con ícono (Programa · Personas · Música · Material; sin íconos desde la etapa E4, 07/12/2026); «Te toca» arriba; bloque «Equipo» con avatares, chip «N por confirmar» y leyenda de estados.
- *No se toma:* foto de portada; barra de abajo flotante sin etiquetas.


### La reunión y Puestos — 04/12/2026

Aprobado punto por punto por el propietario.

**La reunión (`/cronograma/[id]`)**
- «‹ origen» (Inicio, Calendario, Cobertura, Notificaciones; si no, Cronograma) en Programa, Personas, editor y Cierre, y se mantiene al cambiar de pestaña. En vivo no lo lleva.
- Cambiar de pestaña reemplaza la entrada del historial: el gesto de volver de Android sale de la reunión de una vez.
- Cabecera: «13/12 · Publicada» (o «Borrador», «Cancelada», «Finalizada»), botón «Editar» y «⋮» con Compartir programa, PDF y WhatsApp. En las demás pantallas de la reunión «Compartir programa» también va dentro de «⋮»; en el editor, en el «⋮» de la barra de abajo, para no tener dos.
- Una reunión cancelada no tiene «En vivo» ni «Cierre».
- Las tareas van siempre en el pliegue «Tus tareas»: abierto si hay pendientes, cerrado con «todo hecho», sin pliegue si no hay.
- Sin título «Cronograma» sobre la lista ni aviso de «Filtro activo»: la pestaña y el filtro marcado ya lo dicen. Los tres filtros van en una línea a 360 px.

**Cobertura (`/cobertura`)** — rehecha el 21/12/2026 (aprobada por el propietario; reemplaza «Puestos» y la pestaña «Personas»)
- Una sola vista de cobertura, en las pestañas «Lista · Calendario · Cobertura» de las tres pantallas (30/12/2026); ya no hay «Cobertura del mes» bajo el Calendario. `/cobertura/personas` redirige a `/cobertura` (o, con `reunion=`, a Personas de esa reunión).
- El total y «Para atender» cuentan lo mismo: solo reuniones de hoy en adelante. Una pasada sin cerrar queda en «Ver el mes en tabla» (30/12/2026).
- Bajo el mes, una línea: «24 de 52 confirmados · 11 pendientes · 6 no pueden» («de tu equipo» para el Responsable de un equipo). «Pendientes» incluye «Aún no lo sé» y los puestos sin asignar.
- «Para atender» es el contenido principal: todas las reuniones con huecos, críticas primero y después por fecha, sin pliegue «Ver las N». Cada fila abre Personas de la reunión. Sin huecos: «Todo confirmado.».
- La matriz del mes va en un pliegue cerrado, «Ver el mes en tabla». Sus accesos a una reunión abren Personas de la reunión, no la vista de consulta.
- Estado de la reunión en la matriz: «Completo» con reborde verde, «Falta 1» / «Faltan N» en amarillo, «Sin puestos» en gris. Los opcionales no cuentan.
- Nombres iguales en cobertura y en la reunión: «Pendientes», «No pueden», «Sin asignar». En la reunión, «‹ Cobertura» vuelve a esta pantalla.
- En Personas de la reunión, quien planifica tiene el pliegue cerrado «Quién está libre»: la gente de la organización por estado para esa reunión: «Libre» primero (puede y su equipo tiene un hueco), después Pendiente, No puede, Confirmado y Sin asignar; los grupos vacíos no se muestran y, si nadie está libre, lo dice en una línea. «Sin asignar» (gente cuyos equipos no tienen huecos, casi siempre la mayoría) muestra solo el número y guarda los nombres en un pliegue cerrado «Ver las N personas». Filas compactas: 16 entre grupos, 8 dentro. Se asigna desde los puestos, no desde ahí.
- «Contenido por equipo» (vista y editor) muestra los equipos con bloques; el resto va en «Ver los otros N equipos».


### Reunión › Personas: qué falta, quién no respondió y los equipos (22/12/2026)

Aprobado por el propietario sobre el boceto («construilo como en el boceto»). **Reemplaza** todo lo anterior de este archivo sobre el anillo, las caras, los filtros por número, «Respuestas», «Responsables de actividades» y «Equipos completos» en esta pantalla.

- **Un solo total:** «5 de 12 puestos confirmados», «N crítico(s)» y la barra. Cuenta puestos requeridos; los opcionales se dicen aparte.
- **«Falta alguien» (con su número):** un renglón por puesto requerido vacío («Asignar») y por cada puesto o actividad cuya persona no puede («Reemplazar»). Lo crítico va primero.
- **Reemplazo en borrador (23/12/2026):** reemplazar a quien hace una actividad vale recién al publicar, y se dice: el aviso al guardar, el renglón de «Falta alguien» («Tomás no puede · Lucas reemplaza, falta publicar»), la hoja de las dos personas y «Por resolver» en Equipo.
- **«Falta que respondan» («N personas»):** cada persona una sola vez, con lo que ya confirmó y lo que le falta («Batería ✓ · falta 1 actividad»): un puesto confirmado nunca tapa una actividad pendiente. Se ven cuatro y «Ver las N».
- **«Equipos»:** un renglón por equipo: pastilla de su tono (16/600), qué falta y «n de m». Se abre en el lugar, con lo que falta primero; al final, «Quién lidera hoy», «Quién hace Talkback» (solo en A&A), «Pedir a…» y «Agregar puestos». Con un solo equipo a la vista, viene abierto.
- **«¿Vos también vas a servir?» (24/12/2026, propietario, sobre boceto):** dentro del equipo propio, arriba de los puestos, solo para su Responsable y mientras no tenga un lugar ahí. Sin contestar: tarjeta con «Es solo para esta reunión.» y «Sí» / «No» de contorno, a la mitad cada uno, 44 px. Contestada: una línea sin borde, «Vas a servir» o «No vas a servir, solo organizás», con «Cambiar» como botón de texto. Con «Sí» figura para asignar como «Carla (vos) · Dijo que puede»; con «No» no figura. No aparece si el equipo no tiene puestos o la reunión está cerrada (`.lead-service`).
- **«Más»:** «Ya respondieron», «Choques de horario», «Participantes y grupos», «Quién está libre» y «Cómo funciona», en filas cerradas que dicen su estado. Los reemplazos en vivo aparecen arriba solo si hay uno abierto o se llega desde En vivo.
- **Hoja de la persona:** al tocar un nombre, una hoja con cada puesto y actividad, su estado, «Confirmar» / «No puede», «Reemplazar», «Dejar una nota» y «Más opciones» (cambiar la respuesta, ajustar el puesto, «Quitar del puesto», historiales). «Quitar del puesto» (26/12/2026) es una fila con ›, encima de los historiales, y pregunta «¿Quitar a {persona} de {puesto}?» con «El puesto queda vacío.» y, si corresponde, «Le avisamos a {nombre} que ya no está.» o «{nombre} no tiene cuenta: avisale vos.». Una hoja abierta desde otra tiene «Volver».
- **Puesto de quien salió del equipo (23/12/2026):** queda libre como un «no puede», pero se dice «Ana dejó el equipo», nunca «Ana no puede». En la hoja de la persona, la pastilla y el historial dicen «Dejó el equipo»; la propia persona lee «Ya no estás en el equipo», sin botones para responder.
- **Al guardar no se pierde el lugar:** la hoja y los equipos abiertos siguen abiertos; si el puesto cambió de persona, su hoja se cierra. El error o el aviso se dicen dentro de la hoja, que tapa la pantalla.
- **Fila compartida (`.place-rows`):** nombre 16/600, detalle 14 gris, estado o botón a la derecha, 60 px, línea fina entre filas. Un nombre largo baja de renglón; nunca ensancha la pantalla.

### Preparar · Personas en una pantalla — etapa 3.1 (25/11/2026)

(Reemplazado el 22/12/2026: ver «Reunión › Personas: qué falta, quién no respondió y los equipos».) Reemplaza las descripciones de Personas como «puerta» o lista de enlaces (líneas anteriores de este archivo). Personas es una sola pantalla con secciones, en este orden: resumen («5 de 7 confirmados», «N críticos»), tres números filtrables por `?estado=` (Confirman · Pendientes · No pueden; «Aún no lo sé» cuenta en Pendientes; se cuentan todos los puestos, también los opcionales) y «N puestos sin asignar»; «Estado por equipo» con la cobertura existente (no es «Equipo listo», eso es de 6.1); «Puestos por equipo» con Asignar o Reemplazar en la misma fila, reemplazos en vivo, solapamientos y responsables de actividades; «Respuestas» (quien responde por otras personas, sin necesitar permiso de asignar); «Contenido por equipo»; y «Participantes». Cada sección aparece solo si su lectura responde; una que falla dice «No se pudo cargar…» y no se confunde con falta de acceso. Los formularios vuelven a Personas (`back=personas`). No enlaza a `puestos`, `participantes`, `equipos/[teamId]` ni `/confirmaciones`; esas rutas siguen existiendo hasta que no queden referencias. Sin clases ni tokens nuevos. Derivado: el propietario debe confirmarlo (filas como tarjetas de puesto, sin barra de cobertura repetida). **Filas plegadas (06/12/2026, aprobado por el propietario sobre la maqueta `docs/wireframes/acortar-pantallas`):** «Reemplazos», «Solapamientos», «Responsables de actividades» y «Participantes» son filas plegadas de 44 px (la misma de un equipo) que dicen su estado sin abrirse en una píldora que no se parte: verde «ninguno abierto» / «N con excepción» / «todos confirmados», ámbar «N abiertos» / «N por revisar» / «N sin confirmar», gris «ninguno todavía» (un pliegue cerrado nunca esconde un problema). «Respuestas» es una fila por persona (nombre, puesto y actividades, píldora de estado): la primera abierta, o la persona recién guardada, las demás se abren al tocar; se ven 5 y el resto queda tras «Ver las N» (N es el total). No hay acordeón exclusivo: un `name` compartido cerraba la fila recién guardada. Sin colores ni tokens nuevos. Puestos (`/cronograma/[id]/puestos`) conserva los bloques abiertos hasta su turno. Medido a 360 px como Admin: 14 737 → 3 945 px. **Confirmaciones (06/12/2026):** usa la misma fila por persona (componente compartido `PersonResponseRow`): la primera abierta, las demás al tocar, todas a la vista (no hay «Ver las N»: es la lista); 9 168 → 1 970 px. Huecos 16 bajo el título y 8 entre filas. **Línea de estado «Qué falta» (06/12/2026, maqueta `docs/wireframes/estado-reunion`):** en Preparar › Programa, bajo el título y sobre las pestañas, una tarjeta-botón (la `.people-summary` de Personas) dice «Faltan N requeridos» con los primeros puestos y «N crítico(s)», o «Todo cubierto» con «Lista» en verde; es la misma cuenta que «N de M confirmados» de Personas (los opcionales no cuentan; con un crítico pendiente no hay verde). Al tocarla abre la hoja «Qué falta» (`DetailSheet`): «Por resolver» con un enlace por puesto («Resolver» / «Asignar») a su fila de Personas, con el filtro que abre su equipo, y «Ya resuelto» con los equipos completos. Solo la dibuja quien puede leer los puestos (Admin y Responsable de programa en la base de prueba); una lectura que falla la esconde. En Personas no se repite: allí la tarjeta de resumen es la línea. Queda fuera de esta entrega, y no está en la hoja: «Recomendados» (responsable de participación) y «Sin pedidos de reemplazo abiertos».


### Preparar: íconos, «Te toca» y caras — etapas 3.3 y 3.2 (26/11/2026)

**Pestañas.** Programa y Personas llevan un ícono de `lucide-react` de 18 px (`aria-hidden`; el nombre sigue siendo el texto): Programa `LayoutList`, Personas `Users`. Música (`ListMusic`) y Material (`Library`) quedan decididos para 7.2. Son los íconos de `nav-icons.ts`. **Reemplazado el 07/12/2026 (etapa E4): la fila de pestañas de la reunión es solo texto, sin íconos.**

**«Te toca».** Arriba de los momentos, solo en Preparar, es el `AssignmentCard` de «Ahora» de Inicio: la asignación propia pendiente, con Confirmar / «No puedo» (y desde el 13/12/2026 también la confirmada, ver «El integrante responde como quiere»); vuelve a Respuestas. Si la lectura falla dice «No se pudo cargar tu asignación…».

(Reemplazado el 22/12/2026: ver «Reunión › Personas: qué falta, quién no respondió y los equipos».) **Caras.** En Personas, cada equipo muestra `Avatar sm` con iniciales y `.face-dot` con el tono de `answerChip` (verde confirmó, amarillo pendiente, rojo no puede), un chip «N por confirmar» (cuenta personas) y la leyenda con texto; el punto nunca va solo. Reglas nuevas al final de `globals.css` con los tokens existentes (`--dot-size`, `--status-*`, `--panel`). Derivado: el propietario debe confirmarlo (dónde va «Te toca», vuelta a Respuestas, solo iniciales, ícono de Material).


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
- **Los filtros dentro de una pantalla son chips** (`.filter-chips`: contorno, píldora de 44 px, la activa rellena), no botones ni una segunda fila de pestañas. Se aplicó a los dos filtros de Personas («Confirman · Pendientes · No pueden» y «Pendientes · Todos»), que se retiraron el 22/12/2026. **Los números suman (17/12/2026):** «Confirman · Pendientes · No pueden» y «sin asignar» cuentan los puestos requeridos, la misma base que el titular («1 de 13 confirmados» = 1 + 12 + 0), y cada número lista exactamente esos puestos; los opcionales se dicen aparte, solo si hay: «Y 1 puesto opcional, que no cuenta.» (en gris). «Responsables de actividades» y «Solapamientos» son dos filas de una sola tarjeta de lista (`.fold-list`: título 16/600, detalle en gris, flecha, 69 px) que se abren en el lugar; dejan de ser dos tarjetas con su pastilla.
- **Cabecera de la reunión en el celular: «Ficha» (25/12/2026, opción B, aprobada por el propietario sobre boceto):** una tarjeta con el recuadro de la fecha (día, número y mes), el nombre, «10:00–12:17 · Raíces N.º 1», el estado y las pestañas como base. La regla está en `DESIGN.md › Cabecera de la reunión`. Es la misma en Programa, Ver, Personas, Material, En vivo, Cierre y Dejar una observación. Por pantalla:
  - **Programa (editor):** «Publicar» y «···» siguen arriba. La duración total queda solo al final del programa. «Guardado» ya no se muestra siempre: la pastilla dice «Guardando…» o «No se guardó», y si falló, «Reintentar» toma el lugar de «Publicar». Con el en vivo corriendo dice «En curso».
  - **Material:** el título pasa a ser el nombre de la reunión (antes «Material de Multimedia»); «‹ Materiales» sigue.
  - **En vivo:** «‹ Volver» y «···» comparten fila; se va el renglón vacío de arriba.
  - Fuera de la ficha: el ensayo, «Resumen», la pantalla de un equipo dentro de la reunión y el Setlist, que tienen su propia cabecera.
- **Cabecera de la reunión** (opción 2, `MeetingHeading`), la misma en Ver, Personas, En vivo y Cierre; desde el 25/12/2026 vale para pantallas de 701 px o más:
  - El título va en 28/800 (12/12/2026; el 07/12/2026 se había fijado en 30 y el dibujo pedía 32). Mide lo mismo que el `h1` de una pantalla.
  - Debajo, «Lun 07/12 · 23:30» en números tabulares y el estado con un punto: verde «Publicada», gris «Borrador» o «Finalizada», rojo «Cancelada». Sin hora, solo el día.
  - Las acciones de la pantalla («Editar», «⋮») van en la fila del título, a la derecha. Ya no hay un «⋮» suelto en su propia línea.
  - La hora sale de `start_local_time`: la de la versión publicada y, si no hay, la de la reunión.
- **Menú de abajo dentro de una reunión** (resto de la opción 6): queda marcada la sección desde la que se abrió la reunión, la misma a la que vuelve «‹» (`?volver=`); sin origen, la de Cronograma. Si esa sección no está en la barra, se marca «Más». Fuera de una reunión, el menú no cambió.
- **Programa como línea de tiempo** (opción 3, aprobada el 07/12/2026):
  - Cada actividad mide lo que ocupa su texto (propietario, 23/12/2026). Antes crecía 3 px por minuto, entre 56 y 180 px: en el celular dejaba tarjetas con la mitad vacía, no decía nada que la duración escrita no dijera y sacaba actividades de la pantalla.
  - Arriba de la lista, la barra «Armado» con «Faltan N responsables» («Falta 1 responsable»; «Todas con responsable» cuando no falta ninguna; antes «N de M con responsable», cambiado el 21/12/2026 para que diga lo mismo que el editor). Cuenta las actividades con al menos un responsable; los encabezados y el tiempo libre no cuentan (propietario: «A»). Solo la ve quien puede editar la reunión, porque la base no le muestra a un integrante los responsables de otros y la cuenta le daría 0.
  - El filtro «Todo · Mi equipo · Lo mío» (antes «General · Mi equipo · Mi programa», renombrado el 19/12/2026) usa chips en una fila (`.filter-chips.agenda-chips`, botones con `aria-pressed`). No lleva números, como el boceto de la auditoría, porque con números no entra a 360 px. La elección sigue sin pasar a la dirección. Quien tiene un puesto de toda la reunión ve en «Lo mío» todas las actividades, con «Tu puesto es de toda la reunión.» (23/12/2026)
  - Una sola línea vertical: las actividades dentro de una sección ya no suman su propio borde. El color por tipo (música, prédica, foro, descanso) pasa al borde del nodo; el punto que pisaba la hora no se dibuja en la línea de tiempo.
  - Con cinco pestañas, la fila de la reunión usa texto de 14 px para que «Cierre» entre a 360 px; con seis, se desliza de costado.
  - **Símbolo de atención** (propietario, 07/12/2026: «Si hay algo que la persona debe ver pone un símbolo de atención», «Solo si entra y no rompe todo»). Lleva el triángulo amarillo de `StatusPill` lo que la página ya trae: una nota entre equipos sin leer («Sin leer» y «Abrir nota», que la marca como leída) y «Tus tareas» con pendientes. La confirmación de tu turno sigue en «Te toca». Los cambios desde la última visita quedan afuera porque necesitan migración.



### Mejoras visuales, etapa E5 (Personas y cobertura) — 07/12/2026

- **Tono de cada equipo:** sale del id del equipo (`teamTone` en `src/lib/team-tone.ts`), uno de los seis `--team-N`, siempre el mismo y sin migración (lo recomendado en la decisión abierta 1 del plan). Dos equipos pueden compartir tono; por eso el tono va siempre al lado del nombre. **Reemplazado el 08/12/2026 (propietario): los tonos se reparten por el orden de los equipos (`teamTones`, ver «Mejoras visuales, etapa E1»); `teamTone(id)` queda solo de respaldo.**
- (Reemplazado el 22/12/2026: ver «Reunión › Personas: qué falta, quién no respondió y los equipos».) **«Estado por equipo» (opción 7; el 08/12/2026 se unificó con «Puestos por equipo» en una sola lista «Equipos», ver «Pantallas de la reunión: revisión del 08/12/2026» › Personas):** cada fila lleva un anillo de 44 px en el tono del equipo con «confirmados/requeridos» en el centro (800, tabular; el lector oye «3 de 4 confirmados»), el nombre, la cobertura en palabras y con su color de siempre («Cobertura completa», «Cobertura baja», etc.: el color nunca va solo) y debajo qué falta («Falta Bajo», «Faltan A, B y 1 más», «Nadie confirmó») junto al estado del contenido. Abajo van las caras de quienes confirmaron (iniciales del avatar) y un hueco punteado por cada lugar requerido sin confirmar; entran cuatro lugares y el resto se cuenta con «+N». Las caras son decorativas: lo que falta ya está dicho en texto. Los puestos opcionales no cuentan, como en la regla de cobertura.
- (Reemplazado el 22/12/2026: ver «Reunión › Personas: qué falta, quién no respondió y los equipos».) **Sección de cada equipo:** en Personas de la reunión, el título del equipo lleva delante un punto del mismo tono que su anillo.


### Mejoras visuales, etapa E9 (Cierre) — 08/12/2026

- En escritorio (≥1024 px), los botones de la tarjeta destacada de Inicio tienen su propio ancho, como mínimo 12rem, y no ocupan toda la tarjeta. En el celular siguen apilados a todo el ancho.
- **Calendario, celdas del mes en escritorio (08/12/2026):** desde 1200 px con puntero fino cada reunión es un chip de una línea con solo el nombre y elipsis («● Ensayo de m…»; borde = cobertura, punto = tipo), máximo 2 por celda y la línea «+N más» si hay más. Los chips son texto, no enlaces: toda la celda es el único objetivo (≥ 44 px) que selecciona el día, y su nombre accesible lista la hora, el nombre y el estado de cada reunión. La hora y el resto del detalle viven en el panel del día. **En un día vacío (10/12/2026, propietario)** el «+» de crear ocupa solo la franja de abajo de la celda (todo el ancho, 34 px de alto, excepción a los 44 px solo en este escritorio con puntero fino): un clic en el centro o arriba selecciona el día. Las filas miden unos 78 px para que un mes de 5 semanas entre en 1280×800. En celular no cambia.
- **Un solo «Agregar actividad» en el editor de escritorio (08/12/2026, propietario):** el botón aparece una vez, arriba de «Actividades», junto a «Tiempo libre», «Encabezado» y «Bloque predefinido…». Se quitó el botón con borde que estaba debajo de la lista. El celular no cambia. **Reemplazado el 12/12/2026** por el flujo de abajo («Editor › agregar»).


### Pantallas de la reunión: revisión del 08/12/2026

- **Programa (/ver): quién, cuánto y hasta cuándo (12/12/2026, propietario, boceto `docs/wireframes/cronograma-publicado/`):** bajo el título va la hora de inicio y fin y la duración total («Dom 13/12 · 10:00–11:30 · 1 h 30 min»; solo en esta pantalla; en el celular, desde el 25/12/2026, la ficha dice la hora de fin y no la duración). La segunda línea de la fila dice duración, responsable («Ana Pérez»; con más de uno «Pablo Sosa y 1 más»), invitado, equipos y «N paralelas». Una actividad con canciones y sin partes suma «♪ N canciones» en otra línea. No muestra nada que la persona no vea ya en el detalle. La altura de la fila sigue creciendo con la duración.
- **Programa (/ver):** la fila de una actividad nombra al invitado sin su rol («40 min · Invitado: Ramiro Luque · Programa»); el rol sigue en el detalle de la actividad («Invitado · Predicación»). La altura de cada fila sigue creciendo con la duración (regla de la línea de tiempo). Las notas de una reunión las leen solo quienes confirmaron su lugar en ese equipo.
- (Reemplazado el 22/12/2026: ver «Reunión › Personas: qué falta, quién no respondió y los equipos».) **Personas:** una sola lista de equipos («Equipos»). La fila plegada de cada equipo es su tarjeta de cobertura (anillo, nombre, «Equipo listo», cobertura en palabras, lo que falta y las caras); al abrirla se ven sus puestos. Ya no hay «Estado por equipo» aparte de «Puestos por equipo». El nombre del equipo va en una **pastilla de su tono** (opción C: tinte `--team-N-bg`, texto `--team-N`, 20/700). «Reunión cerrada · solo lectura» va arriba, antes del resumen, y «Cómo funciona» al final de los puestos. «Crítico» y «Requerido» son etiquetas de 24 px sin borde. Los títulos plegados van en 700 y su pastilla de estado baja de renglón en vez de partir el título. El referente de un grupo nuevo se elige con el buscador estándar (`PillPicker`), no con una lista de todas las personas.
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
- **Texto junto al PDF (propietario, 30/12/2026):** «Compartir» manda el PDF con «{reunión} · {día}, {hora}», la misma línea que el enlace por WhatsApp.

### Armar la reunión, tanda 3 — 12/12/2026

Aprobado por el propietario sobre la maqueta [docs/wireframes/tanda-3-armar](wireframes/tanda-3-armar/README.md), que lleva la tabla de textos.

- **Personas, borrador nunca publicado:** bajo el resumen, `.undo-card` con «Se cargaron N personas que podían este día.» y «Deshacer».
- **Duplicar:** solo en «Más acciones»; hoja con «Fecha de la nueva» (una semana después), «Título» (sin «(copia)») y «Qué se copia» plegado. No hay panel al pie del editor.
- **Publicar con fecha nueva:** «¿Publicar la fecha nueva?», de qué día a qué día y que hay que confirmar de nuevo. El aviso dice «Cambió la fecha de …» y, si falta responder, «Confirmá de nuevo.».

### Armar la reunión, tanda 4 — 12/12/2026

Aprobado por el propietario sobre la maqueta [docs/wireframes/tanda-4-armar](wireframes/tanda-4-armar/README.md), que lleva la tabla de textos.

- **Nueva reunión:** una pregunta por pantalla («¿Desde dónde arrancás?», «¿Cuándo?», «¿Qué equipos participan?»), con «Paso n de total» arriba y «‹ Atrás» desde el segundo paso, que no borra lo elegido. El «Atrás» del teléfono hace lo mismo; en la primera pregunta sale de la pantalla y, si hay algo escrito, pregunta «¿Cerrar sin guardar?» (25/12/2026).
- **Recorrido «Crear una reunión» (30/12/2026, aprobado por el propietario sobre boceto):** en «¿Desde dónde arrancás?», una tarjeta «¿Te muestro cómo se crea?» con «Mostrame» y «Ahora no», una vez por aparato; después, «Mostrarme paso a paso» en «Cómo funciona» y «Crear una reunión» en Más › Ayuda (quien arma reuniones). Son 8 pasos: desde dónde arrancar, fecha y hora, equipos, título, crear, programa, quién falta y publicar (o «Enviar a revisión», si no publica); 6 al copiar o con el ejemplo, y 7 si todavía no hay equipos. Los tres últimos van en el editor y solo señalan: lo señalado no se puede tocar.
- **Partidas:** tarjetas «Copiar la anterior», «Reunión habitual» (abierta si hay), «Plantilla» y «En blanco»; las que no tienen nada para elegir no aparecen.
- **En blanco, con propuesta (24/12/2026, aprobado por el propietario sobre boceto):** la tarjeta dice «Sin actividades ni puestos». «¿Cuándo?» llega con fecha y hora y, bajo la pregunta, «Próxima fecha libre, según «…» (dom 10:00).»; desde un día del calendario, «Hora, según «…» (dom 10:00).». «¿Qué equipos participan?» llega con los equipos marcados y «Los de «…».». Cada texto se va al cambiar lo propuesto. «Desmarcar todos» (contorno) se ve mientras haya alguno marcado. En los tres pasos, 12 entre bloques y 8 entre textos.
- **Copiar:** dos pasos; fecha, hora, título y «Qué se copia», como «Duplicar»; botón «Crear borrador» (13/12/2026).
- **Ajustes de reuniones:** la habitual suma «Título de la reunión», «Tipo», «Plantilla» y «Equipos», opcionales.
- **Personas:** «Equipos de esta reunión» y «Otros equipos»; sin equipos elegidos, una sola lista «Equipos».
- **Si no se puede crear (13/12/2026, propietario, boceto J de [ux-por-rol](wireframes/ux-por-rol/README.md)):** se crea entera o no se crea. El formulario conserva lo elegido, muestra el aviso de error «No se creó la reunión» con «No se guardó nada. Lo que elegiste sigue acá.» (o el motivo, si la base lo explica) y el botón pasa a «Reintentar». Si se perdió la respuesta, no se afirma que no se guardó: «No pudimos confirmar la reunión», «No sabemos si la reunión se creó. Reintentar no la duplica.».

### Quien arma la reunión — 13/12/2026

Bocetos F a I y la barra de `docs/wireframes/ux-por-rol/` (etapa 5 de `docs/PLAN-UX-POR-ROL.md`).

- **Lo que falta:** filas enteras (`TapRow`), una por puesto requerido o crítico sin confirmar y una por tarea requerida sin hacer. «Cámara sin cubrir» (crítico, con pastilla «Crítico»), «Voz 2 sin asignar», «Bajo sin confirmar», y debajo el equipo y la persona. Cada fila abre el puesto o la tarea; «‹» vuelve a Inicio o a la reunión.
- **En Inicio:** «Falta para el <día>» con el número, hasta 5 filas y «Ver las N». Reemplaza esos asuntos en «Para hacer». Si no se puede leer, quedan como antes.
- **En la reunión:** tarjeta «Faltan N cosas · No impiden publicar» (con una, «Falta 1 cosa · No impide publicar») sobre las actividades, abierta hasta 5. En el celular, «No impiden publicar» va debajo del título, en letra chica, como el detalle de las filas; en computadora, al lado (31/12/2026, aprobado sobre boceto). Sin nada que falte, la línea «Todo cubierto» de siempre.
- **Nueva reunión:** en el último paso, «Se va a crear» (actividades y minutos; equipos y puestos; personas y quién no puede ese día) antes de «Crear borrador». Si no se puede calcular, se dice y se puede crear igual.
- **Si ya hay una ese día:** «Ya hay una ese día», con «Abrir esa reunión» (principal) y «Crear otra», en lugar de «Crear borrador».
- **Barra:** «Reuniones», palabra entera, para Coordinación y Admin.

### Armar la reunión, tanda 5: primer inicio y plantillas — 13/12/2026

Aprobado por el propietario sobre la maqueta [docs/wireframes/tanda-5-primer-inicio](wireframes/tanda-5-primer-inicio/README.md), que lleva la tabla de textos.

- **Inicio:** mientras no se haya publicado ninguna reunión, quien arma reuniones ve «Tu primera reunión» (borde de acento de 2 px, cuatro pasos con «Falta» o «✓ Listo», un botón lleno y «Terminar después»). Lo urgente sigue ganando. «Primeros pasos» no repite esos pasos ni tiene «Crear los equipos».
- **Cierre de «armar la reunión» (13/12/2026, propietario):** (1) al guardar «Roles» y no quedar ninguno por sumar, el botón es «Cargar personas» (si la persona puede cargarlas), no «Guardar 0 roles». (2) Sin plantillas propias, «¿Desde dónde arrancás?» ofrece «Ejemplo «Culto dominical»» con «6 actividades y sus puestos»; al guardar la plantilla vuelve a «Nueva reunión». (3) Un formulario bajo el título deja 12 px, no 16 (Cargar personas, Roles, Nueva plantilla, Nueva reunión). (4) En «¿Cuándo?», sin respuestas vinculadas: «Al crear se suman quienes ya dijeron «puedo» ese día.». (5) En la reunión: 12 entre el título y «Te toca», 16 antes de las pestañas.
- **Roles y personas:** «Cargar varios roles» (sugeridos marcados) y «Cargar varias» (una por línea, con revisión antes de guardar; no invita). **13/12/2026, aprobado por el propietario sobre los bocetos K y L de [ux-por-rol](wireframes/ux-por-rol/README.md):** arriba «Para revisar» con su cantidad, con «Nombre» y «Apellido» por separado (tres palabras o más: «Se carga así si no lo cambiás»; ya cargada: «Usar esta» o «Es otra»; repetida: «Es otra» o «Quitar»); debajo «Listas para cargar», plegado; botón «Cargar N personas». Al guardar salen solo las confirmadas; arriba «Se cargaron N personas» y «Quedan N por corregir.».
- **Plantillas:** se crean en Ajustes de reuniones, que muestra «Plantillas de reunión» solo a Admin y al Coordinador, igual que «Guardar como plantilla» en el editor (26/12/2026); «Culto dominical» llega escrito y no existe hasta «Guardar plantilla».

### Asignar una persona — 12/12/2026

Aprobado por el propietario sobre la maqueta [docs/wireframes/asignar-2-toques](wireframes/asignar-2-toques/README.md).

- **Tres toques:** puesto, persona y «Asignar a {nombre}». Nada se guarda ni se avisa antes de confirmar; reemplaza la casilla obligatoria.
- **Puesto vacante:** la tarjeta no repite «Sin asignar» y «Vacante»; queda el nombre del puesto y «+ Asignar». Ocupado, «Reemplazar».
- **Hoja:** título el puesto; debajo, equipo y día. Una fila de 44 px o más por persona, sin desplegable; más de 12 suma «Buscar». La fila elegida abre su botón debajo.
- **Grupos:** «Pueden», «Sin respuesta» y «No pueden». Cada fila dice lo que se sabe: lo que contestó, «Última vez» (seis meses, solo puestos confirmados del equipo), «N veces este mes» y el otro puesto que ya tiene en esa reunión. **Aprobado el 13/12/2026:** «este mes» son las reuniones del equipo confirmadas en los 30 días anteriores a la reunión; dentro de cada grupo va primero quien sirvió menos y después por nombre. Quien cargó una ausencia no muestra ni «Última vez» ni el conteo.
- **Por equipo (13/12/2026, propietario, sobre los bocetos B y D):** cada respuesta vale solo en su equipo y ese día. El grupo y el texto salen de una sola decisión, en este orden: ausencia cargada («No pueden», «Cargó una ausencia»), «no puedo» («No pueden», «Dijo que no puede»), «puedo» («Pueden», «Dijo que puede»), aún no sabe («Sin respuesta», «Dijo que aún no sabe»), día ofrecido («Pueden», «Ofreció este día») y nada («Sin respuesta», sin texto). Un «No puedo» a un puesto de ese equipo en la reunión vale igual que el «no puedo» del día, salvo que la persona tenga otro puesto en ella (23/12/2026).
- **Cómo queda (13/12/2026):** debajo de «Asignar a {nombre}», atenuado: «Queda confirmado: ya dijo que puede.» o «Le falta confirmar.». Si no se puede saber, no se muestra. No va en el reemplazo en vivo.
- **Si falla la lectura (13/12/2026):** «Disponibilidad sin comprobar», «No pudimos leer quién puede ese día.», «Reintentar» (contorno) y una sola lista «Equipo». Se asigna igual. Sin permiso para consultar al equipo no es una falla: queda la lista «Equipo», sin aviso.
- **Sin consulta para el día:** una sola lista «Equipo», la frase «Todavía no se preguntó quién puede el dom 13.» y «Preguntar quién puede».
- **Ausencia cargada:** pastilla «No disponible»; al elegirla pide el motivo y el botón dice «Asignar igual».
- **Reunión publicada:** la hoja avisa «La reunión está publicada: se le avisa al asignar.».
- **Nota:** no está en la hoja; se escribe en el puesto ya asignado.

### Reemplazar en tres toques — 13/12/2026

Aprobado por el propietario el 13/12/2026 sobre capturas a 360 px (PR #430).

- **Aviso de «no puedo»:** para quien arma, la fila y el botón «Reemplazar» abren Personas con la hoja de ese puesto ya abierta; no suma «Gestionar puestos».
- **Reemplazo en vivo:** usa la misma lista de «Asignar una persona», sin la persona original y sin desplegable. La fila elegida ofrece «Proponer a {nombre}» (lleno) y «Registrar sin cuenta» (contorno); «Ya no necesita reemplazo» también va de contorno.
- **Puestos libres al copiar:** arriba del editor, «Quedó 1 puesto libre.» o «Quedaron N puestos libres.», y una línea por puesto: «Puesto 1: Nombre no puede ese día», «todavía no sabe si puede ese día» o «está en otra reunión a esa hora».

### El integrante responde como quiere — 13/12/2026

Aprobado por el propietario el 13/12/2026 sobre capturas a 360 px, claro y oscuro (tanda 4 de gestión de personas).

- **«Aún no lo sé»:** tercer botón, de contorno, debajo de «No puedo», solo en el turno propio que todavía no tiene respuesta (Avisos › Confirmar y «Te toca» de la reunión). Pregunta «¿Confirmás que todavía no sabés?». Quien responde por otra persona no lo ve. Devuelve lo sacado el 04/12/2026.
- **«Ya no puedo»:** de contorno, sobre lo ya confirmado: en la tarjeta de énfasis de Inicio (debajo de «Abrir reunión») y en «Te toca» de la reunión, con la pastilla «Confirmado». Desde Inicio deja la línea «Avisaste que no podés · <reunión>».
- **Reemplazo (13/12/2026, pedido del propietario):** el integrante no propone reemplazo; solo responde. El encargado elige quién cubre. La propuesta del integrante se retiró: el interruptor el 20/12/2026 y sus acciones el 01/01/2027.
- **«Cancelar pedido»:** de contorno, a todo el ancho, bajo «Pediste un cambio…».
- **Cambio aprobado:** fila «Coordinación aprobó tu pedido de cambio»; el detalle empieza por «Va <nombre>».

### Quien no puede editar una reunión — 16/12/2026

Aprobado por el propietario (fusionado en `main` el 17/12/2026, #500). Sin cambios de tokens ni de CSS.

- Quien no puede editar una reunión (Integrante, Responsable de equipo, «consulta») y abre `/cronograma/[id]` ve **en el lugar** la vista de consulta, la misma de `/cronograma/[id]/ver`, sin redirigir.
- Si la reunión no le es visible, ve «No encontramos esta reunión» como panel del servidor (`MeetingMissing`, con `noindex`). `/cronograma/[id]/personas` hace lo mismo con una reunión no visible.
- Un `notFound()` o `redirect()` lanzado bajo el esqueleto de `loading.tsx` tarda ~1,4–2,4 s (CPU ×4) porque el navegador debe hidratar para pintarlo: para ese caso se devuelve un elemento. Quien edita no cambia; el estado HTTP sigue en 200 (H7, `DECISIONS.md`).

### Publicar, responsable y guardado — 18/12/2026

Aprobado por el propietario el 18/12/2026 sobre boceto (`docs/wireframes/publicar-y-guardar/`; el porqué, en `docs/auditoria-pantallas/20-opinion-personas-carga-18-12.md`). Sin tokens nuevos ni migraciones.

- **El cartel de publicar avisa lo que falta.** «Para revisar» suma «N actividades sin responsable» (la misma cuenta de «Faltan N responsables» del editor) y «<equipos> sin puestos» (equipos de la reunión sin ningún puesto), después de solapamientos y puestos críticos. Si la reunión nunca se publicó y no cambia de fecha, el título es «¿Publicar la reunión?»; con fecha nueva, «¿Publicar la fecha nueva?»; si no, «¿Publicar los cambios?». Con algo para revisar el botón dice «Publicar igual», sin nada «Publicar»; nunca bloquea. Sin personas asignadas: «Nadie recibe aviso: todavía no hay personas asignadas.»; quienes no tienen cuenta conservan su variante.
- **«Sin responsable · Elegir ›» es un botón** de 44 px o más (`.block-people-pick`) en la fila de cada actividad: abre la ficha directo en la pestaña «Personas». Tocar el resto de la fila sigue abriendo «Datos». «Faltan N responsables» abre la primera actividad sin responsable, también en «Personas».
- **El guardado se ve automático.** Mientras espera el autoguardado (4 s) el título sigue diciendo el estado de la reunión («Borrador · sin publicar», etc.), no «Cambios sin guardar». En la barra, donde estaba «Guardar ahora» hay un texto de estado (`.editor-save-status`): «Guardando…» con cambios pendientes o guardando, «Guardado» al terminar. Si un guardado falla: «No se guardó» en rojo (`--danger`) y el botón «Reintentar». El botón manual «Guardar ahora» / «Guardado ✓» se conserva donde no hay autoguardado (modo demo) y con «Guardado sin confirmar». **Reemplaza la decisión del 24/11/2026** (ver `docs/DESIGN-HISTORIAL.md`): «Guardar ahora» ya no aparece mientras haya algo para guardar. No cambian el aviso al salir con cambios, la copia local ni que «Publicar» guarde primero lo pendiente. Si otra persona guardó antes (23/12/2026), «Reintentar» no aparece porque volvería a fallar: junto al título queda «No se guardó» y el aviso trae «Recargar» y, si hay cambios, «Lo que cambiaste acá se pierde al recargar.»

## Parte 8 · En vivo

### En vivo: respuesta a la oferta del control — 29/12/2026

Quien ofrece el control ve cómo terminó la oferta en un cartel sobre la actividad en curso: «Laura no puede tomar el control ahora. Seguís vos.», o que nadie contestó. Trae «Ofrecer de nuevo» y «Entendido», que lo saca y no vuelve al recargar.

### En vivo en franjas — 28/12/2026

Aprobado por el propietario sobre bocetos. Reemplaza la tarjeta violeta de «Ahora» y el pliegue único de «Después» (17/12/2026). Los permisos no cambian.

- **«Ahora»** es una franja de ancho completo del color del equipo, con el reloj en Nunito redondeada.
- **«Sigue»** queda siempre abierta, con quién va y las indicaciones. **«Después»** es una franja por actividad, cerrada, que se abre al tocar.
- **Solo «Ahora» lleva el fondo del color del equipo.** «Sigue» y «Después» van siempre en oscuro (`--panel`), con una raya de 8 px del color del equipo en el borde izquierdo y la línea «Sigue · hora» en ese color. Así nunca se confunden, sean o no del mismo equipo, y la sala no se encandila: una franja nace oscura y solo se pinta si se la nombra en `22-live-bands.css`. El botón principal de la barra también es oscuro (`--wash` con borde). Ese botón oscuro es solo de En vivo y Escenario (`.live-actionbar-dark`): «Nueva reunión» y «Setlist» usan la misma barra con el botón principal de la app (29/12/2026). Vale para En vivo y Escenario; la práctica usa las mismas franjas, pero con el tema de la app: con tema claro, su «Sigue» es claro (29/12/2026, propietario, sobre tres bocetos).
- **Últimos dos minutos:** «Prepararse»; el reloj se achica y crece lo que sigue. Pasada la hora, lo dice con texto y no solo con color: el reloj y el aviso de demora van en rojo claro (`--status-red`) sobre negro (`--bg`).
- **El mensaje a la sala** es una franja oscura más, con la raya y la palabra «Mensaje» en amarillo (`--status-yellow`), que ningún equipo usa. En el celular su letra mide 34 px (el propietario la bajó dos puntos el 29/12/2026). Con el celular acostado ocupa un renglón entero, arriba de «Ahora» y «Sigue»; si pasa de 40 letras va en letra más chica para que «Sigue» entre. El botón de avanzar no se va de la pantalla ni con el mensaje más largo. Nada en las franjas va relleno de blanco, salvo sus botones chicos (29/12/2026, propietario, sobre el boceto).
- La Vista escenario usa las mismas franjas y letras, en grande. El reloj y el nombre se achican según el ancho y el alto de la pantalla, para que «Sigue» se vea siempre completo. Con el celular acostado, «Ahora» y «Sigue» van uno al lado del otro (28/12/2026, propietario).
- **La Vista escenario se maneja desde ahí mismo:** abajo lleva la misma barra que la consola, con «Más acciones» (⋮) y el botón de la siguiente actividad, siempre a la vista para quien tiene el control. Reemplaza el pliegue «Controles», que arrancaba cerrado (28 y 29/12/2026, propietario). El menú es el de la consola sin «Vista escenario»; un toque sin querer se deshace con «Volver a «…»». Lo que abre el menú se ve encima de Escenario, y Atrás lo cierra sin salir de Escenario.
- **Mientras el servidor responde, el botón dice «Procesando…»** con la rueda, en la consola y en Escenario. Si no se pudo, el motivo se lee encima de la barra (29/12/2026).
- **El botón de cuenta, arriba a la derecha, es redondo**, como las iniciales o la foto que lleva adentro (29/12/2026, propietario).

La consola, el seguimiento y la vista escenario. Siempre en tema oscuro.

### En vivo: «Después» plegado y «Vista escenario» en «Más» — 17/12/2026

Aprobado por el propietario el 17/12/2026 (plan UI/UX, tanda 4). «Siguiente: …» sigue fijo sobre la barra de abajo (`.live-actionbar`, sticky), al alcance del pulgar. «Después» es un pliegue cerrado por defecto con la fila «Después · N actividad(es)» (`details.live-after-list`). «Vista escenario» es una entrada del menú «Más acciones» para quien opera; quien solo mira (sin menú) conserva el botón del encabezado. Al cerrar la vista escenario el foco vuelve a «Más acciones». Barra de progreso, punto verde «En línea» y reloj grande no cambian. Medido a 360 px: pantalla de 1 428 a 1 021 px (Coordinación).

### En vivo siempre oscuro — 08/12/2026

Decisión del propietario: «En vivo va siempre oscuro».

- Las dos pantallas de En vivo usan el tema oscuro aunque la app esté en claro. Son la de seguimiento (`/cronograma/<id>/en-vivo`) y la consola (`/en-vivo/<id>`).
- El tema oscuro cubre la página entera: también la barra superior, el menú lateral y la barra de abajo.
- Al salir de En vivo, la app vuelve al tema que eligió cada persona. El tema guardado no cambia.
- Cómo funciona: la página lleva la marca `<ForceDarkTheme />`, y `tokens.css` le aplica los tokens de `.dark` con `:root:has([data-force-dark])`. No hay script ni parpadeo.
- Medido con el tema claro activo, a 360 y a 1280 px, con admin e imus: el contraste da 0 fallas.
- **La barra del navegador también va oscura (14/12/2026).** Sigue el color de la pantalla que se ve, no el tema guardado, y se repinta en cada navegación.
- **El aviso de control va arriba del programa (14/12/2026):** «Tomar el control», la oferta y «Ya no tenés el control» quedan entre la cabecera y «Ahora», porque la oferta vence en 2 minutos. Si te ofrecen el control, se ve solo la oferta. 16 px arriba y abajo; 8 px entre texto y botones.
- **Excepción a la regla de títulos:** en el celular, el título de la consola («En vivo · Domingo completo») mide 16 px y va en una línea que se corta con «…». La regla general pide 28 px. Lo decidió el propietario el 08/12/2026 (opción B): en el escenario, lo que importa es el reloj, y cada píxel arriba de él cuenta. `scripts/auditar-diseno.mjs` lo sigue marcando como `texto-titulo`; en esta pantalla no es una falla.
- **«Planificado vs. real»** (panel lateral de la consola) es un título de sección: 18 px y peso 800, como los demás desde el estándar del 22/12/2026 (hasta el 27/12/2026 medía 20). Antes el `<strong>` dentro del resumen de peso 600 llegaba a 900, que está fuera de la escala. Decisión del propietario del 08/12/2026, opción A.
- **Auditoría, regla 6 (acento):** `scripts/auditar-diseno.mjs` cuenta el amarillo y el rojo como una sola familia, la de urgencia, como pide la sección Urgencia. Ya no marca `acento-familias` en el resumen de Personas. Decisión del propietario del 08/12/2026, opción A.


### Inicio del vivo en otro día — 03/12/2026

Pedido y aprobado por el propietario. Al tocar «Iniciar reunión», si la reunión no es de hoy (zona horaria de la iglesia), la barra de acciones muestra arriba de los botones un aviso a todo el ancho: «Esta reunión es del domingo 13 de diciembre, no de hoy. Una vez iniciada no se puede volver atrás.» Usa los tokens de aviso existentes (`.live-start-warning`); «Confirmar inicio» no cambia de nombre.


### Mejoras visuales, etapa E7 (Vivo) — 07/12/2026

- **«Ahora» en violeta (opción 8):** la actividad en curso usa los tokens `--live-now-*` en lugar del color de la tarjeta de énfasis (dentro de la tarjeta se redefinen las variables `--emphasis-*`, así todo lo que ya pintaba la tarjeta cambia junto). El tiempo que queda va a 64 px en un celular de 360 (`clamp(3rem, 17.8vw, 5rem)`), 800 y tabular; la línea de abajo y la barra no cambian de contenido.
- **Sobretiempo:** la tarjeta conserva el fondo `--live-over-bg` y la letra pasa a `--text`, para que se lea sobre ese fondo claro.
- **Vivo siempre oscuro:** decidido por el propietario el 08/12/2026 («En vivo va siempre oscuro»); ver la sección de abajo.


### Vivo: indicaciones y «Te toca» durante la actividad — 19/12/2026

Aprobado por el propietario («Arreglá los tres») tras el recorrido por equipo ([informe](auditoria-flujos/recorrido-equipos-19-12.md)).

- **Indicaciones:** en «Ahora» y en el próximo turno propio, la vista seguimiento y «Pantalla completa» muestran «General: …», la del equipo (nombre del equipo como rótulo) y las de las partes sin terminar, en el bloque `.live-notes`. Nunca la de otro equipo.
- **«Te toca»:** sigue visible mientras la actividad propia está en curso; dice «Ahora · Te toca» con la función («Operador FOH»).
- Sin colores nuevos ni tarjetas nuevas: el bloque vive dentro de las tarjetas «Ahora» y «Te toca».

### «Te toca»: hora del turno, nota y avisos por actividad — 19/12/2026

Aprobado por el propietario sobre el recorrido por equipo (hallazgos 6, 7 y 8).

- **Hora:** la tarjeta «Te toca» (Inicio y reunión) dice la hora en que empieza la actividad propia, no la del inicio de la reunión. Con varias actividades, la más temprana. Sin actividad (puesto de reunión), la de la reunión.
- **Nota del responsable:** la tarjeta de la reunión y el vivo (seguimiento, «Te toca» y «Ahora») muestran «Tu nota: …» con lo que el responsable dejó en la asignación; sigue también en Responder. Solo la propia, nunca la de otra persona.
- **Avisos:** «Te asignaron como Operador FOH» lleva «Actividad: …» en el detalle, así que los avisos de una misma persona ya no son iguales.

### Vivo, revisión 09/12/2026 y 10/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **Vivo, revisión 09/12/2026 (decidido):** control: título en una línea y debajo «19:16 · termina 21:01 · En línea»; «Vista escenario» con texto; el reloj dice «quedan 7:59 de 8 min»; en «Sigue» la voz de cada canción solo si hay alguien asignado (nunca «Sin voz»); «Después» alineado con el margen interno de las tarjetas; «Soltar el control» pasa al ⋮ de la barra de abajo. Vista escenario: el desfase dice «+27 min» / «−5 min» para entrar a 360 px. Aire 16 entre secciones en el control y en la pantalla de quien sigue el vivo. Si en la barra de abajo no entra «Siguiente: {actividad}», el botón muestra «» {actividad}» (el nombre accesible sigue diciendo «Siguiente: …»). Cuando la actividad se pasa de tiempo, «AHORA» usa `--live-over-tag-fg` sobre el rojo (blanco en claro, fondo en oscuro) para llegar a 4.5:1; lo que sigue y arranca ya dice «ya», nunca «en 0 min»; «Prepararse» es un recuadro de esquinas chicas (`--radius-sm`), no una pastilla. En la vista escenario, ir atrasado un minuto o más pinta la pastilla de ritmo en rojo (estado «late»), nunca en verde. Construido 09/12/2026. En la vista escenario «Ahora» va en su propio recuadro (fondo `--panel`, borde `--card-edge`, esquinas `--radius`, 16 por dentro; si se pasa de tiempo, borde `--live-over-line`) y «Sigue» queda afuera, más quieto (10/12/2026). **10/12/2026:** en la vista escenario, si la pastilla del ritmo («Pasado 4 h 31 min») no entra junto a «AHORA», baja a su propia línea y se lee entera; nunca se corta. En el ⋮ de la barra, «Cerrar reunión» va sola bajo su propio separador y en `--danger`, y el grupo de «Finalizar actividad sin avanzar», «Sincronizar ahora» y «Soltar el control» lleva el rótulo «Control». Construido 10/12/2026. **26/12/2026:** ese grupo empieza con «Volver a «{actividad}»» (ícono ↶), solo si hay una actividad anterior.

### En vivo: nueve arreglos — 27/12/2026

Aprobado por el propietario sobre un boceto de antes y después («Sí, aplicá los nueve arreglos de pantalla»).

- **Al iniciar no hay falsa alarma:** «El vivo está sin controlador» solo sale si lo dice una lectura hecha después de iniciar.
- **Vista escenario:** el estado de la actividad nunca se corta. Si es largo («Programada para otro día»), ocupa dos renglones en un recuadro (`--radius`); los cortos siguen en pastilla.
- **Errores de los botones:** dicen qué no se pudo y qué hacer: «No se pudo iniciar. Reintentá.», «No se pudo avanzar. …», «No se pudo volver atrás. …», «No se pudo finalizar la actividad. …», «No se pudo cerrar la reunión. …».
- **«Mensaje en escenario»** va arriba de «Ahora», para quien opera y para quien mira. Con la reunión cerrada va debajo del resumen.
- **Confirmar inicio:** quedan el aviso de otro día, «Cancelar» y «Confirmar inicio». El «···» vuelve al cancelar. Lo que falta responder se lee solo en el aviso bajo la cabecera; reemplaza la repetición decidida el 03/12/2026 (H3, opción B) y construida el 14/12/2026 (F15A).
- **«Enviar mensaje»:** sin tarjeta dentro de la ventana, con la ayuda a 8 px del campo y 12 del botón. Las opciones se ven oscuras aunque la persona use el tema claro: `color-scheme` también se fuerza en las pantallas de En vivo.
- **Aire:** 16 px entre la cabecera, los avisos, las tarjetas y «Después» (en escritorio, 24 bajo la cabecera); 12 entre «Suplente del control» y la primera actividad; 8 entre la hora y el punto de «En línea».
- **«Pantalla completa ›»** y «Ver cierre ›» miden 44 px de alto para tocar.
- **Después (27/12/2026, «Termina esos pendientes»):** antes de iniciar, la hora de la primera actividad sale una vez, en su etiqueta; los nombres de «Quiénes intervienen» se alinean con su título; «Siguiente: {actividad}» lleva el espacio en escritorio. El título de la próxima actividad es más grande para quien solo mira, a propósito.

### En vivo: reunión interrumpida y «Cerrar reunión» — 30/12/2026

Pedido por el propietario.

- **Interrumpida:** la pantalla de En vivo y la Vista escenario dicen «Interrumpida» y «La reunión está interrumpida», para quien mira y para quien opera. No muestran reloj, ni «Sigue», ni la hora en que termina: hasta que alguien la reanude no se sabe.
- **Quien opera** lee además «Las actividades realizadas y sus tiempos se conservan.», a 16 px de la tarjeta de arriba, sin repetir que está interrumpida.
- **«Cerrar reunión» e «Interrumpir reunión» abiertos en la barra:** el botón de adentro ocupa el ancho de la tarjeta y puede partir el texto en dos renglones; «···» conserva su alto.

### Ceder el control, después de publicar y enviar a revisión — 14/12/2026

Aprobado por el propietario sobre un boceto de antes y después.

- **«Ceder el control» (En vivo):** elegir a la persona no manda nada. La oferta sale con «Enviar oferta», apagado hasta elegir; debajo va «Cancelar».
- **Después de publicar (editor):** en lugar del aviso que desaparece, queda el bloque «Cambios publicados.» con «Ver publicado» y, si la persona puede compartir esa reunión, «Compartir». Se va con la próxima edición. **Aprobado el 21/12/2026:** el bloque suma a cuántas personas se avisó, contadas después de publicar («Cambios publicados. Se avisó a 14 personas.» o «… No hizo falta avisar a nadie.»; de 22 a 8, «Los correos salen desde las 8.»); si no se pudo leer, dice solo «Cambios publicados.». El diálogo dice, la primera vez, «Se avisará a 12 personas y a los Responsables de equipo, en la app y por correo.» y, al republicar, «Se avisará solo a quienes les cambió algo, en la app y por correo.», sin número.
- **Sin permiso de publicar (editor):** «Publicar» no se muestra y «Enviar a revisión» es la acción principal.

### Cierre y guardado fallido: textos cortos — 14/12/2026

Aprobado por el propietario («que le pase la regla de texto»). El diálogo de cierre dice solo «{actividad} termina ahora. Lo pendiente queda sin hacer.»; la casilla, «Entiendo que es definitivo»; el pliegue de cierre no lleva párrafo. En el editor, un guardado que falló nunca dice «Guardado ✓»: «No se guardó» o, si no se pudo saber, «Guardado sin confirmar», con «Sin conexión. No sabemos si se guardó.» y el botón «Recargar para comprobar».

## Parte 9 · Música y Recursos

Canciones, Setlist, Alabanza y Materiales.

### Canciones: letra e íconos — 16/11/2026

En `/canciones` cada canción muestra «Con letra» o «Sin letra» (aviso con texto, tono pendiente) y dos íconos de 44 px, Spotify y YouTube, con nombre accesible; sin enlace quedan apagados y sin acción. El enlace de acordes pasa a «Acordes ↗». La letra se despliega en la lista (con «Copiar letra»). Quien escribe música ve «Cargar letra» / «Editar letra» (máximo 20000 caracteres, `save_song_lyrics`); quien solo lee ve «Música tiene que cargarla.». Los íconos usan `currentColor`, sin colores de marca fuera de `tokens.css`. Referencia: [Crono-Docu: informes/wireframe-canciones.html](https://github.com/damianjure/Crono-Docu/blob/main/informes/wireframe-canciones.html).


#### Recursos › Canciones: filtros (aprobado 06/12/2026)

Bajo el buscador va un pliegue «Filtros» (resumen de lo activo o «Ninguno»; abierto si hay filtros) con tres grupos: **Etiqueta** (Todas · Música · Coro), **Letra** (Todas · Con letra · Sin letra) e **Intérprete** (selector + «Aplicar»), y «Limpiar filtros» a ancho completo. No existe la pastilla «Coro y Música»: una canción con ambas etiquetas aparece en Música y en Coro. Las pastillas van centradas; etiqueta de grupo a 16 de lo anterior y 8 de sus pastillas; filtros a 8 del buscador y 16 de la lista. La lista muestra 10 canciones y el resto va en «Ver las N canciones» (se abre sola si la ficha abierta está dentro); la paginación de 50 se mantiene.


### Prueba de fluidez en Canciones y Catálogo (aprobado 15/12/2026)

Se prueba en estas dos pantallas antes de llevarlo al resto de la app (reemplaza acá el subrayado de pestañas y la pastilla rellena de los tipos).

- **Pestaña elegida:** caja con borde de 1 px del acento (Recursos, la hoja de la canción y «Próximas · Con faltantes · Pasadas»).
- **Contenidos con un solo selector** (reemplaza «Por reunión · Catálogo» y las cuatro pastillas): «Por reunión» y, bajo «Catálogo», Series, Anuncios, Mensajes y Recursos (`CatalogPicker`), con «＋» en la misma fila. Sin el título «Contenidos reutilizables» (queda para lectores de pantalla) ni la cantidad. Elegir no vuelve a pedir nada y lo escrito se conserva.
- **Al apretar:** las filas se tiñen y las pestañas y botones además se achican, al instante y volviendo despacio. **Lo ancho no se achica** (botones a todo el ancho, filas de «Más» y de listas, pliegues): el borde se corre del dedo y el toque se pierde. Las filas se tiñen y los botones anchos se oscurecen (`--press-dim`, 0,92). La fila de canción no lleva flecha: toda la fila abre.
- **Lo elegido en un conmutador gris** (Calendario/Lista, Puestos/Personas, secciones de la reunión, pestañas de Recursos) lleva un borde de acento de 1 px, no una caja más clara (15/12/2026). Los subrayados de las pestañas de contenido y los filtros rellenos no cambian.
- **Animaciones (15/12/2026; los tiempos los reemplazó `DESIGN.md › Movimiento` el 31/12/2026):** una sola por acción y nada que mueva el contenido bajo el dedo. Lo que se abre dentro de una pantalla (contenido de un pliegue) entra con fundido de opacidad; la pantalla ya entra con `RouteArrival` y no se duplica. **Sin animación:** la consola En vivo, las matrices y tablas y las listas al desplazarse. El ingreso salió de esta lista el 28/12/2026: tiene una entrada propia de menos de 5 s que no toca el formulario («Ingreso: «Tu lugar»»). Con «reducir movimiento» no hay ninguna.
- **Filas del Catálogo:** 12 px arriba y abajo, título y detalle juntos; 16 px entre las pestañas de Recursos y el selector.

### Mi cuenta y orden de canciones (wireframes aprobados 15/12/2026)

- **Hojas de Mi cuenta:** miden lo que mide su contenido; el botón principal va a lo ancho y queda fijo abajo. 16 px entre campos.
- **Mi cuenta:** «Cambiar foto» bajo el correo; un correo largo corta antes del @.
- **Mis datos:** la foto arriba de todo.
- **Equipos y función:** una tarjeta por equipo con el nivel (Responsable o Integrante) y la función principal.
- **Notificaciones:** una tarjeta con la hora del recordatorio.
- **Lo elegido en una actividad** (canciones, anuncios, mensaje, recursos): una línea por ítem, se ordena arrastrando del asa (también con teclado) y se quita con ✕; lo elegido no se repite en la lista para agregar. Reemplaza las flechas.

### Ficha de canción, tramo 2: acordes y tono — etapa 7.4 (27/11/2026)

**Vigente desde el 14/12/2026 (propietario; reemplaza los chips y la pestaña «Video»).** La fila de la canción muestra título, artista y BPM; al tocarla se abre **una hoja alta desde abajo** (`DetailSheet`) sobre la lista, que queda donde estaba (reemplaza el despliegue dentro de la fila, 14/12/2026). La hoja fija arriba el título, «artista · BPM · etiqueta», el «＋» de la próxima reunión y ✕; debajo, las pestañas **Letra · Acordes · Link · Historial** (`.enlaces-tabs`, quedan fijas al deslizar) y, al final, «La cargó X» y «Editar canción». La canción y su pestaña siguen en la dirección (`?song=` y `?ficha=`; el viejo `ficha=video` abre Link). **La hoja sube al tocar la fila**, con su título y un esqueleto mientras llega el contenido, deslizándose en 360 ms (`--duration-sheet`, `--ease-sheet`; sin animación con movimiento reducido). En la hoja la pestaña elegida lleva **borde de 1 px del acento** y la letra no lleva línea al costado. ✕, Escape o «atrás» cierran la hoja; cambiar de pestaña no suma pasos a «atrás». Con algo escrito sin guardar pregunta «¿Cerrar sin guardar?» («Cerrar sin guardar» / «Seguir editando»). El aviso de guardado sale dentro de la hoja, porque el toast queda tapado. Cada dato se ve y se edita en un solo lugar:

- **Letra:** el texto, «Copiar letra», «Descargar para ProPresenter» y, plegado, «Editar letra». Sin letra, el formulario a la vista.
- **Acordes:** «Tono C · 72 BPM», el cifrado por secciones y, para Música, el pliegue «Editar acordes y BPM» con el **tono en que está escrito**. Sin cifrado, los campos a la vista. El BPM se edita solo acá.
- **Link:** solo los botones que llevan afuera (Spotify, YouTube, «Letra o acordes ↗»). Sin ninguno, «Todavía no hay links.»
- **Historial:** las reuniones, sin repetir el título de la pestaña.

En el setlist de una reunión el cifrado no se edita: queda la «Nota interna» y «Editar acordes» lleva a la canción.

**El cifrado es texto de la canción:** acordes entre corchetes dentro de la letra y las secciones en una línea que empieza con `#` («# Intro», «# Verso 1», «# Coro»). Una línea sin corchetes es letra y no se transporta. Los acordes se guardan una sola vez y **cada reunión elige solo el tono**: en el repertorio de la reunión cada canción trae **«Tono de esta reunión»** (los 26 tonos de siempre más «Sin tono») y el cifrado **ya transportado** al tono elegido. Si falta el tono en que está escrito el cifrado o hay un acorde que no se entiende, el cifrado se muestra como está con el aviso de la línea y el corchete culpables: nunca a medias ni con un transporte inventado.

**Privacidad:** los acordes son de Música (Responsable, Integrante) y Administración, y Sonido los lee; quien no escribe música ve «Los acordes son de Música.» y ningún formulario, y tampoco ven el tono. Multimedia, Sonido Stream y la copia compartida del repertorio siguen sin acordes ni tono escrito.

**Sin clases ni tokens nuevos:** se reutilizan `.enlaces-tabs`, `.song-flags`, `.pill`, `.notice` y el `pre` del repertorio; ningún color literal. Derivado a confirmar por el propietario: el formato de secciones con `#`, la regla del acorde sin corchetes y el aviso en vez del transporte cuando falta un tono.


### Alabanza: la tarjeta en el programa y la carga en Música — 27/11/2026 (rama `codex/alabanza`)

Radio de acción: la actividad de alabanza dentro del programa y la pantalla de carga del equipo de Música. Wireframe de referencia: `design/wireframes/alabanza/01-lista-en-la-tarjeta.html` (el propietario eligió la variante A).

- **Tarjeta de la actividad (cerrada):** título («Alabanza y adoración», editable), «Responsable: …» con el nombre que Música marcó para ese día, y **el listado de canciones siempre visible**. Cada línea es el título y lleva una marca **solo si falta algo**: chip destacado «Sin letra» y marca suave «sin voz». Las canciones completas quedan limpias. El pie conserva «N canciones · M sin voz principal» y abre el detalle.
- **Detalle (al tocarla):** responsable del día, equipo, y por canción: título, voces con su nombre corto, si tiene letra y los enlaces de YouTube y Spotify. Es donde se administran las voces: hasta tres por canción, con «+ Otra voz» y el tope visible.
- **Pantalla de carga en Música**, en este orden: 1) «Equipo del día» (quiénes van a estar y quién lidera; opcional, con un aviso que deja hacerlo después, y sin campos obligatorios); 2) las canciones en el orden de siempre; 3) las voces de cada canción; 4) un panel «Antes de salir» **siempre visible** con la falta de letra destacada y el editor de letras ahí mismo, la falta de enlace como línea secundaria y opcional, y una aclaración libre. La salida es un enlace normal: nunca bloquea.
- **En vivo:** la tarjeta «Sigue» muestra la canción y su voz de la misma forma que hoy: nombre corto («Carla D.»), «Voz asignada» cuando hay alguien que quien mira no puede nombrar, y «Sin voz» cuando no hay ninguna.
- **Cómo NO se hace:** no se reconoce la actividad por el título; no se usa `meeting_blocks.kind` (el editor lo reescribe en cada guardado); no se muestra la letra ni los acordes en la tarjeta ni en «Sigue»; no se carga la alabanza desde el programa.



### Setlist y Recursos según el rol (30/12/2026)

Aprobado por el propietario sobre antes y después.

- **Setlist de Coordinación:** mientras Música lo prepara dice «En preparación» y muestra canción, artista, tono y enlaces, sin cifrados ni notas. Al compartirse, la copia compartida.
- **Setlist de Transmisión:** igual al de Multimedia: canción, letra y enlaces, sin tono.
- **Pestaña «Música» del Pastor:** en una reunión publicada, entre Programa y En vivo, solo cuando el setlist ya se compartió.
- **Recursos:** quien no lee la biblioteca de canciones entra directo a Materiales y no ve la fila de pestañas; una sola pestaña no se dibuja. El Pastor no tiene «Recursos» en el menú.
- **Canciones sin acceso** (por un enlace guardado): «Para Coordinación, Admin, Responsables, Música y Multimedia. Tus canciones están en cada reunión.»

### Setlist, tarjeta de canción, Materiales y «Agregar a…» — 09/12 y 10/12/2026

Movido desde «Alcance y excepciones del Estándar».

- **«Agregar a…» por canción (decidido 09/12/2026):** en Canciones, Recursos y Contenidos cada canción lleva un botón chico «+» (44 px, nombre accesible completo, por ejemplo «Agregar “Canción” a Ensayo de mañana»); la reunión de destino se nombra una sola vez arriba de la lista («Agregar a {reunión} · {fecha}», con «Elegir otra reunión…»). El «+» es un botón fantasma (sin borde), igual de liviano que el ícono de reproducir que tiene al lado; quien no puede agregar no ve ni la línea ni el «+». Construido el 09/12/2026.
- **Setlist, subpantalla de la reunión (decidido 09/12/2026):** la pantalla que se llamaba «Repertorio» se llama «Setlist» y usa la cabecera de subpantalla: «‹ {reunión}» arriba (vuelve a la reunión), `h1` «Setlist» con el ⋮ al lado, una línea chica con fecha y hora y el estado de lo compartido, y sin las pestañas de la reunión. Aire 16 bajo la cabecera, como el resto del Estándar. Construido 09/12/2026.
- **«Agregar canciones», hoja que queda abierta (23/12/2026, aprobado por el propietario sobre boceto):** arriba «Se agregan a: {actividad}» con «Cambiar» (la primera vez se elige; después propone la de la última canción del setlist; con una sola actividad, es esa); «Buscar por título» busca al escribir; cada resultado lleva título, «artista · etiqueta» y «Agregar», que pasa a «Agregada» con «Quitar» (sin preguntar), o «Ya está» si estaba de antes. Debajo, «+ Cargar «…» nueva» abre el segundo nivel «Canción nueva» (título, artista, tono, letra, etiqueta y actividad; solo el título es obligatorio) con «Cargar y agregar» en el pie. El pie de la búsqueda es «Listo · N agregadas». Si la canción ya tenía letra, no se pisa y se avisa. Huecos de 12, controles de 44; medido a 360 (claro y oscuro), 768 y 1280 px: sin desborde. Componente `AddSongsSheet`.
- **«Equipo del día» propuesto (24/12/2026, aprobado por el propietario sobre boceto):** sin equipo guardado y con puestos de Música asignados, la fila dice «Propuesto, sin guardar · N»; abierta, «Salen de los puestos de Música.», «Quiénes van a estar» (pastillas, con la propuesta marcada), «Quién lidera (opcional)» (pastillas solo de las personas elegidas; sin nadie elegido no se muestra) y «Guardar equipo del día». Huecos de 12, 8 entre rótulo y pastillas (`.day-team-form`). `PillPicker` en modo `single` muestra todas las opciones como pastillas solo si se pide con `allPills`.
- **Voces en la hoja de la canción (24/12/2026, aprobado por el propietario sobre boceto):** «Voces hasta tres, opcional» con «Voz 1» ya a la vista; «+ Otra voz» se activa al elegir la anterior y desaparece con tres; «Quitar voz» no se muestra en la primera vacía.
- **Tarjeta de canción del Setlist (decidido 09/12/2026):** arriba el título con un ⋮ («Subir», «Bajar», «Quitar canción»); debajo los grupos Tono, Voces y Cifrado, con el mismo estilo de rótulo, 8 px dentro de cada grupo y 16 entre grupos; todos los campos de 44 px y el botón de cada fila alineado abajo con su campo; en Voces, «Quitar voz»; un solo «Guardar» para tono y voces. Construido 09/12/2026.
- **Materiales: acceso y estado (10/12/2026):** la pestaña «Material» de la reunión también aparece para Programa y Admin (quienes pueden abrir «Material de Multimedia»), aunque todavía no haya nada cargado, para que puedan cargar el primer enlace; el equipo de Multimedia mantiene su regla de verla solo si hay algo. En Recursos › Materiales, la tarjeta de cada reunión suma, para quien puede abrir el material, «2 bloques nuevos · 1 preparado» a continuación de la fecha. Construido 10/12/2026.
- **Letras: descargar, revisar y menos toques (11/12/2026, aprobado por el propietario):** «Copiar letra» y «Descargar para ProPresenter» van juntos en una fila `.editor-toolbar` (componente `LyricsActions`) en la ficha, en el bloque de Multimedia y en la fila de revisión. La fila de «Letras corregidas» es una columna `.review-row` con 8 de separación: título y estado, copiar/descargar, pliegue «Qué cambió» (líneas agregadas con «+» en negrita, quitadas con «−» tachadas; sin colores nuevos) y los botones de confirmar; si la canción sigue pendiente en otras reuniones abiertas, una casilla «También en las N reuniones abiertas…» confirma todas a la vez. El texto bajo el cuadro de letra quedó en una frase («Una línea en blanco empieza una diapositiva nueva. Llega a todas las reuniones.»). Medido a 360/768/1280 px, claro y oscuro: sin desborde, pliegue y botones de 44 px o más. Falta probarlo con cada rol en la app real.
- **Material de Multimedia y Biblioteca de canciones (18/12/2026, plan UI/UX tanda 6, aprobado por el propietario sobre boceto el 17/12/2026):** *Material* (`/material/[id]`): «‹ Materiales» (`.back-link` con `ChevronLeft`) es lo primero de la página, luego el título, la cabecera de la reunión y las pestañas; el estado de cada actividad («Nuevo» / «✓ Preparado») va a la derecha de su nombre (`.material-block-head`); la letra de las canciones y las notas se lee en el tipo normal (`.lyrics-text`, color de texto, sin `<pre>`); «Marcar como preparado» es de contorno porque se repite por actividad; «Agregar enlace» y «Cargar canción y letra…» son filas plegadas de la tarjeta (`.fold-row`), no tarjetas dentro de la tarjeta; la ayuda va en «Cómo funciona» al pie. *Biblioteca* (Recursos › Canciones): debajo del buscador, dos chips «Sin letra N» y «Sin enlaces N» (`.song-gaps`, 44 px) son atajos a los filtros `letra=sin` y `enlaces=sin`; el chip activo lleva `aria-current` y se apaga tocándolo; se dibujan solo si hay algo que falta o un filtro puesto. «Sin enlaces» = ni Spotify ni YouTube (lo que dibuja el ▶). La fila mide 64 px: título y una línea «artista · BPM · sin letra» (lo que falta, en gris; «· inactiva» si corresponde), ▶ y «＋» de 44 px centrados; ya no hay pastilla amarilla ni «usada el…»: la fecha de último uso pasa al subtítulo de la ficha («usada 16 dic» / «nunca usada»). Sin colores ni tokens nuevos. Medido a 360 px: fila de 90–139 a 64 px, lista de 10 de 1 575 a 1 241 px, 1 toque (no 2) para ver las canciones sin letra; detalle en `docs/auditoria-pantallas/19-linea-base-toques-17-12.md`.
- **Material de Multimedia: nombre de la reunión y fila de enlace (18/12/2026, cierre de la tanda 6, aprobado por el propietario sobre boceto):** (reemplazado el 25/12/2026: el título es el nombre de la reunión, ver «Cabecera de la reunión en el celular») bajo el título iba el nombre de la reunión en texto secundario. Cada enlace de un bloque es una fila `.link-row` de una sola línea: el nombre del enlace (se corta con «…» si no entra) y el servicio solo si es uno conocido («· Canva», «· Google Drive»; «Enlace externo» no se muestra), con «Quitar» de contorno a la derecha y alto mínimo de 44 px. Sin colores ni tokens nuevos.

## Parte 10 · Personas, equipos y agenda pública

Fichas de persona, equipos, Mi área y lo que ve quien no tiene cuenta.

### Ficha de persona: «Equipos» — 03/12/2026

Una fila por equipo (nombre, funciones debajo, rol en pastilla gris) que abre una hoja con «Rol», funciones, «Quitar del equipo» y «Ver el equipo»; la última fila es «Agregar equipo». No se listan los equipos sin relación con la persona.

Aprobado el 05/12/2026: «estar en el equipo» y «tener acceso» van juntos. «Quitar del equipo» saca de la lista y también el acceso; sumar a alguien con cuenta le da acceso de Integrante (aquí y en Equipo). Un Responsable solo lo puede quitar quien puede sacarle el rol, y la pantalla lo dice. Cambiar el rol de un Responsable pregunta antes. Cada acción tiene su aviso («Rol guardado.», «Persona sumada al equipo.», «Persona quitada del equipo.», «No había cambios para guardar.»). La hoja de un equipo tiene un solo botón principal. Una confirmación abierta desde una hoja se dibuja **dentro** de la hoja.

Decidido el 24/12/2026: las funciones de un Responsable solo las cambian esa persona o Admin. A quien solo asigna en el equipo, su hoja (acá y en Equipos) le muestra «Solo esta persona o Admin puede cambiar sus funciones.» en lugar de las casillas.


### Equipo: lo que falta (`/mi-area`) — 13/12/2026

Aprobado por el propietario sobre los bocetos A a E de [ux-por-rol](wireframes/ux-por-rol/README.md). «Mi equipo» y «Equipo» son una sola pantalla.

- **Qué reunión:** la del enlace; si no, la próxima en la que el equipo participa (equipos de la reunión o puestos) y, si ninguna, la próxima. La tarjeta lleva título, fecha y «N de M confirmados» con los colores de cobertura; quien falta confirmar no cuenta. «Cambiar» (44 px) pliega los selectores de equipo y reunión.
- **Listas:** «Por resolver» (vacío o «no puede», con «Asignar» o «Reemplazar»), «Esperando respuesta» (pastilla «Por confirmar» o «Aún no sabe», con «Reemplazar») y «Confirmados» plegado. Asignar y reemplazar usan la hoja de «Asignar una persona» y vuelven acá con «{persona} quedó en {puesto}. Falta que confirme.» o «Queda confirmado.».
- **Todo cubierto:** el Responsable ve «Marcar equipo listo».
- **Debajo:** la preparación (estado, tareas, indicaciones) y, para el Responsable y Admin, «El equipo» con las filas «Personas» (al Responsable le dice cuántos pedidos esperan) y «Disponibilidad»; «Formaciones», solo para el Responsable.
- Sin permiso para los puestos se ve la reunión sin las listas.

### Equipo › Personas, Formaciones y Disponibilidad (`/mi-area/equipo`) — 03/12/2026

- «‹ Equipo» arriba, título sin párrafo, pestañas y los equipos como pastillas (`.team-pills`).
- «Personas del equipo» primero; termina en «Agregar persona».
- **«Agregar a {equipo}» (23/12/2026, aprobado por el propietario sobre boceto; reemplaza el menú de tres opciones):** un solo buscador, «Buscar o escribir el nombre» («Buscar por nombre» para quien no puede cargar personas). Cada resultado lleva nombre, estado y su única acción: «Sumar» si tiene cuenta, «Invitar» si está en el equipo sin cuenta, y ninguna si la invitación está pendiente o ya está en el equipo. Hasta 12 personas para sumar o invitar se ven sin escribir. Después, «+ Cargar a «…»» (solo el Responsable del equipo y Admin; en Coordinación, solo Admin) y la fila «Enlace o QR». El segundo nivel «Persona nueva en {equipo}» pide nombre, apellido, funciones en pastillas (opcional) e «Invitarla por correo», **desmarcada**; al marcarla aparece «Correo» con «Entra como Integrante.». Un solo botón relleno en el pie: «Agregar al equipo», «Agregar e invitar» o «Reintentar» (hace solo lo que faltó). Repetida: aviso y «Es otra persona». Huecos de 12, controles de 44; medido a 360 (claro y oscuro), 768 y 1280 px: sin desborde. Componente `AddPersonSheet`.
- Quien está en el equipo sin cuenta aparece al final de «Personas del equipo», con «Sin cuenta» (o «Sin cuenta · invitación pendiente»). Desde el 23/12/2026, quien gestiona el equipo abre la fila y tiene «Invitar» (de contorno) y las funciones de la persona; reemplaza «sin acciones» (03/12).
- «Reuniones habituales» es una fila de «Gestión del equipo» para quien gestiona el equipo y no puede abrir Ajustes de reuniones: solo las de su equipo, sin elegir alcance (aprobado el 03/12; formulario compartido `MeetingBaseForm`).
- «Gestión del equipo»: lo poco frecuente como filas que abren una hoja. Lo vacío no se dibuja y una sola opción no se pregunta.
- Disponibilidad: el origen de las fechas de «Consultar fechas» son pastillas y «Para qué función» va plegado. Desde el 14/12/2026 el orden de la pantalla es el de «Tanda 1 de la auditoría UX» (Parte 6).
- «Quitar como Responsable» pregunta antes («¿Quitar a … como Responsable?», «Quitar»); la persona queda en el equipo como Integrante y el aviso lo dice (aprobado el 05/12).

### Equipo nuevo (Personas y equipos › Equipos, y Equipo › Gestión) — 24/12/2026

- Botón secundario «+ Equipo nuevo». Hoja con «Nombre», «Roles (opcional)» como pastillas con ✕ y «+ Otro rol», botón principal «Crear y sumar personas» y, como texto, «Crear sin personas». Un rol escrito sin agregar también se guarda.
- Al crear, la misma hoja pasa a «Sumar a {equipo}»: «Buscar», casillas y «Agregar N personas» fijo abajo. Al terminar o cerrar se abre el equipo.
- «Agregar integrantes», en un equipo que ya existe, usa la misma lista y el mismo botón fijo.
- Avisos: «Ya hay un equipo con ese nombre.», «El equipo quedó creado. Faltó guardar los roles.», «El equipo quedó creado. Faltó traer la lista de personas.», «Hasta 30 roles por vez.».

### Mi área, hoy «Equipo» (`/mi-area`) — revisada entera el 02/12/2026

Pantalla revisada de arriba a abajo contra el Estándar de pantalla (antes solo tenía la base compartida): una sola frase bajo el título («Ves todos los equipos porque sos Admin.»), «Tu próximo paso» sin repetir el progreso que ya muestra «Estado del equipo», pastillas «Necesaria», «Opcional», «Pendiente» y el estado del equipo en gris (el único acento es «Vencida», en rojo), tarea vacía sin explicación, textos largos de «Editar» y «Cancelar tarea» en un pliegue «Cómo funciona», «Indicaciones por bloque» sin la frase explicativa, título de reunión a 8 de su primera tarjeta y botón «Guardar» alineado con su campo. Medida a 360 px en claro y oscuro: sin desborde y contraste AA sin fallas.

**Tareas (decidido 02/12/2026).** Cada tarea tiene un solo pliegue, «Editar o cancelar» (o «Editar» / «Cancelar tarea» según el permiso): formulario de edición, luego «Cancelar tarea» y «Eliminar tarea» como bloques separados por una línea fina de 16 de aire, cada uno con su campo «Motivo» a la vista y su botón de contorno, y «Cómo funciona» una sola vez al final. «Editar o cancelar» y «Agregar tarea» son filas de 44 px con línea fina arriba. «Guardar cambios» es de contorno; «Agregar tarea» conserva el botón primario. La opción elegida de «Estado del equipo» se marca como un chip activo (relleno primario), no en amarillo. Una persona sin tareas ve el estado vacío estándar («Sin tareas en esta reunión») con «Ver mis asignaciones» como botón, no un enlace subrayado en la tarjeta de énfasis (tenía contraste 1,45:1).

**Puestos, propuestas e indicaciones (decidido 02/12/2026).** «Indicaciones por actividad» es un pliegue de 44 px por actividad (contenido repetido va en acordeón; los 10 bloques de un domingo pasaron de unos 2000 px a unos 500), con una pastilla gris «Con indicación» si el equipo ya dejó una. En «Puestos», el contador «0/2» y las respuestas «Pendiente» y «Confirmado» van en gris; solo «No puede» conserva el rojo. En «Propuestas de Coordinación», «Aceptar» y «Rechazar» son de contorno, la pastilla «Necesaria» es gris y el aviso de cómo funciona va en un pliegue. Medido en Domingo completo (Multimedia) a 360 px: 3253 → 2056 px con una propuesta, sin desborde, contraste AA sin fallas en claro y oscuro.

**Prueba por rol (05/12/2026).**
- «Tu próximo paso» es solo una tarea de quien mira (primero las necesarias) y su título lleva a la tarea; sin tareas propias no hay tarjeta.
- «vos marcás tus tareas» solo a quien tiene alguna.
- «Cancelar tarea» y «Eliminar tarea» preguntan antes.
- «Proponer a» abre sin nadie elegido y lista solo a quien tiene cuenta; si no hay nadie, lo dice.
- Guardar una indicación vuelve a su bloque, abierto, con el aviso adentro. Ninguna acción suma pasos al «Atrás».
- Un formulario rechazado oculta el aviso de la acción anterior.
- Un equipo no se marca «Lista» con tareas necesarias sin hacer: el botón queda atenuado y abajo dice «Para marcarlo «Lista» falta 1 tarea necesaria.» (o «faltan N tareas necesarias.»). Las opcionales, canceladas o eliminadas no frenan.
- «Marcar equipo listo» sigue la misma regla (25/12/2026): con tareas necesarias sin hacer queda atenuado y abajo dice «Para marcar el equipo listo falta 1 tarea necesaria.» (o «faltan N tareas necesarias.»). Los puestos sin confirmar solo avisan, como antes. Si después se reabre una tarea necesaria, vuelve solo a «Armando» y reaparece el botón.
- Equipos del selector: los propios primero y después por el nombre que se ve.


### Descripción del rol al elegirlo — etapa 6.2 (25/11/2026)

Debajo de cada selector de rol (nivel por equipo en la ficha de la persona y al aprobar una cuenta; nivel y «Rol especial» en el alta) aparece, al elegirlo, el nombre del rol, su frase y un desplegable «Ver todo lo que puede» con la lista completa. Es texto `muted`; el desplegable usa `.personas-advanced`. El texto sale de `describeRole` (`src/lib/area-roles.ts`), no está escrito en la pantalla. En el área Coordinación se titula «Integrante de Coordinación» / «Coordinador de reunión». Pastor no tiene descripción (no hay frase decidida). Derivado: el propietario debe confirmar la tabla de facultades por rol.


### Mejoras visuales, etapa E8 (Agenda pública) — 07/12/2026

Reemplazada el 27/12/2026: la portada ya no muestra reuniones. Lo vigente es lo que sigue.

### Enlace de una reunión — 27/12/2026

Aprobado por el propietario sobre boceto. Es `/reuniones/[id]`, lo que abre «Copiar enlace» y «Compartir por WhatsApp». Se ve sin cuenta y es para quienes sirven en la reunión.

- **Publicada:** tarjeta de énfasis con la iglesia en rótulo, el título (28), la serie, el día y «10:00 a 11:30». Dos botones: «Ver personas» (lleno; abre el programa completo y pide la cuenta) y «Agendar» (contorno), con «Los nombres se ven con tu cuenta.» debajo. Sin «Cómo llegar»: quien sirve ya sabe dónde es; la dirección va en el evento de «Agendar».
- **«El programa»:** al lado del título, cuántas actividades y cuánto dura todo; en cada fila, hora, actividad y minutos. «Ahora» marca la que está en curso.
- **Última actualización:** día y hora de la última publicación, al pie, para saber si el enlace que se mandó antes cambió.
- **Hora:** la de la primera actividad pública. La citación interna no se muestra ni se manda por WhatsApp.
- **Terminada o cancelada:** tarjeta común con «Esta reunión ya terminó» o «Esta reunión se canceló», título, día y hora, iglesia y «Ir a Inicio». Sin programa ni otras reuniones.
- **En el chat:** el mensaje dice título, día y hora. La vista previa lleva una imagen con la fecha, el título y el horario, en los colores de la tarjeta de énfasis. La página pide a los buscadores que no la muestren.
- **Portada:** `/` lleva al ingreso o a Inicio. «Ver agenda pública» se quitó del ingreso, de la salida, de la espera de aprobación y de la invitación; en el resto de la app se dice «enlace público».

#### Agenda pública: se elige al publicar (31/12/2026)

Aprobado por el propietario el 31/12/2026 sobre boceto. Armar el programa no pregunta qué se ve afuera: la actividad no lleva «Visibilidad», su fila no dice «Interna» y «Actividad predefinida» no dice «público» ni «interno».

- **En la pregunta de «Publicar»:** un recuadro «Agenda pública» con un interruptor, qué se ve («Se ven 4 de 7 actividades») y «Elegir qué se ve». Apagado dice «No se publica. El equipo la ve igual en la app.» Reemplaza la línea «Quien tenga el enlace público va a ver el programa.». Publicar con lo que ya viene elegido no suma ningún toque.
- **«Qué se ve en la agenda pública» (hoja):** una fila por actividad con casilla, hora y nombre. El lápiz abre «Cómo se lee en la agenda»; si cambia, debajo queda «En el programa: …». «Agregar un renglón» suma un texto propio con su hora (hasta 10). Una hora hasta seis horas anterior al comienzo es de antes («Puertas abiertas», 10:30). «Listo» vuelve a la pregunta; «Escape» cierra primero la hoja.
- **Plantilla de la iglesia:** «Usar esto en las próximas reuniones» la guarda. Viene marcada solo la primera vez, cuando todavía no hay plantilla, para que una reunión especial no la cambie sin querer.
- **Qué viene elegido:** la primera vez, la plantilla; una actividad que no está en ella queda oculta. Al volver a publicar, lo que ya estaba publicado; solo lo nuevo sigue a la plantilla. Sin plantilla, lo que tenía cada actividad.
- **Durante el vivo:** una actividad agregada entonces queda oculta; se elige al volver a publicar.
- **Administración › «Agenda pública»:** la misma lista, sin horas; los renglones llevan los minutos desde el comienzo.
- **No sale nunca:** los ensayos y los programas en paralelo no muestran el recuadro.

### «Conectar ProDeck» en Administración › Iglesia — 28/12/2026

- **Lugar:** plegado al final de Iglesia, que solo ve Admin (pedido del propietario: no va en Calendario, porque no todos usan ProDeck). Usa el mismo pliegue que las ayudas de página (`page-help`).
- **Sin clave:** una frase, «Todavía no hay una clave.» y «Crear clave».
- **Recién creada:** la dirección y la clave, cada una con su botón para copiar, y el aviso de que la clave se muestra una sola vez.
- **Con clave:** desde cuándo está activa, la dirección para copiar, «Regenerar clave» y «Anular clave»; las dos preguntan antes y dicen que ProDeck deja de leer. Si una falla, la clave recién creada sigue a la vista.
- **Texto que salió:** «Datos que ve la agenda pública.», arriba de Iglesia: con la clave en la misma pantalla ya no vale para todo, y la tarjeta de la dirección ya lo dice.


## Parte 11 · Proceso, historial y referencias

Cómo se revisa una pantalla, auditorías, referencias, documentos relacionados y el enlace al historial de la UI en el celular de noviembre.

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


**Contenidos y «···» (22/12/2026, aprobado por el propietario):** en Recursos › Contenidos van 8 px entre tarjetas y dentro de ellas, y 20 antes de cada mes. En Material y en Contenido del equipo, el «···» va en la fila del título, como en Reunión › Personas; nunca solo en un renglón.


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

Las copias durables, el alcance de aprobación y los PDFs fuente (`docs/design/`, `.impeccable/`) se retiraron del árbol el 03/11/2026 y siguen en el historial de git: `git show 72af62e:docs/design/crono-azul-pdf/README.md` ([DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026)). Cada imagen tenía un sidecar con prompt y alcance. La aprobación de una maqueta no aprueba cada icono, cifra ficticia, sombra o textura incidental generada.

Maquetas aprobadas (archivos de `` en el commit `72af62e`; ya no están en el árbol):

- Tareas B ajustada: `jerarquia-tareas-media-v2.png`.
- Inicio de Producción: `inicio-produccion-media-v3.png`.
- Configuración PDF: `compartir-programa-config-v2.png`.
- Detalle de tarea: `detalle-tarea-media.png`.
- Escritorio sin Más: `tareas-escritorio-media-v2.png`.
- Vivo móvil: Ahora arriba y Sigue debajo según A52; no se adopta la alternativa que ubicaba Sigue arriba.


### Dudas abiertas del documento — 10/12/2026

Decisiones del propietario del 10/12/2026, ya aplicadas: título de sección 20/800 en todas las pantallas; borde de `.tarjeta-note` de 1 px (era 3 px); se borró `PREPARAR_ICONS` (sin uso); el historial de Fases y Etapas pasó a `docs/DESIGN-HISTORIAL.md`.

Sigue abierto:

1. **Resuelta el 10/12/2026:** la tabla «Aire» se retiró. Inicio, Personas de la reunión, Cierre y Ver siguen el Estándar B; el editor y las dos pantallas de en vivo quedan fuera a propósito (ver «Aire» en «Patrones de pantalla»). Sigue abierto confirmar con el propietario si esas tres deben migrar.

### Documentos relacionados

Todos son historial o complemento; ninguno define valores ni reglas por su cuenta. Si contradicen este documento, manda este.

| Documento | Rol |
|---|---|
| [MOBILE-UX](MOBILE-UX.md) | Contrato de interacción móvil y consulta, vigente como complemento |
| [GUIA-VISUAL](archivo/GUIA-VISUAL.md) (sus imágenes, `docs/design/visual-guide-v1/`, se retiraron del árbol) | Propuesta visual del 18/10, histórica |
| [BOOTSTRAP-DESIGN](archivo/BOOTSTRAP-DESIGN.md) (la salida `design-system/reference/ui-ux-pro-max.generated.md` se retiró del árbol) | Skills instaladas y salida del generador (violeta/dorado), **no aprobada** |
| [UX-AUDIT](archivo/UX-AUDIT-2026-10-20.md), [UX-HARDENING](archivo/UX-HARDENING-2026-10-20.md), [UI-SECOND-PASS](archivo/UI-SECOND-PASS.md), [CIERRE-UX](archivo/CIERRE-UX-2026-10-21.md) | Auditorías y cierres de la segunda pasada |
| [UX-EXPLORATION](archivo/UX-EXPLORATION-2026-10-20.md), [UX-FOLLOWUP](archivo/UX-FOLLOWUP-2026-10-20.md), [UX-SKILLS-REVIEW](archivo/UX-SKILLS-REVIEW-2026-10-21.md), [UX-WIREFRAMES-INTEGRALES](archivo/UX-WIREFRAMES-INTEGRALES-2026-10-21.md) | Exploraciones y wireframes |
| [MATRIZ-UI](archivo/MATRIZ-UI.md) | Matriz de cobertura y marca «Crono US» |
| [Unificación Códex](UNIFICACION-CODEX.md), [Continuidad](archivo/CONTINUIDAD-CODEX-2026-10-28.md) | Acuerdos A01–A65 y cómo retomar |

### Historial de la UI en el celular, Fases 0 a 7

El registro de noviembre (24/11/2026) pasó el 10/12/2026 a [docs/DESIGN-HISTORIAL.md](DESIGN-HISTORIAL.md), sin cambiar su texto. Lo que choca con una regla posterior lo reemplazó; mandan las Partes 1 a 10.

### Textos de sistema en lenguaje de equipo (aprobado el 19/12/2026)
Recorrido por equipo, hallazgos 10 a 12. «Solapamientos» pasa a «Choques de horario» (título, ayuda y «Sin choques de horario detectados»); la excepción es «Dejarlo así, con motivo». La cobertura se lee «Todos confirmados», «Faltan confirmaciones» o «Faltan muchas confirmaciones». «Armando · 3 de 3» ya no se muestra junto a «Todos confirmados»: con todos confirmados y sin la marca del Responsable dice «Falta el “Listo”». Las vistas del cronograma son «Todo · Mi equipo · Lo mío».

### Revisión de textos de toda la app (aprobada el 21/12/2026)

El propietario aprobó entera la revisión de [docs/archivo/REVISION-TEXTOS-21-12.md](archivo/REVISION-TEXTOS-21-12.md). Las reglas no cambian; se aplicaron en toda la app, y quedan dos fórmulas fijas:

- **Error al guardar** (por red o sin causa conocida): «No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.». Si el error dice algo propio (permiso, dato repetido, estado de la reunión), conserva esa parte y cierra con «Reintentá.».
- **Error al cargar:** «No se pudo cargar {qué}. Reintentá.». En estos dos errores se dice «Reintentá», no «Probá de nuevo», «Intentá de nuevo» ni «Volvé a intentar». Los demás avisos todavía mezclan esos verbos.

`tests/vocabulario.test.ts` busca en todo `src/` «Por confirmar», «Confirmó», «administración» como rol, «quien planifica», «Supabase», «Realtime» y «repertorio» en los textos.

### Arreglos antes de los testers (aprobados el 26/12/2026)

El propietario los aprobó sobre dos imágenes de antes y después. Las reglas para toda la app están en `DESIGN.md › Contratos de interacción`; acá, lo de cada pantalla:

- **Completar perfil, con el enlace de un equipo:** «Podés cambiarlos después.», sin nombrar una revisión de Admin que no existe. La ayuda de la foto y del teléfono tampoco la nombra.
- **Bandeja › Responder, tarjeta de un turno:** «3/1 · 10:00 · Cámara · Multimedia», con la misma hora que Inicio.
- **«Te toca» en la reunión:** después de «No puedo», la tarjeta se reemplaza por «Avisaste que no podés» con «Cambiar respuesta», la línea que ya usa Inicio.
- **Asignar en una reunión publicada:** «La reunión está publicada: al asignar se avisa a quien tiene cuenta.» y, en la fila de quien no tiene, «Cámara · Sin cuenta: avisale vos».
- **Equipo › Disponibilidad:** «Sin cuenta, cargá vos sus días:» y una fila por persona que abre sus días.
- **Pedidos:** el recibido dice quién lo manda («De Ana López para Multimedia · Culto dominical») y el de un puesto nuevo, «Hay 1 puesto nuevo de Cámara en Multimedia. Falta elegir quién.». Lo ya enviado conserva su texto.
- **Feedback enviado:** la Bandeja vuelve arriba con «Feedback enviado. Lo leen Admin y vos.». Si se avisó a un equipo o a su responsable, dice solo «Feedback enviado.», porque también lo leen ellos.
- **Nueva nota:** Nota, Para, Reunión (opcional) y «Mencionar a (opcional)» plegado; si vuelve un borrador con personas marcadas, se abre solo.
- **Textos:** «Se agregó «Mensaje» al final.», «Nadie confirmó», «Motivo para asignar igual», «Podés asignar igual, con un motivo.» y «Se abre en el editor.». La línea «Los campos marcados con * son obligatorios» solo va donde hay un campo marcado.

### Antes de los testers, tanda 2 (aprobados el 26/12/2026)

El propietario los aprobó sobre tres imágenes de antes y después. La regla del campo obligatorio está en `DESIGN.md › Contratos de interacción`; acá, lo de cada pantalla:

- **Actividad › Más › «+ Nuevo mensaje»:** «Escribí un título de hasta 200 caracteres.» va en rojo debajo de «Título».
- **En vivo:** «Suplente del control (opcional)» se muestra solo a quien puede elegirlo. El suplente que todavía no puede tomar el control lee «Sos suplente: si pierde la señal y confirmaste que venís, vas a poder tomarlo.».
- **Aprobar una cuenta:** «Teléfono: 11 5555 0142» debajo del correo, solo para Admin y solo si la persona lo cargó.
- **Bandeja › Leer:** «Inés Vidal pidió que revisen su cuenta» abre esa cuenta.
- **Equipos › Roles:** eliminar un rol en uso deja en Roles, con un solo cartel: «Este rol está en uso y no se puede eliminar. Podés desactivarlo desde Editar.». Un nombre repetido, aunque cambien tildes o mayúsculas, dice «Ya existe un rol con ese nombre en este equipo.».
- **Canciones:** eliminar una en uso muestra el aviso flotante «No se eliminó: está en uso» con las reuniones donde está. Agregar una que ya estaba abre esa canción con «Esa canción ya estaba. No se agregó otra vez.».
- **Setlist, hoja de una canción:** arriba, «Spotify» y «YouTube», cada uno solo si está cargado, para todo Música.
- **Setlist vacío para Sonido y Sonido Stream:** tarjeta con «Todavía no hay canciones» y «Cuando Música las cargue, las ves acá.».

### Correos (aprobado el 21/12/2026)

El propietario aprobó las 14 plantillas de correo el 21/12/2026, después de verlas en Gmail para Android en modo oscuro. Los bocetos aprobados, con datos ficticios, están en [docs/correos/](correos/); las de cuenta (bocetos 05 y 06: invitación, confirmar correo, elegir contraseña y contraseña cambiada) ya se usan en `supabase/templates/`. Los demás avisos salen por Brevo, con la versión HTML con solo los datos que tiene el aviso y el texto plano como respaldo. Todos los bocetos tienen ya su envío. El 10 («Falta alguien») nombra hasta tres personas libres ese día, con el nombre primero y debajo su función, lo que contestó y «N veces este mes» (las palabras de «Elegir quién»), y lleva un solo botón, «Elegir reemplazo», en lugar de «Pedirle» en cada nombre. Los tipos están en `src/lib/mail/kinds.ts` y `src/lib/notifications/assignment-email.ts`, y cuándo sale cada uno, en [EMAIL](EMAIL.md).

**Dirección «Tinta» (propietario, 30/12/2026, sobre boceto; reemplaza «Banda ciruela»).** Fondo `#e7e7ea`, tarjeta blanca de radio 16 con una banda arriba. La banda, el botón principal y los enlaces van en tinta `#1b1b1f` en todos los correos, también en los de cuenta y seguridad y en «Se canceló»: qué tipo de aviso es lo dice la línea chica de la banda («Aviso de seguridad»). Recuadros `#f1f1f3` de radio 12, líneas `#d0d0d5`, texto `#1b1b1f` y texto suave `#4c4c54`. Los bocetos de `docs/correos/` conservan el color anterior.

**Asunto (30/12/2026).** Si el correo habla de una reunión, dice qué pasó, cuál es y qué día: «Se canceló: Reunión general, domingo 3 de enero». Tiene que entenderse solo, sin abrir el correo. El recordatorio a quien no respondió sigue la misma regla: «¿Podés?: Reunión general, domingo 3 de enero». Lo vigila `tests/mail-one-style.test.ts`.

**Palabras (30/12/2026).** Lo que alguien cubre es un «puesto», nunca un «lugar», también en el aviso de la Bandeja, y quien revisa las cuentas es «Admin», nunca «un líder». Lo vigilan `tests/mail-one-style.test.ts` y `tests/auth-email-templates.test.ts`.

**Escala.** Texto 14/16/20; títulos de banda 24/32/40. Aire 8/20/24. Radios 8 (botón), 12 (recuadro), 16 (tarjeta). El título de la banda es un `h1`.

**Cómo se arma, porque Gmail para Android lo exige.**
1. Todo con tablas (`role="presentation"`); nada de `display: flex`, que Gmail ignora.
2. El color de fondo va en la celda (`bgcolor` y `background-color` en el `td`), nunca en un `div`: Gmail en modo oscuro borra el fondo de los `div`.
3. Los recuadros que van en fila se pintan en su propia celda, así quedan de la misma altura; el ancho sigue al texto para no cortar palabras.
4. Sin SVG, clases ni CSS externo. La única imagen es el logo de la banda (`public/icons/mail-logo.png`, 104 × 28, símbolo y nombre), en todos los correos, también en los de cuenta: aprobado por el propietario el 30/12/2026 sabiendo que algunos programas la bloquean y que las plantillas de cuenta se vuelven a cargar a mano en Supabase. Su texto alternativo es «Crono US», así que sin la imagen se lee igual. Reemplaza «sin imágenes» (21/12/2026).
5. Ninguna imagen se dibuja con 64 px de ancho o menos: en modo oscuro Gmail la invierte, y el símbolo solo salía negro sobre un cuadrado blanco (propietario, 31/12/2026).
6. El botón principal lleva un borde de 2 px `#4c4c54`. En modo oscuro la tinta no cambia y la tarjeta queda casi igual de oscura (1,09:1); Gmail aclara el borde y llega a 3,7:1. En claro casi no se nota (propietario, 31/12/2026).

**Acciones.** Un correo tiene solo dos formas de acción: el botón (principal relleno en tinta; el segundo, blanco con borde `#4c4c54`) y el enlace subrayado, en negrita y en tinta. Con dos botones, van uno arriba del otro y a todo el ancho, para que midan lo mismo con cualquier texto. Un texto que no es botón ni enlace subrayado no hace nada. Lo que se contesta lleva un solo botón, «Responder», que abre la app; ahí se elige la respuesta (31/12/2026; reemplaza «Sí, puedo» y «No puedo», «Aceptar» y «No por ahora», «La tomo» y «No puedo», que abrían la misma pantalla). Un enlace nunca contesta solo, porque los filtros de correo los abren antes que la persona. La acción va antes que las aclaraciones: quién lee el feedback está debajo de «Responder».

**Fechas.** Toda fecha lleva el mes, también en el asunto y en el título: «domingo 27 de diciembre», «Dom 27 dic», «El 3 por el 10 de enero». «Hoy» y «Mañana» van acompañados de la fecha. Lo que escribió una persona y se cita entre comillas va tal cual.

**Siempre.** Línea de vista previa oculta, `lang="es"` y `color-scheme`. Los correos con enlace de un solo uso muestran también la dirección completa para copiar. Los avisos de seguridad no se pueden apagar; los demás llevan «Elegir qué avisos recibir».

**Bloques de `mail-html.ts`.** Además de `p`, `note`, `box` y `change`: `steps` (rótulo en mayúsculas sobre un recuadro de pasos numerados), `rows` (pares rótulo y valor en un recuadro, separados por línea), `subtitle` (línea grande en la banda) y `footer` (reemplaza «Te llega porque tenés una cuenta en Crono US.»).

Lo vigila `tests/auth-email-templates.test.ts`.

**Elegir qué correos llegan (aprobado el 21/12/2026).** En Mi cuenta › Notificaciones, un solo formulario con un solo «Guardar»: sección «Correos» («Elegí qué te llega por correo. En la Bandeja ves todo igual.»), tres interruptores iguales para todos (**aprobado el 21/12/2026**, reemplaza la lista por tipo): «Lo que me toca» («Asignaciones, cambios y el recordatorio del día anterior.»), «Pedidos y respuestas» («Lo que espera tu respuesta y lo que te contestan.») y «Resúmenes» («Tu semana, los lunes.»). No se puede apagar un solo tipo. Cada opción es un interruptor nativo (`role="switch"`) de al menos 44 px; apagar uno frena solo el correo, el aviso en la app queda. La fila fija «Seguridad y cuenta» no tiene interruptor («Siempre llegan: contraseña, ingreso con Google, invitación.»). Sigue «Recordatorio de tareas» con la hora. El resumen de la fila es «Correos: N de M · Tareas HH:00» (M es 3). Un rechazo al guardar deja el panel abierto con lo elegido. `/cuenta?abrir=notificaciones` abre la hoja.

### Lo que la app dice y no es cierto (aprobado el 29/12/2026)

Entrega 1 de [PLAN-ANTES-DE-TESTERS](PLAN-ANTES-DE-TESTERS.md), aprobada por el propietario sobre bocetos.

- **Cambio de día:** mientras espera respuesta, la tarjeta de Bandeja › Responder y «Te toca» en la reunión dicen «Cambió el día: antes era dom 24/01 · 11:00. ¿Podés igual?».
- **Al publicar** se relee la cobertura; no en cada guardado.
- **Cancelar una reunión** dice a quién se avisa. En un borrador, que no se avisa a nadie.
- **Zona horaria:** aparece en los datos de la reunión solo si es distinta de la habitual.
- **Actividades en simultáneo:** «Empieza a los» y «Dura», en minutos y con «−» y «+». Un valor guardado que no es minuto entero se muestra tal cual y no se redondea. Llevan «No aparecen en En vivo.».
- **Equipos:** un equipo que la cuenta no puede leer muestra «Responsable: {nombre}», sin números; los demás, «N integrantes · N funciones».
- **Contenidos por reunión:** sin nada cargado dice «Sin contenidos». «Completo» queda para cuando hay contenidos y no falta ninguno.
- **Cobertura sin puestos en el mes:** «Tu equipo no tiene puestos este mes.» (Coordinación y Admin: «No hay puestos este mes.»), sin «0 de 0».
- **Más:** debajo del nombre van todos los equipos, agrupados por nivel, y «Pastor» si corresponde.
- **En vivo, antes de empezar:** cuenta respuestas, no personas: «14 respuestas pendientes».
- **Reuniones habituales sin cargar:** «Guardá título, día, hora y equipos de una reunión que se repite, para no cargarlos cada vez.»

### Pedidos y notas al equipo (aprobado el 29/12/2026)

Entregas 2 y 3 del [plan](PLAN-ANTES-DE-TESTERS.md).

- **Pedido de un puesto:** la tarjeta lleva «Elegir quién», que abre los puestos de esa reunión, además de la respuesta escrita. Cubierto el puesto, sale de «Responder» y quien lo pidió lee «Puesto cubierto: Bajo en Música.».
- **La respuesta se lee en el aviso**, no la pregunta.
- **Nota a un equipo sin nadie ese día:** antes de enviar dice «Nadie de Sonido tiene puesto ese día. La lee su Responsable.». Si no hay Responsable con cuenta, que no la va a leer nadie.

**Equipos que no pueden recibir (29/12/2026).** Un equipo que no puede recibir sigue en la lista, marcado con el motivo («nadie con cuenta» o «nadie puede responder»). Al elegirlo se explica por qué y se apaga el botón. En «Nuevo pedido», «Para» arranca en «Elegí a quién», porque la lista también incluye Pastores.

**Pedido sobre la reunión privada de un equipo (aprobado el 30/12/2026).** En «Nuevo pedido», la reunión lleva al final el nombre de su equipo, sin «reunión de», para que entre a 360 px: «jue 31 dic · Ensayo del jueves · Música». Quien no puede abrirla sigue en «Para», marcado «no puede verla», con el botón apagado y uno de estos avisos:

- Equipo: «Nadie de Transmisión puede ver esta reunión: el pedido no le llegaría a nadie. Invitá al equipo y esperá a que acepte, o elegí otra reunión.»
- Pastor: «Ricardo Sosa no puede ver esta reunión: el pedido no le llegaría. Elegí otra reunión.»

**Pedir sumarse a un equipo (29/12/2026).** En Mi cuenta › Equipos y función cada pedido dice a quién espera o que no se aceptó; en ese caso ofrece «Volver a pedir». El Responsable lo aprueba o rechaza desde Bandeja › Responder, y la persona recibe el aviso.

### Disponibilidad del equipo (aprobado el 29/12/2026)

Entrega 4 del [plan](PLAN-ANTES-DE-TESTERS.md).

- **Un solo formulario:** «Días puntuales» o «Un mes entero».
- **Cada día** muestra «Con puesto», con la función, y «Sin responder». A quien ya tiene puesto no se le pregunta.
- **Día cancelado:** «Reunión cancelada. No hace falta.». Si cambió de día, ofrece volver a preguntar.
- **Aviso a quien preguntó:** «Respondieron 3 de 5», un solo renglón que se actualiza. Con varios días agrega «Faltan 11 respuestas, contando cada día».

### Alguien deja el equipo (aprobado el 29/12/2026)

Entrega 5 del [plan](PLAN-ANTES-DE-TESTERS.md).

- Un aviso por persona: «Hernán Castro dejó el equipo Música · Quedaron 2 puestos sin cubrir», y debajo un renglón por puesto con su enlace.
- Un puesto que esa persona no puede ver cuenta en el número y no aparece en la lista.
- En «Responder», un puesto sin cubrir de un borrador dice «Sin cubrir: Bajo, Batería»; los nombres quedan para las reuniones publicadas. Desde el 31/12/2026 también figura quien no puede en una actividad a la que fue sumado directo, sin puesto, en el mismo renglón de su equipo y reunión.

### Ficha de la persona: cumpleaños, nota e invitación (aprobado el 29/12/2026)

Entrega 6 del [plan](PLAN-ANTES-DE-TESTERS.md).

- Bloque «Cumpleaños y nota», con «Editar cumpleaños» y «Editar nota interna». En la ficha propia es solo «Cumpleaños».
- «Lo cargó Tomás» o «Lo cargaste vos» cuando la fecha viene de «Mi cuenta»; ahí no hay botón de editar.
- Si la lectura falla: «No se pudieron cargar. Recargá la página para verlos o cambiarlos.», sin nada para editar: guardar vacío borra.
- «Acceso», sin cuenta: «Invitación enviada el 20/12 · vence el 27/12», «Invitación vencida el 27/12» o «Todavía sin cuenta». El estado no confirma que el correo haya llegado.
- **Funciones:** «Sin funciones» solo lo lee quien puede verlas; a los demás no se les dice nada.

### Ficha de la actividad: una pestaña según el tipo (aprobado el 29/12/2026)

Entrega 7 del [plan](PLAN-ANTES-DE-TESTERS.md). Reemplaza Mensaje y Anuncios como pliegues de «Más».

- Datos, Personas, la del tipo (Canciones, Mensaje o Anuncios) y Más. También aparece la que ya tiene contenido. Una actividad de otro tipo y sin contenido no las ofrece.
- **«No le llega aviso»** en partes, simultáneas y predicador, donde se elige a la persona, con «Sumar a quienes conducen». Solo «Conduce» y los puestos avisan.
- **Un solo aviso de faltantes:** «Faltan N cosas» junta puestos, tareas y actividades sin responsable; cada renglón de actividad abre su pestaña Personas. Se retira «Faltan N responsables».
- **Campos personalizados:** se definen solo en Ajustes. En la ficha se completan los que existen.
- **Minutos:** una actividad nueva arranca con los de la última reunión que usó ese tipo; sin dato, 5.
- **Ejemplo «Culto dominical»:** pide fecha y hora y crea el borrador con actividades, puestos y equipos.

### Una sola lista de canciones (aprobado el 29/12/2026)

Entrega 8 del [plan](PLAN-ANTES-DE-TESTERS.md). Reemplaza la carga de canciones en la actividad.

- **Se cargan solo en el Setlist.** La pestaña Canciones de la actividad las muestra y lleva al Setlist: «Cargar en el Setlist» a quien puede cargar y «Ver el Setlist» a los demás.
- **«En qué parte se toca»** se elige en el Setlist. Una canción repetida en otra actividad lleva «también en {actividad}».
- **«Grupos y especiales»** es un bloque del Setlist: coro, quinteto o quien cante algo especial. Se puede guardar solo el título; «Falta la letra» queda a la vista hasta completarla en el mismo lugar.
- **Música sin Responsable con cuenta:** carga el Coordinador. Acordes y notas internas siguen siendo de Música.

### «Invitar a varios» (aprobado el 29/12/2026 sobre boceto)

`/personas/invitar`. Se abre sola al terminar de cargar un equipo en «Cargar personas», y desde «Equipo» y «Invitaciones».

- **Antes de invitar:** «Entran como Integrantes de {equipo}.», «Por correo» y «Con enlace» con su cantidad, cada una en una tarjeta con separadores, y un solo botón lleno: «Invitar a N personas». «Ahora no» sale sin perder nada.
- **Quiénes aparecen:** los del equipo sin cuenta, sin invitación pendiente y sin un enlace vigente. «Quitar» los deja afuera de esta invitación, no del equipo.
- **Después:** «Se enviaron N correos» y «Falta compartir N enlaces.». «Enlaces» lleva «1 de 2»; solo el primero que falta tiene el botón lleno y los compartidos dicen «Compartido». Si un correo falla, los demás salen igual y esa persona queda en «Sin invitar» con «Reintentar».
- **Mensaje:** «Hola, {nombre}. Te invito a sumarte a {equipo} en Crono US. Este enlace es solo para vos y sirve una vez: {enlace}». Sin hoja de compartir, queda a la vista con «Copiar mensaje».
- **Tarjetita del enlace en el chat** (30/12/2026; vale para toda invitación con enlace): fondo oscuro, el reloj en un cuadro claro y «Crono US»; título «Te invitaron a un equipo en Crono US»; debajo, «Abrí el enlace para ingresar o crear tu cuenta.». Misma familia que la imagen de una reunión compartida.
- **Enlace de un equipo** (30/12/2026): «Hola. Te invito a sumarte a un equipo en Crono US. Entrá con este enlace: {enlace}». El enlace va una sola vez.
- **Sin correo y sin permiso para darle un enlace** (la persona está también en otro equipo): una línea dice de quién falta el correo.
- **Equipo:** se elige arriba solo al entrar desde «Invitaciones».
- **«Cargar personas»:** «Una por línea: nombre, apellido y correo (opcional)». El correo se corrige en la revisión («Correo inválido», «Correo repetido»). Quien no puede guardar correos ve el texto de antes.

### «Agregar persona», una sola hoja (aprobado el 29/12/2026)

Entrega 9 del [plan](PLAN-ANTES-DE-TESTERS.md). Reemplaza «Agregar integrantes», «Invitar con acceso» e «Invitar a alguien» como caminos separados: todas las entradas abren la misma hoja.

- La hoja dice quién confirma: «Lo confirma Carla.» o «Lo confirma Admin.». Con confirmación, el botón es «Pedir»; sin ella, agrega.
- La invitación sale cuando el Responsable acepta. Quien pidió ve el estado y recibe el aviso.
- El formulario largo queda en «Cargar con todos los datos», y la carga múltiple, en «Sumar varias».

## Arreglos de la auditoría UX/UI — 30/12/2026

Aprobados por el propietario sobre el antes y después.

- **Aviso corto:** la segunda línea usa `--toast-muted` y el botón, los colores del aviso. El selector lleva `data-styled="true"`: sin eso gana el gris oscuro de la biblioteca. El botón mide 44 px de alto.
- **Personas de la reunión, sin puestos cargados:** si hay personas en las actividades, no va la tarjeta «Sin puestos requeridos». Cada equipo dice «5 sin responder», «Todos respondieron» o «Nadie asignado».
- **Personas de la reunión, con cambios sin publicar:** quien edita lee «Hay cambios sin publicar. En Programa figura 10:30–12:50.» bajo las pestañas. La hora va solo si cambió, y el día también.
- **Recursos, «＋» de una canción:** el aviso nombra la reunión y ofrece «Deshacer». Si alguien cambió la reunión mientras tanto, no quita nada y lo dice.
- **Reportes › Puntualidad:** las diferencias van con palabras («42 min antes», «12 min menos», «En hora», «Lo previsto»), nunca con signo.

## Textos de «Cómo funciona» — 30/12/2026

Aprobados por el propietario sobre la tabla de antes y después. El texto vigente es el del código; estas son las decisiones:

- **La ayuda nombra lo que la pantalla muestra:** los estados y botones se citan con su nombre exacto («Nuevo», «Usar una formación»). Si cambia el botón, cambia la ayuda.
- **Tareas** y **Ajustes › Aplicar a reuniones existentes** van como término y explicación, una consecuencia por término.
- **Editar contacto** no lleva ayuda: solo la ve quien ya puede editar.
- **Personas de la reunión** dice que los puestos se ven al instante y el contenido de cada equipo, al publicar.
- **El rol** se escribe «Coordinador de reunión», nunca «el Coordinador» solo.
