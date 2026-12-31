# Revisión de textos — 21/12/2026

**Aplicada el 21/12/2026** (el propietario aprobó todo). Diferencias con la tabla: «{n} pendiente(s)» lleva singular; en Tus tareas de la reunión el error sigue diciendo «Volvé a abrir la reunión para reintentar», porque no hay botón para reintentar; el aviso sin conexión de responder dice «Sin conexión. Tu respuesta no se guardó. Reintentá.», sin «Tus datos siguen acá»; D2 se aplicó después, el mismo día: las dos pantallas dicen «Faltan N responsables».

Propuesta original: Se revisaron todos los textos visibles de `src/app`, `src/components` y `src/lib` con las reglas de DESIGN.md: «Texto explicativo», «Cómo compactar un texto largo» (las 6 preguntas y el tope de 100 caracteres) y «Vocabulario vigente». Los textos que ya están dentro de un «Cómo funciona» cerrado no se tocan salvo por vocabulario.

Cada fila tiene un ID: aprobá por grupo («A entero»), por fila («B4, B9») o con excepciones («B entero menos B18»). Donde dice «→ Cómo funciona», la explicación no se pierde: pasa al pliegue de esa pantalla.

## A · Vocabulario: rompen reglas ya escritas

| ID | Dónde | Antes | Después | Regla |
|---|---|---|---|---|
| A1 | `meeting/personas-participants.tsx:166` (botón) | Confirmó | Confirmado | Un estado, un nombre |
| A2 | `meeting/personas-participants.tsx:137` | Confirmó {persona} | Lo confirmó {persona} | Igual que el aviso de Bandeja |
| A3 | `meeting/positions-missing.tsx:252` | Por confirmar | Pendiente | Un estado, un nombre |
| A4 | `meeting/team-faces.tsx:67` | {n} por confirmar | {n} pendientes | Un estado, un nombre |
| A5 | `lib/meeting-summary-attention.ts:104` | Por confirmar | Pendiente | Un estado, un nombre |
| A6 | `lib/editor/publish-preview.ts:79` | {n} por confirmar | {n} pendientes | Un estado, un nombre |
| A7 | `lib/creation-preview.ts:44` | {personas}, por confirmar | {personas}, pendientes | Un estado, un nombre |
| A8 | `editor/copy-parts.tsx:72` y `editor/duplicate-sheet.tsx:66` | Las personas quedan por confirmar, salvo quien ya dijo que puede ese día. | Quedan pendientes, salvo quien ya dijo que puede ese día. | Un estado, un nombre |
| A9 | `meeting/personas-summary.tsx:32` | Nadie confirmó | Sin confirmados | Un estado, un nombre |
| A10 | `not-found.tsx:6` | …consultá con administración si necesitás acceso. | …pedile acceso a Admin. | «Admin» es el rol |
| A11 | `personas/actions.ts:142` | …Consultá con administración. | …Hablá con Admin. | «Admin» es el rol |
| A12 | `administracion/reportes/page.tsx:87` y `diagnostico/page.tsx:130` | Solo para administración. | Solo para Admin. | «Admin» es el rol |
| A13 | `feedback-form.tsx:26,75` y `bandeja/feedback.tsx:49` | lo leen administración y vos | lo leen Admin y vos | «Admin» es el rol |
| A14 | `availability/availability-calendar.tsx:142` y `add-days-form.tsx:63` | Solo la ven {vos} y administración. | Solo la ven {vos} y Admin. | «Admin» es el rol |
| A15 | `respuestas/availability-view.tsx:216` | …consultá con administración. | …hablá con Admin. | «Admin» es el rol |
| A16 | `app/error.tsx:22` | …avisale a la persona que administra Crono US. | …avisá a Admin. | Fórmula de errores |
| A17 | `calendario/page.tsx:93` | Necesitás permiso de agenda o planificación para ver el calendario. | No tenés permiso para ver el calendario. Pedíselo a Admin. | «Planificación» no es rol |
| A18 | `lib/editor/server.ts:20` | Necesitás un perfil Editor o permisos de planificación completos para editar cronogramas. | No tenés permiso para editar esta reunión. Pedíselo a Admin. | «Planificación» no es rol |
| A19 | `respuestas/availability-view.tsx:30` | Listo. Quienes planifican verán que podés esos días. | Listo. Coordinación verá que podés esos días. | Igual que el aviso de al lado (:29) |
| A20 | `respuestas/availability-view.tsx:290` | Marcá los días en que podés servir. Si hay alguno en que no podés, cargalo aparte. Quien planifica lo verá antes de asignarte. | Marcá los días en que podés servir. Coordinación los ve antes de asignarte. | «Planificación» no es rol; la 2.ª frase la dice el botón de abajo |
| A21 | `respuestas/availability-view.tsx:291` | …Quien planifica lo verá antes de asignarla. | …Coordinación los ve antes de asignarla. | «Planificación» no es rol |
| A22 | `directory/access-forms.tsx:85` | El resultado del envío no está confirmado. Reconciliá la cuenta en Supabase Auth antes de reenviar; la persona no se recreará. | No sabemos si salió el correo. Avisá a Admin antes de reenviar. | Sin «Supabase» ni «Auth» |
| A23 | `live/use-live-sync.ts:346` | Realtime no disponible. La consulta periódica sigue activa; podés sincronizar manualmente. | Sin conexión en vivo. La pantalla se actualiza cada 10 s. | Sin términos técnicos (el sondeo es de 10 s, `POLL_MS`) |
| A24 | `live/use-live-sync.ts:230` | No se pudo sincronizar. Se conserva la última lectura; no se encolan operaciones offline. | No se pudo sincronizar. Ves lo último que cargó. | Sin términos técnicos |
| A25 | `live/live-console.tsx:428` | Acceso no autorizado o reunión no disponible. No se conserva información en pantalla. | No podés ver esta reunión. | Palabra común |
| A26 | `live/live-console.tsx:952` | Lo cierra el Coordinador de reunión o Admin. Pedile a un líder que cierre la reunión. | Lo cierra el Coordinador de reunión o Admin. | «Líder» no es rol y repite |
| A27 | `lib/action-history.ts:166-173` (Historial, 5 textos) | …repertorio… | …setlist… | «Setlist», no «Repertorio» |

## B · Textos a la vista: largos, repiten o explican el sistema

| ID | Dónde | Antes | Después | Pregunta |
|---|---|---|---|---|
| B1 | `team/team-formations.tsx:36` (Formaciones) | Una formación es un nombre y las personas que la integran con su función. Al preparar una reunión podés «Consultar a esta formación»… (≈250) | Se borra a la vista → Cómo funciona | 2 |
| B2 | `team/team-availability.tsx:321` | A cada persona le llega la consulta con su función de la formación. Nadie queda asignado hasta que responde que puede. | Nadie queda asignado hasta que responde. | 2 |
| B3 | `team/team-availability.tsx:355` | Personas que marcaron por su cuenta los días en que pueden servir. Es un aviso, no una asignación. | Se ofrecieron por su cuenta. No es una asignación. | 1 |
| B4 | `directory/contact-form.tsx:35` | Opcional. Estos datos no crean una cuenta ni envían correos. Admin y el Coordinador de reunión pueden editarlos; responsables solo pueden consultar los de su equipo. | Opcional. No crea cuenta ni manda correos. (quién edita → Cómo funciona) | 2 |
| B5 | `directory/person-create-panel.tsx:631` | Guardar persona no envía invitaciones ni aprueba cuentas. El acceso queda solicitado hasta la aprobación administrativa. | Guardar no invita: el acceso queda esperando que Admin lo apruebe. | 4 |
| B6 | `directory/person-create-panel.tsx:310` y `contact-form.tsx:80` | Los contactos son opcionales y privados. No crean una cuenta ni envían mensajes. / …No se enviarán mensajes. | Opcionales y privados. | 1 (lo dice B4) |
| B7 | `personas/invitaciones.tsx:162` | Invitación vigente hasta el {fecha}. Con el mismo correo verificado, la persona queda habilitada sin un segundo paso, también si el acceso es de Admin. | Vence el {fecha}. | 1 (lo dice la frase de arriba, :97) |
| B8 | `share-program/share-program.tsx:216` | El PDF público siempre muestra lo mismo que el programa público: bloques públicos con horario y duración. | Solo bloques públicos, con horario y duración. | 1 |
| B9 | `music/worship-summary.tsx:119` | Es para Música: no bloquea el cierre de la pantalla ni el «Compartir». Compartir no depende de esto. | Solo para Música. No frena «Compartir». | 1 (se repite) |
| B10 | `music/worship-summary.tsx:98` | Sin enlace de YouTube ni de Spotify (secundario, opcional): … No hace falta para seguir: la lista queda como recordatorio. | Sin enlace de YouTube ni de Spotify. Es opcional. | 4 |
| B11 | `install-app.tsx:158` | Se agregará un icono para abrir Crono US como aplicación. No cambia tu cuenta ni tus permisos; los datos del equipo siguen necesitando conexión. | Suma un ícono para abrir Crono US. Necesita conexión igual. | 2 |
| B12 | `install-app.tsx:250` | La instalación requiere HTTPS (o localhost para pruebas). No habilita notificaciones. Sin conexión solo verías una copia de solo lectura de lo que ya abriste. | Sin conexión ves solo lo que ya abriste. | 4 (HTTPS/localhost es para quien programa) |
| B13 | `install-app.tsx:194` | Este navegador no ofreció un instalador automático. Podés usar su menú; si ya está instalada, puede que no aparezca la opción. | Este navegador no tiene instalador. Usá su menú. | 2 |
| B14 | `feedback-form.tsx:101` | No incluyas contraseñas ni datos sensibles de otras personas. El borrador permanece solo mientras esta página siga abierta. | No incluyas contraseñas ni datos privados de otras personas. | 2 |
| B15 | `feedback-form.tsx:26` | Respuesta enviada. El comentario lo leen administración y vos y, si avisaste a un equipo o a su responsable, también ellos. | Respuesta enviada. | 1 (quién lo lee se dijo antes de enviar, :75) |
| B16 | `team-choice.tsx:17`, `team-request-form.tsx:148` y aviso `:17` | Tres veces «no da acceso hasta que Admin o el responsable lo acepte». | Queda una: «Marcá tus equipos. Admin o su Responsable te aceptan.» Se borra la de :148; el aviso dice «Pedido enviado.» | 1 |
| B17 | `team-request-form.tsx:22` | No se creó ninguna solicitud nueva. Se retiran las solicitudes pendientes de los equipos desmarcados; si no había ninguna, nada cambia. | Se retiraron los pedidos de los equipos desmarcados. | 4 |
| B18 | `team-request-form.tsx:27` | Puede que esos equipos ya tengan una solicitud pendiente o que una solicitud anterior haya sido resuelta. No se confirmó un nuevo pedido. | Ya había un pedido para esos equipos. No se envió otro. | 4 |
| B19 | `team-request-form.tsx:154` | No seleccionaste equipos. Si confirmás, se retirarán tus solicitudes pendientes; no se enviará ningún pedido nuevo. | Sin equipos marcados, se retiran tus pedidos pendientes. | 3 |
| B20 | `songs/songs-library.tsx:224` | La biblioteca es para Coordinación, Admin y responsables de equipo. Las canciones de tus actividades se ven desde su cronograma. | Para Coordinación, Admin y Responsables. Tus canciones están en cada reunión. | 4 |
| B21 | `agenda/agenda-view.tsx:347` | Personas asignadas a esta actividad y visibles para tu cuenta. No es el directorio completo del equipo. | Solo las personas que tu cuenta puede ver. | 1 |
| B22 | `responsible-proposals.tsx:34` | El equipo no pasa a ser autónomo hasta que aceptes; si aceptás, vas a poder gestionar sus facultades y recibirás un resumen para revisarlas. | Si aceptás, gestionás sus facultades. | 2 |
| B23 | `unirse/page.tsx:52` | Para continuar, ingresá o creá tu cuenta. Con Google entrás directo; con correo y contraseña tenés que confirmar tu correo. Abrir este enlace no te suma a nada todavía. | Ingresá o creá tu cuenta para seguir. | 1 (los botones lo dicen) |
| B24 | `administracion/historial/page.tsx:64` | Quién hizo qué y cuándo. … Es solo de consulta: nadie borra el historial desde la aplicación. | Quién hizo qué y cuándo. (lo demás → Cómo funciona) | 2 |
| B25 | `administracion/reportes/page.tsx:182` | Reuniones cerradas desde el modo en vivo: horario previsto contra el real. Una actividad está a tiempo si duró hasta 1 minuto más de lo previsto. | Previsto contra real, en las reuniones cerradas en vivo. (el minuto → Cómo funciona) | 2 |
| B26 | `live/live-changes-panel.tsx:62` | Enviados al controlador, pendientes de aplicar. Los envió {persona}. Los equipos siguen viendo el programa anterior hasta que se apliquen. | Enviados por {persona}. Se ven cuando quien controla los aplique. | 4 |
| B27 | `cierre/feedback.tsx:38,45` y `live/live-console.tsx:999` | Tres veces «las solicitudes se generan diez minutos después del cierre». | Queda una en Cómo funciona; :45 dice «{n} respuestas de {m} pedidos.» | 1 |
| B28 | `lib/qr-invitation.ts:12` (QR) | Mostralo a la persona que tenés enfrente: escanea el código, crea su cuenta y entra con el rol ya puesto. Vale mientras… (≈230) | Para una sola persona. Vence a los {n} min o al cerrar. (lo demás → Cómo funciona) | 2 |
| B29 | `lib/member-faculties.ts:42` | Pone personas en los puestos, pide la disponibilidad del equipo y propone reemplazos. También le llega el aviso cuando alguien del equipo no puede. | Asigna puestos, pide disponibilidad y propone reemplazos. | 2 |
| B30 | `lib/member-faculties.ts:46` | Suma y quita integrantes del equipo. Quien se suma recibe acceso de Integrante y quien se quita lo pierde. | Suma y quita integrantes, con su acceso. | 2 |
| B31 | `lib/directory-invitation.ts:44` | No se pudo confirmar si el correo salió. Revisá la cuenta antes de reenviar; no se enviará otro correo automáticamente. | No sabemos si salió el correo. Revisalo antes de reenviar. | 4 |
| B32 | `lib/directory-invitation.ts:69` | Persona guardada. Falta configurar el servicio seguro de invitaciones; no se envió correo y podés reintentar esta solicitud. | Persona guardada. No se envió el correo: avisá a Admin. | 4 |
| B33 | `lib/directory-invitation.ts:166,182` | …El resultado del acceso no se pudo confirmar; verificá la solicitud antes de reenviar. No se borró ninguna cuenta. / Cuenta conservada; no se pudo registrar el acceso. Reintentá solo ese paso… | Persona guardada. No se confirmó el acceso: revisalo antes de reenviar. | 4 |
| B34 | `lib/directory-invitation.ts:172` | Esa persona ya tiene cuenta: no se envió un correo de alta. Va a ver el acceso la próxima vez que entre con ese correo. | Ya tiene cuenta: ve el acceso la próxima vez que entre. | 4 |
| B35 | `lib/staffing/model.ts:124` | Esa persona marcó que no está disponible ese día. Elegila de nuevo y escribí el motivo para asignarla igual. | No está disponible ese día. Para asignarla igual, escribí el motivo. | 4 |
| B36 | `lib/staffing/model.ts:127` | El motivo de la excepción debe tener entre 10 y 2000 caracteres, sin contar espacios al principio ni al final. | El motivo va de 10 a 2000 caracteres. | 4 |
| B37 | `lib/editor/model.ts:648` | No tenés permiso para publicar. El borrador no se publicó; pedile a quien publica que lo revise y lo publique. | No tenés permiso para publicar. Pedile a quien publica que lo revise. | 1 |
| B38 | `lib/live-actions.ts:262` | Esa persona no puede recibir el control: tiene que estar confirmada en esta reunión y tener permiso para operar en vivo. | Solo recibe el control alguien confirmado y con permiso de vivo. | 4 |
| B39 | `lib/availability/model.ts:10` y `availability-view.tsx:37` | Revisá las fechas: la final no puede ser anterior a la inicial, hasta 180 días por vez y no en el pasado. | Revisá las fechas: hasta 180 días, sin pasado y la final después de la inicial. | tope 100 |
| B40 | `lib/music/worship.ts:61` | El equipo del día es opcional: podés elegirlo ahora o dejarlo para después. Las canciones y las voces se cargan igual. | Es opcional: podés elegirlo después. | 4 |
| B41 | `lib/worship/day.ts:146,151` | Se abre en el editor de la reunión, sin crear otra. Si preferís una reunión nueva, seguí con «Siguiente». | Se abre en el editor, sin crear otra. Para una nueva, «Siguiente». | 4 |
| B42 | `lib/share.ts:31` | Compartir abre las opciones de tu teléfono y no confirma que el enlace haya llegado ni que lo hayan leído. | Compartir no confirma que llegó. | 2 |
| B43 | `profile-form.tsx:124` | JPG, PNG o WebP. La achicamos antes de enviarla. Sin marcar, la ve solo Admin{…}; marcada, la ven quienes tienen cuenta en tu organización. | JPG, PNG o WebP. Sin marcar la ve solo Admin{…}; marcada, toda la organización. | 1 |
| B44 | `change-password-form.tsx:63` | Al menos 10 caracteres. Una frase larga es mejor que una clave con símbolos. Evitá tu nombre, tu correo y las claves comunes. | Mínimo 10 caracteres. Una frase larga es mejor. (igual que `auth-form.tsx:240`) | 1 |
| B45 | `contenidos/contenidos-view.tsx:466` | El catálogo se actualizó, pero quedó una limpieza de archivo pendiente. Podés reintentar sin perder el cambio. | Se guardó, pero falta limpiar un archivo. | 1 (el botón dice «Reintentar limpieza») |
| B46 | `editor/meeting-editor.tsx:529` (confirmación) | Se quita del borrador junto con lo que tiene. Podés deshacerlo desde el aviso que aparece después. | Se quita con lo que tiene. Podés deshacerlo. | 1 |
| B47 | `editor/detail-panel.tsx:540` | La ven quien opera el vivo y todas las personas que sirven en la reunión. Máximo 140 caracteres. | La ven el vivo y quienes sirven. Hasta 140 caracteres. | 4 |
| B48 | `editor/new-meeting-form.tsx:575` | La fecha no coincide con los días de esta reunión habitual. Podés continuar tras revisarla. | Esa fecha no es un día habitual de esta reunión. | 1 |
| B49 | `live/live-console.tsx:875` | Te ofrecen el control del vivo. Hasta que aceptes, lo sigue teniendo quien lo cedió. Vence en {n} s. | Te ofrecen el control del vivo. Vence en {n} s. | 1 |
| B50 | `live/live-console.tsx:1606` | La persona que elijas recibe el control del vivo cuando lo acepte. Hasta entonces lo seguís teniendo vos. | Lo seguís teniendo hasta que lo acepte. | 1 |

## C · Errores: una sola fórmula (decisión)

DESIGN.md fija «No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.», pero solo 8 lugares la usan. Hay unas 30 variantes («No se pudo guardar. Intentá de nuevo.» ×8, «…Probá de nuevo.», «…Intentá nuevamente.», «…Reintentá.», «…revisá los datos o intentá nuevamente») y cuatro verbos para lo mismo: «Probá de nuevo» (51), «Reintentá» (18), «Volvé a intentar» (22) e «Intentá de nuevo» (29).

- **C1.** Los errores de guardado por red pasan todos a la fórmula de DESIGN.md. Los que avisan algo propio (permiso, dato repetido) conservan esa parte y cierran con «Reintentá».
- **C2.** Los de carga pasan a «No se pudo cargar {qué}. Reintentá.»

## D · Pendientes ya anotados que esta revisión toca

- **D1.** «Usá la cobertura por equipo» nombra una vista que no existe, y falta decidir «Ver actividades» → «Ver» (PENDIENTES, 04/12/2026).
- **D2.** «Para completar» y «9 de 9 con responsable» cuentan lo mismo (PENDIENTES, 12/12/2026).

## E · Por qué se escaparon (propuesta)

`tests/vocabulario-estados.test.ts` solo revisa los mapas de etiquetas (`STATUS_LABEL`, `answerChip`…), no los textos escritos a mano en los componentes; por eso pasaron «Por confirmar» y «Confirmó». **E1:** sumar un test que busque en `src/` las palabras prohibidas del Vocabulario vigente («Por confirmar», «Confirmó», «administración» como rol, «planifica», «Supabase», «Realtime»), con excepciones explícitas para los identificadores.

## Qué no se tocó

- Los textos dentro de «Cómo funciona» (están bien plegados), salvo por vocabulario.
- La pantalla de Diagnóstico (p95, métricas): es para Admin y usa términos de medición a propósito.
- `setup-notice.tsx`, `demo/` y el modo práctica: solo se ven sin configurar o en pruebas.
- «No disponible» en la disponibilidad por fecha, que la regla permite.
