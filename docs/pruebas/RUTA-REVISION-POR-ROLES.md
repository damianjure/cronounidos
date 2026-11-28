# Ruta de revisión completa por roles — 2026-11-27

Objetivo: recorrer toda la aplicación **como la usaría cada persona real**, probando (1) el ingreso de datos de cada rol, (2) qué ve cada rol, (3) que los avisos/mensajes lleguen a quien corresponde **y solo a quien corresponde**, (4) qué pantallas se sienten confusas o duplicadas. Al final queda una lista de hallazgos para decidir simplificaciones.

Ambiente: `http://127.0.0.1:3000` (local). Contraseñas de todos: `CronoLocal-2026`.

| Usuario | Rol | Qué representa |
|---|---|---|
| `integrante-musica@crono-local.test` | Integrante (Ana, Música colaboradora) | Persona común del equipo |
| `responsable-musica@crono-local.test` | Responsable (Bruno, Música responsable) | Responsable de equipo, carga Alabanza |
| `coordinador@crono-local.test` | Coordinación (Camila, Programa responsable) | Arma el programa, tareas, en vivo |
| `pastor@crono-local.test` | Pastor (David, integrante) | Rol pastor, sin responsabilidades de equipo |
| `admin@crono-local.test` | Admin (Elena) | Administración: formaciones, roles, personas, en vivo, cierre |

Regla de oro: **cada dato lo carga quien lo cargaría en la vida real** (Ana no crea tareas; Bruno no arma el programa). Si la app te deja hacer algo que no corresponde, es un hallazgo.

## Cómo registrar hallazgos

Al final de este archivo hay una sección `## Hallazgos`. Por cada problema anotar:

```
H# | Rol/pantalla | Qué pasó | Gravedad (bloquea / confunde / mejoraría) | Idea de simplificación
```

Categorías a vigilar en todo el recorrido:

- **Cruce de mensajes**: un aviso llegó a alguien que no debía, o NO llegó a quien sí debía.
- **Claridad**: no se entiende qué hacer, texto ambiguo, botón con nombre raro.
- **Duplicación**: dos pantallas hacen lo mismo, o hay que cargar el mismo dato dos veces.
- **Camino corto**: algo que debería ser 1 toque toma 4.

---

## Fase 0 — Ingresos (todos, ~10 min)

| # | Acción | Qué observar |
|---|---|---|
| 0.1 | Abrir `/` sin sesión | ¿El mensaje inicial explica qué es la app y qué hacer? |
| 0.2 | Login con cada uno de los 5 | ¿El login es igual para todos? ¿A dónde cae cada uno? |
| 0.3 | Ana (integrante) recién entrada | ¿El Inicio le dice claramente qué le toca HOY? |
| 0.4 | Elena (Admin) recién entrada | ¿La Admin ve algo distinto en Inicio? ¿Se entiende dónde está su poder? |
| 0.5 | Menú «Más» de cada rol | Anotar las diferencias de menú entre roles: ¿cada ítem extra se entiende? ¿algo aparece que no corresponde al rol? |

## Fase 1 — El día a día de Ana (Integrante, ~20 min)

| # | Acción | Qué observar |
|---|---|---|
| 1.1 | Inicio → «Te toca» / «Ahora» | ¿Se entiende qué se le pide sin entrar a nada más? |
| 1.2 | Confirmar asistencia de una reunión futura (Sí / No puedo) | ¿Queda claro que confirmó? ¿Puede cambiarlo? |
| 1.3 | Cargar disponibilidad (días que puede) | ¿El formulario es claro? ¿Se puede corregir después? |
| 1.4 | Ver una tarea que le asignen (viene de Fase 3, hacerla después) | ¿Cómo se entera? ¿Puede completarla/marcarla? |
| 1.5 | Responder un aviso (viene de Fase 3) | ¿Es claro dónde responder? ¿El que envió ve la respuesta? |
| 1.6 | Ver su propia ficha / equipo | ¿Qué puede editar de sí mismo? ¿Es lo esperable? |
| 1.7 | Suscribirse al calendario (botón calendario) | ¿El flujo termina en algo útil? |

## Fase 2 — Bruno (Responsable Música, ~30 min)

| # | Acción | Qué observar |
|---|---|---|
| 2.1 | Inicio como Bruno | ¿Distingue sus cosas deResponsable de las de integrante? |
| 2.2 | **Carga Alabanza**: Música → canciones, letras, acordes (una canción SIN letra a propósito) | ¿El flujo de alta de canción es corto? ¿Dónde queda la letra? |
| 2.3 | Compartir repertorio («Compartir» = el OK) | ¿Se entiende que compartir habilita el programa? ¿Puede deshacerlo? |
| 2.4 | Voz/voces por canción (1–3 personas) | ¿La pantalla de voces es clara? ¿Se puede corregir? |
| 2.5 | Equipo del día (quién hace qué: leads, Letras) | ¿Se entiende la diferencia con la asignación del programa? |
| 2.6 | Crear un ensayo para su equipo | ¿A quién avisa? ¿El integrante lo ve? |
| 2.7 | Marcar «Equipo listo» | ¿A quién le llega el aviso? ¿El texto del aviso se entiende? |
| 2.8 | QR / invitación de nuevo integrante | ¿El link generado funciona? ¿Se ve quién está pendiente? |
| 2.9 | Día SIN programa → borrar borrador de Alabanza y ver la «Nueva reunión» que ofrece retomarlo | ¿El mensaje de retomar borrador es claro? |

## Fase 3 — Camila (Coordinación, ~40 min) — acá se cruzan los mensajes

| # | Acción | Qué observar |
|---|---|---|
| 3.1 | Inicio como Camila | ¿Ve en un solo lugar lo que le falta decidir? |
| 3.2 | Crear nueva reunión (3 preguntas) | ¿Las 3 preguntas se entienden? ¿Qué pasa si responde distinto? |
| 3.3 | Retomar el borrador de Alabanza (oferta de «Nueva reunión») | ¿El borrador queda bien integrado al programa? |
| 3.4 | Armar el programa del día: bloques, canciones compartidas, «Sigue» | ¿Las canciones de Bruno aparecen solas? ¿El botón «Sigue» explica qué hace? |
| 3.5 | Asignar personas a bloques/tareas → **asignar una tarea a Ana** | ¿Qué aviso le llega a Ana y a quién más? |
| 3.6 | Aviso general a un equipo (ej. a Música) | ¿Llega a Bruno y a Ana? ¿Llega a otros equipos? (no debe) |
| 3.7 | Aviso del día a «Letras» (cuando Alabanza está OK) | ¿Llega a Multimedia responsable y a la persona de Letras, y SOLO a ellos? |
| 3.8 | Aviso «Alabanza habilitada» a Multimedia | ¿El aviso dice cuántas canciones/letras faltan y nada de contenido privado? |
| 3.9 | Publicar el programa | ¿A quién avisa la publicación? ¿Los integrantes lo ven en Inicio? |
| 3.10 | Modificar algo ya publicado | ¿Se avisa del cambio? ¿Se entiende qué cambió? |
| 3.11 | Respuestas de Ana (confirmaciones, tarea, disponibilidad) | ¿Camila las ve consolidadas o hay que cazarlas pantalla por pantalla? |

## Fase 4 — Elena (Admin, ~30 min)

| # | Acción | Qué observar |
|---|---|---|
| 4.1 | Personas: alta, edición, aprobación de pendientes | ¿El flujo de aprobación es claro? ¿Se puede desaprobar? |
| 4.2 | Roles: dar/quitar responsabilidades (ej. hacer a Ana responsable de otro equipo) | ¿Se entiende el efecto inmediato? ¿Y revertirlo? |
| 4.3 | Formaciones/puestos: crear, asignar a alguien, quitar | ¿Se cruza bien con los equipos? ¿Duplica info? |
| 4.4 | Equipos: crear un equipo nuevo con Ana como responsable | ¿Aparece en los menús de los afectados sin recargar raro? |
| 4.5 | Cierre del día / feedback | ¿Quién puede y en qué momento? ¿El informe es legible? |
| 4.6 | **En vivo** (ensayo o culto con Camila) | ¿La pantalla de en vivo es utilizable el domingo? ¿Quién más la ve? |
| 4.7 | Cobertura / personas por día | ¿Detecta huecos? ¿El aviso de hueco llega a alguien útil? |

## Fase 5 — David (Pastor, ~10 min)

| # | Acción | Qué observar |
|---|---|---|
| 5.1 | Inicio y menú como pastor | ¿Qué ve distinto un pastor sin equipo? ¿Le falta algo? ¿Le sobra algo? |
| 5.2 | Ver el programa publicado y en vivo | ¿Puede seguir el culto sin toquecitos raros? |

## Fase 6 — Cruce de mensajes (matriz final, ~20 min)

Recorrer con dos sesiones abiertas (dos pestañas, un usuario en cada una) y completar esta matriz. Marcar ✔ llega, ✘ no llega, ⚠ llega a quien no debía:

| Emisor → Acción | Debe llegar a | ¿Llegó? | ¿Texto claro? |
|---|---|---|---|
| Bruno: Equipo listo | Camila | ✔ (27/11) | Sí: «Música está listo · Ensayo a 7 días · 1 de diciembre…» |
| Bruno: Compartir repertorio | Camila (programa) | ✔ (27/11, versión 2) | Sí: lista qué canciones se agregaron; también le avisó a admin, Programa y productores del seed |
| Camila: tarea asignada | Ana (y el equipo correcto) | ✔ con desvío (27/11) | Ana recibió la tarea (bruno la asignó; Camila-por-rol no podía); llegó a Inicio y campana de Ana, NO a Avisos/Confirmar (H29) |
| Camila: aviso a Música | Bruno + Ana | ✗ vía «Contenido» (la nota se guardó pero sin aviso; solo «Notas y pedidos» avisa) | — |
| Camila: publica programa | Todos los del día | ✔ parcial (27/11) | Publicó bien con confirmación («¿Publicar los cambios?» con aviso de «No se avisará a nadie»), pero VERIFICADO en base: la publicación no genera ningún aviso a nadie. La guía esperaba avisos a los del día
| Camila: Alabanza habilitada | Multimedia resp. + Letras del día | ✔ (28/11, v3) | Multimedia resp. recibió «Alabanza habilitada · 3 canciones · 1 sin letra»; el resto solo el aviso general (H48) |
| Elena: aprueba/rol nuevo | La persona afectada | ✗ fallido (28/11) | El guardado de «Nivel: Responsable» en la ficha respondió ok pero la base no lo registra — posible bug de persistencia (H50) |
| Ana: responde tarea/aviso | Camila (emisor) | ✗ bloqueado (28/11) | Ana ve la tarea pero no puede marcarla lista ni responder desde su pantalla (H51) |

## Fase 7 — Simplificaciones (mentalidad de dueño, ~15 min)

Al terminar el recorrido, responder por escrito:

1. ¿Qué pantalla entraste más de 3 veces? ¿Podría estar en Inicio?
2. ¿Qué dato cargaste dos veces?
3. ¿Qué pantalla usarías 1 vez al año? ¿Se puede esconder en «Más»?
4. ¿Qué texto te hizo dudar de qué botón apretar?
5. ¿Qué flujo harías en la app de otra manera (más corto)?

---

## Hallazgos

_(vos contás lo que ves; yo lo registro acá, con sus palabras)_

L3 (27/11/2026, nueva ventana de copiloto):

> «Leé docs/pruebas/RUTA-REVISION-POR-ROLES.md y arrancá con la Fase 0; guiá vos como copiloto, yo pruebo y anotás vos los hallazgos».
> Sugerencia del propietario: dos pestañas con dos usuarios distintos desde el principio (sugerencia: Ana en una, Camila en la otra) — la Fase 6 (matriz de cruce de mensajes) es mucho más fácil viendo las dos partes al mismo tiempo en vez de cambiar de sesión a cada rato.

Nota de copiloto a L3: dos pestañas del mismo navegador comparten la sesión (cookies); para dos usuarios a la vez se usan dos botes de sesión distintos — ventana normal (Ana) + ventana incógnito (Camila), o dos perfiles de Chrome. Se abre así.

```
H# | Rol/pantalla | Qué pasó | Gravedad | Idea de simplificación
```

### Registro de hallazgos

L2 (Fase 0, copiloto con navegador automatizado 390 px, capturas en `/tmp/crono-review/fase0`):

```
H2 | Ana (Integrante) · «Más» | El menú muestra «Personas y equipos» a una Integrante; la decisión del 25/11 lista su «Más» sin Personas | verificar | Si es intencional (directorio restringido), OK; si no, ocultarlo por permiso
H3 | Bruno (Responsable) · «Más» | Aparece «Cronograma» además del listado decidido (Mi servicio · Recursos · Calendario · Notas y pedidos · Personas · Cuenta) | verificar | Coordinador lo tiene en la barra; para Responsable podría sobrar
H4 | Ana · Inicio · tarjeta «AHORA» | La tarjeta verde solo muestra la píldora «Música · Integrante» y «Ocultar», sin ninguna acción ni texto de «nada para hoy» | confunde | Cuando no hay tarea ni confirmación pendiente, decir «Nada para hoy» en vez de quedar vacía
H5 | David (Pastor) · «Más» | La tarjeta personal dice «Consulta · Mi cuenta»: el nombre del rol viejo («consulta») llega a la UI en vez de «Pastor» | confunde | Mostrar «Pastor»; «consulta» es vocabulario heredado solo interno (migración 20261021164630)
H6 | Sin sesión · Agenda pública | Muestra dos reuniones el mismo día a distinta hora (viernes 4 a 20:00 y 23:30) | verificar | Si es dato del seed, normalizar; si no, revisar por qué hay dos
H7 | Todos · Inicio | Bruno y Elena tardan y se capturan solo los esqueletos de carga; Camila llegó a renderizarse en blanco unos segundos | verificar ( rendimiento) | Repetir con espera más larga en Fase 1 antes de darlo por defecto
H8 | Camila · login | Tras ingresar cae en `/completar-perfil`, no en Inicio: la cuenta del fixture no tiene ficha completa. Impide ver el Inicio de coordinadora hasta completar datos | verificar | Si es intencional no pasa nada; si no, el fixture debe traer la ficha completa
H9 | Ana · Inicio | En toda la página no aparece la palabra «hoy»: la pregunta 0.3 («¿le dice qué le toca HOY?») queda en no, o el fixturo no tiene reunión para la fecha de hoy | verificar | La tarjeta de contexto del día debería nombrar «hoy» aunque no haya nada
H10 | Camila · «Más» | Aparece «Cronograma» en la lista de «Más» teniendo «Crono» en la barra inferior (mismo caso que H3 pero para coordinadora) | verificar | Si el listado del 25/11 no lo incluye, sacarlo de «Más»
H11 | Ana · Cuenta · «Equipos y función» | La cuenta de Ana dice «Todavía no estás en ningún equipo», pero la barra y la tarjeta AHORA dicen que es de Música. Contradice primero en la app que más usa cada rol | probable bug o carga tardía del fixture | Si los equipos viven en otra tabla, sumarlos acá; nunca decir «ningún equipo» cuando hay
H12 | Ana · Calendario · «Mi calendario» | Sin enlace, el texto dice «Generalo para suscribir tu calendario» y el botón dice «Regenerar enlace»: si no hay enlace no hay nada que regenerar; el texto de Ayuda arriba y el botón se contradicen | confunde | Un solo verbo y estado: «No hay enlace» + botón «Generar enlace"
H13 | Ana · Inicio vs Calendario | Inicio muestra «Próximas reuniones · 4», pero el Calendario del día 27 (y del mes) dice «No hay reuniones este día» y «No hay próximas reuniones disponibles». Confirmar de repuesto deana está vacío | confunde/blocker de flujo | Si el fixture tiene reuniones, deben verse en ambos o explicar la diferencia (borradores vs. publicadas) en texto
H14 | Ana · Inicio · tarjeta AHORA | Verde con «Música · Integrante» + «Ocultar» solo, sin fecha, sin acción ni texto «nada para hoy»: agrava H4 y H9 | confunde | La tarjeta de contexto del día debería decir qué día es y qué pasa si no hay nada
H15 | Ana · «Marcar mi disponibilidad» | El botón abre la Disponibilidad del equipo (pestaña de Equipo en Mi servicio), no la disponibilidad personal; Ana busca «mis días», ve «No hay consultas» y no hay pantalla para marcar los suyos | bloquea el caso de uso | Disponibilidad personal y de equipo en la misma pantalla o dos botones claros
H16 | Bruno · Recursos · buscador de canciones | Al escribir «Sinfonia prueba» en «Título o artista» la lista no filtra: siguen las mismas canciones de siempre (verificado, la canción existe en la base). En dos corridas; con la lista paginada a 50, la canción nueva queda inhallable a mano | confunde/bloquea flujo | Filtrar en el busca; si no, mostrar «sin resultados» en vez de la lista completa
H16-CORRECTO (28/11, Grupo A): re-test dirigido confirma que el buscador SÍ filtra: «Sinfonia prueba» encuentra solo la canción de la prueba y NO mostra «Camino abierto», y en la base el RPC «search_song_library» responde bien también. La primera cifra lo leyó mal (la captura muestra «Todavía no cargaste canciones» mientras la página hidrató, no la lista filtrada). Queda una mejora menor real: mientras el resultado único esta 안a la vista, el focus o scroll del usuario se pierde y el usuario puede pensar que no filtró — el mismo sintoma engañoso del H50
H16-CORRECTO (28/11, grupo A): re-test con Playwright confirma que el filtro FUNCIONA (por URL, por Enter en el campo y por el botón Buscar; «Camino del valle» devuelve solo esa). El repro de la auditoría falló porque el script escribía en el campo sin enviar el formulario (botón sr-only no resolutivo para el script). Falso positivo — no se toca código
H17 | Bruno · Recursos · alta de canción | Tras crear, vuelve con «ok=agregada» pero no abre la canción ni la resalta: sin texto en el aviso de éxito y con la lista a 50 por página, la canción nueva no está a la vista | confunde | Volver con el detalle de la canción abierta o anclarla arriba de la lista
H18 | Bruno · Equipo · grupo y fijaciones | «Solicitudes para sumarse a equipos» (Pedir que se sume / Invitar) arriba de Personas y de Formaciones; la información de Bruno (más usada) queda abajo en pantalla larga | orden | Arriba: Personas; abajo, solicitudes e invitación
H19 | Bruno · Inicio | La tarjeta AHORA sigue sin acción (igual que H4): para un Responsable, «Mi equipo» queda como enlace suelto al pie «DESPUÉS» | confunde | «Mi equipo» debería estar en la tarjeta AHORA (la barra ya tiene «Equipo»)
H20 | Bruno · Repertorio · Compartir | Funciona y avisa bien (versión 2, «Reper­torio compartido. Los otros equipos reciben un aviso.» y a la Coordinadora le llegó con las canciones agregadas), pero el botón vive plegado en un «details» al fondo de una pantalla larga: primera vez cuesta encontrarlo | mejoraría | Sila reunión no viene del día, un acceso a Compartir desde el resumen é поха verison arriba
H21 | Bruno · Repertorio · Voces | Con «+ voz» sin elegir persona, «Guardar voces» respondió «Voces guardadas.» aunque no se guardó ninguna voz nueva (éxito sin cambio). Al corregir sí guardó y la lista quedó bien |da si | validar que la voz elegida exista o anotar «sin cambios»
H22 | Bruço · Repertorio | El aviso de «Compartir repertorio» fue al admin, coordinadora, rprog, produccion, integrante-multimedia e invitados de la organización (audiencia de la reunión); texto claro. La fila 6 de la matriz (Alabanza habilitada) debe compararse contra este grupo para atrapar si le llega a quien no debe | verificar | Comprobar que Multimedia responsable + Letras del día están en el grupo y fuera solo los otros
H23 | Bruno · Repertorio · Equipo del día | Solo Carla Domínguez está marcada como del día y la lista de opciones de voz sugiere a todos; si la regla es «solo del día», la lista debería decirlo o filtrar; si no, el cartel se contradice con «3 personas» | verificar | Subrayar en el texto quien puede ser voz (elegibles ese día) o filtrar la lista
H24 | Camila · Nueva reunión · 3 preguntas | El formulario se entiende (3 pasos numerados con equipos invitados) y crear un borrador salió en una pantalla; en la misma página de arriba vive «Ensayo de mi equipo» con otro formulario parecido, y llenar el de abajo (Nueva reunión) con el script falló cuando los campos se tomaban sin delimitar la sección: dos formularios en una misma pantalla confunden a personas y automatismos | confunde | Un formulario por pantalla (o tabs «Reunión/Ensaya»), no dos apilados
H25 | Camila · Editor · respuesta a «sin equipo» | El bloque de Alabanza se creó con «Sin equipo» por defecto y luego se pudo poner equipo en la hoja Datos: ok, pero la duración inicial propuesta de 5 min pisa 25 min y se necesita 2 guardados para quedee como debe | mejorará | Al elegir tipo con repetición conocida, proponer duración razonable o recordar editarla en la hoja
H26 | Camila · publicado → aviso | La publicación revisa el confirm © y dice «No se avisará a nadie», pero la guía esperaba avisos a los del día. Verificado en base: publicar no genera NINGÚN aviso a nadie; Ana no supo de la reunión que le toca | ¿se pretende? | Si la regla es «no aviso al publicar», cambiar la sugerencia de la guía; en F6 verificar contra material_new/assigned
H27 | Camila · Personas de la reunión | «Puestos por equipo» muestra todos los equipos (Multimedia, Música, Programa…), pero el Bruno ve y Camila ordena puestos; parecía que los pendientes 5 soreán menos los que de deben pero quedaron sin puestos definidos, se ve vacío aunque es esperable sin datos | verificar | Un vsumario de estado (no pueden definir puestos) evita la confusión «¿por qué está vacío?»
H28 | Bruno/Ana · asignar tarea a Ana | Camila (Coordinación) NO puede asignar una tarea a Ana (candidatas solo de Coordinación: Diego/Martín/Nicolás/Sofía/Valeria); la pidió la guía y el sistema lo rechaza por rol — correcto, pero el fue flujo real: Bruno suma a Ana al equipo (solo lo puede Admin), después crea y asigna tarea. 3 pasos de Admin/Responsable donde la guía esperaba un gesto directo de Camila | verificar | Dejar claro en la guía quién asigna y a quién; revisar si Camila debería poder pedir o proponer (hoy la propuesta queda sin aviso)
H29 | Ana · tarea asignada | La tarea de Bruno llegó bien: Ana la ve en «Para vos» de Inicio, en la campana (bajo «Tus tareas · 1» con badge 2 sin leer) y en «Mis tareas», pero NO aparece en «Avisos → Confirmar» (queda «Nada para responder») aunque dice «Cuando te asignen o te pregunten algo, lo ves acá» | confunde texto | El vaciado de Confirmar con una tarea nueva contradice su texto; sumar «Tareas» a la misma paleta o al menos remover la promesa
H30 | Elena · Inicio | Para la Admin el «AHORA» muestra «1 pedido» con la tarjeta «Necesitamos un micrófono extra» (buen contenido), y «Para vos 5» mezcla el pedido musical de Ana (requerido) con LAS dos tareas de otros (Cargar letra ×2 — de Bruno y de Camila) que son de Bruno/Ana, no de Elena; «Ver los 5 pendientes ›» filtra bien pero la lista de «Para vos» incluye tareas que no le copresponden a su rol | confunde/posible bug de filtro | Las tareas asignadas a integrantes NO deberían figurar en «Para vos» de la Admin; taggear cada fila con de quién es
H31 | Elena · Por aprobar | Funciona: Nora Castro con estado «Por aprobar» + accede fácil al formulario «Cuenta sin persona vinculada» (Directo y bien etiquetado «Con acceso» después de aprobar y guardar con un clic: ‘Aprobar y guardar’). El botón «Revisar» luce como un «button visual» pero es un enlace con clase button… en DOM no es accesible como botón en el lector. Verificado el flujo completo hasta «Operación completada.» con «Con acceso» | OK con matiz | El botón debería ser un <button> real (accesibilidad), o un style — pero no es crítico
H32 | Elena · nivel de equipo en aprobar | Los selects «Nivel en cada equipo» aparecen como todos «Sin rol» aunque la ficha aprobar: guardar tal cual aprobó a la cuenta SIN darle un solo rol; correcto como mínimo, pero podría sugerir un nivel default (Integrante en el equi­po del vínculo) para no olvidar el paso de asignar roles
H33 | Elena · Agregar equipo | El form crea el equipo pero NO ofrece nombrar responsable en el mismo paso: «Sonido Ambiental» quedó creado sin responsables y para nombrarlo hay que ir a la ficha de cada persona (o a un form que no está en la vista del equipo). Para un Responsable nuevo es un cálido doble viaje | mejorará | Al crear el equipo, pedir el responsable a la vez (o al menos un acceso directo a fichas)
H34 | Elena · ver equipo Multimedia | El botón «Gestionar equipo ⌄» parece desplegable pero la vista del equipo aparece ya abierta con Integrantes/Responsables;los tab activos «Integrantes» y «Roles» están invisibles (distinción no clara) | verificar | condensar: un solo título por bloque y estados de tab visibles
H35 | Elena · Cierre | La pestaña «Cierre» es clara: «Necesitan atención» con la fila «Pendiente · Falta elegir responsable · Música» + «Vivo: Abrir en vivo» + «Observaciones recibidas»: sin vacío raro. OK con la reunión pública; la fila Pendiente celebra el error en equipo sin responsable“And.Manifest“ | OK | marcar como bien
H36 | Elena · abrir en vivo | En vivo arranca bien: consola con lista de canciones, «Planiﬁcado vs. real», «Tenés el control», suplente...; la reunión se empezón a través del confirm (Cancelar/Confirmar inicio) — la barra queda fija en su banco; verifecado en base: meeting_live_events kind=start + 03:05 en curso | OK | proponere dos: no se ve ANA La reunión en su Inicio mientras el vivo está abierto (debería «AHORA: En vivo ahora» para quien va a intervenir)
H37 | Ana · Inicio con vivo | Mientras hay una reunión con su reunión en curso en vivo (3e81ee96), el Inicio de Ana sigue mostrando «Próximas reuniones · 4» y la tarjeta verde «AHORA» sin nada: ni «ahora» ni aviso de reunión. Los integrantes no se enteran del vivo | confunde | cuando la reunión está «En vivo», Inicio debería mostrar por lo menos la lista de actividades publicadas y quién está interviniendo
H38 | Elena · Cobertura (verificación parcial) | La vista de Puestos de la cobertura es muy completa (0 % confirmado, críticos, sin responder / no pueden, PARA ATENDER «Todo confirmado») pero el selector de reunión por defecto muestra «Reunión pasada» de 18 nov con 0/0 sin requeridos; el navegador abre con la fila vieja en vez de la próxima | confunde mejorara | cambia el default al día próximo con pendientes o la reunión de hoy en adelante
H39 | Elena · En vivo completo | Flujo entero funcionó: iniciar (con confirm «Cancelar/Confirmar inicio»), actividad «AHORA Alabanza» con cuenta de relojo «24:57 · quedan», planiﬁcado vs. real, «Finalizar y avanzar» hace el cierre de actividad y quedó «Actividades finalizadas. Falta cerrar la reunión»; al cerrar con checkbox de conﬁrmación quedó «Reunión cerrada · Cierre real 01:42 · Cerro Elena · Actividades 1 de 1» con previs de feedback a las 01:52 — muy pro. Nota: al cerrar NO llegó ningún aviso de reunión cerrada en la base (kind=meeting_closed solo para otros fixture) ni se ejecutó el patch de avisos a la audiencia; y el botón «Cerrar sesión» está 1 por encima del «Cerrar reunión» en el mismo menú (riesgo de error al llegar con pulgar) | bien con 2 obligaciones | el confirm — un matiz; separar «Cerrar sesión» de «Cerrar reunión» en el mismo menu despegable
H40 | Bruno/Ana · lunes vivo | EN VIVO OK bidireccional: la Tarea 'Cargar letra...' con la generación de aún no para Ana; pero la tarjeta «AHORA» verde de la reunión activa se mostró «Música · Integrante» para Ana mientras su equipo tenía a Ana como asig多媒体 que no está en pantalla Ana ve «MI servicio» como camino; ni el aviso a quien toca: no hay página para «Mi reunión en vivo» si no es Coordinación | confunde | cuando el mismo activo «te toca», ANA - la campana «Puede intervenir» debería estar en el Inicio de Ana
H41 | Elena · /feedback directo | La dirección `/feedback` como Admin tira 404 «No encontramos esta página»: se entró solo desde «Más»//respuestas?tab=feedback o del menu del cierre; el atajo directo no existe | mejoraría | redirigir /feedback a /respuestas?tab=feedback
H42 | Feedback de la reunión cerrada | El panel de feedback «Domingo completo» quedó disponible «desde 27/11/2026 11:11» con base en el cierre histórico, NO con la reunión que recién cerramos (01:42). La reunión «Culto revisión copiloto» no generó programación de feedback medible (en el panelof. base o slider das)| verificar | En el cierre, anunciar «El feedback se abrió» o incluir la reunión recién cerrada en la pestaña del panel
H43 | David · Inicio | La tarjeta AHORA de David dice «Rol: Pastor · Sin equipo asignado» — correcto, pero es igual a vacía: un pastor real quiere ver el programa de hoy sin tocar nada. OK la barra con «Pedidos» para él (decisión 25/11) | verificar | piorizar asignaturas telescópicas «No tenés cosas hoy» y blueprint del programa arriba
H44 | David · «Más» | David ve «Consulta · Mi cuenta» por nombre de rol interno (igual que H5) y su «Más» es corto (Reuniones/Calendario/Biblioteca/Cuenta/Notificaciones) — bien para un pastor pero le falta el punto de «Puedo Ver todo el programa» de la sugerencia de la guía; «Modo en Vivo» SI aparece desde el cronograma reunión — confirmado en la vista de una reunión | contiene el mismo bug del vocabulario interno | Cambiar «Consulta» por «Pastor» en la tarjeta personal
H45 | David · programa y en vivo (5.2) | David puede «Imprimir o guardar PDF», «Compartir por WhatsApp» y observar «Ensayo corto · 30 min · Música» en modo consulta; y «Enviar una observación» desde el vivo tambiénse le permitío («la ven Coordinación y Admin») — correcto y claro. El solo tiene «Mi equipo (0) · Mi programa (0)» pero ve Gen­eral (1) | OK | nada del caso
H46 | Camila · nota al equipo (3.6 matriz) | La nota de Camila se guardó en «Contenido · Música» (team_notes, 2000 caracteres max, con menciones), pero NO genera ningún aviso a Bruno ni a Ana (verificado: note_received en la base solo del seed de 24/11). La Fila «Camila: aviso a Música → Bruno + Ana» de la matriz queda ✗ con este camino; la guía de la ruta lo pide al aviso general a un equipo | ✗ no llegó (vi la matrix) | Si las notas mib ℮ no son avisos, NECESITAN la otra fuente de avisos (énv en «Notas y pedidos») o anunciar que no avisan en la matriz
H47 | Ana · «No encontramos esta reunión» | Ana intentó abrir el contenido de la reunión Ensayo a 7 días (publicada, de su propio equipo Música) y tira error «No encontramos esta reunión. Si creés que deberías verla, pedile acceso a Admin»: es su equipo, es publicado, y no puede entrar; el texto manda a pedir a Admin algo que debería ser por rol | confunde/bloqueo | revisar la regla del acceso a Contenido: quién lo puede abrir del bloque de su equipo
H47-NO ES BUG (28/11, grupo A): `get_team_block_notes` exige `plan` + `read_content`, y DECISIONS.md:634 dice textual «Fuera de Programa, un Integrante pierde esos dos permisos». La exclusión es una decisión registrada del propietario, y `editor.test.ts` la cubre con 2 aserciones (88/88 verdes). Probé abrirlo al integrante del equipo y reverti el cambio: **requiere decisión del propietario**, no arreglo. Lo único que sí es defecto es el texto: «pedile acceso a Admin» cuando lo que falta es un permiso de rol.
H47-RESUELTO (28/11, opción B del propietario): **cambio de decisión**. `20261217100000_team_notes_member_read.sql` hace que `get_team_block_notes` acepte al integrante del equipo (`note_user_in_team`); el que solo lee ve **siempre la versión publicada**, nunca el borrador, y sin publicación la RPC sigue negando. El JSON suma `canEdit` y la pantalla (`personas-team-notes.tsx`) muestra modo consulta: nota como texto, sin campos, sin desvincular enlaces, sin formulario de enlace ni de responsables; aviso «Solo lectura: el contenido de este equipo lo edita su Responsable». Escrituras sin cambios. Tests: `team-notes-member-read.test.ts` (4 casos) y la aserción de `editor.test.ts` reescrita a la regla nueva; 92/92 en las tres suites del tema. Registrado en DECISIONS.md (28/11/2026).
H48 | Matriz 7 · Alabanza habilitada | Funciona como promete la migración: al compartir repertorio v3, Multimedia responsable recibió «alabanza_habilitada» con «songsCount: 3» y «lyricsMissing: 1» (una sin letra — la de la prueba que cargó Bruno a propósito: exactamente lo que pidó la guía), Y el resto de la audiencia recibió solo «repertoire_shared» con las canciones agregadas. El general no duplica el mensaje específico. PERFECTO | OK | esta fila de la matriz solda OK con:'+|
H49 | Bruno · 1Letra pendiente raz'une Beijingestotapaypal | La canción sin letra «Sinfonia prueba fase2» creada por Bruno queda en «letra »Además:.* Sin letra» en el aviso, pero no hay una vista que diga «Estas 1 canciones sin letra y son estas»; el contador del aviso solo dice el número | mejoraría | en el aviso, llaves aledaño o la lista de qué canciones faltan
H50 | Elena · dar Responsable a una persona (matriz 7) | La ficha de la persona tiene los selects «Nivel en cada equipo» (Responsable / Integrante / Sin rol) y se guardaron «ok=ficha», PERO quedando Elena en Sonido Ambiental: la base NO registra el rol (area_roles queda 0 filas y los permission_grants quedan apuntando al equipo equivocado). El aviso «team_manager_changed» tampoco se disparó. Posible bug o army de la app del 27 de nov: la ficha no me子和al toquesar el guardar con el rol elegido; la suma de equipo sí funciona | probable bug de rol no persistente | revisar la acción que guarda «Nivel en cada equipo»; si el bug verde no acuén reportarlo como bug
H50-CORRECTO (28/11, grupo A): re-test apuntando al select por `name=area:<teamId>` exacto confirma que NO es bug: el guardado persiste (Ana Responsable de Sonido Ambiental), `save_member_access_checked` + avisos `access_reduced` funcionan. La primera corrida falló porque el script cambió el select de otro equipo (Transmisión). Queda como mejora menor: el confirm genérico «Operación completada» no aclara qué nivel de qué equipo cambió — un resumen por equipo evitaría el error del dedo que yo mismo cometí
H51 | Ana · cerrar su tarea (matriz 8) | La tarea asignada a Ana se ve en Inicio, campana y Mi servicio, pero el «li» en Mi servicio muestra solo texto (título, fecha, «Ana Integrante») SIN botón «Marcar lista» ni ninguna acción para ANA; la interfaz solo da el botón a CanClose (responsable del equipo, coordinación de producción); quien la hace queda sin forma de marcarla desde su propia pantalla. La guía pedido «Ana: responde tarea» y no hay camino directo | bloqueo del caso de uso | dar a la persona asignada el botón de «Marcar lista» o al menos «Ya la hice» (a la sido queda Confirmado por el responsable)
H52 | Camila · ver respuestas de Ana (3.11) | Camila NO tiene una vista consolidada de lo que respondió Ana: en «Confirmaciones» no aparece Ana (el fixture no le asignó puesto de influencia que pueda responder) y en /respuestas Camila ve solo su propio panel de feedback. Para saber qué contestaron los integrantes hay que ir reunión por reunión a Personas o Puestos | confunde (percepción de la guía) | una pantalla «Lo que la gente me respondió» filtrable por persona sería el código que busca la guía
```

Verificado bien en Fase 0 (sin hallazgo): la barra inferior de cada rol sale exactamente como la decisión del 25/11 (Ana «Mi servicio», Bruno «Equipo», Camila «Crono», David «Pedidos», Elena como Coordinador); los contadores de Elena («1 por aprobar», «2» en Notas) se ven y se entienden; la agenda pública y su «¿Servís en un equipo? Ingresar» son claros; el login en dos pasos funciona igual para los cinco; hay «Saltar al contenido».

_Copiloto (27/11/2026): registro yo, digita el propietario. No se toca código durante la revisión._
_Origen de la guía y la división de roles: el propietario (L1)._


---

## Orden sugerido de ejecución

Fase 0 → 1 → 2 → (pausa: deja datos para) 3 → 4 → 5 → 6 (matriz con lo ya cargado) → 7. Las fases 3–6 dependen de los datos de 1–2, por eso el orden importa. Tiempo total estimado: **2–2.5 h** con dos sesiones abiertas.

## Dos defectos de la suite que salieron de esta revisión (28/11/2026)

Ninguno es de la app, los dos son de los tests; se arreglaron en el mismo trabajo que el Grupo A.

1. **`editor.test.ts` dependía del orden.** El test «asignación acotada preserva confirmaciones y responsables de otro equipo» usaba permisos que insertaba el test anterior: corrido solo fallaba, y un cambio en el primero arrastraba al segundo. Ahora el fixture se da sus propios `assign`, `read_people`, `plan` y `read_content`.
2. **Bomba de tiempo en `assignment-notice-extras.test.ts`.** Los primeros tests del archivo cargan indisponibilidad de Ana con fechas relativas (`current_date+9`) y el bloque «reminders use the Buenos Aires day (F2-14)» usa fechas fijas (8–12/12/2026). El 28/11 ambas coincidieron (28/11 + 9 = 07/12) y el trigger de disponibilidad rechazó el fixture con «Person unavailable». El bloque ahora limpia la indisponibilidad heredada antes de cada caso: ahí se prueba el recordatorio, no la disponibilidad.

**Para futuras suites:** no mezclar en el mismo archivo fechas relativas a `current_date` con fechas fijas sobre la misma persona, y no dejar que un test consuma permisos que cargó otro.
