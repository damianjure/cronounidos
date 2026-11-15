# Pasada en Android — Informe parcial E1: cuentas e ingreso (14/11/2026)

Teléfono Samsung SM-S911B (Chrome 157, 411×798 px), app de producción local bajo `/crono`, base reseteada y alineada con el repo. Capturas en `docs/informes/pasada-android/E1-*.png`. Sin arreglos: solo se registra.

## 1. Qué se hizo
Recorrido real por el teléfono (por CDP) de: ingresar (clave mala, cuenta aprobada, pendiente, suspendida, eliminada), registro con validaciones, verificación de correo (Inbucket), completar perfil, cuenta pendiente y su acceso a rutas internas, solicitar acceso, recuperar y cambiar clave, unirse por enlace de equipo (anónimo, token malo, reusado, aceptar oferta), sesión sin cookies y llamadas directas a las funciones de permisos con sesión de cada rol. Cuentas creadas por el camino real: `nueva1` (solo confirmada) y `nueva2` (perfil, solicitud, clave nueva, integrante de Transmisión por enlace).

## 2. Resultados
Estados: Funciona · Falla · A medias · Duda. Fuente del esperado: comportamiento descrito en pantalla y `docs/ROLES-V2.md`/`DECISIONS.md` donde se indica.

| Id | Prueba | Obtenido | Estado | Sev. |
| --- | --- | --- | --- | --- |
| E1-01 | Ingresar con clave incorrecta | «No pudimos ingresar. Revisá el correo y la contraseña.» (no revela si el correo existe) | Funciona | — |
| E1-02 | Ingresar con cuenta aprobada | Entra a `/inicio` con sus datos | Funciona | — |
| E1-03 | Cuenta con perfil incompleto | Lleva a `/completar-perfil` | Funciona | — |
| E1-04 | Cuenta suspendida | Muestra «Estamos revisando tu cuenta. Administración tiene que aprobarla.» con «Solicitar acceso»: igual que una cuenta nueva, sin decir que fue suspendida | A medias / Duda | UX 3 |
| E1-05 | Cuenta eliminada | Mismo error genérico que clave mala | Funciona | — |
| E1-06 | Registro: clave corta, distinta, común, correo ya registrado | Cada caso muestra su mensaje o lo frena el navegador; el correo repetido da un mensaje genérico (no revela si existe) | Funciona | — |
| E1-07 | Registro correcto | Mensaje «Revisá tu correo…» debajo del formulario, que queda lleno | Funciona | UX 2 |
| E1-08 | Enlace de verificación | Paso intermedio con botón «Confirmar mi correo» (evita que un escáner de correo consuma el enlace); al confirmar entra a `/completar-perfil`; reusar el enlace da «El enlace no es válido o venció. Pedir un enlace nuevo» | Funciona | — |
| E1-09 | Completar perfil | Guarda y lleva a `/pendiente?perfil=1` con «Datos guardados. Ahora pedí acceso…» | Funciona | — |
| E1-10 | Cuenta pendiente abre rutas internas | `/inicio`, `/personas`, `/administracion`, `/cronograma` la devuelven a `/pendiente` | Funciona (seguridad, nivel 2) | — |
| E1-11 | Solicitar acceso (también dos veces) | «Solicitud enviada» y no se duplica | Funciona | — |
| E1-12 | Recuperar clave | Mismo mensaje exista o no el correo («Si existe una cuenta…»); llega el correo solo si existe | Funciona | — |
| E1-13 | Elegir clave nueva desde el enlace | Paso intermedio «Continuar», formulario con «las dos contraseñas tienen que ser iguales», al guardar vuelve a `/pendiente` **sin aviso de que la clave cambió**, y el botón «Solicitar acceso» reaparece aunque ya había una solicitud | A medias | UX 2 |
| E1-14 | Cambiar clave con sesión | Pide la actual («La contraseña actual no es correcta.»); al cambiar, la vieja deja de servir y la nueva entra; aviso verde «Listo: cambiaste tu contraseña. Cerramos las demás sesiones.» (queda debajo del botón, fuera de la vista inicial) | Funciona | UX 1 |
| E1-15 | Unirse por enlace: token malo / reusado | «Enlace no válido» / «Este enlace ya se usó» | Funciona | — |
| E1-16 | Unirse por enlace sin sesión | Explica que abrirlo no suma a nada y ofrece Ingresar / Crear cuenta | Funciona | — |
| E1-17 | Ingresar desde el enlace | Después de ingresar la lleva a `/pendiente`, **no vuelve al enlace**: hay que abrirlo otra vez (el enlace queda recordado y funciona al reabrirlo) | A medias | UX 3 |
| E1-18 | Confirmar «Unirme al equipo» | Entra a `/inicio` con «Te invitaron a un equipo… Aceptá o rechazá cada equipo por separado» y «Todavía no aceptaste ningún equipo» | Funciona | — |
| E1-19 | Integrante con oferta sin aceptar abre `/administracion`, `/personas`, `/administracion/personas` | «No encontramos esta página» en las tres (no ofrece nada ni se filtran datos) | Funciona (nivel 2) | — |
| E1-20 | Aceptar la oferta | «Aceptaste la invitación.», aparece «Tu cuenta está lista · Transmisión · Integrante · Listo» y «Mi equipo» | Funciona | — |
| E1-21 | Integrante de Transmisión abre `/personas` | Muestra «10 personas · 6 equipos» con buscador | Duda (comprobar contra ROLES-V2 en E2) | — |
| E1-22 | Sin cookies abre una pantalla interna | Redirige a `/ingresar` | Funciona | — |
| E1-23 | Permisos por llamada directa (nivel 3) | Con sesión anónima: «permission denied». Con integrante y con responsable de Programa: `Forbidden` en `save_member_access`, `set_member_status`, `delete_member_account`, `set_member_faculty`, `invite_person_access` | Funciona | — |
| E1-24 | Lectura directa de tablas | Anónimo: sin permiso sobre `memberships`. Integrante: ve 1 fila de `memberships`, 0 de `special_roles` y 5 de `permission_grants` (las suyas) | Funciona | — |

No hubo errores de consola ni peticiones fallidas. Sin desborde horizontal en las pantallas probadas.

## 3. Fricciones de UX (pantalla → qué pasó)
- **Cuenta suspendida (E1-04).** Ve el mismo texto que una cuenta nueva y un botón «Solicitar acceso»; no entiende por qué perdió el acceso ni a quién pedirlo.
- **Unirse por enlace (E1-17).** Tras ingresar cae en `/pendiente` y no vuelve a la invitación; quien no sepa que debe abrir el enlace otra vez se queda esperando una aprobación que no es la suya.
- **Clave nueva (E1-13).** Termina en `/pendiente` sin confirmar que se cambió y vuelve a ofrecer «Solicitar acceso» aunque ya se había solicitado.
- **Registro (E1-07).** El aviso de éxito queda debajo de un texto largo y el formulario sigue lleno; invita a repetir el envío.
- **Cambiar clave (E1-14).** El aviso de éxito queda debajo del botón.
- **Revisión del 12/11:** ítems 18–23 (invitar y aprobar ficha) y 59 (cuentas sin persona) se verán en E2; no aplicó nada de este tramo.

## 4. Arreglos sugeridos
1. Distinguir «suspendida» de «pendiente» en `/pendiente` (texto y botón).
2. Después de ingresar o registrarse con un enlace de equipo guardado, volver a `/unirse`.
3. Confirmar el cambio de clave tras el enlace de recuperación y recordar la solicitud ya enviada.
4. Poner el aviso de éxito del registro y del cambio de clave arriba del formulario, o cambiar a otra vista.

## 5. No se probó
- Rechazar una oferta y «invitador que perdió el permiso»: se cubren con el camino real de invitar en E2.
- Vencimiento real de la sesión (el token dura 1 h): solo se probó sin cookies.
- «Entrar con Google»: no hay proveedor local.
- Instalar la app y modo sin conexión: E8.
- `create_member_link` con un equipo real sin permiso: con un equipo inexistente devuelve «Invalid team» antes que «Forbidden»; revisarlo en E2 con un equipo real.

## 6. Incidente durante la prueba
Para probar la sesión vencida borré **todas** las cookies del Chrome del teléfono (`clearCookies` sobre el contexto completo), no solo las de la app. Eso cierra sesiones de otros sitios en ese Chrome. No se tocó nada más. En adelante solo borro cookies con nombre y dominio de `localhost`.

## 7. Datos a limpiar
Cuentas `nueva1@pasada.invalid` y `nueva2@pasada.invalid`, el enlace «Enlace de prueba E1» y la clave de `iprog` cambiada (`--limpiar --cargar` lo rehace todo).
