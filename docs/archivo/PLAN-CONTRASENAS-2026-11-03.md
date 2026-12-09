# Contraseñas robustas: alta, recuperación y cambio — plan para iterar

**03/11/2026 · propuesta; nada de esto está implementado.** Pedido del propietario: que crear la cuenta con correo y contraseña, y pedir/recuperar una contraseña, sea robusto. Este documento junta lo que ya existe, lo que falla, contra qué se mide y un plan por iteraciones. Las historias de usuario del final son un borrador para que el propietario las corrija y agregue las suyas.

## 1. Qué revisé, y qué no pude revisar

| Fuente | Estado |
|---|---|
| `AGENTS.md` (Seguridad), `SECURITY.md`, `docs/DECISIONS.md`, `docs/SETUP.md`, `docs/archivo/PRODUCTION-RELEASE.md`, `docs/archivo/PRODUCCION-CHECKLIST.md`, `docs/archivo/GATES-AB-PRODUCCION-2026-10-29.md`, `docs/GOOGLE-AUTH.md`, `docs/RECUPERACION.md`, `docs/EMAIL.md` | Leídos |
| Código: `src/app/auth/*`, `src/components/auth-form.tsx`, `src/lib/auth-validation.ts`, `src/app/recuperar`, `src/app/actualizar-clave`, `supabase/config.toml`, `supabase/templates/` | Leídos |
| Documentación de Supabase (contraseñas, errores de Auth, flujo SSR con `token_hash`) | Consultada con la herramienta de búsqueda de docs de Supabase |
| NIST SP 800-63B-4 y hoja de OWASP «Forgot Password» | **No se pudieron abrir:** `pages.nist.gov` y `cheatsheetseries.owasp.org` no están permitidos en la red de esta sesión. Lo de NIST viene de búsqueda web (fuentes secundarias, que no coinciden en el largo mínimo) y lo de OWASP de memoria. **Hay que contrastarlo con el texto original antes de fijar números.** |
| Configuración real de Auth en el Supabase de producción | **No consultada.** Se propone como primer paso, solo lectura, con autorización (ver iteración 0) |

## 2. Lo que se encontró

### Verificado leyendo el código y los documentos

| # | Hallazgo | Evidencia | Peso |
|---|---|---|---|
| F1 | **La pantalla «Elegir nueva contraseña» pide el correo** (campo obligatorio) y lo valida, aunque no lo usa para nada. Quien llega desde el enlace del correo tiene que escribir su dirección para poder cambiar la clave; un autocompletado raro o un error de tipeo bloquea el paso. | `AuthForm` muestra el correo en todos los modos; `authAction` valida `{email, password}` antes de ramificar por modo. Comprobado renderizando el formulario: `update` → campos `email (required)` y `password (required)` | Alto |
| F2 | **Todos los errores se vuelven el mismo mensaje.** Al crear cuenta cualquier falla dice «No se pudo registrar la cuenta. Verificá los datos…»; al cambiar la clave, «No se pudo actualizar la contraseña.». Supabase distingue `weak_password`, `same_password`, límites de envío de correo, enlace vencido, etc., y la app los descarta. Quien elige una clave rechazada no sabe por qué. | `src/app/auth/actions.ts`; test «error al actualizar contraseña se informa» fija el mensaje genérico | Alto |
| F3 | **Guía mínima al elegir la contraseña:** solo «Al menos 10 caracteres». No hay campo de confirmación, ni mostrar/ocultar, ni indicación de qué se rechaza. | `auth-form.tsx` | Medio |
| F4 | **La política es solo largo (10 a 128).** No hay chequeo de contraseñas filtradas ni de lista de claves comunes. La protección de Supabase contra claves filtradas figura **desactivada** (nota del 29/10) y es de planes Pro o superiores. | `src/lib/auth-validation.ts`; `docs/archivo/GATES-AB-PRODUCCION-2026-10-29.md`; `docs/SETUP.md` («sujeta al plan disponible»); docs de Supabase | Alto |
| F5 | **Después de cambiar la clave no se cierran las otras sesiones** y no hay aviso por correo de que cambió (esa notificación está comentada en la configuración). | `authAction` modo `update` solo hace `updateUser` y `redirect`; `config.toml` líneas del `password_changed` comentadas | Medio |
| F6 | **Una persona ya adentro no puede cambiar su contraseña** (no hay pantalla). Quien entra solo con Google no puede agregar una. | Búsqueda en `configuracion` y `Más`: nada | Medio |
| F7 | **Altas hechas por un administrador con «contraseña temporal»**: el administrador la conoce y no se obliga a cambiarla. Ya estaba anotado como revisión pendiente. | `access-forms.tsx`; `docs/CONTACTOS-DIRECTORIO.md` | Medio |
| F8 | **El flujo nunca se probó de punta a punta.** Los tests unitarios simulan Supabase; los E2E solo abren `/registro` y `/recuperar`. En la lista de producción, «aceptación de invitación y cambio de contraseña por una persona real» sigue sin tildar. | `tests/auth.test.ts`; `tests/e2e/foundation.spec.ts`; `docs/archivo/PRODUCCION-CHECKLIST.md` línea 34 | Alto |
| F9 | **El enlace vencido o ya usado termina en «El enlace no es válido o expiró. Solicitá uno nuevo.»** sin botón para pedirlo. | `auth/confirm/route.ts`, `ingresar/page.tsx` | Medio |

### Hipótesis para comprobar (no verificadas)

- **H1 — Los escáneres de correo gastan el enlace.** `/auth/confirm` valida el enlace de un solo uso con un GET. Los antivirus y las vistas previas de algunos clientes de correo abren los enlaces antes que la persona, y entonces ella encuentra un enlace «vencido». Es una causa muy común de «falla recuperar contraseña». Se prueba reproduciendo un GET previo y revisando los registros de Auth.
- **H2 — La configuración remota difiere de la del repositorio.** Las plantillas de correo y el largo mínimo del proyecto real se cargaron a mano el 15–19/10 y no se revisaron desde entonces. Si la plantilla de recuperación volviera al enlace por defecto (`{{ .ConfirmationURL }}`), `/auth/confirm` no entendería el enlace.
- **H3 — Límites de envío o SMTP.** Un límite de correos por hora o un rechazo del proveedor aparece hoy como el mismo mensaje genérico (se mezcla con F2).

## 3. Contra qué se mide

| Práctica | Fuente | Hoy |
|---|---|---|
| Largo mínimo razonable, permitir largos de al menos 64 caracteres, aceptar espacios y Unicode, permitir pegar y gestores de contraseñas | NIST SP 800-63B (a contrastar con el texto original; el mínimo de la revisión 4 es 15 si la clave es el único factor y 8 si es parte de un MFA, según fuentes secundarias que no coinciden) | Mínimo 10, máximo 128: razonable. Falta comprobar que se pueda pegar y que acepte espacios |
| **Sin reglas de composición** (mayúscula + símbolo, etc.) ni vencimiento periódico | NIST SP 800-63B | Cumple |
| Rechazar claves filtradas, comunes o ligadas al contexto (nombre, correo, nombre de la app) | NIST SP 800-63B; docs de Supabase («leaked password protection», plan Pro) | **No cumple** (F4) |
| Explicar por qué se rechazó una clave | NIST SP 800-63B; docs de Supabase (`weak_password`) | **No cumple** (F2) |
| Respuesta genérica al pedir recuperación (no revelar si el correo existe) | OWASP Forgot Password | Cumple en recuperar e ingresar |
| Enlace de recuperación de un solo uso, con vencimiento corto, que no se pueda gastar por una precarga | OWASP Forgot Password; docs de Supabase | Un solo uso: sí. Resistencia a precarga: **no** (H1) |
| Tras el cambio: cerrar otras sesiones y avisar por correo | OWASP Forgot Password | **No cumple** (F5) |
| Pedir la clave actual (o reautenticar) para cambiarla estando adentro | docs de Supabase (`secure_password_change`, `current_password`) | No existe la pantalla (F6) |
| Límite de intentos y de envíos | OWASP; Supabase | Límites propios de Supabase; sin ajuste ni captcha en la app |
| Hash seguro de contraseñas | docs de Supabase | bcrypt, lo maneja Supabase |

## 4. Plan por iteraciones

Cada iteración termina con su PR chico, tests y verificación local (`npm run check`). Las migraciones y cualquier cambio en el Supabase real los autoriza el propietario por separado.

### Iteración 0 — Reproducir y medir (sin cambiar nada)
1. **Con autorización, solo lectura:** consultar en el proyecto real los avisos de seguridad (incluye la protección contra claves filtradas), los registros de Auth de los últimos días (códigos de error, sin copiar correos ni IP al repositorio) y comprobar las plantillas y el largo mínimo (H2, H3).
2. Levantar Supabase local con su buzón de pruebas y escribir **E2E que hoy deberían fallar o exponer el problema**: crear cuenta → verificar → ingresar; olvidé mi contraseña → enlace → nueva contraseña → ingresar; clave rechazada por débil.
3. Reproducir H1 (un GET previo al enlace) para saber si es real.

**Sale de acá:** una lista priorizada con evidencia. Si H1 o H2 se confirman, suben de prioridad.

### Iteración 1 — Lo que seguro está mal (F1, F2, F3, F9)
- Quitar el correo de «Elegir nueva contraseña»; validar según el modo.
- Mensajes específicos por código de error de Supabase: clave débil o filtrada, clave igual a la anterior, demasiados pedidos, enlace vencido; sin revelar si un correo existe.
- Campo «repetir contraseña», mostrar/ocultar, requisitos visibles (largo, claves comunes), `autocomplete="new-password"`, sin bloquear pegar.
- Enlace vencido: pantalla con botón para pedir otro.

### Iteración 2 — Política de contraseñas (F4)
- Definir el mínimo (decisión 1) y la lista de contexto (nombre de la app, correo, nombre).
- Chequeo de claves filtradas: o la protección de Supabase (si el plan la tiene) o una consulta propia desde el servidor a Pwned Passwords, que solo recibe los primeros 5 caracteres del hash (decisión 2). Sin enviar la clave ni el correo.
- Mismos mensajes y reglas al crear la cuenta, al recuperar y al cambiar.

### Iteración 3 — Después del cambio (F5, F6)
- Cerrar las otras sesiones tras recuperar la clave; aviso por correo «tu contraseña cambió».
- Pantalla «Cambiar contraseña» dentro de «Mis datos», pidiendo la clave actual; las cuentas de Google pueden agregar una contraseña si quieren.

### Iteración 4 — Enlaces a prueba de escáneres (H1, si se confirma)
- El GET muestra una página con un botón «Continuar»; el enlace se gasta recién con la confirmación.

### Iteración 5 — Cuentas creadas por administración (F7)
- Preferir invitación; si hay clave temporal, obligar a cambiarla en el primer ingreso y no mostrarla de nuevo.

### Iteración 6 — Abuso y cierre (F8)
- Revisar límites de envío y, si hace falta, captcha (Turnstile) para registro y recuperación (decisión 4).
- Tests unitarios, SQL si hubo migración, E2E móvil y escritorio, Axe, y la **prueba humana** pendiente de la lista de producción. Documentar en `STATUS.md` y `DECISIONS.md`.

## 5. Historias de usuario (borrador para corregir)

Formato: *Como … quiero … para …*, con criterios «Dado / Cuando / Entonces».

**HU-1 · Crear mi cuenta con correo y contraseña.** Como persona nueva quiero crear mi cuenta con mi correo y una contraseña para poder entrar a Crono US.
- Dado que ingreso un correo válido y una contraseña aceptable, cuando envío el formulario, entonces veo que me mandaron un correo para verificar y que después un líder aprueba mi cuenta.
- Entonces, si el correo ya existe, veo el mismo mensaje y no se revela que existe.

**HU-2 · Saber por qué se rechaza mi contraseña.** Como persona que elige una clave quiero que me diga qué falta para poder corregirla sin adivinar.
- Cuando la clave es corta, común, filtrada o contiene mi nombre o correo, entonces veo el motivo concreto junto al campo, conservo lo que escribí y el foco va al campo.

**HU-3 · Escribir la contraseña sin equivocarme.** Quiero ver lo que escribo y repetirla para no quedarme afuera por un error de tipeo.
- Tengo mostrar/ocultar y un campo de confirmación; puedo pegar desde mi gestor de contraseñas.

**HU-4 · Pedir una nueva contraseña cuando la olvidé.** Quiero pedir un enlace con mi correo para volver a entrar.
- Cuando pido el enlace, entonces veo siempre el mismo mensaje, exista o no el correo.
- Si pido muchos enlaces seguidos, entonces se me explica que espere un momento.

**HU-5 · Elegir la nueva contraseña desde el enlace.** Quiero elegir una nueva clave sin tener que escribir otra vez mi correo.
- Dado que abrí el enlace del correo, cuando llego a «Elegir nueva contraseña», entonces solo me pide la clave y su repetición.
- Cuando la guardo, entonces entro a la aplicación.

**HU-6 · Enlace vencido o ya usado.** Si el enlace no sirve, quiero un botón para pedir otro y no un callejón sin salida.

**HU-7 · Cambiar mi contraseña estando adentro.** Quiero cambiarla desde «Mis datos», confirmando la actual.
- Entonces recibo un correo avisando del cambio y las demás sesiones se cierran.

**HU-8 · Mi cuenta fue creada por un líder.** Quiero que la clave temporal sirva solo para el primer ingreso y elegir la mía ahí mismo.

**HU-9 · Entré con Google y quiero también una contraseña.** Quiero poder agregarla, opcionalmente, sin perder el ingreso con Google.

**HU-10 · Que funcione para todos.** Quiero poder hacerlo con teclado, con lector de pantalla y desde el celular, con mensajes claros y en voseo.

**HU-11 · Que el líder que administra esté tranquilo.** Quiero saber que las contraseñas no se guardan ni se muestran en ningún lado, y que los intentos abusivos tienen límite.

## 6. Decisiones que necesita el propietario

1. **Largo mínimo.** Hoy 10. NIST (según fuentes secundarias) habla de 15 si la clave es el único factor y de 8 con segundo factor. ¿Se queda en 10, sube a 12 o a 15? Subirlo no afecta a quienes ya tienen cuenta hasta que cambien la clave.
2. **Claves filtradas.** ¿Se paga un plan de Supabase que incluya la protección, o se hace el chequeo propio, gratuito y sin enviar la clave? Propuesta: el chequeo propio, y si hay un servicio externo caído, dejar pasar con aviso en el registro interno en vez de bloquear el alta.
3. **Alcance de las historias.** ¿Faltan casos reales que hayan pasado (qué pantalla y qué mensaje vio la persona que falló)? Eso ordena las iteraciones mejor que cualquier lista.
4. **Captcha.** ¿Se agrega Turnstile al registro y la recuperación, o se espera a ver si hay abuso?
5. **Revisión del Supabase real (iteración 0, solo lectura).** ¿Autorizás consultar avisos y registros de Auth del proyecto de producción? Los registros pueden contener correos y direcciones IP: no se copiarían al repositorio.

## 7. Fuera de alcance por ahora

Segundo factor (TOTP) y claves de acceso (passkeys), inicio de sesión sin contraseña, y cambios en el ingreso con Google. Se pueden abrir como iniciativa aparte; no se implementan sin aprobación nueva.

## Referencias

- Supabase: [Password security](https://supabase.com/docs/guides/auth/password-security), [Passwordless email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless), flujo SSR con `token_hash`, y el listado de códigos de error de Auth (`weak_password`, `reauthentication_needed`, `otp_expired`, `over_request_rate_limit`, entre otros).
- NIST SP 800-63B-4 y OWASP Forgot Password Cheat Sheet: **sin leer el original en esta sesión** (ver sección 1).
