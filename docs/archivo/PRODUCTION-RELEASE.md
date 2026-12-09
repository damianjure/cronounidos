# Lanzamiento de Crono US — 19/10/2026

> **Lectura vigente:** este documento conserva evidencia, planes y límites de distintas fechas. Para conocer el estado actual de implementación, pruebas y publicación consultá [STATUS.md](../STATUS.md); no interpretes un resultado o pendiente histórico como confirmación actual. Ver [registro de consolidación](CONSOLIDACION-DOCUMENTAL.md).


## Autorización y destino

El propietario autoriza completar configuración, publicar Production y conectar **https://unidos.digital/crono**, incluidos DNS, sin requerir intervención cuando existan accesos suficientes. No autoriza contratar planes ni ampliar funcionalidades a WhatsApp/ProPresenter. No se modifican Caja Chica ni Docu Media.

## Evidencia ya obtenida

- Supabase exclusivo `ivmhgizuofxdvvvzdxnl`, saludable, región São Paulo. Migración aditiva `20261018103000_song_media_links` aplicada por CLI después de dry-run con un único pendiente; columnas y dos constraints verificadas. Total 34 migraciones, 0 tablas públicas sin RLS.
- Respaldo lógico de esquema public/private y datos public/private/auth/storage por session pooler, usando pg_dump 17.11. Cifrado AES-256-CBC/PBKDF2-SHA256, 200000 iteraciones; descifrado de prueba idéntico al original. Ubicación privada: `/Users/damian/.local/share/crono-us/releases/2026-10-19/crono-us-pre-production.tar.gz.enc`, junto al manifiesto de recuperación. Clave versionada en Infisical → Desarrollo IA → Production → `/crono-unidos/production` → `RELEASE_BACKUP_KEY_20261019`. Storage contenía 0 objetos; no se atribuye al dump respaldo de blobs que no existían.
- Conexión directa del dump falló por resolución IPv6; primer intento pooler usó usuario incorrecto y luego pg_dump local 16 incompatible. Resuelto con `cli_login_postgres.<ref>` y contenedor oficial PostgreSQL 17, sin cambiar passwords ni infraestructura.
- Infisical MCP transforma los valores devueltos: no se los usa para comparación byte a byte. Custodia verificada por CLI autenticada sin imprimir valores. Worker Production nuevo y distinto de Preview; Supabase server key de Production custodiada en la misma carpeta. `CODEX_TEST` conservado.
- Vercel: variables Production con prefijo `/crono` y APP_URL canónica; Google y envío de feedback permanecen desactivados inicialmente. API Brevo trasladada desde el scope Preview a Production sin recuperar su valor. Preview tiene el envío desactivado en configuración; sus versiones ya desplegadas no cambian hasta redeploy. No se relaja Deployment Protection.
- SMTP Auth: remitente exclusivo `crono@damianjure.com` verificado en Brevo, DKIM/DMARC configurados; nombre visible Crono US. Supabase usa ese remitente, mínimo 10 caracteres de contraseña y templates con marca actual, conservando RedirectTo. No se reutiliza `hola@damianjure.com` para Production.
- Primer push `aec49f0`: CI **39200710684 aprobada** y Preview **Ready** `dpl_HNbmedBjjH97yUo11QB1vPGFtY3u`. Cambios posteriores de release todavía requieren su CI propia.
- Nueva redirección **temporal** de `/` a `/crono/` solo en build prefijado; conserva espacio para un sitio futuro. Pruebas unitarias/locales: **308 tests / 29 suites**, lint/tipos/build y **8 E2E específicas del prefijo** verdes. CI ahora ejecuta también esa suite; jobs limitados a 20 minutos.

## DNS y rollback

GoDaddy conserva la registración. Inventario UI completo: 7 registros (A WebsiteBuilder, 2 NS, CNAME www, CNAME _domainconnect, SOA y TXT _dmarc). El A WebsiteBuilder resuelve a los dos A conservados en Cloudflare. DNSSEC está apagado en GoDaddy, sin desactivar protecciones existentes; consulta DS previa sin registros. La zona Cloudflare sigue pendiente de delegación y tiene los 5 registros de contenido equivalentes, todos DNS only. MCP Cloudflare exige reautenticación; se usa el dashboard ya autenticado en Brave, no se generan tokens adicionales.

Antes del corte se comprobará Production staged/Ready y se presentará el diff: sustituir únicamente los dos A de parking por los recomendados para este proyecto, preservar www/_domainconnect/DMARC y delegar a `donna.ns.cloudflare.com` / `lee.ns.cloudflare.com`. Luego verificar DNS público, certificado HTTPS, URL final y redirects. Rollback: restaurar A de parking 13.248.243.5 / 76.223.105.230 y nameservers ns29/ns30.domaincontrol.com según fase; no borrar correos ni registros ajenos. Una propagación DNS no es instantánea.

## Seguridad: límites explícitos

- Supabase HIBP: intento de habilitación rechazado **402 por plan**. No se contrató un upgrade ni se declara habilitado. Permanecen mínimo 10, aprobación de usuarios, rate limits y RLS.
- Advisor: RLS sin policies en tablas privadas es deny-by-default intencional. `public_agenda` es la única función SECURITY DEFINER permitida para anon; las RPC authenticated mantienen guards. Los avisos no se eliminan ampliando permisos para obtener un falso verde.
- Cadena dev `eslint-config-next → fast-glob → micromatch → braces@3.0.3`: cinco entradas high, una vulnerabilidad raíz de agotamiento de pila. [Advisory oficial, sin versión parcheada](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm). No se aplica el downgrade incompatible a Next 14 sugerido por npm. No hay uso de patrones glob suministrados por usuarios en el runtime de la app; auditoría runtime 0. CI sin secretos de Production y con timeout. Deuda dev documentada, no se declara reparada.
- PWA física Android/iPhone, Wi-Fi real con muchos dispositivos y aceptación humana por líderes no equivalen a emulación Chrome o pruebas SQL. Conservar esos pendientes sin inventar resultados.

## Pendientes operativos del lanzamiento

1. Commit de release `99edc18` pusheado; Production staged **Ready** `dpl_HFa5D2ARK5RjbYh1Zr92knVvLyxU`, verificada por CLI (funciones `gru1`). Vercel asignó alias técnico pese a `--skip-domain`; no hay dominio propio ni corte DNS. CI `39201847455` en curso; pendiente confirmar su resultado.
2. QA remota con cuentas ficticias aisladas por rol: auth, RLS, consulta/publicación, Storage bajo CSP y modo vivo.
3. Asignar dominio, promover artefacto validado, actualizar Auth allowlist/Site URL, cambiar DNS y verificar HTTPS final.
4. Cambiar Vault al worker Production con el secreto exclusivo; habilitar email tras verificar configuración y ejecutar una prueba controlada +10 min real, sin reenvíos duplicados.
5. Terminar Google solo si puede completarse la custodia existente y prueba real; no simularlo ni habilitar un proveedor incompleto.
6. Documentar versión final, recuperación, estado de todos los gates y cualquier limitación restante. Todavía no se declara lanzamiento completado.

## Ajuste del empaquetado

El primer intento CLI de Production staged falló antes de crear una versión utilizable: límite de archivo de 100 MB al incluir builds locales. Se corrigió `.vercelignore` para conservar todos los ignores de Git (su presencia reemplaza, no amplía, `.gitignore` en Vercel), además de excluir `.clauderules` y skills locales. No se considera ese intento un despliegue y no se cambiaron aliases/DNS. No se inspeccionó ni incluyó deliberadamente el archivo de instrucciones externo no rastreado.

## Checkpoint remoto de lanzamiento — 19/10, 05:10 UTC

- CI final `39201847455` aprobada, fuente `99edc18`: 308/29 suites, 48 base +27 autenticadas +8 prefijo; 11 combinaciones de otro formato no aplicables.
- Production final de esta fase: `dpl_GFAeoDn3bSaE8aTzjhVV6TxhQYeh`, promovida explícitamente tras QA; target Production del proyecto comprobado. La versión staged anterior no es la candidata final.
- La clave secret obtenida inicialmente por listado sin `reveal=true` no era utilizable (401). La API oficial con `reveal=true` devolvió el valor operativo existente; Auth Admin 200 antes de guardar en Vercel/Infisical. Sin nueva clave, rotación ni uso de legacy service_role. Nuevo build con la configuración corregida. La limpieza de un blob mediante la acción real de Next confirma el cliente secreto de servidor, no solo el render público.
- 30 comprobaciones RPC/RLS remotas: presets de cuatro roles y cuenta pendiente, scope de equipos, editor denegado a no planificadores, público mínimo sin notas, separación publicado/borrador y conflicto de versión. Bootstrap de admin solo dentro de organización nueva ficticia; demás aprobaciones por `approve_member`. No se enviaron invitaciones/correos.
- 20 comprobaciones HTTP: cinco logins Auth, SSR con sesión de cuatro roles, gate pendiente/anon, consulta sin notas privadas, upload privado, signed URL/bytes idénticos y denegaciones sin sesión. Reejecución reutiliza el recurso aislado, no datos reales.
- 8 comprobaciones en vivo con dos clientes remotos: suscripción Realtime, transición autorizada, evento recibido por el segundo cliente, idempotencia, denegación al integrante, rechazo de versión vieja, mismo instante inicial y cierre explícito. Primer harness no esperaba la preparación de Postgres Changes y perdió el evento; repetido con `setAuth` y `wait:true`, como ya hace la app, aprobado. No se cambia el código de la app por ese fallo del harness.
- 2 comprobaciones adicionales mediante el formulario/acción real del despliegue: eliminación del recurso QA y ausencia física del blob. El intento de borrado directo con JWT se deniega **intencionalmente** desde la migración de reparación de Sprint 2; no se restaura esa política ni se modifica la migración histórica. La sospecha inicial de regex se descartó al revisar toda la cadena vigente. No hay migración nueva.
- Artefactos de QA y manifiesto recuperable en la carpeta privada del release; nunca en Git los datos de acceso. Los cinco usuarios y org QA siguen registrados para la verificación final; revocar/suspender y retirar sus datos/colas antes de activar email. Blob QA ya eliminado por la acción real.
- Brave: ingreso real de admin aprobado. Intento de file chooser bloqueado por permiso «Allow access to file URLs» de la extensión; no se amplió ese permiso ni se declara UI de upload completada. CSP/upload local continúa aprobada; falta repetir upload por navegador integrado o permiso explícito.
- Vercel: apex y www agregados sin force, verificados. www redirige 308 al apex. Auth Site URL `https://unidos.digital/crono`, callbacks confirm/callback/actualizar-clave añadidos manteniendo los tres de Preview.
- DNS: snapshot previo de Cloudflare conservado privado. Dos A sustituidos por recomendados rank1 del proyecto; CNAME/TXT/TTL/DNS only conservados. Ambos NS Cloudflare responden los nuevos A. GoDaddy muestra donna/lee como nameservers personalizados después de guardar y confirmar. Registro .digital y 1.1.1.1 todavía responden GoDaddy a 05:09 UTC. **Propagación y SSL públicos pendientes**, no se afirma disponible `unidos.digital/crono`.

### Trabajo que sigue abierto en esta fase

1. Comprobar delegación pública, activación Cloudflare y certificado Vercel; probar URL canónica y navegación/recuperación bajo `/crono` sin bypass.
2. Completar QA visual remota de roles y subida por navegador, retirar fixtures; preservar prueba física PWA/Wi-Fi y aceptación humana como pendientes reales.
3. Actualizar Vault URL/worker de Production sin mezclar bypass, habilitar email en un nuevo build y probar un aviso controlado +10 min real/idempotencia/recepción.
4. Integrar release a main sin sobrescribir cambios ajenos y registrar deployment final; completar Google únicamente con configuración/prueba real, nunca habilitar proveedor incompleto.
5. Cerrar custodia y limpiar temporales/SQL planos una vez verificado el backup cifrado recuperable. El lanzamiento no está terminado todavía.

## Reparación previa al cambio del worker — 19/10, 05:20 UTC

El scheduler aún validaba solo `/api/internal/feedback-email`, por lo que configurar el destino canónico con `/crono` habría fallado. Migración **20261019051614_feedback_worker_subpath.sql**: acepta únicamente el prefijo aprobado opcional `/crono`, conservando el destino raíz de Preview, HTTPS, path exacto, ausencia de credenciales/puertos/query/fragment y las mismas guardas de leases/membresías/secretos. El diff mecánico confirma que no cambian las demás líneas del cuerpo ni ACL. 15 regresiones SQL con Vault/red simulados: primero tres rojas por el path, luego todas verdes. Lint/typecheck/build y 323 tests/30 suites verdes. Migración remota aplicada tras dry-run con un solo pendiente: 35 totales, 0 tablas públicas sin RLS, worker privado no ejecutable por anon/authenticated y search_path vacío. Advisor mantiene las categorías documentadas (privadas deny-by-default, definer deliberados, HIBP por plan), no se relajaron permisos para silenciarlo. Revisión manual, no independiente. Nueva CI de esta reparación aún pendiente al guardar este checkpoint.

Se agregaron seis verificaciones remotas aprobadas: generación de enlace de recuperación para cuenta QA sin enviar email, callback real con OTP y destino canónico, cookie de sesión `/crono`, worker sin secreto 401, secreto incorrecto 401 y secreto Production correcto 503 mientras email está apagado. **66 comprobaciones remotas acumuladas**, no equivalentes a 66 pruebas de navegador. Brave muestra al integrante la denegación administrativa sin formularios/datos. El enlace de acceso administrativo aún aparece en Inicio para integrantes aunque la página lo deniega: mejora cosmética posterior, no ampliación de acceso.

Las cinco membresías QA ficticias fueron suspendidas exclusivamente por UUID/org del manifiesto y sus sesiones Auth revocadas; guardas rechazan de inmediato el JWT anterior de admin. La organización quedó rotulada retirada; se conserva el historial, no se borran usuarios referenciados por revisiones/operaciones. 0 blobs QA. No se suspendieron cuentas reales ni se alteró el dataset DEMO autorizado.

Prueba técnica **Production 2026-10-19** creada y cerrada con autorización del propietario: setup acotado por Management API, `SET LOCAL ROLE authenticated` y RPCs bajo el admin propietario ya aprobado; no se generó sesión, no se pidió/cambió contraseña ni se atribuye prueba de login humano. Un bloque interno, ningún equipo/persona/asignación agregados; la transacción abortaría si hubiera más de un participante o distinto del destinatario propio. Cierre real **2026-10-19 05:15:38.777833 UTC**; vencimiento esperado **05:25:38.777833 UTC**. No se adelantan instantes ni se ejecuta el dispatcher prematuramente. Sigue email apagado/Vault en Preview hasta dominio y retiro QA verificados. El registro técnico se conserva en el historial de la organización; no es una reunión real.

Brevo UI confirmó **Crono US <crono@damianjure.com>**, verificado, DKIM y DMARC. No se confirma existencia de bandeja/alias de respuestas. GoDaddy confirma proveedor DNS Cloudflare y permite solo lectura de la zona vieja; inventario completo también conservado privado. Propagación pública y SSL aún pendientes. PR #1 creado/adjunto para integrar a main; todavía no fusionado.

## Production operativa — 19/10/2026, 13:20 ART

### Dominio y versión

Cloudflare activo y delegación donna/lee verificada en registro `.digital`; respuestas nuevas de resolvers y HTTPS canónico normal ya comprobados tras la propagación. Se emitió por API oficial Vercel el certificado apex/www `cert_gvkpdAbi3yaeG9snOZO031T1`, sin desactivar validación TLS. www devuelve 308 al apex; `/` 307 a `/crono/`, prefijo desnudo 308. Ningún proxy Cloudflare activado ni registros de correo ajenos cambiados. Hubo 28 aserciones HTTP iniciales con IP del proyecto fijada y TLS/SNI reales, sin `-k`; **después** se comprobó resolución normal y navegador integrado, sin fingir que el primer grupo probaba propagación global.

PR #1 fusionado a `main` **2c3697ce216b669a0e66a40fef2cb4a6f505e84c**. Árbol `aa8e032e869c45e8b4051e5e662150a4d971293e`, idéntico al release probado **9cc32e3**. Ambas CI de ese release **39204011776 /39204007435 aprobadas**: 323 tests/30 suites y 83 E2E Chrome, 11 combinaciones específicas de otro formato no aplicables. Despliegue automático main **Ready** `dpl_jw9uJkcd1yNDU9V8tEpcJBB56iSx`, SHA verificada. CI adicional de main `39283062655` en cola a este checkpoint; no se declara verde por inferencia.

### Correo real de Production

Vault trasladado primero al artefacto inmutable Production para probe 503 y luego al destino final **https://unidos.digital/crono/api/internal/feedback-email**. Ambas probes pg_net llegaron al worker con TLS y autenticación correctos; email permanecía apagado. Copias nuevas de worker secret verificadas internamente contra Production/Infisical; bypass original conservado y distinto. No se muestran valores. Al habilitar flag y promover `dpl_4aJq3jkXu5tLtkXBZcdYhBKzbGFe`, el cron procesó la única identidad destinataria autorizada. El build main siguiente conserva esa configuración.

Solicitud real única: cierre **05:15:38.777833 UTC**, due **05:25:38.777833**, creación **05:26:00.217828**. Sin dispatcher invocado manualmente para adelantar ese evento ni alteración del reloj. Canal en pausa durante interrupción/reanudación del trabajo: aceptación Brevo **16:08:03.263440 UTC**, **un intento**, origen canónico. Recepción Gmail **16:08:03 UTC**, labels INBOX/IMPORTANT/CATEGORY_UPDATES/UNREAD y coincidencia exacta de Message-ID. El mensaje fue encontrado sin marcarlo leído. Payload genérico con enlace `https://unidos.digital/crono/feedback`, sin texto de feedback ni título/notas de reunión. Una segunda ejecución autorizada del worker devolvió **processed=0, accepted=0, deferred=0, failed=0**; no se reenvió el aviso. Esto prueba +10 min para solicitud/aviso y entrega al habilitar proveedor; no que el correo llegara a +10 min durante la pausa. Metadata íntegra en el archivo privado `production-mail-receipt.json`.

### Storage, navegador y retiro QA

Ingreso canónico por IAB aprobado con admin QA aislado; upload de `public/icons/icon-192.png` por el file chooser real, catálogo actualizado y consola sin errores/warnings observados. Captura desktop y viewport 390×844 sin overflow/navegación móvil. Apertura autorizada produce URL firmada y bytes idénticos; anónimo redirige a login. Eliminación mediante acción real del dominio y comprobación de ausencia física: cinco aserciones adicionales, todas verdes. No se amplió el permiso file URLs de Brave.

Solo el admin QA se reactivó durante esta comprobación, tras probar que no era participante capturado y no podía entrar como destinatario de correo. Luego se suspendieron de nuevo las cinco cuentas ficticias y revocaron sus sesiones: **0 membresías QA aprobadas, 0 sesiones, 0 blobs**. El JWT viejo ya expirado respondió 401: resultado de denegación esperado, no un fallo de revocación; verificación de estado se hizo por consulta acotada. Se conserva su historia ficticia aislada por las referencias de auditoría, sin borrar usuarios/historia reales.

### Límites que no se dan por cerrados

PWA física en Android/iPhone, operación real en Wi-Fi compartido y aceptación por 2–3 líderes; aceptación de invitación/cambio de contraseña por persona, no simulados por el OTP de laboratorio. Drive/Canva: la app abre enlaces seguros, no concede ni cambia permisos de esos proveedores; falta comprobación con miembros reales. Google continúa desactivado por el paso pendiente/pospuesto del propietario. Bandeja/alias de respuestas del remitente no confirmada; feedback se responde desde la app. Sin WhatsApp/ProPresenter ni nuevas APIs fuera de alcance. HIBP por plan, deuda dev y revisión manual/no independiente siguen documentados. La restauración aislada del backup está en comprobación; no se cierra esa validación hasta resultado real.


## Recuperación verificada y reparación de pruebas temporales — 19/10, 13:35 ART

[Procedimiento y límites](../RECUPERACION.md). Snapshot actual restaurado realmente en PostgreSQL 17 sin red/puertos/servicios Auth: 79 tablas, 1420 filas, 130 FK sin violaciones. Propietarios/RLS/ACL normalizadas de 79 tablas, 117 funciones y 110 políticas coinciden con origen; 35 migraciones incluidas. Archivo cifrado nuevo, descifrado de comprobación/hash y custodia de clave versionada Infisical aprobados. Planos/credenciales temporales retirados, fixture QA redactado, contenedor desechable eliminado. Sin emails ni cambios al origen. Copia externa independiente/PITR administrado no probados.

La corrida main `39283062655` finalmente falló con 321/323 tests: las dos aserciones de publicación consultaban `public_agenda(null)` para una reunión fija del 18/10 que superó la ventana real de un día. Reproducido localmente antes de reparar (2 fallos/46). Commit **618de27** consulta por ID en esas aserciones y agrega test pasado/futuro ligado al reloj SQL: lista omite pasado, incluye futuro; enlace explícito preservado. No modifica código de app ni SQL/filtro público. **324 tests/30 suites**, cobertura 98,47% líneas/94,68% ramas, lint/tipos aprobados. Revisión manual, no independiente. Nueva CI pendiente; no se afirma main verde por los runs previos.


### Verificación final de main — 19/10/2026, 13:47 ART

CI **[39286828094](https://github.com/damianjure/cronounidos/actions/runs/39286828094) aprobada**, ambos jobs, fuente **48cfbbc**: lint, tipos, **324 tests /30 suites**, audit runtime 0, build y **83 E2E** (48 base +27 auth +8 prefijo `/crono`; 11 combinaciones de otro formato no aplicables). La falla temporal anterior quedó reparada y comprobada en CI, no solo localmente. Despliegue **Ready `dpl_2sg6AvMAFJJNua7yTTdvbA3zjr3s`**, SHA 48cfbbc, dominio canónico HTTPS 200. Build y audit local final también verdes.

La anotación posterior es exclusivamente documental y usa `[skip ci]` para no relanzar la misma batería por registrar su resultado; no cambia app, tests, workflow, dependencias, configuración, permisos ni datos. [Mecanismo oficial](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/skip-workflow-runs). Se conserva como evidencia de CI la fuente probada anterior, sin atribuir una corrida al commit documental.

**Aceptación no automatizable pendiente:** instalación/uso PWA física Android/iPhone y piloto con 2–3 líderes en Wi-Fi real. El propietario aceptó realizarlas y ya recibió los pasos de instalación; todavía no comunicó resultados. No se marca la entrega íntegra ni esos gates como cerrados. Google continúa pospuesto/desactivado; copia externa del respaldo y bandeja de respuestas no confirmadas, según los límites documentados.


## Checkpoint posterior de Preview — 20/10/2026

Contactos autorizados: migración `20261020195416_directory_contacts` aplicada al Supabase compartido y Preview `dpl_6RkSCAnEjvFijS5rDrC9nctU58gc` Ready, fuente `0bcb024`. No se promovió la app a Production ni se hizo push. Inspección actual de `unidos.digital`: Production Ready `dpl_CcLfapyb9bpE5e9nZYnmmGRLFH5a`, creado el 19/10; los IDs previos de este registro son checkpoints históricos, no el puntero actual. [Detalle](../CONTACTOS-DIRECTORIO.md).

## Preparación UX — 21/10/2026

Seis migraciones posteriores a contactos y nueva UI requieren rollout coordinado: [orden y alcance](CIERRE-UX-2026-10-21.md). Probar Preview antes de promover. Base compartida implica que una migración aditiva afecta también el esquema de Production; no confundir deploy de Preview con aislamiento de DB. No retirar columnas/roles anteriores ni revocar permisos legítimos silenciosamente. Aceptación física y Google Production permanecen gates independientes.

## Release 22/10/2026 — Olas 1–3, modo en vivo v2 y Next.js 16.4.2
PR #2 fusionado en `main` (`243087c`); despliegue automático Production **Ready** `dpl_BfZP6uPsaKUaNkmS9BiG5pnfMZ6N` en `unidos.digital/crono`. Las 17 migraciones ya estaban en la base compartida con verificación de huellas. Rollback: promover `dpl_CcLfapyb9bpE5e9nZYnmmGRLFH5a`. Detalle en `STATUS.md` y `MODO-EN-VIVO-V2.md`.
