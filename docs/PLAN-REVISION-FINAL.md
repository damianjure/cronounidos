# Plan: revisión final en el celular (07/12/2026)

Última revisión de toda la aplicación en un teléfono Android real, con todos los roles y con interacciones entre dos personas. Reutiliza el método de [PLAN-PASADA-ANDROID-2.md](PLAN-PASADA-ANDROID-2.md) y reemplaza sus sesiones: desde entonces la app cambió mucho.

**Estado: corrido entero el 09/12/2026 (B0–B11).** Informe: [Crono-Docu: informes/revision-celular-2026-12-09/INFORME.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/revision-celular-2026-12-09/INFORME.md). Para repetirlo, el disparador sigue siendo «hacer prueba con celular»: se corre el plan entero, de B0 a B11, sin preguntar entre bloques.

Al arrancar: (1) leer este archivo y `docs/PENDIENTES.md`; (2) comprobar que `adb devices` muestra el teléfono y que ninguna otra sesión está trabajando en la carpeta; (3) si las mejoras visuales no terminaron, decirlo y preguntar una sola vez antes de empezar; (4) si hay ramas con cambios de la app sin fusionar en `main`, decirlo en el mismo mensaje.

**Ajustes del 09/12/2026** (revisión independiente del plan): versión fija, enlaces de Auth a `127.0.0.1`, prueba previa de los datos, rutas que faltaban y escritorio a 1280 px.

## 1. Cómo se prueba

- **Teléfono** (una persona): Galaxy S23 (360×780 px de pantalla), conectado por USB con depuración. Lo manejo por `adb` y Chrome DevTools; capturas con `adb`.
- **Mac** (las otras personas): Playwright con hasta tres sesiones a la vez, cada una con otro rol. Así un mensaje se manda de un lado y se mira llegar en el otro.
- **Datos:** Supabase local, base reiniciada y cargada con `scripts/fixtures/pasada-android.mjs` (iglesia ficticia, 21 cuentas). Producción no se toca.
- **App:** build de producción local bajo `/crono`, abierta en el teléfono como `http://127.0.0.1:3000/crono` (`scripts/pasada-adb.sh reverse`). Nunca `localhost`: en el Samsung tiene cookies viejas y rompe el login.
- **Versión:** se prueba `main` actualizado. En B0 se anota el commit exacto y va en el encabezado del informe.
- **Escritorio:** las otras personas en la Mac usan 1280 px; B1 barre además todas las rutas a 1280 px.
- **Correos** (invitación, recuperar clave): bandeja local, puerto 54324.
- **Recordatorios:** se llaman las funciones a mano, no se espera al reloj.
- La app **no tiene notificaciones push**: los avisos se miran en la campana, en Avisos y en el correo.

## 2. Qué se anota en cada pantalla

1. Las acciones funcionan y se ve el resultado (éxito y un error).
2. Sin callejones: se puede volver y no hay enlaces a «sin acceso» o «no encontrada».
3. Sin repeticiones ni textos largos.
4. Largo razonable y sin scroll horizontal.
5. Cada rol ve lo que le corresponde, y nada más.

Durante la revisión **no se arregla nada**: se anota con captura y gravedad. Excepción: una falla que impida seguir se avisa en el momento.

## 3. Bloques

| # | Bloque | Teléfono ↔ Mac | Tiempo |
|---|---|---|---|
| B0 | Montaje: anotar el commit de `main`; base limpia; Auth local (`site_url` y redirecciones) apuntando a `http://127.0.0.1:3000/crono`; cargar los datos (si el script falla con el esquema actual, se arregla acá: es la única excepción a «no se arregla nada»); build; limpiar los datos del sitio en el teléfono después de cada build (el service worker sirve la build vieja); conexión; relojes | — | 75 min |
| B1 | Barrido automático con `scripts/pasada-censo-rutas.mjs` (`PASADA_DISPOSITIVO=s23` y `=escritorio`): todas las rutas con cada rol a 360 px y a 1280 px (acceso, errores, desbordes, largo, enlaces rotos), incluidas las públicas `/demo/*`, `/unirse`, `/confirmar-enlace`, `/actualizar-clave` y `/pendiente` | solo Mac | 90 min |
| B2 | Cuentas: registro, invitación real por correo y por QR (`/unirse`), aprobar, pendiente, completar perfil, recuperar y cambiar clave, entrar con Google/Apple (hasta donde se pueda en local), `/cuenta` y salir, suspendida, eliminada | persona nueva ↔ Admin | 60 min |
| B3 | Reunión completa: crear, armar programa (incluido `/cronograma/catalogos`), asignar, publicar, compartir, agenda pública, cambiar y volver a publicar, cancelar | Coordinación ↔ Integrante | 90 min |
| B4 | Respuestas: confirmar, no puedo, aún no lo sé, disponibilidad, reemplazos, recordatorios, campana | Integrante ↔ Responsable | 60 min |
| B5 | Mensajes: notas entre equipos, pedidos (crear, responder, resolver, archivar), notas a una persona, feedback | dos Responsables en los dos sentidos | 45 min |
| B6 | Música: cargar canciones, letra, enlaces, datos, eliminar, repertorio, voz principal, compartir, abrir Spotify y YouTube | Música ↔ Multimedia | 60 min |
| B7 | Contenidos: series, anuncios, mensajes, recursos, subir un archivo desde el teléfono, contenido por equipo, materiales | Coordinación ↔ equipos | 45 min |
| B8 | En vivo: iniciar, avanzar, mensajes en vivo, ceder el control, reemplazo, escenario, corte de red y reconexión, cierre y resumen | operador ↔ dos observadores, y al revés | 90 min |
| B9 | Equipo y administración: `/mas`, tareas, Mi área (Equipo listo, Formaciones), Mi servicio, calendario y cobertura (`/cobertura/personas`, `/disponibilidad/equipo`), personas y equipos, ajustes de reuniones, reportes, historial, iglesia, diagnóstico, Pastor | Admin ↔ Responsable | 75 min |
| B10 | Propio del teléfono: gesto atrás, teclado, modo oscuro, letra grande, rotación, sin red, segundo plano, instalar como app | solo teléfono | 45 min |
| B11 | Informe: hallazgos por gravedad, capturas y pase a `PENDIENTES.md`. Cierre: restaurar `cron.job` (`node scripts/pasada-cron-corto.mjs restaurar`), devolver Auth local a como estaba y comprobar que `docs/informes/pasada-android-creds.json` sigue fuera de git | — | 45 min |

## 4. Tiempo y costo

- **Total estimado: 12 h 30** de mi trabajo (con imprevistos, entre 12 y 15).
- **En 3 tandas:** A = B0–B4 (6 h) · B = B5–B7 (2 h 30) · C = B8–B11 (4 h). Cada tanda lleva 30 min de margen; si se pasa, se anota y se sigue.
- **Tu tiempo:** solo conectar el teléfono antes de arrancar.
- **Tokens:** estimación gruesa, de 3 a 5 millones en total, la mayoría en caché. Las tandas se encadenan; si la sesión se llena, el avance queda anotado en el informe y se retoma desde ahí.

## 5. Control para no perder tiempo

- Antes de arrancar B1: los datos de prueba cargaron sin errores y una cuenta de cada rol entra en el teléfono.
- Antes de cada bloque: cuenta correcta en cada dispositivo y teléfono conectado.
- El primer caso de cada bloque se mira entero antes de seguir.
- Toda corrida larga lleva vigía: falla, 4 minutos sin salida y avance cada 5 minutos.
- Ante un error del entorno: se corta, se busca la causa una vez y se avisa. No se reintenta a ciegas.
- Al cerrar cada bloque: resumen corto con lo probado, lo que falló y lo que no se pudo probar.

## 6. Corre sin intervención (pedido del propietario, 07/12/2026)

Las tandas se encadenan solas, sin preguntar entre una y otra. **Antes de arrancar**, una sola vez:

1. Teléfono conectado por USB, con depuración activada y la Mac autorizada, y pantalla que no se apague mientras carga.
2. La Mac enchufada y con la tapa abierta.

La base local de prueba se borra y se recarga. Si se corta el cable o el teléfono pide autorización, se sigue con lo que corre solo en la Mac y se anota lo pendiente.

Arranca **después** de [PLAN-MEJORAS-VISUALES.md](PLAN-MEJORAS-VISUALES.md): antes se revisaría una app que todavía cambia.

## 7. Fuera de alcance

iPhone y Safari, un segundo teléfono físico, el escritorio más allá del barrido de B1 y las sesiones de la Mac, producción, las pruebas con personas de la iglesia, TalkBack y la sensación del arrastre con el pulgar (necesitan una mano).
