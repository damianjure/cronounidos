# Lanzamiento de Crono US — 19/10/2026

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

1. Guardar commit de release, CI y desplegar Production staged sin asignar dominios.
2. QA remota con cuentas ficticias aisladas por rol: auth, RLS, consulta/publicación, Storage bajo CSP y modo vivo.
3. Asignar dominio, promover artefacto validado, actualizar Auth allowlist/Site URL, cambiar DNS y verificar HTTPS final.
4. Cambiar Vault al worker Production con el secreto exclusivo; habilitar email tras verificar configuración y ejecutar una prueba controlada +10 min real, sin reenvíos duplicados.
5. Terminar Google solo si puede completarse la custodia existente y prueba real; no simularlo ni habilitar un proveedor incompleto.
6. Documentar versión final, recuperación, estado de todos los gates y cualquier limitación restante. Todavía no se declara lanzamiento completado.

## Ajuste del empaquetado

El primer intento CLI de Production staged falló antes de crear una versión utilizable: límite de archivo de 100 MB al incluir builds locales. Se corrigió `.vercelignore` para conservar todos los ignores de Git (su presencia reemplaza, no amplía, `.gitignore` en Vercel), además de excluir `.clauderules` y skills locales. No se considera ese intento un despliegue y no se cambiaron aliases/DNS. No se inspeccionó ni incluyó deliberadamente el archivo de instrucciones externo no rastreado.
