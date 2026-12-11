# Revisión final en el celular — informe (09/12/2026)

Plan: [PLAN-REVISION-FINAL.md](../../PLAN-REVISION-FINAL.md). Commit probado: `main` en `e0c266c` (PR #333). Teléfono: Galaxy S23 (SM-S911B), Chrome 158, 360×780 px.

## Avance

| Bloque | Estado | Resumen |
|---|---|---|
| B11 | Hecho | Cierre: hallazgos pasados a PENDIENTES, Auth local revertido, servidor, Supabase y Colima apagados (Colima vuelve a 8 GiB), puertos del teléfono quitados, letra 0,9 y tema claro. El cron no se había acortado en esta pasada: no hubo nada que restaurar. |
| B10 | Hecho | Gesto atrás, teclado, oscuro, letra grande, rotación, sin red, segundo plano e instalar como app: funciona; 2 medias (1 a verificar), 6 bajas. |
| B9 | Hecho | Pantallas de equipo y administración y acciones de Admin (equipos, roles, suspender, reactivar, eliminar, editar y cancelar reuniones): todo funciona; 6 medias, 2 a decidir. |
| B8 | Hecho | Vivo completo con el teléfono de operador y de observador, corte de red y cierre: funciona; 1 alta (escenario ilegible), 4 medias, 7 bajas; opción 8 distinta. |
| B7 | Hecho | Series, anuncios, mensajes, recursos, subida de archivo desde el teléfono, contenido por equipo y materiales: todo funciona; 5 medias, 8 bajas, 1 a decidir. |
| B6 | Hecho | Canciones, letra, repertorio, compartir, Spotify y YouTube entre Música (teléfono) y Multimedia: funciona salvo la voz por canción; 1 alta, 2 medias, 2 bajas. |
| B5 | Hecho | Notas entre equipos, notas a una persona, pedidos y feedback, en los dos sentidos entre dos Responsables; visibilidad por rol correcta: 3 medias, 5 bajas. |
| B4 | Hecho | Confirmar, «No puedo», «Aún no lo sé», disponibilidad, reemplazos, recordatorios y campana entre Integrante (teléfono) y Responsable (Mac): todo funciona; 3 medias, 6 bajas. |
| B3 | Hecho | Reunión completa (crear, programa, catálogos, asignar, publicar, compartir, republicar, cancelar) entre Coordinación en la Mac e Integrante en el teléfono: todo funciona; 4 medias, 4 bajas. Reintento de B2 ✓: el registro ya pide acceso y Admin lo ve. |
| B2 | Hecho | 9 casos: registro, invitación por correo y por QR, aprobar, perfil, recuperar y cambiar clave, salir, suspendida y eliminada. Todos funcionan; 1 dato de entorno a confirmar, 3 medias, 5 bajas. |
| B1b | Hecho | 15 mejoras aprobadas cotejadas en el S23, claro y oscuro (90 capturas en `b1b/`): 12 presentes, 2 distintas (1 ya decidida, 15), 1 no verificable (8, sin reunión en vivo; va en B8). |
| B1 | Hecho | 1.320 visitas (11 roles × 60 rutas, 360 y 1280 px): 0 desbordes, 0 axe grave, 0 errores de navegación. DESIGN a 360 px claro/oscuro (Admin, Resp. Música, Int. Música): 7 fallas, 9 huecos fuera de regla, dudas. Detalle en `b1-s23/`, `b1-escritorio/`, `b1-diseno/`. |
| B0 | Hecho | Base reiniciada, datos cargados sin errores (21 cuentas), build `/crono`, Auth local en `127.0.0.1:3000/crono`, relojes iguales, Admin entra en el teléfono. |

**Agregado por el propietario (09/12/2026):** B1 suma la medición del Estándar de DESIGN.md (`auditar-diseno.mjs` y `medir-aire.mjs`) a 360 px, claro y oscuro, con Admin, Responsable e Integrante.

**Agregado por el propietario (09/12/2026), bloque B1b:** cotejo en el S23, claro y oscuro, de cada mejora aprobada en [PLAN-MEJORAS-VISUALES.md §1](../../PLAN-MEJORAS-VISUALES.md) (opciones 1–16) y del acento según `DESIGN.md › Estándar de pantalla`: presente, ausente o distinta, con captura.

## Resumen

Se recorrió la app entera en un Galaxy S23 con 21 cuentas y todos los roles, con la Mac del otro lado: unas 860 capturas. **Todo lo central funciona**: cuentas, reuniones de punta a punta, respuestas, mensajes, música, contenidos, el vivo (incluido un corte de red real), administración y lo propio del teléfono. No apareció ninguna fuga de permisos: cada rol vio solo lo suyo.

- **Altas (2):** «+ voz» del repertorio no agrega a nadie (B6, confirmado en código) y, en la vista de escenario, el nombre de lo que está «Ahora» es ilegible: oscuro sobre oscuro (B8, confirmado en captura).
- **Medias que se repiten:** los avisos de una reunión cancelada siguen pidiendo «Confirmar» (B3, B4, B9); la campana no baja al abrir una nota o pedido (B5); errores que no dicen qué falló o mienten («revisá la conexión», mensaje en inglés, «Datos inválidos.») y formularios que pierden lo escrito (B5, B7, B9); `/cronograma/[id]/personas` con números que se contradicen (B3, B4).
- **Mejoras aprobadas distintas a lo aprobado:** opción 15 (confirmar con «Deshacer») y opción 8 («Sigue» sin su nota).
- Todo quedó en [PENDIENTES.md](../../PENDIENTES.md) › «Revisión con celular (09/12/2026)». Flujos reales para la ayuda y el manual: [FLUJOS-MANUAL.md](FLUJOS-MANUAL.md).

## Hallazgos

Gravedad juzgada por Opus sobre lo que trajo cada bloque. «A verificar» = no confirmado todavía.

### B1 — barrido y Estándar

- **Media** · Cuenta suspendida: toda ruta, `/cuenta` incluida, lleva a `/pendiente` y no se ve cómo salir (`/salida`). Callejón.
- **Media** · `/actualizar-clave` (todos): botón de 24 px y enlace de 22 px de alto, debajo de los 44 px.
- **Media** · `/en-vivo/[id]`: escala de títulos fuera de regla (h1 16 px, h2 14/24/28 px, h3 14 px); campo sin caja con contraste 2,80:1 (Admin); cabecera → contenido a 12 px (regla 16).
- **Media** · `/mi-area/equipo` (Resp.): «Marcar listo» primario repetido 6 veces (uno por fila).
- **Baja** · Dos primarios fuera de formulario en `/material/[id]` y `/repertorio/[id]`; tarjeta dentro de tarjeta en `/material/[id]`.
- **Baja** · Aire de cabecera a panel en 24 en vez de 16: `/reuniones/[id]`, `/material/[id]`, `/notas/[id]`, `/feedback/admin`, `/cronograma/[id]/compartir`, `/cronograma/[id]/personas`. `/notas/[id]`: panel a panel 0 (regla 8).
- **Baja** · Selects de 27 a 30 opciones en `/personas/[id]`, `/cronograma/[id]`, `/repertorio/[id]`.
- **Baja** · Textos explicativos de más de 100 caracteres: reportes, historial, `/repertorio/[id]`, `/material/[id]`, `/respuestas`, `/mi-area/equipo` (172).
- **Baja** · Las páginas «No encontramos esta página» responden HTTP 200 (no 404).
- **A verificar en B9** · Int. Música ve una lista de 20 personas en `/personas?view=por-aprobar`. El código solo carga «por aprobar» para administración, así que probablemente es el directorio general; se confirma en B9.
- **A verificar** · `/notas` y `/pedidos`: pestañas pegadas a las tarjetas (0 px); puede ser medición de un contenedor intermedio.
- **Descartado** · `/demo/*` sin sesión de demostración muestra «No encontramos»: es lo buscado (`requireDemoSession`). `/ensayos*` ya no existe (ruta vieja del script).
- **Dudas del Estándar** (se deciden con el propietario): primario dentro de una fila en `/avisos`, `/pedidos`, `/notas`; «Agregar a Ensayo de mañana» repetido por canción en `/canciones`, `/recursos`, `/cronograma/contenidos`.

### B1b — mejoras aprobadas y acento

- **Media** · Opción 15 no quedó como se aprobó: en Inicio, al confirmar, aparece el aviso «Confirmaste…» con «Cambiar respuesta» en vez de «✓ Confirmado» con «Deshacer» en el botón; en `/respuestas` la tarjeta sale de «Confirmar» y el botón solo se ve en «Ver todos». Sin respuesta inmediata (no hay `useOptimistic`). `b1b/05-imus-*`.
- **Media** · `/mi-servicio` (Integrante, 360 px): «Próxima 10 de diciembre de 2026» corta «diciembre» a mitad de palabra. `b1b/04-imus-mi-servicio-y0-*`.
- **Baja** · Opción 5: en `/respuestas` cada ítem es su propia tarjeta dentro del grupo del día, y «Para saber» (Integrante) no agrupa por día.
- **Baja** · Opción 11: Cronograma y otras pantallas no migradas siguen con títulos 20/700 (DESIGN las lista como pendientes).
- **Duda (acento)** · El contador azul relleno junto a «Para hacer» rellena con acento un dato que no pide acción; los chips elegidos rellenos sí están admitidos por DESIGN.
- **A mirar a ojo** · Tonos de Multimedia (verde oliva) y Música (verde azulado) cerca de los colores de estado (regla del 08/12: nunca rojo/amarillo/verde).
- **Sin verificar** · Opción 8 (vivo de escenario): no había reunión en vivo; se cubre en B8.
- Opción 1 sin hora de llegada: decidido en E3, no es hallazgo. El oscuro se probó con el selector de la app (B10 confirmó que Chrome también sigue el del sistema).

### B2 — cuentas

- **Descartado (error del montaje)** · Sin `ACCESS_REQUEST_ORG_SLUG` en el servidor, quien se registra solo ve «Todavía no podemos enviar tu solicitud» y no tiene botón: callejón. El servidor de prueba se levantó sin la variable (`docs/SETUP.md` la pide). Corregido: se reinició con `pasada-android` y el caso se repite al principio de B3. `b2/06-nueva-tras-perfil.png`.
- **Media** · Cuenta suspendida: `/cuenta` la manda a «Tus datos» (`/completar-perfil`) sin «Cerrar sesión» ni volver. En `/pendiente` sí puede salir (corrige lo visto en B1). `b2/47-*`.
- **Media** · Cambiar clave con la actual mal: solo «Revisá los campos indicados.», sin marcar el campo. `b2/17-*`.
- **Media** · Unirse por enlace/QR pide cuatro confirmaciones («Unirme al equipo», perfil, otra vez «Unirme», «Aceptar» y «Sí, confirmo»). `b2/41`–`44`.
- **Baja** · Los nombres de rol no coinciden entre el formulario de invitación («Consulta»), lo guardado («Pastor») y el correo («Integrante»). `b2/11-*`.
- **Baja** · El correo de invitación y `/unirse` nombran «Continuar con Google», que no aparece si Google está apagado.
- **Baja** · `/pendiente` tras el perfil: «Editar» pegado al borde y dos avisos azules que se contradicen. `b2/06-*`.
- **Baja** · Textos: el perfil de una cuenta ya aprobada dice «La ve solo Admin, que revisa tu cuenta»; la cuenta eliminada recibe correo de recuperación con enlace inválido.
- **Baja** · Diálogo del QR en escritorio a 900 px de alto: el botón de cerrar queda cortado. `b2/36-*`.

### B3 — reunión completa

- **Media** · Reunión cancelada: sus avisos viejos siguen con «Confirmar / No puedo» y cuentan en «Necesitan tu decisión»; al tocar sale «Esa asignación ya no está vigente» y la asignación queda `pending` en la base. `b3/43-`, `53-`, `54-`.
- **Media** · Aviso de cambio que dice «Ahora 27 dic 10:00 (antes 27 dic 10:00)» cuando solo cambió la duración. `b3/43-`.
- **Media** · `/cronograma/[id]/personas` con un responsable asignado: «Sin puestos requeridos», «Equipos» vacío y «Participantes: ninguno todavía». `b3/28-`.
- **Media** · Compartir: `/cronograma/[id]/compartir` solo arma el PDF; el enlace y WhatsApp están en el ⋮ de `/ver`. El PDF arranca en «Equipo» en vez de «Público».
- **Baja** · Cancelar está solo en el ⋮ de la tarjeta de `/cronograma`, no dentro de la reunión.
- **Baja** · Inicio no lista la reunión recién publicada (muestra 2 y «Ver las N»).
- **Baja** · Migas «Detalle» en `/cronograma/catalogos`; «Ajustes de reuniones» abre en «Reuniones»; el menú ⇅ tapa la fila siguiente; «+ Crear persona “Tom”» aparece al asignar.
- **Baja** · Escritorio: el mes entra en 1280×800, pero la página mide 1061 px de alto.

### B4 — respuestas

- **Media** · Confirma lo de B3: un aviso de una reunión cancelada sigue pidiendo Confirmar/No puedo, y su página muestra el programa con «Participás». `b4/30-`, `31-`.
- **Media** · `/cronograma/[id]/personas` se contradice: «5 sin confirmar» junto a «1 de 5 confirmados — 4 pendientes»; contadores en 0 con gente debajo; «3 de 6» y «3 de 10» a la vez. `b4/08-`, `14-`.
- **Baja (corregida en B9)** · `/disponibilidad/equipo` no lista sola los días «no puedo»: aparecen al consultar esa fecha («No disponible · por ausencia cargada», `b9/a-21`, `a-23`) y al asignar o aprobar. Decidir si alcanza.
- **Baja** · Se pide decidir sobre una reunión ya pasada. `b4/30-`.
- **Baja** · «✓ Confirmado» dos veces seguidas (pastilla y botón) en la vista del Responsable. `b4/07-`.
- **Baja** · Confirmar desde `/cronograma/[id]/ver` no da respuesta visible: la tarjeta desaparece. En Avisos sí dice «Respuesta guardada.». `b4/05-`.
- **Baja** · Nombres cruzados: «Avisos» del menú lleva a `/respuestas` y la campana a `/avisos` titulado «Notificaciones». Inicio dice «Pendiente» para «Aún no lo sé».
- **Baja** · Quien es propuesto como reemplazo no recibe aviso hasta que se aprueba. `b4/25-`.
- Recordatorios: no hay correo de recordatorio (la app no lo manda); una segunda corrida no duplica.

### B5 — mensajes

- **Media** · Abrir o responder una nota o un pedido no baja la campana: el aviso sigue «Sin leer» y solo se marca al tocarlo desde Avisos (rmus, campana 10 → 10). `b5/11`, `b5/29`.
- **Media** · `/pedidos` a 360 px: el texto del pedido recibido queda en una columna angosta de 6–8 líneas porque fecha y «Esperando» ocupan los costados. `b5/20`.
- **Media** · Feedback: el texto invita a mencionar con «@…», pero el formulario no ofrece a nadie y escribir «@Carla» no hace nada. `b5/36`, `b5/37`.
- **Baja** · Nota sin equipo: solo «Revisá el texto e intentá de nuevo.», cierra el formulario y pierde lo escrito. `b5/16`.
- **Baja** · Con el teclado abierto la barra de abajo sigue visible y se come casi media pantalla. `b5/07`, `b5/21`.
- **Baja** · Nota eliminada abierta por enlace: «consultá con administración si necesitás acceso». `b5/48`.
- **Baja** · Pedido sin respuesta: «Sin respuesta» para quien pide y «Esperando» para quien recibe. `b5/19`, `b5/20`.
- **Baja** · Escritorio: el 2 de «Confirmar» pegado a «Disponibilidad». `b5/36`.
- Pedidos no tienen «resolver» ni «archivar» aparte: la primera respuesta lo pasa a «Resueltos». Integrante puede escribir notas a cualquier equipo (así lo dice DECISIONS). Datos de B5 que quedan: feedback de la reunión «cerrada hace 10 min» (se le cargó vivo terminado por SQL).

### B6 — música

- **Alta** · «+ voz» en `/repertorio/[id]` no agrega nada: no se puede asignar la voz de cada canción. Confirmado en código: `song-voices.tsx` llama a `addVoice(before, "")` y `src/lib/music/worship.ts` descarta el id vacío. `b6/21`.
- **Media** · Música no puede cargar BPM ni enlaces de Spotify/YouTube, ni eliminar una canción: «Datos de la canción» y «Eliminar» solo aparecen para Admin y Coordinación, pero la ficha dice «Música todavía no cargó un video ni un enlace» y DECISIONS:153 dice que Música los edita. `b6/38`, `b6/10`.
- **Media** · La playlist guardada solo la ve Coordinación; Multimedia, Sonido y Música no, aunque el aviso dice que se comparte con ellos. `b6/33`. (Puede ser a propósito: decidir.)
- **Baja** · Alta de canción con dos campos de título seguidos y «Ver coincidencias» pegado a la etiqueta (`b6/02`); «Canciones» repetido bajo la pestaña (`b6/01`); «Tono de esta reunión» sin aire (`b6/16`); mensaje de compartir duplicado; un error al eliminar abre «+ Agregar»; texto redundante «Sin enlace de YouTube ni de Spotify (…falta youtube y spotify)».
- **Baja** · Tras volver a compartir, la pantalla sigue diciendo «versión 1» (en la base es 2) y Multimedia no recibe aviso nuevo.
- Funciona: cargar canción con teclado real, letra y acordes, repertorio, equipo del día, quién lidera, tono, compartir, «En preparación» antes de compartir, abrir Spotify y YouTube; Integrante también carga canciones, Sonido y Programa solo leen.

### B7 — contenidos

- **Media** · Recursos › Materiales muestra a todos los roles el enlace «Material de Multimedia»; quien no es Multimedia llega a un texto sin acceso y sin botón para volver (callejón). `b7/29`.
- **Media** · «Contenido por equipo» con un enlace sin https: saca a Cronograma con «Datos inválidos.», sin decir qué falló y perdiendo lo escrito. `b7/23`.
- **Media** · Recurso en uso: «Cambiá primero sus vínculos en un borrador» no dice dónde; la serie dice «Sin usar todavía» aunque un mensaje la usa y muestra Eliminar igual. `b7/26`, `b7/32`.
- **Media** · Multimedia no puede quitar un enlace que agregó en su material.
- **Media** · Agregar una serie con título repetido dice «Catálogo actualizado.» y no agrega nada (renombrar sí avisa el error). `b7/05`.
- **Baja** · «El nombre cambia en las 0 reuniones de la serie»; todo éxito (incluso eliminar) dice «Catálogo actualizado.»; eliminar archivo privado confirma con casilla y no con diálogo; «Subir archivo privado» sin recuadro (`b7/14`); el error de subida pierde el título (`b7/19`); «Abrir archivo privado» sale a la URL de storage; «Próximas» incluye reuniones ya cerradas hoy (`b7/02`); Responsable de otro equipo ve «No encontramos esta reunión» aunque existe.
- **A decidir** · Integrante de Programa tiene la pestaña Contenidos con editor completo.
- Funciona: series, anuncios, mensajes, recursos, subir un archivo elegido en el teléfono, abrirlo y borrarlo, contenido por equipo, materiales; Música no ve Contenidos y los archivos privados dan 404 a quien no corresponde. Quedó un borrador sin publicar en el equipo Música de «Domingo completo» y el recurso «Enlace B7» en uso.

### B8 — en vivo

- **Alta** · Vista escenario (teléfono y Mac): el nombre de la actividad de «Ahora», la etiqueta «AHORA» y la barra de progreso casi no se ven (texto `rgb(11,18,32)` sobre fondo oscuro). Confirmado en la captura. `b8/35`, `b8/37`, `b8/36`.
- **Media** · Escenario a 360 px: «Programada pa…» cortada en el borde. `b8/35`.
- **Media** · `/cronograma/[id]/en-vivo` no se actualiza sola (seguía en la actividad anterior a los 32 s); hay que recargar o abrir «Pantalla completa». `b8/41`.
- **Media** · «Enviar mensaje» abre una ventana con el mismo título y un desplegable repetido; «Mensaje enviado.» queda fuera de pantalla. `b8/09`, `b8/10`.
- **Media** · El texto promete que el mensaje «queda en Notificaciones», pero tras «Entendido» no aparece en Avisos.
- **Baja** · Tras un corte de red en el que perdió el control, no avisa «Ya no tenés el control»; «Ceder el control» cede al elegir, sin confirmar; «Suplente» lista al propio operador; el mensaje de escenario sigue tras cerrar; cabecera truncada y hora en dos líneas; Sonido recibe en tercera persona «Pablo Ferreyra necesita reemplazo»; el pedido de feedback no aparece en Avisos ni en la campana.
- **Opción 8: distinta.** «Ahora» en grande y tiempo de 64 px con barra están (64 px en consola, 86 px en escenario), pero «Sigue» no muestra su nota: solo en «Ver indicación del bloque». `b8/38`. El vivo fuerza tema oscuro, así que no hay versión clara.
- Funciona: iniciar con suplente, avanzar con observadores al instante, mensajes a escenario y a un equipo, ceder y tomar el control, reemplazo, corte de red real de 30 s (avisa «Sin conexión», bloquea y resincroniza en menos de 10 s), cierre con confirmación, resumen en los tres roles y pedido de feedback a los 10 min.

### B9 — equipo y administración (pantallas)

- **Media** · Pastor, `/calendario`: todos los días dicen «Sin reuniones», aunque Inicio y Cronograma listan 7 publicadas. `b9/a-53`.
- **Media** · Equipo listo: deja «Marcar listo» con «Armando · 0 de 1» y avisa a Coordinación «Música está listo». `b9/a-76`. (Puede ser a propósito: decidir.)
- **Baja** · Reportes con «Desde» mayor que «Hasta» intercambia las fechas sin avisar (`a-36`); Puntualidad muestra «0 de 0 actividades», «Empezó −5 h 51 min», «Duró 55 de 0 min» para la reunión cerrada en B8; Iglesia acepta 600 letras de dirección, dice «Guardamos la dirección.» y guarda 200 (`a-39`), y en escritorio el campo es diminuto; el mismo equipo se llama «Coordinación» en Mi área y «Programa» en `/mas`; Mi equipo de otro equipo da «No encontramos esta página» (`a-19`); Pastor sin asignaciones ve «Marcar días que puedo».
- Integrante de Música **no** ve «por aprobar» en ningún lado (`a-40`…`a-47`); solo Admin (`a-35`).
- Funciona: `/mas` por rol, tareas (proponer, aceptar, asignar, lista, reabrir, vencida), Equipo listo, Formaciones, Mi servicio, calendario, cobertura, reportes, historial, iglesia, diagnóstico y Pastor; sin desbordes a 360 px.

### B9 — acciones de Admin (pedido del propietario)

- **Media** · «Agregar equipo» con nombre repetido dice «No se guardó… Revisá la conexión»: mensaje falso. `b9/b-07`.
- **Media** · Editar reunión con título vacío: error en inglés «Too small: expected string to have >=1 characters». `b9/b-59`.
- **Media** · Tras cancelar una reunión, el aviso «Cambió el horario» sigue en «Necesitan tu decisión» con «Confirmar» (mismo problema que B3/B4). `b9/b-71`, `b-72`.
- **Media** · «Suspender acceso» actúa al instante, sin confirmar, y responde «Operación completada.». `b9/b-31`.
- **Baja** · «Eliminar persona» con datos en uso apila dos errores (`b-40`); el error de versión al cancelar queda cortado en el menú ⋮ (`b-67`); quitar una actividad no confirma (hay «Deshacer», `b-62`) y los cambios de actividad piden «Guardar ahora»; avisos viejos quedan obsoletos tras quitar a alguien del equipo; reactivar una cuenta no avisa; «Ver las 4» muestra 3; el aviso «Te propusieron como Responsable» no se puede tocar.
- **A decidir** · Responsable de Programa puede crear equipos («Agregar equipo»).
- No hay «borrar reunión»: solo «Cancelar reunión» (borrador y publicada), y el Integrante deja de verla.
- Funciona: crear equipo y sumar gente, hacer responsable (la persona acepta desde Inicio), quitar del equipo con aviso, suspender (el teléfono muestra «Tu cuenta está suspendida» con sesión abierta y al reingresar; «Pedir que revisen mi caso» llega a Admin), reactivar, eliminar cuenta (no puede entrar), editar reunión publicada con título, fecha, hora y actividades, y el Integrante ve los cambios.

### B10 — propio del teléfono

- **Media (a verificar)** · Letra grande del sistema (`font_scale` 1.3): el texto de la página no cambia, solo la barra de Chrome. Con zoom 130 % como sustituto, «Mi servicio» se corta a «Mi …» y el menú de compartir de la reunión desborda. `b10/32`–`35`. Falta ver si Chrome 158 aplica la escala del sistema por su ajuste propio de «Tamaño de texto».
- **Media** · Sin red, «No puedo» → «Sí, confirmo»: la pantalla entera pasa a «No pudimos cargar esta página»; con la red de vuelta, «Reintentar» recupera recién al tercer toque. La respuesta no se guarda (bien), pero no lo dice. `b10/45`–`47`.
- **Baja** · En horizontal quedan ~274 px útiles entre cabecera y barra (`b10/36`); la página sin conexión muestra «(unsure)» sin traducir (`b10/41`); la app instalada abre en la Agenda pública y no en Inicio (`b10/53`); el texto «Este navegador no ofreció un instalador automático…» aparece junto al cuadro de Chrome (`b10/51`); en `/personas` las pestañas se desplazan y «Equipos» queda «quipos» (`b10/56`); «Invitar a alguien» dice «No crean una cuenta ni envían mensajes».
- Funciona: gesto atrás (cierra diálogos sin salir), teclado (campo a la vista, teclado numérico, de correo y fecha nativa, Enter envía), modo oscuro del sistema con «Seguir sistema» y tema fijo que persiste, rotación sin desborde, modo sin conexión de solo lectura, segundo plano 2 min sin perder sesión ni estado, instalar como app (ventana propia con sesión) y desinstalar.
- **Corrige B1b:** Chrome sí sigue el oscuro del sistema; lo que lo forzaba a claro era Playwright al navegar.

## Incidentes del entorno

- B0: al limpiar el sitio de prueba en el teléfono se borraron **todas** las cookies de Chrome del teléfono (el contexto por CDP es el Chrome real). Hay que volver a iniciar sesión en los sitios de siempre. Corregido: la limpieza ahora filtra por `127.0.0.1`.
- B6: al tocar ▶ se abrió la app Spotify del propietario y sonó su música unos 97 s; se pausó y se borraron las capturas que la mostraban. Desde B7 no se tocan reproductores.
- Revisión de Gentle AI del hook `pre-push`: no corrió; el `claude` de terminal (2.1.311) informa «límite de sesión» aunque la cuenta tiene margen.

## Para responder al final

1. Actualizar el `claude` de terminal (2.1.311) para que vuelvan las revisiones de Gentle AI.
2. Volver a iniciar sesión en los sitios de siempre en el Chrome del S23 (B0 borró sus cookies).
3. Decidir lo marcado «A decidir» o «decidir»: disponibilidad del equipo que no lista sola los días «no puedo» (B4/B9), playlist visible solo para Coordinación (B6), Integrante de Programa con editor de Contenidos (B7), «Equipo listo» con 0 de 1 armado (B9), Responsable de Programa que crea equipos (B9).
4. Acento: el contador azul relleno junto a «Para hacer» y los tonos de Multimedia y Música cerca de verde (B1b).
5. Opciones 15 y 8: ¿se ajustan a lo aprobado o se acepta como quedaron?
