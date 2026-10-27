# Recursos y canciones — 18/10/2026

## Implementado en local

- La biblioteca de canciones **ya existía**. Se amplía con columnas normalizadas opcionales `spotify_url` / `youtube_url`; no se crea otro catálogo.
- Gestión desde Cronograma → Contenidos; consulta con búsqueda por título/artista en `/canciones`, accesible desde Más. Hasta 500 canciones visibles, incluida indicación activa/inactiva. Búsqueda sobre ese conjunto, sin paginación global.
- Spotify admite canciones (`track`), no playlists. *Reemplazado el 27/10/2026: el repertorio de una reunión acepta además un enlace de playlist de Spotify o YouTube (ver DECISIONS, «Biblioteca de canciones y enlaces»).* YouTube admite video/watch, youtu.be y shorts. Se normalizan los enlaces y se quita seguimiento; no se descarga música, reproduce embebido, consulta APIs ni verifica existencia de cada canción.
- Enlace de cada canción disponible también en el detalle de la actividad para lectores autorizados. `target=_blank` y `rel=noopener noreferrer`.
- Recursos HTTPS reconocen Drive/docs.google.com y Canva/canva.link. El destino se abre en el proveedor. No se resuelven enlaces desde el servidor ni se importan documentos.
- La subida existente conserva Storage privado (PNG/JPEG/WebP/PDF, máximo 5 MB); **no sube a Drive o Canva**. Esa integración requeriría otro alcance y permisos OAuth.

## Permisos

No se cambian grants ni RLS. La biblioteca global requiere `read_content` de la organización; la gestión requiere el permiso existente de edición de reuniones. Un permiso limitado a equipo no se transforma en lectura global: consulta lo que permitan sus actividades/políticas. Visitantes públicos no reciben estos enlaces por esta ampliación.

Las URLs se validan tanto al guardar como al proyectar botones; se rechazan protocolos inseguros, credenciales en URL, dominios falsos y rutas de canciones no admitidas. Constraints SQL exigen formatos canónicos. Enlaces almacenados inválidos no se convierten en botones ejecutables.

## Migración / despliegue

`20261018103000_song_media_links.sql`, probada y aplicada **solo al Supabase local**. Remote Preview conserva 33 migraciones en el último inventario de esta entrega. **Aplicar esta migración al proyecto correcto antes de desplegar el nuevo código**, porque las consultas ya seleccionan las columnas nuevas. No aplicar un seed general, borrar canciones ni alterar otros Supabase.

Si fuera necesario revertir la aplicación, las columnas adicionales son compatibles con la versión anterior; conservarlas y sus datos. No hacer rollback destructivo de columnas por defecto.

## Verificación

- Unitarias: normalización, enlaces vacíos/maliciosos, dominios exactos, proveedor y parseo del catálogo.
- SQL/RLS: constraints y lectura restringida a usuarios autorizados, anon sin acceso.
- E2E Chrome desktop/mobile: creación de canción con los dos enlaces, persistencia y lectura en biblioteca; recursos ficticios Drive/Canva; subida, apertura protegida, reemplazo y eliminación de archivo privado en entorno de pruebas.
- Enlaces reales aportados por el propietario: abiertos en navegador, **sin guardarlos en el repositorio o datos remotos**. Drive mostró un PDF accesible sin iniciar sesión. El enlace corto de Canva condujo al **editor** de invitado: no se modificó su contenido ni se cambiaron permisos.

**Pendiente:** elegir un enlace de Canva de visualización o confirmar intencionalmente su permiso de edición. Verificar ambos enlaces con cuentas reales del equipo. Abrirlos en un navegador no acredita permisos de todos los integrantes; guardar una URL no concede acceso al proveedor. No se comprobó reproducción real de Spotify/YouTube con cuentas de usuarios.
