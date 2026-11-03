# Cierre de pendientes locales — 29/10/2026

**SHA verificada:** `a60d971` en `codex/audit-hardening`. Exclusivamente local: sin push, PR, deploy, migraciones remotas ni emails.

## Entorno

- Stack Supabase **dedicado y descartable** `crono-final-koly4c`, creado desde una copia de `supabase/` (config, 106 migraciones, seed) con otro `project_id`. Las 106 migraciones quedaron alineadas en el ledger.
- `crono-audit-01a18602` se pausó con autorización del propietario (`supabase stop`, con backup y volúmenes conservados) y después se reactivó.
- La base local del repo (`cronounidos`) **no se usó**: su ledger tiene 4 migraciones de otra rama (`20261028100000`–`20261028120000`) y le faltan 31 de esta. No se reseteó ni se reparó.
- Navegador: Chrome de prueba aislado vía `PLAYWRIGHT_CDP_URL=http://127.0.0.1:9224` para las suites autenticadas. La E2E pública lanzó Chrome nativo sin problemas.
- Node 24.22.1, Supabase CLI 2.121.0.

## Cambios

| Commit | Unidad |
|---|---|
| `f35f912` | Fixture CDP opcional restringido a loopback e imports en todas las suites E2E |
| `3799adc` | Pasos del vivo actualizados («Soltar el control», acordeón móvil) |
| `fd7fe84` | Documentación del cierre de cinco pasos y traspaso |
| `8d34420` | Teardown E2E reconstruido desde el catálogo, con verificación de restos |
| `3ab51e8` | Corrección: el guard de pertenencia leía `'true'` en vez de `'t'` y abortaba siempre (falló cerrado, sin borrar) |
| `a60d971` | `E2E_SUPABASE_WORKDIR` para apuntar el runner a un stack dedicado; guards de puertos sin cambios |

### Teardown (`tests/e2e-auth/cleanup.ts`)

- Descubre en el catálogo todas las tablas `public`/`private` con `org_id` (la lista anterior omitía ~30) y borra los hijos sin `org_id` por reunión, asignación y solicitud de feedback.
- Borra las cuentas descartables `e2e-<tipo>-*` con membresía o perfil en el fixture; conserva `e2e-admin`. Antes de borrar usuarios Auth rechaza si una cascada o `SET NULL` alcanzaría filas de otra organización.
- Storage: borra rutas anidadas bajo la organización mediante la API, **después** del `commit` (un rollback no deja referencias rotas). Si la organización no existe, omite el teardown para no ocultar el fallo del setup.
- `replica` solo durante los borrados de negocio; vuelve a `origin` antes de borrar usuarios Auth (cascadas y FK activas). Antes del `commit` verifica cada FK de `public`/`private` y que no quede fila con el `org_id`; si algo queda, aborta y revierte.

## Resultados

| Verificación | Resultado |
|---|---|
| Ensayo con `ROLLBACK` sobre el stack de auditoría | Org `crono-e2e` vacía, 20 usuarios descartables borrados, otras 5 organizaciones intactas; estado real sin cambios |
| Negativos (borrado omitido a propósito) | Ambos abortaron: FK de Auth y `cleanup left 6 dangling rows in private.feedback_email_outbox` |
| Teardown real dos veces seguidas | `teardown ok` ×2; 0 usuarios descartables, 0 identidades huérfanas, 0 objetos Storage; admin, demo y una organización de control preservados |
| E2E autenticada completa | **65 aprobadas / 1 omitida / 0 fallos**, exit 0 con teardown real. La omisión es un caso solo móvil (`consultation.spec.ts:177`) en desktop |
| Suite `/crono` completa | **8/8** desktop y móvil: navegación, assets, manifest, SW, offline aislado, denegaciones/callbacks, cookies, logout, Storage privado y publicación |
| E2E pública | **94 aprobadas / 18 omitidas / 0 fallos** |
| Vitest + cobertura | **1132/1132**, 141 archivos; sentencias 88,09 %, ramas 82,5 %, funciones 84,43 %, líneas 88,79 % |
| Lint / typecheck / `--noUnusedLocals --noUnusedParameters` | 0 errores |
| Build | Aprobado |
| `npm audit --omit=dev` y `npm audit` | 0 vulnerabilidades |
| `git diff --check d756c11 HEAD` | Sin problemas |

Los logs `[WebServer] ⨯ Error: aborted` corresponden a requests cortadas por navegación durante los tests; no hubo fallos asociados.

## Revisión independiente

Sin bloqueantes. Corregidos: cascadas de borrado de usuarios que podían alcanzar otra organización sin detectarse (guard nuevo, verificado con ensayo `ROLLBACK` positivo y negativo), Storage borrado antes de la transacción, documentación que decía «solo esa organización» para las cuentas, teardown que fallaba si el setup no creó la organización, nombre de la constraint en el error de FK colgante y CDP restringido a `127.0.0.1` (sin `localhost`). Tras las correcciones, la E2E autenticada completa se repitió en `97eb37c` sobre el stack dedicado: **65 aprobadas / 1 omitida / 0 fallos**, teardown real en exit 0, sin cuentas descartables ni objetos Storage remanentes; el stack de auditoría se reactivó con sus 44 usuarios. Documentado como límite: tablas sin `org_id` ni FK no se verifican, y la verificación de FK abarca toda la base.

## CI reproducido localmente (Actions bloqueado por facturación)

GitHub Actions no inició los jobs del PR #31 («recent account payments have failed or your spending limit needs to be increased»); no es un fallo del código. Se reprodujo `ci.yml` en un worktree limpio en `332d47c`:

| Job / paso | Resultado |
|---|---|
| `foundation`: `npm ci`, lint, typecheck, `test:coverage`, `npm audit --omit=dev`, build sin variables Supabase, E2E pública | Todo exit 0; **1134/1134**, cobertura sin cambios, 0 vulnerabilidades, E2E **94/18 omitidas/0 fallos** |
| `authenticated-local`: stack nuevo `--exclude vector`, E2E autenticada y `/crono`, Chrome nativo sin CDP | **65/1 omitida/0 fallos** y **8/8** |

Diferencias con CI: macOS en vez de Ubuntu, y Supabase CLI **2.121.0** en vez de 2.101.0. El binario npm de 2.101.0 tiene firma inválida en este macOS y el sistema lo termina (exit 137); no se re-firmó para no saltear esa verificación. Esto no reemplaza un CI verde real.

## Sigue pendiente

- **CI remoto real del PR #31:** bloqueado por facturación de GitHub Actions; reproducido localmente (ver arriba).
- Todo el plan de Production (gates A–E de [ULTIMO-SPRINT.md](../ULTIMO-SPRINT.md)): respaldo real, reconciliación de migraciones, ventana y despliegue coordinado.
- Base local del repo (`cronounidos`) desalineada: decidir si se recrea; no se tocó.
- Complementarios sin cambios: segunda cuenta física, múltiples dispositivos/Wi-Fi real, iPhone, regresión offline con timestamps distintos y caso `finished` de enlaces.
