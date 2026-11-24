# Lista de pruebas: UI en el celular (24/11/2026)

Lo que hay que probar a mano de cada PR de la cadena de [PLAN-UI-CELULAR.md](PLAN-UI-CELULAR.md). Todo está en `main` y en producción, pero ninguna sesión pudo verlo con datos reales ni en un teléfono.

**Cómo probar:** en el teléfono, a 390 px, en claro y oscuro, usando `127.0.0.1` (nunca `localhost`, que tiene cookies viejas). Cuando se indica, con un usuario de cada rol: Admin, Responsable de equipo e Integrante.

## #250 y #251: base y Fase 1

- [ ] Inicio del integrante: «Tus próximas fechas» con el recuadro del día, sin «Te lo pidió…».
- [ ] Inicio del responsable: la tarjeta del equipo.
- [ ] «Ver los N pendientes ›» abre la lista completa, sin el tope de 3, con tareas, programa e invitaciones.
- [ ] Cobertura › Puestos: colores por estado (amarillo pendiente, rojo, verde).
- [ ] Respuestas › Confirmar: «Confirmar» principal y más ancho, los tres botones en una fila, y confirmar sigue funcionando.

## #253: Fase 2 (Calendario, Editor, Personas)

- [ ] Calendario: leyenda a la vista, día elegido en ficha, «Ver todas».
- [ ] «Crear reunión» solo aparece para quien puede crearla.
- [ ] Editor: un solo estado de guardado; «Publicar» principal solo con cambios sin publicar.
- [ ] La duración es texto y se edita en el detalle.
- [ ] Arrastre de filas: es fácil de encontrar sin agarradera. Si no lo es, decidir qué hacer.
- [ ] Personas de la reunión: resumen con chip rojo si hay un crítico; «+ Asignar persona» solo para quien puede asignar.

## #254: Fase 3 (voz principal por canción)

- [ ] El acordeón aparece en cada actividad con canciones y muestra «N canciones · M sin voz principal».
- [ ] Se elige la voz principal sin abrir el detalle.
- [ ] Con el acordeón abierto, el arrastre de filas sigue funcionando en el editor real.
- [ ] Mientras la migración no esté aplicada, la voz elegida **no se guarda**.
- [ ] Antes de aplicar la migración: en producción, `write_editor_revision` y `editor_snapshot` coinciden con las de las pruebas (`pg_get_functiondef`).
- [ ] Después de aplicarla (con tu OK): la voz se guarda y se ve al reabrir.

## #255: Fase 4 (En vivo), lo más importante antes del domingo

- [ ] Consola de Programa: «Sigue» con el subbloque, las canciones y el responsable; «Después» separada; el ⋮ al lado de «Siguiente».
- [ ] Menú ⋮ por rol: Programa y Admin ven «Ceder el control» e «Interrumpir jornada»; el integrante no.
- [ ] «Enviar mensaje» y «Ver indicación del bloque» funcionan para todos.
- [ ] Dos teléfonos: el «Siguiente» del primero llega al segundo sin recargar.
- [ ] Sin conexión (modo avión o Wi-Fi sin salida): aparece el aviso ámbar con «Reintentar conexión» y «Siguiente» queda en «Esperando conexión…».
- [ ] Al volver la conexión, «Reintentar conexión» recupera la consola.
- [ ] Vista del integrante: «Te toca» con el puesto.
- [ ] Con la reunión cerrada dice «Gracias por servir», sin errores de conexión.
- [ ] La voz principal en «Sigue» solo se ve después de aplicar la migración.

## #256: Fase 5a (Más, Mi equipo, Personas, Equipos, Mi cuenta)

- [ ] Más: filas tocables y contadores.
- [ ] Mi equipo: pastillas y estado segmentado.
- [ ] Personas: pastillas y filas por letra.
- [ ] Equipo abierto: la hoja del integrante.
- [ ] Mi cuenta: la portada y una hoja por bloque.
- [ ] Botón Atrás de Android: no deja en una pantalla rara.

## #257: Fase 5b (Notas, Pedidos, Canciones, Contenidos)

- [ ] Notas y Pedidos: carpetas en pastillas, tarjetas y hoja de alta; crear una nota y un pedido sigue funcionando.
- [ ] Canciones: filas con ▶.
- [ ] Contenidos: pastillas y lista de lo que falta.

## #258: Fase 5c (Historial, Agenda pública, Cerrar sesión, 404)

- [ ] Historial (Admin): filas por día, pastillas de tipo y hoja de fechas.
- [ ] Agenda pública (sin cuenta): muestra lo mismo que antes, sin la duración, y nada más.
- [ ] Cerrar sesión: pide confirmar.
- [ ] Al confirmar cierra de verdad (volver atrás no deja entrar) y cancelar no cierra.
- [ ] 404 y sin acceso: ícono y texto, con una URL inexistente y con una página sin permiso.

## #259: Fase 6 (Avisos, Disponibilidad, Invitaciones, Plantillas, Cierre)

- [ ] Avisos (campana): las decisiones primero y el resto en filas.
- [ ] Disponibilidad: calendario para tocar días; marcar y desmarcar guarda bien.
- [ ] Coordinar Disponibilidad con `feat/disponibilidad-con-funcion` (sin push).
- [ ] Invitaciones a equipos: tarjetas; aceptar y rechazar siguen funcionando.
- [ ] Tipos y plantillas (Admin): el resumen.
- [ ] Cierre de la reunión: el resumen del domingo, con una reunión cerrada de verdad.

## #260: Fase 7 (autenticación), riesgo alto

- [ ] Ingresar: primero el correo, después la contraseña; probar correo vacío, correo inválido, contraseña mala y contraseña buena.
- [ ] El gestor de contraseñas autocompleta en dos pasos.
- [ ] Google: entra y vuelve a donde estabas.
- [ ] Recuperar contraseña: llega el correo, el enlace abre «Elegir nueva contraseña» y la nueva funciona.
- [ ] Registro: completar perfil y ver «solicitud enviada». No promete «te avisamos por correo» si ese correo no se envía.
- [ ] Cuentas especiales: pendiente de revisión, suspendida y eliminada, cada una con su pantalla.
- [ ] El botón «Mostrar» de la contraseña no rompe los E2E que buscan la etiqueta «Contraseña».

## Antes de dar todo por bueno

- [ ] Correr todos los E2E con sesión una vez: las sesiones editaron varios a mano y ninguno se corrió.
- [ ] Aplicar la migración `20261213090000_song_lead_voice.sql` (con OK) y repetir el chequeo de voz principal.
- [ ] Decidir: agarradera del arrastre, leyenda del calendario y los extras que la Fase 6 dejó afuera (Avisos agrupados por reunión, saludo en Invitaciones, «+ Nueva», «Duplicar» y «Usar para una reunión» en Plantillas, «Compartir resumen» y «Listo» en el Cierre).
- [ ] Borrar los worktrees temporales de `.claude/worktrees` (las ramas no se borraron).
