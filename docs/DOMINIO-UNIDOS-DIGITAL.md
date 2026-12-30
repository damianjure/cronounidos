# Dominio de Crono US — preparación del 18/10/2026

## Direcciones decididas (30/12/2026)

- **La app queda en `unidos.digital/crono`.** No se muda: los enlaces enviados, la app instalada, los avisos y el ingreso siguen igual.
- **`crono.unidos.digital` es un atajo.** Lleva directo a `unidos.digital/crono/`, sin pasar por la portada. La regla está en `next.config.ts`; en Vercel la dirección está agregada al proyecto y en Cloudflare hay un CNAME `crono`, sin proxy.
- **La portada `unidos.digital` es para Media US** (idea del propietario, sin diseñar ni construir): una página para el equipo de media con el acceso a Crono US, otras aplicaciones, Canva y Notion. Hoy la portada redirige a la app de forma temporal.
- **Falta decidir** antes de construirla: quién la ve (abierta o con ingreso) y si va en un proyecto aparte.

## Destino y alcance

- URL solicitada: **https://unidos.digital/crono**.
- Registrador: GoDaddy. DNS futuro: Cloudflare Free, sin transferencia de dominio.
- Esta entrega prepara la zona, **no cambia los servidores de nombres ni el destino activo**.
- No hay asignación nueva en Vercel, despliegue, cambio de Auth o activación de Production.

## Inventario verificado

Zona Cloudflare: `0d88f661fb87dafd85fc3e07ff9cd6c3`, estado `pending`, plan Free Website.

| Tipo | Nombre | Destino | Estado |
|---|---|---|---|
| A | unidos.digital | 13.248.243.5 | Conservado |
| A | unidos.digital | 76.223.105.230 | Conservado |
| CNAME | www.unidos.digital | unidos.digital | Conservado |
| CNAME | _domainconnect.unidos.digital | _domainconnect.gd.domaincontrol.com | Conservado |
| TXT | _dmarc.unidos.digital | Valor existente, preservado exactamente | Conservado |

Los cinco registros se importaron con TTL 3600 y sin proxy (DNS only). No se sobrescribió el destino web con valores de Vercel.

- Delegación pública actual: `ns29.domaincontrol.com`, `ns30.domaincontrol.com`.
- Nameservers asignados por Cloudflare: `donna.ns.cloudflare.com`, `lee.ns.cloudflare.com`.
- Verificados por API: cinco registros, todos sin proxy; zona pendiente.
- Consultas directas a Cloudflare verificaron A, CNAME www y TXT DMARC contra GoDaddy.
- Consulta pública de DS sin respuesta de registros en esta comprobación; no sustituye revisar DNSSEC en el registrador antes del corte.
- El escaneo no garantiza encontrar subdominios arbitrarios: **falta exportar/revisar la zona completa en GoDaddy**. No se observaron MX en el apex; eso no demuestra ausencia de toda configuración de correo.

## Vercel: comprobación de solo lectura

Proyecto objetivo `crono-unidos` / `prj_htQ8u4QUEnC4C0eAYHvkqA92f574`, equipo `team_YdviRTFk9zBDAdTzCFT2IfJc`.

El MCP devolvió 403 de alcance. El fallback CLI, con el equipo/proyecto explícitos y credenciales propias, consultó correctamente la configuración: servicio externo, nameservers GoDaddy y los dos A actuales; `misconfigured: true` respecto de Vercel, esperable porque no apunta allí. Ese endpoint no informó conflictos. La consulta de dominios asociados devolvió 404: **no se interpreta como prueba de disponibilidad global o propiedad**. Los destinos recomendados por Vercel se deben volver a consultar al efectuar la conexión; no se aplicaron.

## Orden seguro pendiente

1. Adaptación local implementada; falta aceptación en Preview de `/crono`: basePath de Next.js, navegación, assets, formularios, redirects y enlaces de correo. No basta cambiar APP_URL.
2. Manifest/worker/cachés/cookies ajustados localmente; repetir en Preview y dispositivos físicos. El alcance PWA es `/crono/`, sin controlar otras rutas del origen.
3. Desplegar primero Preview con la migración pendiente de canciones aplicada en el Supabase correcto; verificar Auth, consulta pública, editor, vivo y PWA bajo el prefijo.
4. Exportar/revisar **todos** los registros de GoDaddy, comparar e incorporar cualquier faltante sin tocar correo. Revisar DS/DNSSEC antes de delegar.
5. Coordinar explícitamente la asignación del dominio al proyecto Vercel y el comportamiento de `/` y `www`. Volver a consultar los registros requeridos por Vercel y conservar DNS only.
6. Presentar el diff DNS y el plan de corte. Cambiar la delegación en GoDaddy únicamente con la coordinación correspondiente; verificar propagación, SSL y registros preservados.
7. Configurar URLs permitidas de Auth/OAuth y variables del entorno que corresponda; completar los gates de `PRODUCCION-CHECKLIST.md`. No activar Google hasta terminar la custodia del secreto y la prueba aprobada.

## Rollback y límites

No hace falta rollback del tráfico ahora: GoDaddy continúa siendo autoritativo y no se modificó. Guardar su exportación antes del corte futuro. Si una delegación futura falla, restaurar los nameservers anteriores con atención a DS/DNSSEC; la propagación y las cachés no son instantáneas. Si después cambia el destino web, restaurar también los registros y configuración del despliegue previos según el diff guardado, sin borrar registros ajenos.

La preparación inicial de DNS fue verificada por API y DNS autoritativo/público, sin pruebas nuevas de la app. La adaptación local posterior se detalla abajo; no equivale a prueba del dominio público ni de Production.

## Referencias oficiales

- [Cloudflare: preparar y activar una zona completa](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/).
- [Cloudflare: DNSSEC](https://developers.cloudflare.com/dns/dnssec/).
- [Next.js: basePath](https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath).
- [Vercel y Cloudflare: evitar el proxy delante de Vercel](https://vercel.com/kb/guide/cloudflare-with-vercel).

## Adaptación local al prefijo

Se conserva el despliegue raíz por defecto. El prefijo es una opción **de compilación**, no un cambio automático de los entornos existentes:

| Configuración | Preview existente | Despliegue futuro bajo prefijo |
|---|---|---|
| `NEXT_PUBLIC_BASE_PATH` | vacío | `/crono` |
| `APP_URL` | `https://HOST-DEL-ENTORNO` | `https://HOST-DEL-ENTORNO/crono` |
| Manifest start/id/scope | `/` | `/crono/` |
| Worker | `/sw.js` | `/crono/sw.js`, scope `/crono/` |
| Cookie de sesión | path `/` | path `/crono` |

- `appPath` se usa solo para URLs nativas: metadata, formulario GET y anchors de archivos. Next Link/router/redirect de páginas y server actions aplican el prefijo del framework; no se les agrega otra vez.
- Callbacks HTTP de Auth y descarga privada construyen explícitamente el destino con prefijo. Alta, invitación, recuperación, Google desactivado y correo de feedback conservan la URL canónica completa, sin query/fragmento/credenciales.
- `/crono` redirige a `/crono/`, preservando query. Se desactiva la eliminación automática de esa barra en el build prefijado para no expulsar la página de inicio del scope PWA. El matcher de Proxy incluye también el prefijo sin barra y sigue excluyendo assets.
- Solo fallback e iconos públicos se precachean. Cachés versionadas por alcance, lecturas dentro de la caché propia, sin borrar cachés ajenas en activación/logout. No se cachean reuniones ni datos privados.
- Al cambiar host/prefijo puede requerirse reinstalar la PWA. Si se reutiliza un origen que tuvo sesión en raíz, cerrar sesión primero en el build anterior y volver a ingresar en el nuevo; no borrar indiscriminadamente cookies/cachés de otras apps.
- El prefijo no configura qué servirá el dominio en `/` ni `www`; coordinar ese comportamiento al asignar el dominio. DNS no distingue rutas.

### Configuración remota antes de reemplazar una Preview

No cambiar la Preview operativa sin coordinar estos puntos. Preferir una URL Preview aislada para el primer ensayo:

1. Aplicar la migración de canciones pendiente al Supabase exclusivo antes de desplegar las nuevas consultas.
2. Compilar con `NEXT_PUBLIC_BASE_PATH=/crono` y configurar `APP_URL` con el host estable **de ese entorno** + `/crono`; verificar Ready/versiones, SSL y autenticación antes de apuntar tráfico.
3. Actualizar Site URL/allowlist de Supabase y comprobar que las plantillas Auth usan el redirect configurado con `/crono/auth/confirm`. Añadir `/crono/auth/callback` cuando se complete Google; el callback Google→Supabase sigue siendo `/auth/v1/callback` del proyecto Supabase, no se le agrega `/crono`.
4. Coordinar Vault `crono_unidos_feedback_worker_url` con `/crono/api/internal/feedback-email` y el bypass del despliegue correspondiente, sin rotar ni mezclar los secretos independientes. No habilitar envíos duplicados para probar el prefijo.
5. El campo técnico `origin` del outbox incluye la base canónica completa. Los reintentos congelados del origen anterior permanecen bloqueados como `configuration_changed`, nunca se reescriben/reenvían automáticamente al cambiar de entorno o prefijo.
6. Repetir QA remota de Auth/Storage/en vivo y aceptación física PWA; los gates restantes no desaparecen por pasar pruebas locales.

Esta adaptación no requiere migración SQL propia ni modifica RLS. No se cambiaron variables remotas, plantillas, Vault, OAuth, DNS, asignaciones de Vercel ni Production durante su implementación local.

### Evidencia de verificación local — 18/10/2026

- `npm run check`: lint, tipos, **307 tests / 29 suites** y build raíz verdes.
- `npm run test:coverage`: **98,47% líneas / 94,68% ramas** en el alcance configurado, ahora incluye helpers de prefijo y Google. No es cobertura del 98% de toda la UI.
- Chrome raíz: **48 E2E base aprobadas / 10 no aplicables** y **27 autenticadas aprobadas / 1 no aplicable**, sobre Supabase local.
- `npm run test:e2e:subpath:local`: build con prefijo y **8 E2E aprobadas**, cuatro recorridos × desktop/mobile emulado: PWA/assets/offline, denegaciones/callbacks, login/búsqueda/logout/cookies, Storage/alta/edición/publicación. La agenda pública muestra actividades pero no notas privadas.
- Total: **83 E2E Chrome aprobadas**. No prueba Safari/iPhone o Android físicos, Google real, SMTP real o el dominio público.
- `npm audit --omit=dev`: 0 vulnerabilidades; sin actualización de dependencias ni cierre de la deuda dev histórica.
- Revisión manual de código/permisos y `git diff --check`; no hubo review independiente.

Durante el armado se corrigió la combinación de configuración Playwright que intentaba iniciar también el servidor raíz. Primera suite completa: 4 fallos, debidos a canonicalización del inicio y selectores desktop/mobile del test. Después aparecieron dos aserciones incorrectas que esperaban el título de la reunión en el DTO público mínimo; se corrigieron los tests, **sin ampliar datos públicos**. Repetición final completa: 8/8 verdes. Logs locales: `/tmp/crono-prefix-check-final.log`, `/tmp/crono-prefix-coverage-final.log`, `/tmp/crono-prefix-root-final.log`, `/tmp/crono-prefix-auth-final.log` y `/tmp/crono-prefix-subpath-final.log`.
