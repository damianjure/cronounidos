# V2 E20 · Feedback y repertorio

Objetivo: el feedback llega a quien corresponde (observaciones, menciones, participación parcial) y las canciones se ven y corrigen como pide el acta. Rama `claude/v2-e20-feedback-repertorio-19e05f` (worktree desde `main`, E15 fusionada). Plan: `docs/V2-PLAN-ETAPAS-12-21.md` §11. Pruebas de base: PGlite (`npm run test:rls`).

## Specs

Citas textuales del acta tal como las copia el plan (§11).

- **S1 Observación:** acta L237 «Acción para que personas autorizadas que no editan el programa envíen una observación sobre la reunión o un bloque, dirigida a Programa y Administración. Nombre propuesto "Enviar una observación" […] Es un envío **sin ida y vuelta** y no modifica el borrador por sí mismo. Mantener separado del feedback privado posterior a la reunión y del canal de mensajes.»
- **S2 Menciones:** acta L241 «Quien envía feedback puede mencionar con `@` a un Responsable de equipo […] El Responsable mencionado puede leer todo el envío y Administración también puede leerlo. Es una excepción nueva al contrato anterior». L255 «puede mencionar al equipo por su nombre con `@`, por ejemplo `@Sonido`. Administración y las personas del equipo mencionado que trabajaron en esa reunión pueden leer el envío». L257 avisos y deduplicación. L263 «Si no menciona equipo ni Responsable, solo lo leen la persona autora y Administración.» L265 acceso histórico.
- **S3 Participación:** acta L247 «quien trabajó parte de la reunión y después se retiró también recibe la solicitud de feedback». L249 «el Responsable del equipo puede registrar quiénes trabajaron […] Si una persona estaba confirmada y nadie corrige su participación, se la considera participante. Después del cierre se puede corregir el registro». L251 «alcanza con marcar "Participación parcial" […] Si se corrige que alguien no trabajó, se retira su solicitud pendiente […] Si se reconoce que sí trabajó después de los diez minutos, se crea entonces la solicitud». L253, L259.
- **S4 Sonido y Sonido Stream:** acta L130 «Sonido y Sonido Stream vean las canciones desde la carga, sin esperar al compartir. Para Sonido Stream el propietario confirmó letra, tonalidad y enlaces.» L132 «Multimedia puede ver nombre, letra y enlaces desde la carga. Sonido puede ver todos los datos musicales, incluidos nombre, letra, tonalidad, enlaces y cifrados. Las notas internas privadas de Música mantienen la regla de privacidad».
- **S5 Corrección de letra:** acta L1727 «reflejar automáticamente la corrección en los repertorios de reuniones futuras o en curso […] no implica actualizar automáticamente los demás campos ni alterar reuniones ya terminadas. Mostrar en las letras cargadas una acción con icono para copiar la letra completa al portapapeles». L1729 terminadas conservan. L1731 durante el vivo: aviso a Multimedia, Sonido y Sonido Stream; «Letra actualizada»; historial.
- **S6 Revisión de Multimedia:** acta L1744 «avisar a Responsables de Multimedia y a personas de Multimedia asignadas a la reunión […] Ofrecer "Ya revisé el cambio"». L1746–1750 «Revisé la letra» y «Actualicé en ProPresenter» (la segunda da por revisada); nueva corrección vuelve a pendiente; sin opción «No requiere actualización en ProPresenter».
- **S7 Repertorio previo:** acta L1701 «Un repertorio preparado antes de existir la reunión se vincula y comparte automáticamente con los equipos autorizados cuando se crea la reunión correspondiente. Esto no publica automáticamente la reunión». L1735–1740 (base o fecha concreta; sin plantillas de repertorio; varias reuniones → elección; fallo parcial reintentable).
- **S8 Agregar canción:** acta L1686 «si se confirma que se guardó en biblioteca pero falló el agregado al repertorio, informar ese resultado parcial y ofrecer "Reintentar agregar" sin crear otra canción». L1702 repetir con advertencia. L1703 falta de letra advierte sin impedir. L1847 «"Letra copiada", solo tras éxito comprobado».
- **S9 AGENTS.md:17 (P14, 12/11/2026):** el texto privado del feedback lo leen también los destinatarios mencionados, con entrada en `DECISIONS.md` y verificación independiente.

Reglas del propietario: no push/PR/merge; nada a producción ni consulta a producción sin «sí» explícito; solo base local (`supabase migration up --local`, nunca `db reset`); datos ficticios; no tocar archivos de E18 (tareas y asignación, `20261124…`). Migraciones con prefijo `20261126…`. No entran: mensajes del Pastor, ProPresenter (solo la marca manual), recordatorios de letras.

## Tasks

| T | S | Ruta | Estado | Commit |
| --- | --- | --- | --- | --- |
| T10a | S9 | inline · verificación independiente | hecha | e674d3d |
| T1 | S1 | inline · rls-reviewer | hecha | 6a4dfe5, e8b2c61 |
| T2 | S2 | inline · rls-reviewer · verificación independiente | hecha | 6a4dfe5, cae569f |
| T3 | S3 | inline · rls-reviewer | hecha | 652bb74, e8b2c61 |
| T4 | S3 | inline · rls-reviewer | hecha | 652bb74 |
| T5 | S4 | inline · rls-reviewer · verificación independiente | hecha | e94a4fb |
| T6 | S5 | inline · rls-reviewer · verificación independiente | hecha | 7024a19, 9ec58ec |
| T7 | S6 | inline · rls-reviewer | hecha | 24fe9f3, d8903c0 |
| T8 | S7 | inline · rls-reviewer | hecha | 095f7cf, f590d1a |
| T9 | S8 | inline | hecha | 1c37c77 |
| T10b | docs | inline | hecha | este cierre |

## Log

- L1 (13/11/2026, pedido original de la sesión que me abrió): «Construí la etapa E20 «Feedback y repertorio» de Crono Unidos V2, definida en `docs/V2-PLAN-ETAPAS-12-21.md` §11 (requisitos S1–S6 y siguientes, tareas, archivos, datos, pruebas, riesgo). […] Abrí `odd/tasks/v2-e20-feedback-repertorio.md` antes del primer cambio de código (specs con citas textuales, tareas, log), con tests en RED antes de cada cambio y commits por unidad con tests y docs. Las migraciones son aditivas y usan solo el prefijo reservado `20261126…` […] NO hagas push, PR ni merge […] NO apliques migraciones a producción ni consultes la base de producción […] solo base local […] E18 corre en paralelo […] no toques sus archivos.»
- L2: Docker apagado al abrir (se verificará); las pruebas de base corren en PGlite.
- **Decisiones al implementar:** T9 no necesitó migración (`add_library_song` ya devuelve la canción existente); «Repetir con advertencia» no puede repetir una canción (clave (reunión, canción) y `save_repertoire`), solo avisa; «base» se interpreta como tipo de reunión; la página de participación es `cronograma/[id]/participacion`; algunas pruebas (acciones de T7, `feedback_mention_options`) se escribieron junto con el código.
- **Revisión de RLS** (`rls-reviewer`, 11 migraciones): sin hallazgos críticos ni altos. Corregidos en `20261126155000` y `20261126157000`: política `rehearsal_audience` en `advance_repertoires`; `live_lyrics_updates` solo da títulos de canciones compartidas a quien no es de Música/Sonido/Multimedia; `list_participation` valida el equipo contra la organización; el aviso de letra sale también con el vivo interrumpido. Quedan como observaciones: faltan pruebas de aislamiento entre organizaciones y de `anon` en los tests nuevos; sin tope de frecuencia en observaciones; `save_song_lyrics` no permite borrar la letra.
- **Verificación independiente** (T2, T5, T6, S9): CUMPLE, sin bloqueadores. Advertencias: avisos a todo el equipo de Multimedia/Sonido/Sonido Stream (confirmar con el propietario); dos sobrecargas de `submit_meeting_feedback` que deben mantenerse alineadas.
- **Cierre:** `npm run test:rls` en verde antes de los ajustes de revisión; `npm run check` ver STATUS. Riesgo: ítem 2 (feedback y canciones), ítem 1 (letras en copias compartidas), ítem 3 (`AGENTS.md:17`).

- L-cierre (13/11/2026, sesión de cierre): la rama se fusionó en `main` (PR #182) y sus migraciones `20261126…` figuran aplicadas a producción según el propietario (ledger 258/258; no vuelto a comprobar). Las líneas de arriba que dicen «sin push» o «sin aplicar» describen el momento en que se escribieron.
