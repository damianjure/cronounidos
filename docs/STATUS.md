# Estado actual — Crono US

El registro fechado y el historial completo anterior están en [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).

## En curso

### Datos del perfil, foto y cumpleaños al primer ingreso, con precarga desde Google — 03/11/2026 · [#113](https://github.com/damianjure/cronounidos/pull/113) (borrador)

- Migración `20261103120000_profile_completion` (**aplicada al Supabase de producción el 03/11/2026 con autorización del propietario**; ver más abajo): `profiles.first_name`, `last_name`, `phone`, `birth_date`, `avatar_path`, `profile_completed_at`; `private.new_profile` ahora lee `full_name`/`given_name`/`family_name` de Google (antes una cuenta de Google quedaba como «Nueva cuenta»); RPC `complete_my_profile` (única vía de escritura: `profiles` no tiene política UPDATE); bucket privado `avatars` con políticas propias. Las cuentas ya aprobadas quedan como completas.
- `/completar-perfil` (y «Más → Mis datos» para editarlos después): nombre y apellido obligatorios; teléfono, cumpleaños y foto opcionales. Con Google se precargan nombre y apellido y se muestran **primero los datos que Google no trae**; con correo y contraseña se piden todos. `/pendiente` e `/inicio` envían ahí a quien no lo completó; guardar los datos **no aprueba ni da permisos**. Si la lectura falla o la migración no está aplicada, no bloquea a nadie.
- **Foto:** con Google se copia una vez la foto que Google entrega (mismo consentimiento básico, sin scopes nuevos) a un bucket **privado**; no se enlaza la imagen de Google. Con correo es opcional: el navegador la achica a 512 px (JPEG, sin EXIF) antes de enviarla. Solo la ven la propia persona y los administradores de su organización (Administración, Pendiente, saludo de Inicio); no el directorio, ni cronogramas, ni la agenda pública. Si no se puede copiar la foto de Google, el alta sigue y se avisa.
- La foto de Google **no se previsualiza** en el formulario: la política de contenido (CSP) solo permite imágenes de Supabase y de la propia app; se ve ya guardada.
- Pruebas nuevas: unitarias (`profile`, `avatar`, acción con `fetch` simulado, formulario, pendiente) y SQL real en PGlite. **No cubierto:** las políticas de Storage (PGlite no tiene el esquema `storage`; el guard las omite como en `crono-resources`), el achicado en navegador y un Google real.
- Visita guiada: solo propuesta, [PRIMERA-VISITA-GUIADA](producto/PRIMERA-VISITA-GUIADA-2026-11-03.md). Wireframe: [perfil-primer-ingreso](wireframes/perfil-primer-ingreso/index.html).
- **Aplicación en producción (03/11/2026):** aplicada con `apply_migration` sobre `ivmhgizuofxdvvvzdxnl` con el SQL exacto del repositorio; la versión del ledger se igualó a `20261103120000` (Supabase la había registrado con la fecha del día). **Verificado en solo lectura:** las 6 columnas, `complete_my_profile`, `private.avatar_readable`, el bucket `avatars` privado (1 MB; JPEG/PNG/WebP) con las 4 políticas `avatars_*`, la restricción de ruta, `EXECUTE` solo para `authenticated`, y la cuenta existente ya figura como perfil completo (1 de 1), así que no pasa por el formulario. Avisos de seguridad sin cambios, salvo que `complete_my_profile` suma a las funciones ejecutables por quien tiene sesión (a propósito). **No probado en producción:** subir una foto real ni la lectura firmada desde el panel de un administrador.

### Contraseñas robustas (alta, recuperación y cambio) — 03/11/2026 · [#116](https://github.com/damianjure/cronounidos/pull/116) (borrador, apilado sobre el #113)

- Plan: [PLAN-CONTRASENAS](producto/PLAN-CONTRASENAS-2026-11-03.md) (hallazgos, historias de usuario) y [PLAN-CONTRASENAS-IMPLEMENTACION](producto/PLAN-CONTRASENAS-IMPLEMENTACION-2026-11-03.md) (PRs, diseño por paso, captcha, revisión del Supabase real). Decidido: largo mínimo 10 y chequeo propio de claves filtradas.
- **Ya en la rama `claude/passwords`:** «Elegir nueva contraseña» sin correo, repetir contraseña y mostrar/ocultar, mensajes por código de error de Supabase, política de contraseñas local y chequeo de filtraciones (Pwned Passwords, solo 5 caracteres del hash, falla abierta), el ingreso ya no re-valida la política. Tests unitarios verdes; **sin E2E** (no hay Supabase local en esta sesión) y sin probar con un correo real.
- **Parte 1 corregida:** los errores de la clave (débil, filtrada, igual a la anterior) van junto al campo y los demás son un mensaje general; sin `minLength` nativo en la confirmación; chequeo de filtraciones con 2 s de espera, sin caché y con aviso de texto fijo (`auth.pwned_unavailable`); el cambio de clave usa el nombre guardado de la cuenta.
- **Revisión del Supabase real (solo lectura, 03/11):** plan Free; una sola cuenta (la del administrador, con correo y Google); ninguna invitación enviada nunca; migración de perfil sin aplicar. Detalle en la sección 0 del plan de implementación. **No se pudo ver** la configuración de Auth (plantillas, largo mínimo, cambio seguro, avisos).
- **Decidido:** largo 10, chequeo propio, sin captcha, se elimina la contraseña temporal; **invitación como pre-aprobación** (PR propio, pendiente) y un [mail de invitación](producto/EMAIL-INVITACION-2026-11-03.md) con el rol y los permisos (propuesta, sin implementar). El #113 (perfil y foto) se fusionó en `main` el 03/11/2026 y su migración está aplicada en producción. **Sin verificar:** NIST SP 800-63B-4 y OWASP no se pudieron abrir desde la sesión.

### Invitación como pre-aprobación y mail de invitación — 04/11/2026 · PR apilado sobre la parte 5

- **Migración `20261104100000_invitation_preapproval` (no aplicada a producción: requiere autorización):** `claim_my_invitation()` aprueba a quien tiene el correo **verificado**, es la misma cuenta invitada, con una invitación vigente (30 días) y un rol que **no** sea administrador; usa las mismas reglas que la aprobación manual (extraídas a funciones internas) y deja los permisos a nombre de quien invitó; `cancel_directory_invitation` y `renew_directory_invitation` para administradores. Una invitación de administrador, de otro correo, vencida, cancelada, de una cuenta ajena o de un miembro suspendido nunca se aprueba sola.
- **En la aplicación:** `/pendiente` llama a `claim_my_invitation` y, si aprobó, lleva a `/inicio` (si la función falta o falla, la pantalla sigue como antes: se puede desplegar antes que la migración). Administración muestra «Invitación vigente hasta…», «Entró con la invitación el…» y los botones **Renovar 30 días** y **Cancelar invitación**.
- **Mail de invitación** (`supabase/templates/invite.html`, asunto «Te invitaron a Crono US»): quién invita, qué es la aplicación, el rol y hasta tres cosas que puede hacer, lo que no puede, un solo botón, las dos maneras de entrar (contraseña o Google con el mismo correo), vigencia de 30 días y qué hacer si no lo esperaba. Los datos viajan en la invitación (`src/lib/invitation-roles.ts`); los nombres pierden caracteres de marcado. Las frases por rol describen los permisos reales de cada preset; «Integrante» sigue siendo provisorio.
- **Pasos del propietario:** autorizar y aplicar la migración; pegar la plantilla nueva y el asunto en el panel de Supabase (Authentication → Emails → «Invite user»); subir el vencimiento de los enlaces a 24 horas (ver el [plan](producto/PLAN-CONTRASENAS-IMPLEMENTACION-2026-11-03.md)).
- **Sin verificar:** que Google una su identidad con una invitación todavía no aceptada (Supabase lo documenta; hay que probarlo con una cuenta real: invitar un Gmail propio y entrar con Google); cómo se ve el mail en Gmail, Outlook y iPhone; el reenvío del correo de una invitación vencida (hoy «Renovar» extiende la vigencia, no reenvía el mail). Pruebas: 17 de SQL real, y unitarias de «pendiente», de los textos por rol, de la plantilla y de las acciones. **Sin E2E.**

### Contraseñas robustas, parte 5: se elimina la contraseña temporal — 03/11/2026 · PR apilado sobre la parte 4

- Las altas hechas por un líder **solo se invitan por correo**: el formulario ya no ofrece «Crear con contraseña temporal» ni el campo de contraseña, y `provisionAccount` ya no llama a `createUser`. La persona elige su propia contraseña al aceptar la invitación; ni el administrador ni el sistema conocen una clave.
- Un formulario viejo o un pedido a mano con `mode=create` **se rechaza** (no se degrada a invitación) y una contraseña enviada por error se ignora. Los E2E que crean usuarios por la API de servicio no cambian.
- Tests: la invitación completa la membresía; resultado incierto y rechazo de Auth no borran nada; `mode=create` se rechaza sin llamar a Auth; el formulario solo tiene nombre y correo. **Sin E2E.**

### Contraseñas robustas, parte 4: después del cambio y «Cambiar contraseña» — 03/11/2026 · PR apilado sobre la parte 3

- **Cierre de sesiones:** al elegir una contraseña nueva (recuperación, invitación o cambio) se cierran las otras sesiones de la cuenta y la actual queda abierta; si cerrarlas falla, el cambio igual se hace y queda un aviso de texto fijo (`auth.signout_others_failed`).
- **`/cambiar-clave`** (enlazada desde «Mis datos»): pide la contraseña actual, la nueva y su repetición. La actual se comprueba con un cliente descartable que no guarda sesión y cierra solo la suya (`scope: "local"`; el valor por defecto cerraría la cuenta en todos lados). Mismas reglas que el alta (largo, claves comunes, nombre o correo, filtraciones), la nueva tiene que ser distinta de la actual. **Cuentas solo de Google:** «Agregar contraseña» sin clave actual, pero solo si entraron con Google hace menos de 10 minutos.
- **Módulo común** `password-check.ts` para alta, recuperación y cambio.
- **Configuración (`supabase/config.toml`, local):** `secure_password_change = true` y aviso por correo «Cambió tu contraseña» (`supabase/templates/password_changed_notification.html`). **En el proyecto real hay que activarlo a mano en el panel de Supabase** (no se usa `config push`: pisaría `site_url` y las redirecciones). Pasos en el [plan](producto/PLAN-CONTRASENAS-IMPLEMENTACION-2026-11-03.md#pasos-del-propietario-en-el-panel-de-supabase); el nombre exacto de cada opción puede variar. **Sin verificar:** si el plan gratuito incluye los avisos de seguridad.
- Tests: acción de cambio (clave actual mal o no verificable, reglas, filtrada, `same_password`, sesión vieja, cierre de sesiones), cuentas de Google, la pantalla y los helpers. **Sin E2E** ni prueba con una cuenta real.

### Contraseñas robustas, parte 3: enlaces a prueba de escáneres — 03/11/2026 · PR apilado sobre el #116

- Abrir el enlace del correo (alta, invitación, recuperación) **ya no lo gasta**: `GET /auth/confirm` solo valida la forma y lleva a `/confirmar-enlace`, una página con un botón («Continuar», «Aceptar invitación», «Confirmar mi correo»). El enlace se usa al apretar el botón, que es un POST (`confirmLink`), y los escáneres de correo solo hacen GET. La página no se indexa y no manda `Referer`. Las plantillas de correo y la configuración remota **no cambian**: los correos ya enviados caen en el mismo enlace.
- Tests: el GET nunca llama a `verifyOtp`; tipos o tokens inválidos van a «pedir otro»; el botón verifica y sigue a la pantalla que corresponde; la página y sus textos. **Sin E2E** (no hay Supabase local en la sesión) y sin probar con un escáner ni un correo real.

### Docs ordenados, Prettier exigido y procedimiento local — 03/11/2026 · PR pendiente (borrador)

- `docs/` reorganizado en `informes/`, `producto/` y `archivo/` (37 documentos fechados, `diagramas/` y `qa/`), con los enlaces reescritos y los 7 enlaces rotos de `investigacion/` corregidos. Detalle: [DECISIONS](DECISIONS.md#reorganización-de-docs--03112026).
- Prettier aplicado a 163 archivos en un commit de estilo aparte (`bc8388b`, listado en `.git-blame-ignore-revs`) y exigido: `npm run format:check` corre en el hook, en `check` y en `verify`.
- Procedimiento local obligatorio sin CI: `npm run verify` (deja un bloque para pegar en el PR), hook `pre-push` ampliado, plantilla de PR y `CONTRIBUTING.md`. Detalle: [DECISIONS](DECISIONS.md#procedimiento-local-obligatorio-y-prettier-exigido--03112026).

## En main / producción

- PR 1.1, [#53](https://github.com/damianjure/cronounidos/pull/53), PR 1.2, [#55–#58](https://github.com/damianjure/cronounidos/pulls?q=is%3Apr+55+58), y PR 1.3, [#59](https://github.com/damianjure/cronounidos/pull/59), están fusionados en `main`; Vercel reportó el despliegue exitoso (`9ff56ce`). Production tiene `ACCESS_REQUEST_ORG_SLUG=unidos`.
- PR 1.4–1.6, [#62](https://github.com/damianjure/cronounidos/pull/62)–[#64](https://github.com/damianjure/cronounidos/pull/64), y la reparación de la suite E2E autenticada, [#65](https://github.com/damianjure/cronounidos/pull/65), están fusionados (`2fc1464`). El check requerido `authenticated-local` pasaba en `main` al 01/11; hoy GitHub Actions está apagado (ver «Pendiente»). Ver [fase 1 completa](STATUS-HISTORIAL.md).
- Rediseño fases 2–5 ([#66](https://github.com/damianjure/cronounidos/pull/66), 89 commits, 02/11), densidad móvil A1–A3d ([#96](https://github.com/damianjure/cronounidos/pull/96)–[#101](https://github.com/damianjure/cronounidos/pull/101)), wireframes de alta fidelidad con la paleta «Papel y tinta» ([#102](https://github.com/damianjure/cronounidos/pull/102)), validación de rutas de recursos ([#103](https://github.com/damianjure/cronounidos/pull/103)), reparación de E2E ([#104](https://github.com/damianjure/cronounidos/pull/104)), pulido posterior al despliegue ([#105](https://github.com/damianjure/cronounidos/pull/105)), rendimiento del shell y de RLS ([#106](https://github.com/damianjure/cronounidos/pull/106), [#107](https://github.com/damianjure/cronounidos/pull/107)), igualación de la migración de canciones ([#108](https://github.com/damianjure/cronounidos/pull/108)) y el ícono de Google ([#110](https://github.com/damianjure/cronounidos/pull/110)): fusionados en `main` (`89f6292`, 03/11). Detalle en el [historial](STATUS-HISTORIAL.md).
- Base de datos: 109 migraciones en el repo, hasta `20261103120000`. El ledger de producción, consultado en solo lectura el 03/11/2026, llega hasta la misma migración: `20261102231842` (RLS) y `20261102232629` (filtro de etiquetas de canciones) **ya están aplicadas**.
- Limpieza e informe ([#111](https://github.com/damianjure/cronounidos/pull/111)): se quitaron `src/lib/domain.ts`, Schedule-X y otros 6 paquetes sin uso, 5 componentes de UI y `docs/design`, `.impeccable`, `.agents`, `odd/`, `qa/` y `design-system/`; se ordenaron `STATUS` y `DATABASE`; informe del proyecto. Fusionado en `main` (`3f7a31c`, 03/11).
- Vercel despliega cada merge a `main` (`vercel.json` no lo desactiva); no se verificó qué commit corre hoy en Production.

## Pendiente

### Bloqueos y revisión

- **GitHub Actions apagado desde el 03/11/2026 (decisión del propietario).** Desde el 02/11 (última corrida verde: #458) los trabajos no recibían runner (`runner_id: 0`), también en `main`; la causa, de cupo o facturación de la cuenta, no se confirmó. Mientras esté apagado no hay verificación en los PR: `npm run check` y los E2E en local antes de fusionar, con el resultado en el PR ([CONTRIBUTING.md](../CONTRIBUTING.md), [DECISIONS](DECISIONS.md#github-actions-apagado--03112026)). El apagado lo informó el propietario; no se pudo comprobar desde la API. Detalle: [informe, H1](informes/INFORME-PROYECTO-2026-11-03.md#9-hallazgos).
- **Revisión humana de 3.1b, 3.4, 4.1 y 4.2** (marcados ⚠ en el plan): entraron a `main` dentro de [#66](https://github.com/damianjure/cronounidos/pull/66) (89 commits, título «docs(redesign)…») sin reviews registrados en GitHub.

### Sin verificar (el [historial](STATUS-HISTORIAL.md) dice qué se vio y qué no)

- **Con sesión real:** Inicio del admin (2.2), Cronograma (2.3), Confirmaciones (2.5), Puestos y Participantes (3.2), Mi área (3.3), Administración (3.4), consola en vivo (4.3), Pedidos, Repertorio y Feedback (5.4), Calendario (5.2), Configuración (5.3), Reportes y Diagnóstico (5.5), Más, Nueva reunión y Tipos (5.6). Solo hay tests unitarios; los E2E autenticados solo corrían en CI, que está apagado.
- **En dispositivo o pantalla:** modo claro y escritorio de A1/A2/A3; días con 2 o más reuniones y coberturas verde/roja (A2); nombres largos e invitados (A3a); guardado desde la barra fija y pestañas de la hoja (A3b); «Último cuarto», «Pasado de tiempo» y la vista escenario en proyector a 3 m (A3d, 4.1, 4.2); barra inferior real de 57 px y editor con 5 filas (fase 1 de wireframes); barra inferior a 375 px (1.5); PWA instalada.
- **Modo en vivo y roles:** «Ceder a», «Cerrar reunión», el aviso de feedback posterior, «Estirar 2 min» y «Cortar ya»; la pasada manual por rol (Consulta, Colabora, Producción).
- **Wireframes de alta fidelidad ([#102](https://github.com/damianjure/cronounidos/pull/102)):** falta la prueba e2e, la comparación visual antes/después y la decisión de entrega.
- **Paleta «Papel y tinta»:** falta la revisión visual completa de todas las pantallas y el e2e en navegador.

### Decisiones del propietario

- 2.2 Inicio del admin: el plan dice «6 áreas sin responsable confirmado», pero `area_overview` no informa quién es responsable; hoy dice «N áreas pendientes».
- «Integrante» sigue siendo un nombre provisorio; retirar `viewer` de la base es una decisión aparte (3.3).
- 4.4: «Estirar 2 min», «Ir cerrando», «Cortar ya» y «Subir al escenario» solo envían texto; si «Estirar 2 min» debe sumar tiempo de verdad, es una función nueva.
- 3.4: la guardia del último admin es de la aplicación y no es atómica; cerrarlo exige un trigger (migración sin autorización).
- 1.6: la tercera causa de error del vivo («otra organización») exige un contrato nuevo ([fase 1 completa](STATUS-HISTORIAL.md)).
- A3b: mover el «⋯» junto a la «✕» y usar el nombre de la actividad como título exige tocar `DetailSheet`/`meeting-editor.tsx`; B2: la ayuda del editor queda siempre visible porque ocultarla exige persistir un «ya lo vio».

### Operación

- Mantener abiertos los gates que el historial marca como no verificados: **PWA en dispositivo físico**, piloto, smoke autenticado, Google y recorridos/validación cloud o release; la suite de subruta sigue sin verificarse. Ver [Gates antes de Production](STATUS-HISTORIAL.md#gates-antes-de-production), [Rediseño: qué falta después de PR 1.2](STATUS-HISTORIAL.md#rediseño-qué-falta-después-de-pr-12) y [Producción](STATUS-HISTORIAL.md#release-en-producción--29102026-2330-argentina).
- Auth de Supabase con «Leaked password protection» desactivado y copia del respaldo fuera de la Mac, anotados el 29/10 ([gates A/B](archivo/GATES-AB-PRODUCCION-2026-10-29.md)); no se verificó si siguen así.

### Deuda técnica e higiene

- Revisar el contraste de los estados «Ahora»/«Sigue», `.live-note`, `.live-file` y aviso previo ([Contraste de color](STATUS-HISTORIAL.md#contraste-de-color--30102026--pr-44)). La paleta «Papel y tinta» ya está en `tokens.css`; la azul del PDF dejó de ser el plan.
- `meeting-editor.tsx` (1905 líneas), `live-console.tsx` (1122) y `globals.css` (4294) siguen sin partirse: cada componente es una sola función gigante. Plan, orden y red de seguridad: [REFACTOR-ARCHIVOS-GRANDES.md](REFACTOR-ARCHIVOS-GRANDES.md). Hoy no hay una rama abierta que lo cubra.
- Del [informe](informes/INFORME-PROYECTO-2026-11-03.md#9-hallazgos): H6 falta `ACCESS_REQUEST_ORG_SLUG` en `.env.example` (lo edita el propietario); H10 `main` sin protección de rama (con Actions apagado, confirmar que ninguna regla exija checks); H15 resuelto en lo que se autorizó.
- Prettier se exige desde el 03/11/2026 (`npm run format:check` en el hook, en `check` y en `verify`); el reformateo masivo está en `.git-blame-ignore-revs`.

## Reglas de mantenimiento

- Cada PR agrega su entrada a «En curso» y, al fusionarse, la mueve al inicio de [STATUS-HISTORIAL.md](STATUS-HISTORIAL.md).
- Mantener este archivo como documento vivo de una página; conservar en el historial el detalle fechado y sus anchors.
- Si un dato no está claro, enlazar la sección histórica en vez de resumirlo o marcarlo como hecho.
- Después de fusionar CSS a mano, correr `npm run build`: los tests unitarios no compilan la hoja y una llave perdida en `globals.css` ya rompió el build (hoy lo cubre `tests/css-valid.test.ts`).
