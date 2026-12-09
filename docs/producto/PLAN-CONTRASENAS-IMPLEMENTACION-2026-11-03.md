# Contraseñas robustas — plan de implementación

**03/11/2026 · elaborado por un agente Opus a partir del [plan previo](PLAN-CONTRASENAS-IMPLEMENTACION-2026-11-03.md#anexo-plan-previo-03112026) y del código; revisado y ajustado por Claude.** Decisiones del propietario ya tomadas: largo mínimo **10**; chequeo de claves filtradas **propio y gratuito**; captcha y revisión del Supabase real, pendientes. Marcas: **[V]** verificado en el código, **[S]** suposición a confirmar.

## 0. Decisiones del propietario (03/11/2026) y revisión del Supabase real

**Aprobado el 03/11/2026 (segunda ronda):** la invitación como pre-aprobación (PR propio, con vencimiento a 30 días, cancelación, aviso al administrador y sin habilitar a quien no tenga invitación); seguir con la parte 1 de contraseñas; aplicar la migración de perfil a producción (hecho). Se suma el [mail de invitación](EMAIL-INVITACION-2026-11-03.md).

**Decididas:** largo mínimo 10; chequeo propio y gratuito de claves filtradas; **sin captcha por ahora** (opción C); **se elimina la «contraseña temporal»** de las altas de administración, la invitación por correo queda como único camino (cambia P5: en vez de forzar el cambio, se quita el modo «crear con contraseña»); activar el aviso de cambio de contraseña y el cambio seguro si es lo más seguro; PRs separados del #113.

**Revisión de solo lectura del proyecto `ivmhgizuofxdvvvzdxnl` («Crono Unidos»), autorizada y hecha el 03/11/2026.** Solo agregados; no se leyó ningún correo, IP ni token. El otro proyecto de la organización (`cajachica`) no se tocó.

| Qué | Resultado |
|---|---|
| Plan de la organización | **Free**: la protección de Supabase contra claves filtradas no está disponible (confirma el chequeo propio) |
| Avisos de seguridad | «Leaked password protection» desactivada (esperable en Free). Sin hallazgos nuevos: `public_now` y `public_agenda` son públicas a propósito (vista del invitado) y las tablas sin políticas son de acceso solo por funciones |
| Migraciones | Aplicadas hasta `20261102232629`. **La de perfil y foto (`20261103120000`) no está aplicada**, como se esperaba |
| Cuentas en Auth | **Una sola** (la del administrador), confirmada, con **dos formas de ingreso en la misma cuenta (correo y Google)**; membresía aprobada. **Ninguna invitación enviada nunca** |
| Registro de auditoría de Auth | Vacío: no hay historial de intentos fallidos que analizar |
| Registros de Auth (24 h) | 660 líneas, ninguna señal útil; la consulta de rutas del gateway vino vacía |

**Qué significa:** en producción **nadie más pasó nunca por el alta, la recuperación ni la invitación**; las fallas reportadas no están en los registros, así que H1 (escáneres) y H3 (límites) no se pueden medir con datos reales y se mitigan por diseño (P3). Que la cuenta del administrador tenga correo y Google en el mismo usuario es la evidencia de que la vinculación automática por correo verificado funciona en este proyecto.

**No se pudo ver** (no hay herramienta para leer la configuración de Auth): largo mínimo, plantillas de correo reales, cambio seguro de contraseña, avisos de seguridad, límites y SMTP. Se revisan a mano en el panel (Authentication → Emails, Providers, Rate Limits, URL Configuration). Los avisos de seguridad figuran en la documentación de Supabase sin restricción de plan; **[S]** que estén disponibles en Free.

## 1. Estado del trabajo ya escrito

Hay código nuevo en la rama (commit aparte, sin PR propio): `src/lib/password-policy.ts`, `src/lib/password-breach.ts`, `authFailureMessage`, `loginInput`, nueva `authAction` (ingreso, alta y cambio), `AuthForm` sin correo en «Elegir nueva contraseña», campo «Repetí la contraseña», «Mostrar contraseña», enlace «Pedir un enlace nuevo». Cubre F1, F2, F3, F4 y F9 del plan previo.

**Los 10 tests que fallaban [V]:** no era un problema de mensajes. La clave de prueba `clave-ficticia-segura` contenía `ficticia`, parte del nombre de la persona de prueba, y la regla de «nombre dentro de la clave» la rechazaba antes de llamar a Supabase. Primer falso positivo, en nuestros propios tests.

**Corrección aplicada:** la regla de contexto ya no rechaza por cualquier subcadena. Solo cuenta partes del nombre o del correo de **5 letras o más**, y rechaza únicamente si esas partes ocupan **la mitad o más** de la clave (`MariaGomez-1980` sí; «la casa de Juana queda cerca del río» no). «crono» y «unidos» dejaron de buscarse por subcadena: ya están en la lista de claves comunes y se comparan contra la clave entera.

**Pendiente de corregir (del informe de Opus):**

| Tema | Corrección |
|---|---|
| Contrato de mensajes | Error de un campo → `message: "Revisá los campos indicados."` + `fieldErrors[campo]`. Error de Supabase ligado a la clave (`weak_password`, `same_password`) → igual, en `fieldErrors.password`. Límites, enlace vencido o servicio caído → solo `message`. `authFailureMessage` pasa a devolver `{ message, field? }`. |
| Confirmación | Quitar `minLength={10}` de «Repetí la contraseña» (dispara el mensaje nativo del navegador); la coincidencia la valida el servidor. |
| Chequeo de filtraciones | Timeout de 3 s a 2 s, `cache: "no-store"`, prefijo fijo en el aviso de servicio caído (`auth.pwned_unavailable`) para contarlo en los registros. Falla abierta, documentado. |
| Contexto en el cambio de clave | Pasar también `user_metadata.display_name`, no solo el correo. |
| Privacidad | Documentar que Pwned Passwords es un tercero y que solo salen 5 caracteres del hash SHA-1. |

## 2. Secuencia de PRs

| # | PR | Cubre | Esfuerzo |
|---|---|---|---|
| P1 | Pantallas y mensajes | F1, F2, F3, F9 · HU-2 (parte), HU-3, HU-5, HU-6 | Chico |
| P2 | Política y filtraciones | F4 · HU-2, HU-11 | Chico |
| P3 | Enlaces resistentes a escáneres | H1 · HU-4, HU-5, HU-6 | Mediano |
| P4 | Después del cambio y «Cambiar contraseña» | F5, F6 · HU-7, HU-9 | Mediano |
| P5 | Altas de administración | F7 · HU-8 | Mediano |
| P6 | Mapa de pantallas y E2E de punta a punta | F8 · HU-1, HU-10 | Mediano |

Verificación en cada PR: `npm run check`. Los E2E autenticados necesitan Supabase local con su buzón de pruebas, que **no está disponible en esta sesión**; se dejan escritos y se corren en otra máquina. **[S]** `email_sent = 2` de `config.toml` solo aplica con SMTP propio; si aplicara en local, los E2E de correo fallarían desde el tercer envío por hora.

**Orden recomendado:** revisión del Supabase real (si se autoriza) → P1 → P2 → P3 → P4 → P6 → P5. P3 sube al primer lugar si los registros muestran muchos `otp_expired`.

**Cómo separarlo del PR #113 (perfil):** el #113 ya toca `auth-form.tsx` y `globals.css`. Opciones: (a) rama `claude/passwords-1` creada desde la del #113, con PR apilado; (b) esperar a que se fusione el #113 y rebasar sobre `main`. El commit de documentación del plan conviene moverlo al PR de contraseñas.

## 3. Escáneres de correo que gastan el enlace (P3) — hecho el 03/11/2026

Problema documentado por Supabase: los escáneres hacen un GET al enlace y, como es de un solo uso, la persona lo encuentra vencido. Hoy `GET /auth/confirm` llama a `verifyOtp` **[V]**.

Diseño: que el GET **deje de verificar**.
1. `src/app/auth/confirm/route.ts`: valida la forma (`token_hash` no vacío, `type` permitido) y redirige a `/confirmar-enlace?token_hash=…&type=…`. No llama a Supabase.
2. `src/app/confirmar-enlace/page.tsx`: texto según el tipo y un formulario con el botón «Continuar». `Referrer-Policy: no-referrer`, `noindex`, `no-store`.
3. Acción de servidor `confirmLink`: hace `verifyOtp`, escribe cookies, aplica `revokedOfflineCookies` y redirige como hoy; si falla, a `/ingresar?error=enlace`.

Las plantillas de correo y la configuración remota **no cambian**: ya apuntan a `{{ .RedirectTo }}?token_hash=…`, o sea a nuestro dominio **[V]**. No hay corte en la transición: los correos ya enviados (vencen a la hora) caen en el mismo GET, que ahora muestra el botón. Protege también el alta y la invitación.

Tests: un GET nunca llama a `verifyOtp`; un tipo inválido redirige a `?error=enlace`; la acción verifica y redirige por tipo; E2E con un GET «escáner» previo y después la apertura de la persona.

## 4. Después del cambio y «Cambiar contraseña» (P4) — hecho el 03/11/2026

- Tras `updateUser` en la recuperación: `signOut({ scope: "others" })`. Si falla, no se bloquea; se deja un aviso con texto fijo.
- **Aviso por correo:** plantilla `supabase/templates/password_changed_notification.html`; descomentar `[auth.email.notification.password_changed]` en `config.toml` (la ruta comentada hoy dice `./templates/…`, distinta de las otras). En el proyecto real se activa a mano en el panel; **[S]** que esté disponible en el plan actual. No usar `supabase config push`: sube todo el archivo y `site_url` es localhost.
- **`secure_password_change = true`** en `config.toml` y en el panel.
- **Pantalla `/mi-area/clave`**, enlazada desde «Mis datos»: con clave propia pide la actual, la nueva y su repetición; la actual se verifica con un cliente descartable (`persistSession: false`) y `signInWithPassword`, que se cierra enseguida; después `updateUser` y `signOut({ scope: "others" })`. No se usa `current_password` porque depende de una variable de GoTrue que no se ve configurable en el proyecto alojado. **Solo Google:** «Agregar contraseña», sin clave actual; si el último ingreso fue hace más de 10 minutos, pide volver a entrar con Google.

## 5. Altas de administración con contraseña temporal (P5) — hecho el 03/11/2026: se eliminó la opción

- «Invitar por correo» pasa a ser la opción por defecto y recomendada; ya pasa por `/auth/confirm` → `/actualizar-clave` **[V]**.
- **Decidido: se elimina el modo «crear con contraseña temporal»** (quitar la opción de `access-forms.tsx`, de `adminInput`, de `provisionAccount` y sus tests). Lo que sigue describía forzar el cambio y queda como alternativa descartada: `app_metadata: { password_must_change: true }` al crear (`app_metadata` no lo edita ni la persona ni el navegador); `proxy.ts` o el `layout` interno redirige a `/actualizar-clave?motivo=temporal` mientras exista la marca; al guardar la nueva, una función de servidor con el cliente de administración borra la marca. La temporal no se vuelve a mostrar y se valida con la misma política, sin el chequeo de filtraciones. Riesgo: una vía más con `service_role`, solo del lado del servidor.
- Alternativa más simple: eliminar el modo «crear». Lo decide el propietario.

## 6. Captcha

Recomendación: **(C) no poner captcha ahora**, y dejar **(B)** preparado detrás de una variable.

- **(A) Turnstile solo en nuestra acción de recuperación: no.** Quien llame directo a `/auth/v1/recover` con la clave pública lo esquiva. Agrega fricción sin proteger.
- **(B) Captcha de Supabase:** es lo único que protege los endpoints de verdad, pero es un interruptor del proyecto: lo exige en **ingreso, alta y recuperación a la vez**. Implica CSP (`https://challenges.cloudflare.com` en `script-src`, `frame-src` y `connect-src`), la variable pública `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, pasar `captchaToken` en las tres pantallas, y dos pasos del propietario: crear el widget en Cloudflare y activar el captcha en el panel de Supabase con la clave secreta.
- **Sin captcha en el alta:** riesgo para los **datos: ninguno** (se exige confirmar el correo y aprobación de un líder). Riesgo de **disponibilidad: sí**: el cupo de correos por hora lo comparten alta, recuperación y cambio, así que bots pueden agotarlo y bloquear recuperaciones de gente real, mandar confirmaciones a direcciones ajenas (daña la reputación del remitente) y llenar `auth.users` de cuentas basura. Para una comunidad chica y sin abuso a la vista, bajo.
- **Cuándo pasar a (B):** más de unas 20 altas sin confirmar por día, o un solo caso de «no me llega el correo de recuperación» por cupo agotado.
- Mientras tanto: revisar el cupo y `max_frequency` reales, contar a diario las altas sin confirmar, y mensaje claro al alcanzar el límite (ya está en P1).

## 7. Revisión de solo lectura del Supabase de producción

**Para qué:** el repositorio dice cómo *debería* estar Auth, pero el proyecto real se configuró a mano y desde acá nadie lo controla. Si la plantilla real de recuperación o el largo mínimo son otros, el código puede estar perfecto y la gente igual fallar. Mirar sin tocar nada dice dónde está la falla real (H2, H3).

**Qué se miraría:** avisos de seguridad; ajustes de Auth (largo mínimo, cambio seguro de contraseña, notificaciones, confirmación de correo, Site URL y redirecciones, límites, SMTP, captcha); que las tres plantillas coincidan con `supabase/templates/`; en los registros de Auth, **solo conteos** por ruta y código de error de los últimos 7 días (`otp_expired`, `over_email_send_rate_limit`, `weak_password`); en SQL, **solo agregados** (usuarios sin confirmar, altas por día).

**Qué se evita:** leer `email`, `ip_address`, `user_agent`, `raw_user_meta_data` o tokens; copiar resultados al repositorio; ejecutar cualquier cosa que escriba. **[S]** a confirmar ahí: si el límite de ingresos por IP se cuenta por la IP de Vercel (todos los ingresos pasan por acciones de servidor y podrían compartir cupo en un pico).

## 8. Mapa de pantallas (P6)

Documento `docs/producto/MAPA-FLUJO-CONTRASENAS.md` con una tabla por paso: ruta, título, campos, mensajes literales y a dónde lleva. Recorridos: **Alta** `/registro` → «Revisá tu correo…» → correo → `/auth/confirm` → `/confirmar-enlace` → `/inicio` → `/pendiente`. **Recuperación** `/recuperar` → «Si existe una cuenta…» → correo → `/confirmar-enlace` → `/actualizar-clave` → `/inicio`. **Enlace vencido** `/ingresar?error=enlace` con botón para pedir otro. Nuevas: `/mi-area/clave` y `?motivo=temporal`. El E2E de P6 saca capturas móviles de cada pantalla para que el propietario marque cuál vio la persona que falló.

## 9. Riesgos y decisiones pendientes del propietario

**Riesgos:** falsos positivos de las reglas de claves (atenuados); Pwned Passwords como tercero; notificaciones y cambio seguro posiblemente atados al plan **[S]**; Supabase local no disponible para los E2E acá; pequeño conflicto con el #113 en `auth-form.tsx`.

**Decisiones:** (1) autorizar la revisión de solo lectura del Supabase real; (2) captcha: ¿se acepta (C) con los criterios para pasar a (B)?; (3) altas de administración: ¿se elimina «contraseña temporal» o se fuerza el cambio en el primer ingreso?; (4) activar en el panel el aviso de cambio de contraseña y el cambio seguro; (5) ¿PR apilado sobre el #113 o esperar a que se fusione?

## Pasos del propietario en el panel de Supabase

Se hacen a mano en el proyecto real (`ivmhgizuofxdvvvzdxnl`); no se aplican desde el repositorio. Los nombres de las secciones pueden variar. Lo que se pide:

1. **Aviso de cambio de contraseña:** activar la notificación de seguridad «Password changed» (en la sección de plantillas de correo de Authentication) y pegar el texto de `supabase/templates/password_changed_notification.html`. **[S]** que el plan gratuito lo permita.
2. **Cambio seguro de contraseña:** activar «Secure password change» (en el proveedor de correo, Authentication → Providers → Email). Con esto, cambiar la clave estando adentro exige un ingreso reciente (menos de 24 horas).
3. **Vencimiento del enlace de invitación:** subir el vencimiento de los códigos de un solo uso del correo a **24 horas** (86400 s, el máximo permitido). Los enlaces de invitación usan ese valor; hoy suele ser 1 hora.
4. **Comprobar** que las plantillas de «Confirm signup», «Invite user» y «Reset password» usan `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=…` (como en `supabase/templates/`); la revisión de solo lectura no pudo leerlas.

---

## Anexo: plan previo (03/11/2026)

_Texto íntegro del plan previo (`PLAN-CONTRASENAS-2026-11-03.md`), fundido en este documento el 08/12/2026. Define los hallazgos F1–F9, las hipótesis H1–H3, las historias HU-1 a HU-11 y las iteraciones a las que se refieren las secciones de arriba. Su estado original («propuesta; nada de esto está implementado») quedó superado por este plan de implementación._

**03/11/2026 · propuesta; nada de esto está implementado.** Pedido del propietario: que crear la cuenta con correo y contraseña, y pedir/recuperar una contraseña, sea robusto. Este documento junta lo que ya existe, lo que falla, contra qué se mide y un plan por iteraciones. Las historias de usuario del final son un borrador para que el propietario las corrija y agregue las suyas.

### 1. Qué revisé, y qué no pude revisar

| Fuente | Estado |
|---|---|
| `AGENTS.md` (Seguridad), `SECURITY.md`, `docs/DECISIONS.md`, `docs/SETUP.md`, `docs/archivo/PRODUCTION-RELEASE.md`, `docs/archivo/PRODUCCION-CHECKLIST.md`, `docs/archivo/GATES-AB-PRODUCCION-2026-10-29.md`, `docs/GOOGLE-AUTH.md`, `docs/RECUPERACION.md`, `docs/EMAIL.md` | Leídos |
| Código: `src/app/auth/*`, `src/components/auth-form.tsx`, `src/lib/auth-validation.ts`, `src/app/recuperar`, `src/app/actualizar-clave`, `supabase/config.toml`, `supabase/templates/` | Leídos |
| Documentación de Supabase (contraseñas, errores de Auth, flujo SSR con `token_hash`) | Consultada con la herramienta de búsqueda de docs de Supabase |
| NIST SP 800-63B-4 y hoja de OWASP «Forgot Password» | **No se pudieron abrir:** `pages.nist.gov` y `cheatsheetseries.owasp.org` no están permitidos en la red de esta sesión. Lo de NIST viene de búsqueda web (fuentes secundarias, que no coinciden en el largo mínimo) y lo de OWASP de memoria. **Hay que contrastarlo con el texto original antes de fijar números.** |
| Configuración real de Auth en el Supabase de producción | **No consultada.** Se propone como primer paso, solo lectura, con autorización (ver iteración 0) |

### 2. Lo que se encontró

#### Verificado leyendo el código y los documentos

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

#### Hipótesis para comprobar (no verificadas)

- **H1 — Los escáneres de correo gastan el enlace.** `/auth/confirm` valida el enlace de un solo uso con un GET. Los antivirus y las vistas previas de algunos clientes de correo abren los enlaces antes que la persona, y entonces ella encuentra un enlace «vencido». Es una causa muy común de «falla recuperar contraseña». Se prueba reproduciendo un GET previo y revisando los registros de Auth.
- **H2 — La configuración remota difiere de la del repositorio.** Las plantillas de correo y el largo mínimo del proyecto real se cargaron a mano el 15–19/10 y no se revisaron desde entonces. Si la plantilla de recuperación volviera al enlace por defecto (`{{ .ConfirmationURL }}`), `/auth/confirm` no entendería el enlace.
- **H3 — Límites de envío o SMTP.** Un límite de correos por hora o un rechazo del proveedor aparece hoy como el mismo mensaje genérico (se mezcla con F2).

### 3. Contra qué se mide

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

### 4. Plan por iteraciones

Cada iteración termina con su PR chico, tests y verificación local (`npm run check`). Las migraciones y cualquier cambio en el Supabase real los autoriza el propietario por separado.

#### Iteración 0 — Reproducir y medir (sin cambiar nada)
1. **Con autorización, solo lectura:** consultar en el proyecto real los avisos de seguridad (incluye la protección contra claves filtradas), los registros de Auth de los últimos días (códigos de error, sin copiar correos ni IP al repositorio) y comprobar las plantillas y el largo mínimo (H2, H3).
2. Levantar Supabase local con su buzón de pruebas y escribir **E2E que hoy deberían fallar o exponer el problema**: crear cuenta → verificar → ingresar; olvidé mi contraseña → enlace → nueva contraseña → ingresar; clave rechazada por débil.
3. Reproducir H1 (un GET previo al enlace) para saber si es real.

**Sale de acá:** una lista priorizada con evidencia. Si H1 o H2 se confirman, suben de prioridad.

#### Iteración 1 — Lo que seguro está mal (F1, F2, F3, F9)
- Quitar el correo de «Elegir nueva contraseña»; validar según el modo.
- Mensajes específicos por código de error de Supabase: clave débil o filtrada, clave igual a la anterior, demasiados pedidos, enlace vencido; sin revelar si un correo existe.
- Campo «repetir contraseña», mostrar/ocultar, requisitos visibles (largo, claves comunes), `autocomplete="new-password"`, sin bloquear pegar.
- Enlace vencido: pantalla con botón para pedir otro.

#### Iteración 2 — Política de contraseñas (F4)
- Definir el mínimo (decisión 1) y la lista de contexto (nombre de la app, correo, nombre).
- Chequeo de claves filtradas: o la protección de Supabase (si el plan la tiene) o una consulta propia desde el servidor a Pwned Passwords, que solo recibe los primeros 5 caracteres del hash (decisión 2). Sin enviar la clave ni el correo.
- Mismos mensajes y reglas al crear la cuenta, al recuperar y al cambiar.

#### Iteración 3 — Después del cambio (F5, F6)
- Cerrar las otras sesiones tras recuperar la clave; aviso por correo «tu contraseña cambió».
- Pantalla «Cambiar contraseña» dentro de «Mis datos», pidiendo la clave actual; las cuentas de Google pueden agregar una contraseña si quieren.

#### Iteración 4 — Enlaces a prueba de escáneres (H1, si se confirma)
- El GET muestra una página con un botón «Continuar»; el enlace se gasta recién con la confirmación.

#### Iteración 5 — Cuentas creadas por administración (F7)
- Preferir invitación; si hay clave temporal, obligar a cambiarla en el primer ingreso y no mostrarla de nuevo.

#### Iteración 6 — Abuso y cierre (F8)
- Revisar límites de envío y, si hace falta, captcha (Turnstile) para registro y recuperación (decisión 4).
- Tests unitarios, SQL si hubo migración, E2E móvil y escritorio, Axe, y la **prueba humana** pendiente de la lista de producción. Documentar en `STATUS.md` y `DECISIONS.md`.

### 5. Historias de usuario (borrador para corregir)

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

### 6. Decisiones que necesita el propietario

1. **Largo mínimo.** Hoy 10. NIST (según fuentes secundarias) habla de 15 si la clave es el único factor y de 8 con segundo factor. ¿Se queda en 10, sube a 12 o a 15? Subirlo no afecta a quienes ya tienen cuenta hasta que cambien la clave.
2. **Claves filtradas.** ¿Se paga un plan de Supabase que incluya la protección, o se hace el chequeo propio, gratuito y sin enviar la clave? Propuesta: el chequeo propio, y si hay un servicio externo caído, dejar pasar con aviso en el registro interno en vez de bloquear el alta.
3. **Alcance de las historias.** ¿Faltan casos reales que hayan pasado (qué pantalla y qué mensaje vio la persona que falló)? Eso ordena las iteraciones mejor que cualquier lista.
4. **Captcha.** ¿Se agrega Turnstile al registro y la recuperación, o se espera a ver si hay abuso?
5. **Revisión del Supabase real (iteración 0, solo lectura).** ¿Autorizás consultar avisos y registros de Auth del proyecto de producción? Los registros pueden contener correos y direcciones IP: no se copiarían al repositorio.

### 7. Fuera de alcance por ahora

Segundo factor (TOTP) y claves de acceso (passkeys), inicio de sesión sin contraseña, y cambios en el ingreso con Google. Se pueden abrir como iniciativa aparte; no se implementan sin aprobación nueva.

### Referencias

- Supabase: [Password security](https://supabase.com/docs/guides/auth/password-security), [Passwordless email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless), flujo SSR con `token_hash`, y el listado de códigos de error de Auth (`weak_password`, `reauthentication_needed`, `otp_expired`, `over_request_rate_limit`, entre otros).
- NIST SP 800-63B-4 y OWASP Forgot Password Cheat Sheet: **sin leer el original en esta sesión** (ver sección 1).
