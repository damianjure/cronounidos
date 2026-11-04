# Contraseñas robustas — plan de implementación

**03/11/2026 · elaborado por un agente Opus a partir del [plan previo](PLAN-CONTRASENAS-2026-11-03.md) y del código; revisado y ajustado por Claude.** Decisiones del propietario ya tomadas: largo mínimo **10**; chequeo de claves filtradas **propio y gratuito**; captcha y revisión del Supabase real, pendientes. Marcas: **[V]** verificado en el código, **[S]** suposición a confirmar.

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
