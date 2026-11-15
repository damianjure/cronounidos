# Pasada en Android — Informe final (14/11/2026)

Prueba de toda la app en un Samsung SM-S911B (Android 16, Chrome 157, 411 px) conectado por cable a la Mac, con una organización ficticia completa («Iglesia Demo Pasada»: 21 cuentas, 8 personas sin cuenta, 6 equipos, 60 canciones, 9 reuniones). La segunda persona fue la Mac con emulación móvil. Safari (WebKit) se vio en el simulador de iPhone. Todo en local; no se tocó producción. Durante la pasada solo se registró; **no se arregló nada**. Detalle por etapa: `docs/informes/pasada-android-E0.md` a `-E12.md`; lista de control del 12/11: `revision-ux-2026-11-12-lista-de-control.md`.

## 1. Resumen: ¿está lista para un domingo?

**Casi, con un punto crítico.** El núcleo funciona: ingresar, permisos por rol (sin filtraciones en las pruebas negativas), armar y publicar el programa, confirmar y avisar «No puedo», pedidos y notas entre equipos, y llevar el vivo (iniciar, avanzar, mensajes, ceder el control entre dos dispositivos, bloqueo de pantalla). La accesibilidad automática da 0 violaciones en 16 pantallas, en claro y oscuro, y no hay desbordes horizontales. En Safari de iPhone se ven bien Inicio, editor, vivo y canciones, y mover actividades con el dedo anda.

Lo que habría que resolver **antes de un domingo real**:
1. **Vivo con corte de red:** al cortarse la conexión se pierde la capacidad de operar y no vuelve sola hasta que vuelve el servidor; no hay cola ni aviso de qué se perdió. (El dueño lo vivió con el cable.)
2. **Repertorio:** buscar una canción de la biblioteca da 404 (falta el prefijo `/crono`).
3. **Acciones destructivas sin red de seguridad:** «Eliminar nota y respuestas» no confirma; «Avisar que no puedo» se puede enviar sin motivo.

Cobertura: de 13 etapas, 10 quedaron «hecha (parcial)» y 2 completas; lo no probado está en §7. Las cinco tareas de UX con personas (E11 parte b) **no se hicieron todavía**.

## 2. Qué funciona (por etapa, con evidencia)

| Etapa | Funciona |
| --- | --- |
| E0 Entorno | Supabase local con 273 migraciones; línea base e2e con sesión: 139 pasaron, 0 fallaron, 21 omitidas. |
| E1 Cuentas | 24 pruebas: clave mala sin revelar el correo, registro con validaciones, verificación con paso intermedio, recuperar clave, unirse por enlace, rutas internas cerradas a cuentas pendientes y a quien no aceptó la oferta, permisos negados por llamada directa. |
| E2 Roles | Dar y quitar facultades (con pruebas negativas por UI, URL y llamada directa), aprobar ficha, niveles por equipo, suspender. |
| E3 Biblioteca | Canciones (búsqueda, etiquetas, paginación, duplicado), material, tipos de actividad con campos, roles generales, alta y baja de persona. |
| E4 Programa | Nueva reunión con serie, actividades con responsables y canciones, publicar con confirmación, cancelar, editor con 200 bloques en 1,5 s. |
| E5 Personas en reunión | Confirmar/deshacer, «No puedo» con aviso al Responsable, aprobar cambio entre dos, tareas, disponibilidad, calendario `.ics`. |
| E6 Comunicación | Pedidos entre equipos con respuesta visible, notas entre equipos con alcance correcto, ensayos, Inicio por rol. |
| E7 Vivo | Iniciar con aviso de reunión de otro día, avanzar, mensajes, ceder control (oferta de 120 s), «Solo ver» sin permiso, segundo plano y bloqueo de pantalla, cierre con confirmación. |
| E8 Después | Reportes con rango, historial filtrable (107 acciones), diagnóstico, configuración; Integrante y Responsable no acceden a rutas de administración. |
| E9 Público e instalación | Agenda pública sin sesión, enlace de reunión publicada, manifest y service worker, instalada como app, abre sin red mostrando asignaciones. |
| E10 Transversal | axe: 0 violaciones (16 pantallas × 2 temas); letra 150 % y apaisado sin desborde (simulados); teclado ordenado; red lenta ~3–4 s. |
| E12 Safari | Agenda, ingreso, Inicio, editor (arrastre táctil OK), vivo y canciones. |

## 3. Qué no funciona (defectos por severidad)

**Alta**
- **A1. Vivo sin conexión (E7).** Sin red la app lee y estima, pero no encola ni recupera sola; con el servidor otra vez alcanzable tardó ~8 s en volver, pero el dueño lo percibió como «perdí el control». Pasos: tomar el control, cortar la red, intentar «Siguiente».
- **A2. Repertorio: buscar da 404 (E3).** `src/app/(interno)/repertorio/[id]/page.tsx:433` usa `action=/repertorio/${id}` sin `/crono`. No se puede agregar una canción existente. Mismo tipo de falla que el ítem 49 del 12/11.
- **A3. Invitación por correo (E2).** En local el correo salió en inglés y su enlace aterriza en `/ingresar?error=enlace`. **A confirmar en producción** (plantilla de invitación del panel de Supabase frente a la del repo).

**Media**
- M1. «Eliminar nota y respuestas» elimina sin confirmar (E6, ítem 35).
- M2. «Avisar que no puedo» activo sin motivo (E5, ítem 29).
- M3. «Programa paralelo» crea otra reunión y navega sin avisar (E4, ítem 51).
- M4. Desde plantilla copia las personas sin preguntar (E4, ítem 52); duplicar deja la misma fecha y entra en la serie (ítem 14).
- M5. Sin conexión, las pantallas en caché muestran «Ingresar» con sesión iniciada; los datos de Personas (administración) quedan en el dispositivo; revisar al cerrar sesión (E9).
- M6. «Ceder a…»: la lista se carga recién al enfocar el selector e incluye a quien cede (E7).
- M7. Cierre del vivo: «23 h 19 min adelantado» al ensayar otro día (E7, ítem 46); mensaje de escenario persiste tras cerrar.
- M8. Mensajes del historial con códigos internos («control_handover») y diagnóstico con jerga («p95», «ms») sin gravedad (E8, ítem 42).
- M9. «Eliminar» persona en uso: error genérico sin decir dónde se usa (E3, ítem 56).

**Baja**
- Cuenta suspendida se ve igual que una nueva (E1-04); clave nueva sin aviso de éxito (E1-13); tras unirse por enlace no vuelve a la invitación (E1-17).
- Confirmaciones abre la reunión pasada (E5, ítem 28); un «Guardar» por bloque en Mi área (ítem 26).
- «Instalar app» visible aunque no se pueda instalar (E8, ítem 60); campana «3» sin nombre accesible claro (E10); objetivos <24 px en cronograma apaisado (E10); reloj del vivo parte y deja «·» suelto en Safari (E12).
- Respuestas HTTP 200 en rutas denegadas (el mensaje es correcto, el código no).

**Del entorno (no son de la app):** `_android.launchBrowser` de Playwright no responde (se usó CDP por `adb forward`); el reset local fue denegado una vez; desenchufar el cable pierde los túneles `adb reverse`; la base local estaba desfasada de las migraciones (3 fallas e2e que desaparecieron con `db reset`).

## 4. Qué mejorar (flujos y UX)

**Recorrido experto (Nielsen, ver `pasada-android-E11.md`).**
1. *Visibilidad del estado:* «Publicar» activo sin cambios (ítem 17); sin hora de «última copia» sin conexión; estado «adelantado» engañoso.
2. *Prevención de errores:* duplicar sin pedir fecha; plantilla que copia personas; «No puedo» sin motivo; «Cortar ya» junto a mensajes rápidos (ítem 45).
3. *Libertad y control:* confirmar antes de eliminar notas y de suspender cuentas; cerrar el diálogo al guardar una actividad (ítems 6, 8).
4. *Consistencia:* unificar vocabulario de permisos (Responsable/Integrante/Colabora/Consulta/Pastor; rol por área vs nivel de acceso).
5. *Lenguaje:* traducir códigos del historial; diagnóstico en lenguaje llano.
6. *Aprobar ficha y personas:* «Vincular con» con buscador, equipo y estado; resumen en vivo; aviso y vuelta a Personas al guardar (ítems 20–23).

**Con personas (E11 parte b):** pendiente. Hoja lista en `pasada-android-E11-tareas.md` (T1 armar y publicar el domingo, T2 avisar «No puedo», T3 cargar una canción, T4 sumar a alguien al equipo, T5 llevar el vivo).

**Lista de control del 12/11:** de los 60 hallazgos se revisaron ~50. Corregidos: 3, 4, 5, 11, 15, 16, 24, 33, 36, 41, 44, 49, 50 (y parciales: 7, 8, 13, 34, 37, 43, 46, 47, 55, 60). Siguen igual: 6, 14, 17, 26, 28, 29, 32, 35, 42, 45, 51, 52, 56 y 40. Sin ver o sin aplicar en local: 9, 12, 18–23, 25, 27, 30, 31, 38, 39, 48, 54, 57–59.

## 5. Qué no tocar

- La verificación de correo con paso intermedio («Confirmar mi correo»), que evita que un escáner consuma el enlace.
- Mensajes de acceso que no revelan si existe una cuenta ni un equipo.
- Redirección de cuentas pendientes y de ofertas sin aceptar; «No encontramos esta página» para rutas de administración.
- La oferta de ceder control con vencimiento y el «Solo ver» sin permiso de operación.
- La confirmación al publicar («Se avisará a N personas») y la casilla al cerrar el vivo.
- El editor con 200 bloques (1,5 s) y la ausencia de desbordes horizontales.
- Estados vacíos con llamada a la acción del repertorio; el aviso de duplicado de canciones.
- El arrastre táctil en Safari iOS (referencia para corregir Chrome Android).

## 6. Matriz rol × acción (lo probado)

Notación: ✔ permitido y funciona · ✖ denegado como corresponde · — no probado. Fuente: `ROLES-V2.md`; pruebas de nivel 1 (UI), 2 (URL) y 3 (llamada directa) donde se indica.

| Acción | Admin | Resp. Programa | Resp. equipo | Integrante | Pendiente / sin aceptar | Anónimo |
| --- | --- | --- | --- | --- | --- | --- |
| Ver agenda pública | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Abrir `/administracion/*`, `/feedback/admin` | ✔ | — | ✖ (Responsable) | ✖ | ✖ | ✖ |
| Dar/quitar facultades, aprobar ficha, suspender | ✔ | ✖ (llamada directa: `Forbidden`) | ✖ | ✖ | ✖ | ✖ |
| Armar y publicar programa | ✔ | ✔ | — | — | ✖ | ✖ |
| Operar el vivo | ✔ | ✔ (con facultad) | ✖ «Solo ver» | ✖ | ✖ | ✖ |
| Confirmar / avisar «No puedo» | ✔ | — | ✔ | ✔ | — | ✖ |
| Aprobar cambio entre dos personas | ✔ | — | ✔ | — | — | — |
| Enviar pedido / nota a otro equipo | ✔ | — | ✔ | — | — | ✖ |
| Cargar o editar canciones | ✔ | — | ✔ (Música) | — | — | ✖ |
| Leer `memberships` / `permission_grants` propios | ✔ | ✔ | ✔ | ✔ (solo suyos) | — | ✖ |

Celdas «—»: no se probaron; la matriz completa rol × acción **no se cerró** (ver §7).

## 7. Qué quedó sin probar y por qué

- **Aceptar la invitación** real (bloqueada por A3 en local), rechazarla, Pastor combinable, sucesión de Responsable, retirar integrante, eliminar cuenta, historial de facultades.
- **Contenidos y recursos:** editar/borrar canciones, recursos, playlist, series, mensajes.
- **Programa:** subbloques, mover (Chrome Android: error conocido), PDF y WhatsApp, «Qué cambia», participantes vs responsables, equipo por defecto al asignar.
- **Personas en reunión:** reemplazos, disponibilidad del equipo, vincularse a una persona, recordatorios disparados.
- **Comunicación:** menciones, archivar, vencimiento de avisos.
- **Vivo:** suplente, interrumpir y reanudar, vista escenario, «Salir» sin confirmar, corte de wifi real.
- **Posteriores a la reunión:** envío de feedback (abre a los 10 min del cierre), guardar la hora de recordatorios.
- **Accesibilidad:** TalkBack, letra grande y rotación reales del teléfono.
- **iOS:** instalación y modo sin red (piden `https`), iPad.
- **E11 parte b:** las cinco tareas con personas.
- **Producción:** plantilla de correo de invitación, ítems 12, 19 y 59 del 12/11.

## 8. Recomendaciones priorizadas

1. **Corregir el vivo ante corte de red** (A1): cola mínima o reintento visible, mensaje de qué se perdió, recuperar el control al volver. *Origen: E7.*
2. **Arreglar el prefijo `/crono` del buscador del repertorio** y revisar todos los `<form action="/…">` (A2). *Origen: E3.*
3. **Confirmar en producción la plantilla de invitación** y hacer que `/auth/confirm` tolere el enlace de Supabase o muestre un mensaje útil (A3). *Origen: E2.*
4. **Confirmar antes de eliminar notas** y exigir motivo de 3 caracteres en «No puedo» (M1, M2). *Origen: E6, E5.*
5. Avisar al crear programa paralelo; preguntar si copiar personas desde plantilla; pedir fecha al duplicar (M3, M4). *Origen: E4.*
6. Revisar la caché sin conexión: cabecera «Ingresar» con sesión y qué queda guardado al cerrar sesión (M5). *Origen: E9.*
7. Traducir códigos del historial y la jerga del diagnóstico (M8). *Origen: E8.*
8. Hacer las cinco tareas de UX con el dueño y 1–2 personas de la iglesia (T2 y T3 primero). *Origen: E11.*
9. Hacer una pasada corta con TalkBack, letra grande real y rotación física; y la aceptación de invitación en producción. *Origen: E10, E2.*
10. Corregir el arrastre táctil del editor en Chrome Android tomando el comportamiento de Safari como referencia. *Origen: E12 y pendientes del 14/11.*

## 9. Seguridad: revisión independiente

Revisión del agente `rls-reviewer` (solo lectura) de las dos dudas abiertas en E1/E2:

1. **Alcance de `/personas` y contactos: bien.** Un Integrante ve identidad y equipo de sus compañeros, los Responsables y Administración (`DECISIONS.md:600`); no ve contactos, cumpleaños ni notas. La política real (`private.can_view_directory_person`, migración `20261105020000_collaborator_people_directory.sql:4-30`) coincide, y los contactos van por `can_read_person_private` (`20261103091500_person_private_data.sql:114-116`). No hay permisos para el rol anónimo sobre `people`. Observaciones: (a) «10 personas · 6 equipos» es plausible con esa regla, pero si el interruptor «ver personas» del área está encendido el Integrante ve todo el directorio; no se verificó con la cuenta de prueba; (b) faltan pruebas de RLS que comparen el conjunto exacto de personas visibles para un Integrante (con el interruptor encendido y apagado) y que confirmen 0 filas de `person_contacts`, `person_birthdays` y `person_notes` (no se revisó si ya existen en `tests/integration/`).
2. **`create_member_link`: riesgo bajo, conviene corregirlo.** La función vigente (`20261122160000_invitation_reference.sql:11-26`) valida que el equipo exista y esté activo («Invalid team», :16-18) antes de comprobar el permiso («Forbidden», :19). Cualquier usuario autenticado puede distinguir un equipo activo de uno inexistente. Los UUID hacen inviable adivinarlos y solo se filtra la existencia, no datos. Recomendación: invertir el orden con una **migración aditiva nueva** (sin editar la existente) y agregar un test que verifique el mismo error con equipo existente e inexistente.

Pendientes que pasan a `PENDIENTES.md`: la migración del orden de validación, y las dos pruebas de RLS del directorio. El resto de lo visto no despertó dudas de seguridad; no se pidió refutación independiente por no haber hallazgos de seguridad adicionales.

## 10. Capturas para el relevamiento de UI

Se conservan **todas** las capturas en `docs/informes/pasada-android/` (Android: `E1`–`E10`; Safari iOS: `E12-*`). El índice por etapa y pantalla está en `docs/informes/pasada-android/INDICE.md`.

## 11. Datos y limpieza al terminar

Organización `pasada-android` y cuentas `@pasada.invalid` (`node scripts/fixtures/pasada-android.mjs --limpiar`; «Domingo completo» quedó cerrada, recargar con `--limpiar --cargar`), `supabase/config.toml` (restaurar desde la copia), túneles `adb reverse/forward`, dos apps instaladas en el teléfono, simulador de iPhone, tema del teléfono y clave de `rprog` cambiada en local.

## 12. Complemento: lo que se pudo cerrar después del informe (14/11/2026, tarde)

Hecho en el Mac (Chrome emulando móvil) como Admin, Responsable de Programa y Suplente. Capturas `R*-*.png` en `docs/informes/pasada-android/`.

- **Feedback (E8, ítem 31): funciona.** La solicitud de «Domingo completo» apareció a las 13:08 (10 min después del cierre); el Responsable de Programa la respondió («Todo bien» + comentario) y le queda «Respuesta enviada · No podés ver ni editar lo que escribiste». Administración ve «1 respuesta de 19 solicitudes», el conteo por tipo y quién respondió, incluidas personas sin cuenta («Pendiente»). Fricción: escribir «@Laura» a mano no menciona a nadie (hay que usar el selector «Mencionar con @»); no se aclara.
- **Recordatorios (E8): guarda y persiste** (17:00 → 18:00 tras recargar), pero **no muestra aviso de éxito**. Se dejó de nuevo en 17:00.
- **Invitación (E2, A3): el enlace con `token_hash` funciona.** `/auth/confirm?token_hash=…&type=invite` pasa por «Aceptar invitación» y lleva a «Elegir nueva contraseña» (`/actualizar-clave`). Por lo tanto el defecto A3 es **solo del correo local** (enlace implícito, en inglés): falta confirmar que la plantilla de producción usa `token_hash`. No se completó el alta con perfil y vínculo.
- **Vivo (E7), segunda tanda con «E4 Domingo nuevo»:** iniciar con «Confirmar inicio», avanzar con «Finalizar y avanzar», «Vista escenario» (pantalla completa con «Controles» y «Salir de vista escenario»), soltar el control («El vivo está sin controlador»), cerrar la reunión («Reunión cerrada · Cierre real 13:42 · Cerró Laura Méndez») y programar el feedback a los 10 min: **funcionan**. Hallazgos nuevos:
  1. **El selector «Suplente del control» solo ofrece «Sin suplente»** aunque hay cuentas con la facultad de operar en vivo (`produccion`, `iprogvivo`, `suplente`, `rprog`). No se pudo designar suplente.
  2. **«Tomar el control» no hace nada para quien tiene la facultad pero no es el controlador designado:** el botón aparece, no hay mensaje de error y el vivo sigue «sin controlador» (en el registro solo constan `start` y `release`). Debería explicar por qué no se puede o no mostrarse.
  3. «Finalizar y avanzar» sigue visible sin controlador.
  4. «Interrumpir y reanudar» no apareció en ninguna pantalla: **a confirmar** si existe o se retiró.

### Lo que sigue sin probar
- **Necesita dedos o personas:** TalkBack, letra grande y rotación reales del teléfono, las cinco tareas de UX con personas, corte real de wifi.
- **Necesita `https` local:** instalación y modo sin red en Safari iOS.
- **Se puede hacer con otra tanda de scripts (no se hizo):** editar y borrar canciones, recursos y playlist (E3); subbloques, PDF/WhatsApp y «Qué cambia» (E4); reemplazos y disponibilidad del equipo (E5); menciones y archivar notas (E6); Pastor combinable, sucesión de Responsable, retirar integrante, eliminar cuenta e historial de facultades (E2); alta completa de una persona invitada con perfil y vínculo.

## 13. Lote de E2–E6 por script (14/11/2026)

Hecho como administración y como equipos, en el Mac (sin dedos en el teléfono).

**Funciona**
- Canciones y recursos (E3): editar y borrar; el borrado de una canción usada da un mensaje claro. El enlace de recursos redirige bien.
- Editor (E4): vista previa y compartir PDF; «Qué cambia» dentro de la confirmación de publicar.
- Notas (E6): archivar y **«Sacar de archivadas»** existe (en la nota archivada, no en la bandeja). Una nota con menciones la ven solo quien la escribe y la persona mencionada; Administración no la ve («Escribiste vos · Solo la leen vos y Camila Acosta»).

**Hallazgos nuevos**
1. Borrar una canción sin uso no pide confirmación ni avisa.
2. El aviso («toast») se superpone al diálogo de publicar.
3. Notas: el selector «Mencionar a» lista a todas las personas (con dos «Juan Pérez» iguales, sin distinguir) y recién al enviar dice «Solo podés mencionar a personas de los equipos elegidos». Debería filtrarse por los equipos marcados.
4. Notas: «Sacar de archivadas» solo se ve al abrir la nota archivada; la lista de archivadas no lo ofrece.
5. Administración › Accesos: no hay una pantalla `/administracion/cuentas` (404); las cuentas están en una pestaña.

**Sigue sin probarse** (queda en pendientes): reemplazos y propuesta de reemplazo, consulta de disponibilidad del equipo, vincularse a persona (ítem 30), retirar integrante, eliminar cuenta, sucesión de Responsable, aceptación completa de invitación con perfil, sub-actividades y WhatsApp del editor.

### 13.1 Disponibilidad (E5), segunda tanda
- La consulta de disponibilidad del equipo funciona (`/disponibilidad/equipo`): elige fechas, muestra Disponibles / Sin responder / No disponibles por fecha, «Asignada» y «Reenviar consulta».
- Marcar un día no disponible se guarda y aparece en «Días marcados» con «Quitar»; **no hay mensaje de éxito**, solo cambia la lista.
- `/mi-area` de Música: «Estado del área» con Pendiente / Lista / No interviene; «Agregar tarea» ya es visible.

### 13.2 Ficha de persona (E2/E3), tercera tanda
- «Editar persona» solo ofrece Nombre, Apellido y «Activo»; **retirar a alguien de un equipo no se hace desde la ficha** (hay que ir a la pestaña Equipos). La ficha dice «Sin cuenta vinculada» y lista los equipos sin enlaces.
- En el directorio hay tres «Juan Pérez» sin forma de distinguirlos a simple vista.
- Retirar integrante desde Equipos, eliminar cuenta y sucesión de Responsable siguen sin probarse.

### 13.3 Retirar integrante (E2/E3), cuarta tanda
- En Personas › Equipos › equipo › «Gestionar integrante» están «Guardar funciones» y **«Quitar del equipo»**, con un texto claro de consecuencias («Conserva su cuenta y sus otros equipos; se quitan sus asignaciones futuras de este equipo y se avisa al Responsable y a Programa»).
- **Quitar del equipo actúa de inmediato, sin pedir confirmación y sin mensaje de éxito** (Pablo Ferreyra salió de Sonido: de 4 a 3 integrantes). Es una acción con efectos (borra asignaciones futuras y avisa a otros).
- Eliminar cuenta y sucesión de Responsable: no se encontró una pantalla para eliminar cuentas en Administración; sin probar.

### 13.4 «No puedo» y reemplazos (E5), quinta tanda
- Como Responsable de Música, «No puedo» pide el motivo (mínimo 3 caracteres) y «Avisar que no puedo»; la tarjeta queda «No disponible», con «Motivo», aviso «Respuesta guardada en esta tarjeta», contador «1 no puede» y botón «Deshacer» (probado, vuelve a «Pendiente»).
- **Desde esta pantalla no hay camino a proponer o buscar un reemplazo** tras un «No disponible»; solo «Confirmar» o «Deshacer». La propuesta de reemplazo, si existe, queda en otra pantalla (no se encontró).
- Sucesión de Responsable: sin probar.

### 13.5 Cuentas y sucesión de Responsable (E2), sexta tanda
- Administración › Accesos › «Cuentas · 21»: cada cuenta tiene «Editar acceso», «Permisos finos» y **«Suspender acceso»** / «Reaprobar acceso», con texto claro (las asignaciones futuras se conservan para revisión y se avisa a Responsables y Programa; no borra la cuenta ni la persona).
- «Eliminar cuenta»: ver la corrección en 13.6 (sí existe, en la ficha de la cuenta).
- «Equipo › Gestionar equipo» solo ofrece Editar y Eliminar equipo; ser Responsable no se cambia ahí sino en «Editar acceso». La sucesión de Responsable (traspaso de uno a otro) no se ejecutó en esta pasada: sigue como no probada.

### 13.6 Corrección de 13.5 y sucesión de Responsable (E1/E2), séptima tanda
- **Corrección:** sí existe «Eliminar cuenta», en la ficha de la cuenta (Administración › Cuentas › «Editar acceso», al final). Dice que es definitivo, pide casilla «Entiendo que es definitivo» y resume qué pasa (ingreso bloqueado, datos de perfil borrados, asignaciones y tareas pendientes, equipos de los que sale). No se ejecutó para no perder una cuenta de la pasada.
- **Sucesión:** `DECISIONS.md` (T3–T4) dice que nombrar Responsable es una propuesta que la persona acepta, y que mientras tanto Programa sigue gestionando. Desde la ficha de la cuenta, al poner «Responsable» en Programa a Nuria Pasada Nueva y pulsar «Guardar ficha», **quedó Responsable al instante**: sin propuesta, sin aceptación y sin tabla de propuestas (`team_responsible_proposals` vacía). Programa pasó a **2 Responsables**; no hubo advertencia. Después se devolvió a «Sin rol» para dejar los datos como estaban.
- Queda por mirar si el camino de propuesta con aceptación existe en otra pantalla (ficha del equipo) o si la ficha de la cuenta lo salta.

## 14. Cierre de la pasada (14/11/2026)
La pasada queda **cerrada**. Cubierto: E0–E12 y el lote de scripts de E2–E6 (secciones 12 y 13). Sin probar, por necesitar dedos, personas o https: TalkBack, fuente grande y rotación reales en el teléfono, tareas T1–T5 con personas, corte real de wifi, instalación e uso sin conexión en iOS. Los hallazgos están en `docs/PENDIENTES.md`; no se arregló nada durante la pasada. Entorno local sin limpiar a pedido del propietario.
