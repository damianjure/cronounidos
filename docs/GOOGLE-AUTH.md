# Acceso con Google — ampliación autorizada

20/10/2026. **Código implementado y probado localmente; proveedor remoto guardado/habilitado por el propietario; ingreso real y sesión persistente comprobados en Preview para su cuenta. En ese corte Production Google seguía apagado.** Al 30/12/2026 el botón está encendido en Production. `GOOGLE_AUTH_ENABLED` permanece desactivado por defecto. Email/contraseña continúa funcionando.

## Qué hace

Supabase Auth con PKCE identifica a la persona. La sesión sigue pasando por `getUser`, perfil aprobado, membresía y permisos/RLS existentes. Google por sí mismo no otorga acceso a equipos; una invitación vigente y un correo verificado pueden activar la preaprobación conforme a las reglas de la base, mientras algunos roles siguen requiriendo aprobación administrativa. No se solicitan permisos de Drive, contactos, calendario ni tokens offline. Client Secret nunca va al navegador ni a `NEXT_PUBLIC_*`; desde el 30/12/2026 el servidor de la app puede tenerlo (ver abajo).

## Volver a la app y no a Supabase (30/12/2026)

La pantalla de Google nombra el sitio al que devuelve a la persona. Por Supabase es la dirección técnica del proyecto; con este camino es la app. El código está en `src/lib/google-oauth.ts` y `src/app/auth/google/route.ts`.

- **Cuándo se usa:** con `GOOGLE_AUTH_ENABLED=true` y las dos variables `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`, solo en el servidor. Si falta alguna, el ingreso sigue por Supabase como antes.
- **Volver atrás:** borrar esas dos variables en Vercel y volver a desplegar. No hay migraciones.
- **Quién abre la sesión:** Supabase, con la identidad firmada por Google (`signInWithIdToken`). Aprobación, invitaciones y permisos no cambian. Con el **mismo** cliente OAuth, la identidad de cada persona es la misma y no se duplican cuentas.
- **Cuidados:** estado, nonce y PKCE nuevos en cada intento, en una cookie de 10 minutos que el navegador no puede leer por código y que se borra al volver.

**Encendido en Production el 30/12/2026** y probado por el propietario con su cuenta real. Así se hizo:

1. En Google Cloud, cliente **Crono US · Preview**: agregar la URI de redirección `https://unidos.digital/crono/auth/google`, **sin quitar** la de Supabase.
2. En el mismo cliente, agregar una clave nueva, sin borrar la que usa Supabase. Google no vuelve a mostrar una clave ya creada.
3. En Vercel, Production: cargar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (como dato sensible) y volver a desplegar. El propietario pega la clave; nunca por chat.
4. Probar enseguida: una cuenta que ya entraba con Google conserva su perfil y sus equipos; una cuenta nueva queda pendiente; cancelar vuelve al ingreso.

**Para cambiar la clave de la app más adelante:** Google admite dos por cliente y las dos están en uso: la del 20/10/2026 es de Supabase y **no se toca**; la del 30/12/2026 es la de la app. Hay que liberar primero el lugar de la de la app:

1. En Vercel, Production, borrar `GOOGLE_CLIENT_SECRET` y volver a desplegar. El ingreso con Google sigue andando por Supabase.
2. En Google Cloud, inhabilitar y borrar la clave del 30/12/2026, y crear la nueva.
3. Cargarla en Vercel, volver a desplegar y probar el ingreso.

Comprobado el 30/12/2026: Google muestra el dominio de la dirección de regreso («Ir a unidos.digital»). Para que diga «Crono US» con su logo hacen falta las [páginas públicas](producto/PAGINAS-PUBLICAS-GOOGLE-2026-12-30.md).

### Si a alguien no le funciona

La persona ve siempre el mismo aviso y puede entrar con su correo. El motivo queda en Vercel › Logs: buscar `google_signin_failed`. Cada renglón dice el paso (`stage`), el estado y el código, sin correos, claves ni mensajes del proveedor.

| `stage` | `code` | Qué pasó |
| --- | --- | --- |
| `google_return` | `missing_trip` | Pasaron más de 10 minutos, o volvió en otro navegador |
| `google_return` | `state_mismatch` | El regreso no corresponde a ese intento |
| `google_exchange` | `invalid_client` | La clave de la app en Vercel no es válida |
| `google_exchange` | sin código | Google no contestó o devolvió algo ilegible |
| `supabase_session` | `unacceptable_audience` | Falta autorizar el cliente de Google en Supabase |
| `supabase_session` | otro | Supabase rechazó el ingreso o no contestó |

`google_signin_cancelled` no es una falla: la persona canceló en la pantalla de Google.

## Configuración pendiente, en orden

1. ✅ Brave conectado, sesión del propietario verificada. Proyecto exclusivo **Crono US / `crono-unidos`**, en la organización del propietario. No se activó facturación ni se modificaron proyectos ajenos. Google Auth Platform ya configurado en Prueba.
2. ✅ Asistente completado por el propietario, marca **Crono US** guardada y audiencia externa en Testing. No se aceptaron condiciones en su nombre. Si está en Testing, agregar solo usuarios de prueba autorizados. Revisar requisitos de publicación de Google antes de un lanzamiento abierto.
3. ✅ Cliente OAuth web **Crono US · Preview** creado con autorización. Orígenes JavaScript: origen HTTPS estable de la app, sin rutas. No habilitar comodines ni dominios ajenos.
4. URI de redirección **de Google a Supabase**: `https://ivmhgizuofxdvvvzdxnl.supabase.co/auth/v1/callback`.
5. Guardar Client ID y Client Secret únicamente en el proveedor Google del Supabase exclusivo de Crono US. Si se custodian en Infisical, confirmar proyecto/entorno y acceso adecuados; no imprimirlos ni pegarlos en chat, archivos del repositorio o capturas.
6. En Supabase URL Configuration, permitir el retorno **de Supabase a la app**: `<APP_URL>/auth/callback`. Es otra URL distinta del paso 4. Usar el origen estable de Preview y luego, por separado, Production.
7. En Vercel Preview verificar `APP_URL` correcto y activar `GOOGLE_AUTH_ENABLED=true` solo cuando esté listo el proveedor. Volver a desplegar. No habilitar Production automáticamente.
8. Prueba humana: ingreso de cuenta existente, selección/cancelación de Google, nueva cuenta pendiente sin permisos, aprobación por administrador, salida e ingreso posterior, sesión renovada y restricciones de integrante/responsable. Revisar vinculación de cuenta con email existente sin crear duplicados ni asumir que el usuario es administrador por su dominio.

## Pruebas y límites

Pruebas locales cubren flag apagado, APP_URL inválido, respuesta del proveedor fallida, destino ajeno rechazado, parámetros del flujo y cancelación en callback sin revelar mensajes internos. El callback exitoso intercambia el código con el cliente SSR y conserva las cookies PKCE.

**No sustituyen una prueba con Google real.** Las E2E locales usan email/contraseña y no automatizan contraseñas, OTP o consentimiento de Google. El diseño del botón es textual; falta revisar la presentación final contra las reglas de marca si se incorpora un logotipo.

Referencias oficiales consultadas: [Google en Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google), [Auth SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client).

## Actualización de marca / cliente — 18/10/2026

Nombre vigente **Crono US**. Proyecto Google y marca OAuth renombrados; ID técnico `crono-unidos` conservado. El asistente de marca aparece completo (estado Prueba). Creado cliente web **Crono US · Preview** con origen estable de la rama y redirect `https://ivmhgizuofxdvvvzdxnl.supabase.co/auth/v1/callback`, sin opción de agente IA ni scopes Drive. **Proveedor Supabase todavía pendiente**: se abrió el dashboard correcto y pidió iniciar sesión. No se activó GOOGLE_AUTH_ENABLED ni Production. No crear otro cliente por error al retomar; el existente quedó abierto para completar transferencia segura.

El propietario eligió **continuar Supabase después**. No activar Google ni recrear credenciales mientras esté pendiente la transferencia/custodia segura y la prueba real.

Al finalizar, Brave pidió actualizar la extensión para continuar. No se pudo verificar la conservación de las pestañas pendientes; **la custodia segura del secreto no está completada**. Si ya no está disponible en el diálogo original, revisar las opciones del cliente existente con el propietario, sin crear clientes duplicados ni afirmar que quedó configurado. No se guardaron valores en código/Git ni archivos del proyecto.

## Retoma verificada — 20/10/2026

Se revisó el cliente existente **Crono US · Preview**, sin duplicarlo ni rotarlo. Google no permite recuperar el secreto original; el propietario confirmó que no lo conserva. Hace falta **agregar un secreto al mismo cliente mediante intervención del propietario**, conservar el anterior hasta verificar el nuevo y transferirlo directamente a Supabase/gestor, nunca al chat o Git. Infisical custodia secretos: no genera credenciales OAuth válidas de Google.

Sesión del propietario en Supabase verificada; proyecto `ivmhgizuofxdvvvzdxnl`. **Google Disabled** confirmado en el dashboard. Formulario abierto con Client ID público preparado, sin guardar ni habilitar. `Skip nonce checks` y `Allow users without an email` se mantienen apagados; no cambiar registro, confirmación de email ni aprobación de la app. No se leyó/creó/rotó/transfirió un secreto ni se modificó configuración remota en esta retoma.

El origen autorizado del cliente todavía corresponde a una Preview antigua: revisar el origen HTTPS estable actual antes de la prueba. Callback Google→Supabase coincide con el proyecto. Retorno Supabase→app: `<APP_URL>/auth/callback`; Production requiere `https://unidos.digital/crono/auth/callback`, mientras los orígenes JavaScript no incluyen `/crono`. La base Auth compartida obliga a separar la habilitación de proveedor del flag de la app: primero Preview y prueba humana; **no activar Production automáticamente**.

Custodia opcional: Infisical, proyecto **Desarrollo IA**, entorno **Development (`dev`)**, carpeta exclusiva `/crono-unidos/preview`; no consultar ni sobrescribir secretos ajenos. Confirmar transferencia segura y recuperabilidad antes de dar la custodia por completada. Pendientes: creación humana del secreto, custodia, guardar proveedor con autorización, allowlist/orígenes, flag y despliegue Preview, ingreso/cancelación/vinculación/aprobación reales. Ninguno se declara aprobado por las pruebas locales de email/contraseña.

URL Configuration leída con sesión: Site URL `https://unidos.digital/crono`; los retornos exactos Production `/auth/confirm`, `/auth/callback` y `/actualizar-clave` ya están permitidos. Los otros tres retornos son de la Preview antigua de sprint, no de la Preview actual de revisión. No se cambió la allowlist ni se agregaron comodines. La presencia del callback de Production no significa que Google esté habilitado.

## Proveedor guardado por el propietario — 20/10/2026

El propietario informó creación/pegado. Verificación no sensible en Brave: **Google Enabled**, Client ID coincide con el cliente existente, secreto presente (solo booleano; no leído/revelado), Save deshabilitado sin cambios pendientes. `Skip nonce checks=false`, `Allow users without an email=false`. El agente no creó ni rotó credenciales ni guardó el proveedor. No se verificó custodia en Infisical.

Este checkpoint reemplaza únicamente el estado Disabled de la retoma anterior: no significa que el botón de la app esté habilitado o el login real aprobado. Solicitada autorización para flag, retornos exactos y despliegue **solo Preview**, sin activar Google en la aplicación Production ni ampliar scopes/aprobaciones.

El propietario autorizó habilitar/probar **solo Preview**. Agregado y verificado el retorno exacto `https://crono-unidos-git-codex-ui-audi-78324b-damianjure-5692s-projects.vercel.app/auth/callback`, conservando Site URL y entradas Production. Preparación Vercel acotada a rama `codex/ui-audit-second-pass`: `GOOGLE_AUTH_ENABLED=true` y `APP_URL` con ese origen estable. MCP Vercel devolvió 403 de scope; CLI con equipo explícito sí pudo consultar y configurar. Despliegue/prueba real aún pendientes en este checkpoint.

## Preview desplegada y selector real — 20/10/2026

Fuente `7d109a7`, Vercel **Ready**, `dpl_cGoYT6J7w1Jf6qoMVxpm9zfDPoSC`, URL técnica `https://crono-unidos-38aite44d-damianjure-5692s-projects.vercel.app`. Alias estable de la rama reasignado explícitamente a esta Preview; el deploy CLI local no lo movió automáticamente. Build/tipos remotos aprobados. `GOOGLE_AUTH_ENABLED=true` y `APP_URL` aplicados build/runtime **solo Preview**, envío de feedback apagado para esta prueba; ninguna variable Production cambiada.

Brave confirmó botón **Continuar con Google** y, al pulsarlo, Google mostró **Elige una cuenta**. No se seleccionó identidad ni aceptó consentimiento por el propietario; se le dejó la pestaña para completar. **Esto valida el inicio del flujo, no el intercambio con Client Secret, callback, vinculación o sesión final.** Esos pasos requieren el ingreso humano pendiente. Captura sin datos de cuenta: `qa/google-preview-2026-10-20/login-google.png`.

Production `https://unidos.digital/crono/ingresar` devuelve HTTP 200 y no contiene botón Google. No push, promoción, rotación ni lectura de secretos. No se declara QA completa de Storage/correo en esta Preview: las variables servidor históricas de otra rama no se copiaron ni se consultaron sus valores. La custodia Infisical sigue sin verificarse.

## Ingreso humano real aprobado — 20/10/2026

El propietario completó selección/consentimiento y confirmó ingreso al Inicio de Crono US. Brave verificó `Inicio del equipo`, `Cerrar sesión` y ausencia del formulario de ingreso; tras recargar, Inicio y sesión permanecen. **Camino exitoso Google → callback → sesión autorizada aprobado para esta cuenta en Preview.** No se consultaron valores de cookies, códigos, tokens ni el Client Secret. No se tomaron capturas de identidad ni se registraron datos personales nuevos.

Quedan separados y pendientes: cancelación real, salida/reingreso, cuenta nueva pendiente sin permisos, vinculación sin duplicados y regresión multirol con Google. No afirmar toda la matriz OAuth aprobada por esta única cuenta. Custodia Infisical aún no verificada. Production conserva Google apagado; cualquier activación requiere autorización nueva. Se mantuvo la sesión del propietario, sin cerrar su cuenta para probar.


## Preview vigente — 20/10/2026, contactos

El despliegue Preview de contactos es `dpl_6RkSCAnEjvFijS5rDrC9nctU58gc`, fuente `0bcb024`, bajo el mismo alias/APP_URL autorizados y con Google habilitado solo en Preview. Brave conservó la sesión e ingresó al directorio; esto no es una repetición de todo el flujo OAuth ni cierra sus casos pendientes. No se cambió el cliente, su secreto, scopes o proveedor. Aplicación Production sin promover. [Estado](STATUS.md).


## Datos de la cuenta — 03/11/2026

Con el consentimiento básico (`openid email profile`, sin scopes nuevos) Google entrega nombre, apellido, correo y foto; la app los precarga en `/completar-perfil` y pide aparte lo que Google no trae (teléfono y cumpleaños, que exigirían permisos sensibles). Antes de esto, una cuenta creada con Google quedaba con el nombre «Nueva cuenta». La foto se copia una vez a un bucket privado de Crono US (ver [DECISIONS](DECISIONS.md#datos-del-perfil-al-primer-ingreso--03112026)); no se enlaza la imagen de Google. Sin probar con una cuenta real de Google: los tests cubren el trigger y la descarga con datos ficticios, y no está verificado que la pantalla de consentimiento real muestre la foto como parte del permiso.
