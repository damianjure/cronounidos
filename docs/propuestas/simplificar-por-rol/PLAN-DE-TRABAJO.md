# Simplificar por rol: plan de trabajo y reglas

Punto de retomada si se corta la sesión (20/12/2026). Rama `claude/boceto-simplificar-por-rol-b503aa`, creada desde `claude/heuristic-cannon-41975b` (PR #555, sin fusionar). **Es diseño, no código: nada de esto está aprobado.**

## Pedido del propietario (20/12/2026, textual)

> «prepara un boceto manteniendo lo bueno de lo que hicimos hasta ahora. Hace un boceto con wireframe de mediana Fidelidad, los que necesites, uno para cada rol. Lo chequeamos. Estoy dispuesto a escuchar cosas que me sumen. Revisa las decisiones tomadas, las decisiones que vos tomes, pasalas por un auditor y por juez A y juez B que lean y que cumplan y que auditen lo que decís. Más que nada para tener una idea, porque yo ya vengo medio quemado con esto hace meses y una idea concreta me ayudaría. Rediseña lo que tengas que rediseñar, no hay problema, pero ya sabes lo que yo necesito de la app, me parece. Creo, y si no, haceme un preguntas y respuestas y yo te lo termino de aclarar.»

## Reglas

- UNA idea concreta, en palabras simples. Rioplatense, corto, una pregunta por vez. El propietario solo ve el último mensaje del turno.
- No se toca código de la app, base, migraciones, `DESIGN.md` ni `DECISIONS.md`. Sin push ni PR. Commits locales solo de esta carpeta, sin atribución a IA.
- Wireframes a 360 px, textos reales de la app, nombres ficticios, colores leídos de `src/app/tokens.css`. Aire 12/8/20, filas de 44 px o más, texto mínimo 14.
- No dibujar como nuevo lo que ya existe, y decir qué decisión anterior cambia cada propuesta, con su fecha.
- Se conserva: el vivo («Ahora», «Sigue», «Te toca»), indicaciones plegadas por equipo, barra de 4 según el rol, permisos y privacidad, el editor.
- Tareas pesadas por `vigia-run.py`; si pasan de 2 minutos, preguntar «¿Activo el vigía?».
- Revisión, una sola ronda: primero el auditor (cada afirmación contra código y documentos), después `jd-judge-a` y `jd-judge-b` en paralelo, con rutas de archivos y sin resumen. Se corrige lo confirmado y se cuenta qué quedó en desacuerdo.

## Lo leído hasta acá

- **Reuniones ya está unificado:** una entrada con Calendario y Lista (10/12); la cobertura del mes quedó solo en Calendario (18/12). No se propone cambiarlo.
- **Recursos ya está unificado** en «Más» (25/11) y Música y Material ya son pestañas de la reunión.
- **Lo que sigue repetido:** un mismo turno se contesta en Inicio, Responder y la reunión, y Avisos lo repite con un enlace a Responder; un pedido aparece en Inicio, en Responder y en Avisos, pero se contesta en Pedidos; las notas viven aparte. Dos contadores distintos (campana y Responder).
- Responder ya junta turnos, invitaciones, pedidos, disponibilidad y feedback en tres pestañas: la bandeja parte de ahí.

## Evidencia de cada afirmación

- Barra y «Más» por rol: `src/lib/nav.ts`, `src/app/mas/page.tsx`. La campana: `notice-bell.tsx`.
- Responder y sus tres pestañas; los pedidos salen como filas que abren `/pedidos`: `src/app/(interno)/respuestas/`.
- Avisos enlaza los turnos a Responder; los cambios entre integrantes están apagados (`MEMBER_SWAP_PROPOSALS`): `src/app/(interno)/avisos/`, `src/lib/notifications/`.
- Quién envía y quién contesta notas y pedidos: `src/app/(interno)/notas/`, `src/app/(interno)/pedidos/`, `docs/DECISIONS.md` (16/11/2026).
- Borradores por aprobar (`list_pending_reviews`): `src/app/(interno)/mi-area/`, que Coordinación y Admin no tienen en el menú; les llega también por aviso.
- Ocho respuestas viejas con tres botones cada una en Responder: `docs/PENDIENTES.md` (20/12/2026).
- El número de pendientes en la barra se aprobó el 16/11/2026 y no se construyó: `docs/DECISIONS.md`.
- Bloques de Inicio: `src/app/(interno)/inicio/`.

### Preparar la reunión (sumado el 20/12/2026 a pedido del propietario)

Pedido: «termina esa parte […] lo de la música y multimedia […] el tema de mensajes y el tema de armar reuniones también, igual eso se modificó y no sé si lo cambiarías, y el tema de armar equipos y dejarlo armados. Dame una opinión de eso». «Mensajes» se interpretó como el mensaje de la prédica; los mensajes entre equipos son la Bandeja.

- Pestañas solo con contenido: `musicaMaterialTabs` y `withMaterialAccess` en `src/lib/meeting-nav.ts`.
- Camino de hoy al setlist vacío: `src/components/material/materials-library.tsx`; `/mi-area` no enlaza al setlist ni al material.
- Mensaje: se crea en `src/components/contenidos/contenidos-view.tsx`; el editor solo elige (`catalog-choices.tsx`), mientras que los enlaces ya se crean ahí (`paste-link.tsx`).
- Diapositivas del mensaje (`slides_url`): solo en Contenidos (`by-meeting-view.tsx`, `contenidos-view.tsx`), que pide `can_edit_meetings`. Quién puede leer un mensaje: `20261119090000_pastor_lee_mensajes.sql`.
- Formaciones: `team-formations.tsx` (guardar) y `team-availability.tsx` (consultar, con fechas a elegir).
- Qué se copia con una reunión: `copy-parts.tsx`.
- Pedir algo desde Material con la reunión ya puesta queda en `docs/PENDIENTES.md` («Materiales, cambio más grande», 10/12/2026); no se dibuja.
- Las diapositivas pasarían como un enlace de la actividad (`add_block_link`). Hoy `get_material` no lista una actividad que solo tiene enlaces: hace falta una migración y `rls-reviewer`.

## La idea (borrador)

**«Inicio me dice qué hago, la Bandeja junta todo lo que me piden o me avisan, y la Reunión tiene todo lo de esa fecha.»**

1. Bandeja = Responder + Avisos (campana) + Notas + Pedidos: «Para responder», «Para leer», «Enviado». Un solo número: lo que espera respuesta o pide hacer algo. El detalle vigente está en `README.md`.
2. Inicio en tres bloques como máximo: Ahora, Para hacer, Tus fechas.
3. Barra: Inicio · Bandeja · (Reuniones o Equipo) · Más. El Pastor y el Integrante pasan a Reuniones; «Mi servicio» queda a un toque desde Inicio y «Más».
4. No cambian: reunión, vivo, editor, Equipo, Calendario/Lista, Recursos.

## Pasos

1. [x] Leer reglas, decisiones, menú y pantallas.
2. [x] Verificar contra el código: tipos de aviso, quién envía notas y pedidos, dónde se ve la campana, pestaña Materiales, cuentas por aprobar.
3. [x] `generar.mjs` → `index.html` (wireframes por rol, hoy y propuesta) y `README.md` (una página).
4. [x] Auditor y corrección.
5. [x] Jueces A y B, corrección única, resultado en el README.
6. [x] Mirar a 360 px y escritorio, claro y oscuro; commit; mostrarlo.
