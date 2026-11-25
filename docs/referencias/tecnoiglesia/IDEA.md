# Referencia: app Tecnoiglesia (com.tinetwork.tecnoiglesia)

Auditada el 25/11/2026 por ADB en un Samsung SM_S911B. No es Crono Unidos: es una app React Native (naranja sobre fondo oscuro) de otro producto. Sirve como referencia de ideas y de fricciones.

Las capturas están en `capturas/` (148 PNG, ignoradas por git: muestran email y datos personales; no commitear).

## La idea

Una sola app para que una iglesia coordine su servicio semanal: música, servicios (el culto con su programa), equipos de personas y recursos. Cinco pestañas: Inicio, Servicios, Música, Cursos, Más.

- **Organización**: el usuario puede pertenecer a varias y cambiar la activa desde Inicio. Cada una tiene miembros, plan (Gratis: 5 miembros) e invitaciones.
- **Servicios**: asistente de 8 pasos (título, fecha y horario, áreas, programa con bloques, etc.). Detalle con pestañas Programa, Equipo, Setlist, Recursos. Bloques: Anuncios, Canción, Predicación, Lectura, Oración y otros. Se puede partir de plantillas.
- **Música**: Explorar, Mi biblioteca, Playlists, Recientes. Cada canción tiene Acordes, Letra, Video, Info e Historial. Alta de canción por formulario o pegando letra con acordes.
- **Equipo**: roles Miembro, Coordinador y Gestor; perfil de servicio con áreas (Multimedia, Música, Iluminación, Video) y disponibilidad.
- **Invitar**: enlace o QR con rol elegido (cualquiera que lo abra entra) e invitación por email.
- **Avisos y calendario**: campana de notificaciones y suscripción al calendario por enlace privado (feed), no un calendario dentro de la app.

## Lo que funciona bien (✓)

- Descripciones de rol claras al invitar.
- El flujo de crear servicio con programa por bloques es entendible de punta a punta.
- La biblioteca de canciones con acordes, letra y video en un mismo detalle.

## Fricciones encontradas (⚠)

- Pantalla gris de más de 1 minuto tras «Crear servicio».
- La plantilla de servicio no rellena los ítems; duraciones por defecto de 0 min.
- El título tiene un placeholder que parece un valor, pero es obligatorio.
- Nombres inconsistentes («Evento especial» / «Evento»), mezcla AM/PM y 24 h, «Input list» en inglés, texto truncado («Estacio namiento»).
- Se crea el rol «Voluntario» solo, sin explicación.
- Contadores contradictorios (Inicio dice «No tienes servicios próximos» y hay próximos; «0 áreas activas»).
- Tocar una notificación no hace nada ni la marca como leída.
- El calendario muestra URLs privadas truncadas; «Regenerar enlace» no confirma nada.
- Encabezado del enlace/QR pisa la barra de estado y la X de cerrar es difícil de tocar.
- Plan «se gestiona desde la web» junto a «Gestionar en Play Store»: contradictorio.

## Invitar por email (recorrido hecho, 25/11/2026)

Formulario «Invitar miembro»: organización destino, contador de cupo del plan («Miembros, contándote (plan Gratis) 1/5»), Email, Rol (Miembro, Coordinador, Gestor, **Administrador: control total excepto facturación**), Mensaje opcional y «Enviar invitación». Se envió una invitación real a un mail del propietario con rol Miembro.

- ✓ El cupo se ve antes de invitar y explica que la pendiente ya cuenta («Puedes invitar a 3 personas más · 1 invitación pendiente ya cuenta»).
- ✓ La invitación aparece en la pestaña Invitaciones con email, rol y fecha.
- ⚠ Al enviar no hay confirmación: vuelve a «Mi equipo» con «Cargando invitaciones…», y el formulario reapareció vacío con el rol en Coordinador (estado viejo) hasta cerrarlo con Atrás. Riesgo de enviar dos veces.
- ⚠ El rol Administrador existe en el formulario pero no en el enlace/QR (solo Miembro, Coordinador, Gestor).
- ⚠ El contador «Miembros» (2/5) sube al invitar, antes de que la persona acepte, mientras Miembros (1) sigue en 1.
- ⚠ Invitaciones no muestra acciones (reenviar, cancelar) a simple vista.

## Ideas para Crono Unidos (★)

- Plantilla de servicio que sí cargue ítems con duración razonable.
- Estados de carga con progreso, nunca pantalla gris.
- Calendario dentro de la app, además de la suscripción.
- Notificación que lleva a su pantalla y se marca leída.
- Enlace de invitación con rol, vencimiento y revocación visibles.

## Datos de prueba que quedaron en esa app

Canciones «Cancion de prueba» y «Segunda prueba», servicio «Servicio de prueba» (org Confe). La organización activa quedó en «Unidos Para Servir» por un toque cruzado; pendiente decidir si se vuelve a Confe.

## Sin recorrer

Predicación/Lectura/Oración añadidos, asignar roles en Equipo, agregar recursos, Más herramientas y Asesorías, submenús de Configuración, Cursos, «Pegar canción con acordes» y el formulario de invitar por email (pendiente del mail que dé el propietario).
