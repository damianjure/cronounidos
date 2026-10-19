# Dominio de Crono US — preparación del 18/10/2026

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

1. Adaptar y probar la app en `/crono`: basePath de Next.js, navegación, assets, fetch/formularios, redirects y enlaces de correo. No basta cambiar APP_URL.
2. Ajustar manifest, instalación y service worker al alcance `/crono/`, evitando interferir con futuras apps del mismo origen; revisar cachés y logout.
3. Desplegar primero Preview con la migración pendiente de canciones aplicada en el Supabase correcto; verificar Auth, consulta pública, editor, vivo y PWA bajo el prefijo.
4. Exportar/revisar **todos** los registros de GoDaddy, comparar e incorporar cualquier faltante sin tocar correo. Revisar DS/DNSSEC antes de delegar.
5. Coordinar explícitamente la asignación del dominio al proyecto Vercel y el comportamiento de `/` y `www`. Volver a consultar los registros requeridos por Vercel y conservar DNS only.
6. Presentar el diff DNS y el plan de corte. Cambiar la delegación en GoDaddy únicamente con la coordinación correspondiente; verificar propagación, SSL y registros preservados.
7. Configurar URLs permitidas de Auth/OAuth y variables del entorno que corresponda; completar los gates de `PRODUCCION-CHECKLIST.md`. No activar Google hasta terminar la custodia del secreto y la prueba aprobada.

## Rollback y límites

No hace falta rollback del tráfico ahora: GoDaddy continúa siendo autoritativo y no se modificó. Guardar su exportación antes del corte futuro. Si una delegación futura falla, restaurar los nameservers anteriores con atención a DS/DNSSEC; la propagación y las cachés no son instantáneas. Si después cambia el destino web, restaurar también los registros y configuración del despliegue previos según el diff guardado, sin borrar registros ajenos.

Verificación de esta entrega: API y DNS autoritativo/público; cambios locales solo documentales. No se ejecutaron de nuevo las suites de la app ni se declara probado el prefijo `/crono`.

## Referencias oficiales

- [Cloudflare: preparar y activar una zona completa](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/).
- [Cloudflare: DNSSEC](https://developers.cloudflare.com/dns/dnssec/).
- [Next.js: basePath](https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath).
- [Vercel y Cloudflare: evitar el proxy delante de Vercel](https://vercel.com/kb/guide/cloudflare-with-vercel).
