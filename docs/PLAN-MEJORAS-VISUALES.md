# Plan: mejoras visuales (07/12/2026)

Quince mejoras visuales elegidas por el propietario sobre el lienzo [Crono Unidos — 8 mejoras visuales](https://claude.ai/artifact/11UrTxf9grpV6zmn3vY7pJ), donde cada una se compara con la pantalla actual («Hoy» frente a «Propuesta», a 360 px).

**Estado al 21/12/2026:** cerrado. E1 a E9 terminadas y publicadas (#321 fusionado el 08/12/2026; ajustes posteriores en #326, #327, #330 y #331). Lo único abierto es la opción 9 (marca propia), que el propietario hará más adelante. La paleta de este plan quedó reemplazada por «Grafito y Ciruela» (ver `DESIGN.md`): no reconstruirla desde acá.

**Aprobado el 07/12/2026.** Se aprobaron todas las opciones menos la 9 (marca propia), que el propietario hará más adelante. Ninguna necesita librerías nuevas.

## 1. Lo aprobado

| # | Mejora | Dónde |
|---|---|---|
| 1 | Inicio: la tarjeta de énfasis muestra la próxima reunión, qué te toca y a qué hora llegar; el resto pasa a una lista | `src/components/inicio/*` |
| 2 | Cabecera de la reunión: título 32/800, horario en números tabulares, estado con punto y acciones en una fila | `src/components/meeting/status-line.tsx`, `meeting-back.tsx` |
| 3 | Programa como línea de tiempo: la altura sigue la duración y una barra muestra cuánto está armado | programa de la reunión |
| 4 | Un color por equipo, siempre acompañado de su nombre | tokens `--team-*` y pastillas de equipo |
| 5 | Listas agrupadas por día en una superficie (Avisos) | `/avisos`, `/respuestas` |
| 6 | Una sola fila de pestañas en la reunión; los filtros pasan a chips; menú inferior con la sección activa marcada | `src/components/meeting/meeting-nav.tsx`, `.meeting-tabs` |
| 7 | Cobertura con anillo de progreso, caras y huecos por cada lugar libre | `team-faces.tsx`, `personas-summary.tsx` |
| 8 | Vivo de escenario: Ahora en grande, tiempo restante en 64 px con barra, Sigue con su nota | `src/components/live/live-console.tsx`, `stage-controls.tsx` |
| 10 | Tarjeta de énfasis en oscuro: marino con borde en lugar de `#b4c2d6` | `.dark` en `tokens.css` |
| 11 | Menos etiquetas en mayúscula: títulos de sección 18/800 con la acción a la derecha | regla nueva en DESIGN.md |
| 12 | Tres niveles de botón: principal, secundario y de texto; «volver» siempre de texto | `src/components/ui/button.tsx` (cva) |
| 13 | Un tono por persona en los avatares, calculado a partir del id | `src/components/avatar.tsx`, `.avatar` |
| 14 | Vacíos con ícono, pista y acción; esqueletos con la forma de la tarjeta real | `empty-state.tsx`, `page-skeleton.tsx`, `ui/skeleton.tsx` |
| 15 | La respuesta aparece en el botón: «✓ Confirmado» con «Deshacer»; el toast queda para lo que pasa en otro lado. **09/12/2026: se acepta como quedó** (aviso «Confirmaste…» con «Cambiar respuesta»; ver DECISIONS.md) | confirmar turno (`useOptimistic` de React 19) |
| 16 | Agenda pública con cabecera marino, serie, fecha y programa público visible | `src/components/public-agenda.tsx`, `src/components/agenda/*` |

## 2. Reglas de cada etapa

- Antes de tocar una pantalla: **Revisión de flujo** de DESIGN.md (entradas, repetidos, permisos por rol). Si hay hallazgos, se muestran antes de cambiar código.
- Colores solo en `src/app/tokens.css`, en claro y en oscuro, con contraste AA. `globals.css` se edita en bloques chicos, sin `prettier --write`.
- Para medir: `node scripts/medir-aire.mjs` a 360 px en claro y oscuro, `node scripts/auditar-diseno.mjs` y una mirada a **1280 px**. Los dibujos se hicieron solo a 360 px y el escritorio ya tuvo problemas de diseño.
- DESIGN.md se actualiza en el mismo commit que el cambio: lo aprobado pasa a vigente cuando se construye.
- `npm run check` en cada etapa y `npm run build` antes de fusionar. La e2e completa se corre una sola vez, al final.

## 3. Etapas

| Etapa | Contenido | Por qué en este orden |
|---|---|---|
| E1 · Base | 10 (oscuro), 12 (botones), 13 (avatares), tokens `--team-*` de la 4, regla de la 11 en DESIGN.md | Las pantallas se apoyan en esto; arreglarlo primero evita rehacerlas |
| E2 · Piezas compartidas | 14 (vacíos y esqueletos), patrón de lista agrupada de la 5, 15 (respuesta en el botón) | Son componentes que usan muchas pantallas |
| E3 · Inicio | 1, con la 11 aplicada | Es la pantalla que más se ve |
| E4 · La reunión | 6, después 2 y 3 | La 6 cambia la navegación: es la de más riesgo y va primero |
| E5 · Personas y cobertura | 7, con los colores de la 4 | Usa los avatares de E1 |
| E6 · Avisos | 5 | Lista agrupada de E2 |
| E7 · Vivo | 8 | Va aparte: se prueba con una reunión en curso |
| E8 · Agenda pública | 16 | Comprobar que el anónimo sigue viendo solo lo público |
| E9 · Cierre | Escritorio a 1280 px en todas las pantallas tocadas, e2e completa y publicación | Después corresponde la [revisión final en el celular](PLAN-REVISION-FINAL.md), que así revisa el aspecto definitivo |

## 4. Decisiones abiertas (se preguntan al llegar a la etapa)

1. **Color de los equipos (E1).** Los equipos los crea cada iglesia y la tabla no tiene color. Recomendado: 6 tonos fijos asignados a partir del id del equipo, sin migración. Alternativa: que Admin elija el color, lo que requiere migración y pantalla.
2. **Vivo siempre oscuro (E7).** El dibujo lo propone oscuro aunque la app esté en claro. Hay que confirmarlo con una prueba real en el salón. **Decidido el 08/12/2026 por el propietario: «En vivo va siempre oscuro».** Aplicado en `feat/vivo-oscuro`.
3. **Reunión con una sola fila de pestañas (E4).** Preparar, En vivo y Cierre hoy son rutas. Juntarlas con Programa y Personas exige revisar qué ve cada rol, para no mostrar una pestaña vacía.

## 5. Fuera de este plan

- 9 · Marca propia (logo, nombre «Crono Unidos» en todos lados, ícono de la app): la hace el propietario más adelante.

## 6. Estado y cómo retomar (actualizado el 08/12/2026)

~~**Frase para retomar:** «continuar con las mejoras visuales». Leer esta sección, después `odd/tasks/mejoras-visuales.md` hasta `## Log` y seguir con el primer paso pendiente de abajo.~~ Ya no hay nada que retomar: E1–E9 están terminadas y publicadas. Lo siguiente es la [revisión final en el celular](PLAN-REVISION-FINAL.md).

**Rama:** `feat/mejoras-visuales`. E1–E4 se publicaron a pedido del propietario el 07/12/2026 («Publicalo») en el PR #321, con `main` fusionado. Base: `2420f34`.

### Hecho

| Etapa | Commits | Qué quedó |
|---|---|---|
| E1 · Base | `dcd6816` | Tarjeta de énfasis oscura con borde, botón de texto y «Volver» como enlace, tonos de avatar, tokens `--team-*`, `--weight-heavy`, regla 11 en DESIGN.md |
| E2 · Piezas compartidas | `312d6dd`, `38f506a` | Vacíos con ícono, pista y acción; esqueletos con forma real; la respuesta aparece donde estaba la tarjeta de turno (opción 15) |
| Medición E1/E2 y auditoría | `fad805f`, `5280407`, `d9fc79b`, `ca9bb3e` | Huecos de Mi servicio y Personas de la reunión; fallas previas 3 a 9 de la auditoría (vacíos sueltos, enlace fuera de párrafo, títulos de 20 px, buscador `PillPicker` para elegir participante) |
| E3 · Inicio | `fada220` | Tarjeta de énfasis (opción 1) sin hora de llegada ni de fin, «Para hacer», «Próximas» con «Ver las N», títulos 20/800; la auditoría acepta el peso 800 |
| E4 · La reunión | `9fee9a7`, `5e30bf2`, `c1ebb24`, commit de la opción 3 | Una fila de pestañas que muestra solo lo que tiene contenido; filtros en chips; cabecera única con título de 30 px, hora y estado; menú de abajo marcado según el origen; programa como línea de tiempo con la barra «Armado» y el filtro en chips |

### Verificado

- Tests: 5654 pasan; typecheck, lint y formato limpios en lo tocado. `next build` compila.
- Medido en el stack local (Iglesia Demo Pasada) a 360 px, claro y oscuro, con admin, imus y nueva: `/inicio`, `/mi-servicio`, `/cronograma`, `/personas/<id>`, `/cronograma/<id>/personas`. Sin huecos fuera de regla y sin fallas de auditoría en Inicio (las de las otras pantallas se midieron antes de sus arreglos; ver abajo).
- Capturas revisadas: Mi servicio (vacíos) e Inicio a 360 claro/oscuro y a 1280.

- Ronda de verificación del 07/12/2026, con la app compilada:
  - `/cronograma/<id>/personas`, `/personas/<id>` y `/mi-servicio` a 360 px claro y oscuro: 0 huecos fuera de regla y 0 fallas de auditoría.
  - Buscador de participante de punta a punta: enviar vacío no deja; buscar «Cam», elegir y enviar guarda la fila y la lista la muestra. Se encontró la leyenda «Persona» en 16/400; quedó en 14/600 como las demás etiquetas (con test, y visto en el navegador).
  - Opción 15: «Confirmar» desde la tarjeta de Inicio abre «¿Confirmás que vas?» y, con «Sí, confirmo», queda «Confirmaste · Ensayo de mañana» con «Cambiar respuesta»; la base guarda «confirmed».
  - Inicio a 1280: la línea «Te toca» ocupa todo el ancho de la tarjeta.
  - Los datos de prueba se devolvieron a la semilla.

### Falta comprobar

1. La tarjeta ya respondida («Abrir reunión»): el propietario decidió el 07/12/2026 «Sí, siempre». Sale aunque «Para hacer» tenga cosas; verificada en el navegador con imus a 360 px: la tarjeta con «Abrir reunión» arriba y «Para hacer» debajo.
2. La e2e completa no se corrió: queda para E9, como dice el plan.

### E4 (07/12/2026, terminada)

- Hecha la opción 6. Decisión abierta 3: «Sí, ocultarlas». Hay una sola fila de pestañas, «Programa · Personas · Música · Material · En vivo · Cierre», y cada una sale solo si tiene algo; los filtros de Personas pasan a chips. Medido a 360 px en claro y oscuro con admin e imus: 0 fallas de auditoría. Se arreglaron dos cosas: «Cierre» quedaba cortado a 360 px y había 24 px entre el título y «Te toca». Visto también a 1280.
- Hecha la opción 2: una sola cabecera para Ver, Personas, En vivo y Cierre. El título va a 30/800 (decisión del propietario: «30», excepción a los 28 de la regla), seguido de «Lun 07/12 · 23:30» y el estado con punto, con el «⋮» en la fila del título. Medido a 360 px en claro y oscuro: 0 huecos fuera de regla y 0 fallas de auditoría; visto también a 1280.
- Hecho el resto de la 6. Dentro de una reunión, el menú de abajo marca la sección de origen (la misma de «‹») y, si no está en la barra, «Más». Visto en el navegador con imus (abierta desde Inicio, queda marcado Inicio también al cambiar de pestaña) y con admin. Detalle visto: el enlace de Inicio de admin a `/resumen` no lleva `?volver=inicio`, así que ahí se marca «Más»; ya era así con «‹ Crono».
- Hecha la opción 3 (07/12/2026). Revisión de flujo hecha antes del código (parcial: código y auditoría). «Armado» = actividades con responsable (propietario: «A»).
  - La altura sigue la duración: 3 px por minuto, entre 56 y 180 px. Con 2 px casi no se notaba.
  - La barra «Armado» solo la ve quien edita: medido, imus y el pastor veían «0 de 9», porque la base les oculta los responsables de otros.
  - Los chips del filtro no llevan números: con «(12)» no entraban a 360 px ni con el relleno mínimo. Es lo que mostraba el boceto de la auditoría.
  - Arreglado de paso: «Editar actividad» armaba `?volver=inicio?block=` y perdía el bloque y el origen.
  - Medido a 360 px en claro y oscuro con admin, rprog, imus y el pastor, en «Domingo completo» y «Encuentro · día 1»: 0 fallas de auditoría y aire en regla. A 1280, 2 fallas `espacio-44` en «Contenido por equipo» (`team-content-list`), que este cambio no toca. Los chips se probaron con clic y con teclado, y la dirección no cambia.
  - Pedido del propietario: «Si hay algo que la persona debe ver pone un símbolo de atención» y «Solo si entra y no rompe todo». Hechos con datos que ya existían: nota sin leer («Sin leer» y «Abrir nota») y tareas pendientes. Medido a 360 px en claro y oscuro con el Responsable de sonido (nota) y el de Multimedia (tareas): 0 fallas mías. Quedan 2 `boton-primario-fila` en «Terminar / Soltar», que ya estaban.
  - Revisión de capturas a pedido del propietario («hay doble línea y desbordes?»): arreglados la línea doble, el punto de color sobre la hora y «Cierre» cortado con cinco pestañas. Un barrido de desbordes con 6 roles a 360 y 1280 en tres reuniones dio 0; auditoría y contraste también en 0.
  - Quedan en PENDIENTES: «Hay cambios sin publicar.» en reuniones finalizadas y el origen desde Canciones y Mi servicio.
- ~~Lo próximo era E5 · Personas y cobertura (opción 7: anillo de progreso, caras y huecos por lugar libre, con los colores de equipo de la 4). Antes de tocar código, hacer la Revisión de flujo de esas pantallas y mostrar los hallazgos.~~ (Cumplido.)

### E5–E8 (08/12/2026, terminadas y publicadas en #321)

- **E5 · Personas y cobertura:** cada equipo del resumen muestra un anillo con «n/m», la línea de estado en palabras, quién falta («Voz 2», «Nadie confirmó») y hasta 4 caras o huecos con «+N». El color del equipo sale de `teamTone` y se repite como punto en el acordeón de Puestos.
- **E6 · Avisos:** la información se agrupa por día («Hoy · 2 nuevos») y la hora pasa a la línea de detalle, así el título entra en una línea. Los títulos de grupo pasan a 20/800.
- **E7 · En vivo:** el bloque actual usa la tarjeta de énfasis, con el reloj grande (`clamp(3rem, 17.8vw, 5rem)`). Con el tiempo pasado vuelve al texto normal. A ≤1023 px el título y los botones van en una grilla y no se pisan.
- **E8 · Agenda pública:** la próxima reunión muestra «El programa» (hora y actividad) con «Ver horario completo» como enlace. No hace falta una consulta nueva.
- **Medido** a 360 y 1280 px, en claro y oscuro, con admin, imus, rprog, rsonido y anónimo: 0 fallas propias, 0 desbordes y contraste en 0 en las cuatro pantallas.
- Lo que ya estaba y no se tocó quedó en PENDIENTES, en «Mejoras visuales E5–E8: lo que quedó».
- (Cumplido.) Lo próximo era E9.

### E9 · Cierre (08/12/2026, terminada)

- En escritorio los botones de la tarjeta destacada ya no ocupan todo el ancho: miden 192 px cada uno (mínimo 12rem). En el celular siguen apilados.
- Medido a 1280 px en claro y oscuro, en 12 pantallas, con admin, imus, rprog, rsonido y anónimo: no hay fallas nuevas, solo las ya anotadas en PENDIENTES.
- e2e completa: 174 pasan y 21 se saltean a propósito. Para que corriera hubo que arreglar los ayudantes de los tests: aprobaban usuarios sin marcar el perfil como completo, y desde el 03/11 Inicio los manda a «completar perfil». También se adaptaron dos tests al comportamiento actual de la app. Los tres tests que habían fallado pasan al repetirlos (12 de 12).
- **Plan terminado.** Sigue la [revisión final en el celular](PLAN-REVISION-FINAL.md), que se corre cuando el propietario dice «hacer prueba con celular».

### Siguiente

- **E1–E9:** terminadas.
- Decisión 2 (En vivo siempre oscuro): decidida el 08/12/2026 («En vivo va siempre oscuro») y aplicada. El PR #321 se fusionó a `main` el 08/12/2026 a pedido del propietario.
- Pendiente aparte, sin decidir: mostrar la hora de fin en la tarjeta de Inicio. El feed de asignaciones propias trae `ends_at`, pero usa 2 h cuando la reunión no tiene programa.

### Cómo medir (receta probada)

1. Tomar el lock compartido: `mkdir /tmp/crono-e2e.lock` (si existe, otra sesión está midiendo: esperar).
2. `colima start`; `DOCKER_HOST=unix://$HOME/.colima/default/docker.sock supabase start`.
3. Construir y servir con el entorno de la pasada: `set -a; source ~/.cache/cronounidos/pasada-env.sh; set +a; unset NEXT_PUBLIC_BASE_PATH; export APP_URL=http://127.0.0.1:3160 NEXT_BUILD_DIR=.next-medir`, luego `npx next build` y `npx next start -p 3160 -H 127.0.0.1` en segundo plano.
4. Sesiones de Playwright (admin, imus, nueva) a partir de las credenciales de semilla, sin imprimirlas; guardarlas fuera del repo.
5. Chromium de Playwright no está descargado: usar Chrome con un `--import` que agregue `executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE` a `chromium.launch` (archivo en `node_modules/.cache/medir/`, que se borra al terminar).
6. En zsh, pasar las rutas como arreglo (`R=(/inicio /mi-servicio)` y `"${R[@]}"`); una variable sin comillas no se parte.
7. Al terminar: parar el servidor, `supabase stop`, `colima stop`, `rmdir /tmp/crono-e2e.lock`, borrar `.next-medir` y `node_modules/.cache/medir`.
