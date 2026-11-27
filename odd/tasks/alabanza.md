# Alabanza: la arma Música y el programa solo la muestra

Rama `codex/alabanza` (desde `codex/reordenar-app`). Origen: pedido del propietario del 27/11/2026 y la ronda de decisiones de ese día (ver `docs/PENDIENTES.md`, sección «Pedido del propietario: "Alabanza"…»). Revisión de permisos previa: `gentle-ai-verify`, 27/11/2026.

## Specs

S1. **Fuente única.** Las canciones de la actividad Alabanza se cargan en el repertorio de Música de la reunión (`repertoire_items`). El programa solo lleva la actividad, de un tipo propio. Las reuniones ya armadas conservan lo que tienen en `block_songs`, sin migrarlo ni tocarlo.

S2. **Tipo propio.** El sistema reconoce la actividad por un **tipo guardado en la tabla de tipos de bloque** (`block_types.kind = 'worship'`, único por iglesia), **nunca** por el título y **nunca** por `meeting_blocks.kind`: el editor reinserta cada bloque en cada guardado sin ese campo (`20261014042412_meeting_editor.sql:66-67`), así que reconocerlo por ahí lo borraría en cada guardado. El título visible es editable y por defecto «Alabanza».

S3. **Voces principales: de una a tres por canción.** Hoy es una sola (`block_songs.lead_person_id`). Se guardan como ids de persona; el nombre se resuelve con los permisos de siempre, así que quien no puede ver nombres no los ve y sin error. Se sigue viendo como hoy.

S4. **Carga en Música.** Cargan el Responsable de Música y sus Integrantes, como hoy (`private.is_music_writer`), sin permiso nuevo por persona. Secuencia: (1) elegir el equipo de alabanza del día y marcar quién lidera —opcional, con aviso que deja hacerlo después—; (2) elegir las canciones en orden; (3) anotar las voces de cada canción; (4) al salir, el sistema muestra **qué canciones no tienen letra (resaltado, se pide cargarla ahí mismo)** y cuáles no tienen enlace de YouTube o Spotify (secundario, opcional), y se puede sumar una aclaración. La nota **no bloquea**: se puede cerrar, pero la llamada de atención por falta de letra **queda siempre**.

S5. **El OK es el «Compartir» que ya existe** (`repertoire_shared`, `private.is_music_lead` = Responsable de Música o Admin). Antes del OK la lista es un borrador de Música y el programa **no la muestra**. Después aparece en el programa y sale el aviso.

S6. **Aviso «alabanza habilitada».** Un tipo de aviso nuevo, con su valor de enum en un archivo de migración propio y anterior. Destinatarios: **siempre los Responsables de Multimedia**, más **la persona asignada ese día a la función «Letras»** de Multimedia si la hay. Multimedia recibe **solo** este aviso, no el general de «repertorio compartido»; el resto de la audiencia sigue recibiendo el general.

S7. **Si ese día no hay programa.** Música crea un programa **en borrador**, con el título armado según el día y el tipo de reunión («Reunión de domingo» es el ejemplo del propietario) y la actividad Alabanza ya puesta, sin canciones ni asignaciones. Cuando Coordinación arma ese día, la pantalla de nueva reunión **le ofrece retomar ese borrador**, para que no queden dos. Coordinación lo retoma con el editor que ya tiene, sin permiso nuevo.

S8. **La función de creación es estrecha.** Hoy crear un programa exige leer personas, editar el cronograma y más (`private.editor_allowed`); un Integrante de Música no pasa y reutilizar esa puerta le daría poder de más. La función nueva: solo Música, un único bloque Alabanza, sin canciones ni asignaciones, rechaza días con programa publicado o en vivo, rechaza ensayos, y un bloqueo evita dos creaciones simultáneas.

S9. **Lectura acotada para la tarjeta cerrada y «Sigue».** Se crea una lectura propia, **no** se reutiliza la copia compartida: esa lleva la letra completa y el artista, y pondría las letras en En vivo. La lectura nueva devuelve solo: posición, título, si tiene letra, enlaces de YouTube y Spotify, y las voces como ids. Nunca letra, artista, acordes ni nombres resueltos. El responsable del día sí va con el nombre resuelto (fue pedido).

S10. **La tarjeta cerrada del programa.** Muestra el título, «Responsable: …» (el del día) y **el listado de canciones siempre visible**. Cada línea lleva el título y una marca **solo si falta algo**: chip «Sin letra» (resaltado) y «sin voz» (suave). El pie (hoy «N canciones · M sin voz principal») abre el detalle: responsable, equipo y canciones con sus voces. La línea de personas de hoy («Carla D., Tomás B. +3») se muda al detalle. Elegida la variante A del wireframe `design/wireframes/alabanza/01-lista-en-la-tarjeta.html`.

S11. **Nada se ensancha.** Los acordes siguen privados de Música (`song_private`). El borrador nunca llega a las vistas públicas. Las reuniones viejas siguen leyendo `block_songs`.

## Tasks

- [x] T1 (S2, S9) Migraciones previas: valor de enum `alabanza_habilitada` en su archivo; `block_types.kind` con CHECK e índice único parcial por iglesia en su archivo. Commit propio.
- [x] T2 (S3) Varias voces por canción en la base, sin romper la lectura de una sola: tabla o columnas nuevas aditivas, con las pruebas de RLS de siempre. Commit propio.
- [x] T3 (S8, S7) `create_worship_draft_program`: función estrecha, idempotente, con bloqueo, rechazos y forma fija. Pruebas de RLS (cerrada a quien no es de Música, dos creaciones simultáneas, rechazo de día publicado/en vivo/ensayo). Commit propio.
- [x] T4 (S9, S10) `get_worship_view` (lectura acotada) y la tarjeta cerrada del programa con su listado, más «Sigue» leyendo de ahí en reuniones nuevas. Commit propio.
- [x] T5 (S4) Flujo de carga en Música: equipo del día y quién lidera, orden, voces, nota automática no bloqueante de letras y enlaces faltantes. Commit propio.
- [x] T6 (S6) Aviso «alabanza habilitada» al compartir, con los destinatarios decididos y Multimedia sin el aviso general. Commit propio.
- [x] T7 (S7) Oferta de retomar el borrador en la pantalla de nueva reunión, sin duplicar. Commit propio.
- [x] T8 (todas) Docs: `DESIGN.md` con la tarjeta y el flujo, `STATUS.md`, `PENDIENTES.md`, este tracker. Commit propio.

## Log

L1: «Que armes ahora lo de alabanza, pero bueno, que use se da opus como orquestador y por esta vez y después sigas con el profile que está hoy por hoy de NaN». Rama `codex/alabanza` creada desde `codex/reordenar-app` (que queda intacta con las 78 commits del reordenamiento). El orquestador cambió a `nan/deepseek-v4-flash` por cuota del bridge durante el arranque.

L2: Todo T1–T7 implementado y verificado en el padre el 27/11/2026. Commits: `b708f0e` (aviso y tipo de bloque), `feb2c45` (una a tres voces), `5ce3578` (borrador de Música), `c14fd6e` (lectura acotada, tarjeta y «Sigue»), `324fd48` (aviso `alabanza_habilitada`), `2c1ab7a` (ofrecer retomar el borrador), `81c8e69` (carga en Música), `565bd61` (el líder que marca Música es el de la tarjeta), `49f01cb` (lint, audiencia de ensayos y «Admin»).
L3: Verificación del padre: `npm run check` (build aislado `.next-check-alab`) con 5079 pruebas en verde y **un solo fallo ajeno** (`assignment-notice-extras` F2-14, hora-dependiente, ya confirmado fallando en `origin/main` limpio); `npm run test:rls` 161 archivos y 1821 pruebas con el mismo fallo ajeno; `tsc --noEmit` limpio.
L4: Dos defectos reales encontrados y corregidos al verificar, que las pruebas del worker no atrapaban: (a) `setState` síncrono dentro de un efecto en `use-worship-songs.ts` (error de lint, ahora el resultado se guarda con la clave del bloque y no se resetea en el efecto); (b) la guarda de la casa `team-rehearsals-visibility` exigía la política restrictiva de audiencia de ensayos en `meeting_song_leads`, que faltaba, y el vocabulario visible decía «Administración» donde va «Admin».
L5: Hueco cerrado por el padre: el líder que Música marca se guarda en `meeting_worship_team`, pero `get_worship_view` leía el responsable de la actividad del programa; la tarjeta mostraba otro nombre. Ahora pri­mero el líder marcado (visible para la audiencia de la reunión, igual que antes el responsable de la actividad) y, si no hay marca, el de la actividad. Las voces siguen viajando como id.
L6: Decisiones técnicas tomadas al construir: equipo del día y líder en tabla propia (`meeting_worship_team`) y no en `assignments`/`block_participants`, porque esas exigen el permiso del editor completo y reconciliarlas daría a un Integrante de Música poder de más; la aclaración de salida vive en `meeting_worship_note`; las voces en `meeting_song_leads` (aditiva, `block_songs.lead_person_id` intacta); «Letras» se resuelve por nombre normalizado en `public.roles` (no hay clave estable).
