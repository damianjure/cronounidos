# Prueba de carga y concurrencia (stack local)

Mide la app completa: `next start` + Supabase local (Kong, PostgREST, GoTrue, Realtime, Postgres) con RLS. Complementa `scripts/stress/`, que mide solo SQL. Resultados y lectura: [`docs/archivo/CARGA-Y-CONCURRENCIA-2026-10-26.md`](../../docs/archivo/CARGA-Y-CONCURRENCIA-2026-10-26.md).

**Solo local.** `lib.mjs` lee `supabase status` y rechaza cualquier cosa que no sea `127.0.0.1:54321/54322`; la app debe ser `http://127.0.0.1:<puerto>`. Nunca apuntar a Preview, Production ni al proyecto compartido.

## Datos

Organización ficticia `crono-load` con usuarios `load-NNN@cronounidos.invalid`: 0 administra, 1–2 operan en vivo, 3–5 planifican y 6+ son integrantes. El fixture es idempotente: crea lo que falta y reutiliza el resto. Cada corrida agrega reuniones nuevas en esa organización. Para borrar todo, `supabase db reset --local` (borra **toda** la base local).

Las sesiones se emiten con el `JWT_SECRET` del stack local, para que la escalera mida la navegación y no el login: 100 ingresos simultáneos agotan las conexiones de la Postgres local. Cada pedido posterior pasa igual por Kong, GoTrue (`getUser`), PostgREST y RLS. El límite de ingresos se mide aparte con `login-burst.mjs`.

## Cómo correrla

```sh
supabase start
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY de supabase status> \
NEXT_BUILD_DIR=.next-load npm run build
# misma configuración + APP_URL=http://127.0.0.1:3103
NEXT_BUILD_DIR=.next-load npx next start --hostname 127.0.0.1 --port 3103 &

node scripts/load/ladder.mjs > /tmp/ladder.json        # 10,20,30,50,100 usuarios, 45 s c/u
node scripts/load/concurrency.mjs > /tmp/concurrency.json
LOAD_UI_OUT=/tmp/conflict-ui.json npx playwright test --config playwright.load.config.ts
USERS=100 node scripts/load/login-burst.mjs             # al final: satura las conexiones locales
```

Variables de `ladder.mjs`: `STEPS` (usuarios por escalón), `DURATION_S`, `THINK_MS` (pausa entre acciones, `1000-3000`), `ADVANCE_MS` (cada cuánto avanza el operador). `concurrency.mjs` acepta `ROUNDS`.

## Qué hace cada script

- `ladder.mjs`: por escalón crea una reunión publicada de 40 actividades con un puesto por integrante y la inicia en vivo. Cada usuario abre el canal Realtime de `meeting_live_state` y repite acciones al azar: páginas `/inicio`, `/en-vivo/[id]`, `/confirmaciones`, `/calendario`, la agenda pública anónima, `get_live_snapshot` y confirmar su puesto. El operador avanza cada 5 s. Reporta mediana/p95/máximo, errores, entrega de eventos Realtime y CPU/memoria de contenedores y de Next.
- `concurrency.mjs`: escrituras simultáneas sobre una misma reunión (C1–C7) y el contador `deadlocks` de Postgres.
- `tests/load/conflict-ui.spec.ts`: dos navegadores reales; registra el mensaje que ve quien pierde.
- `login-burst.mjs`: N ingresos con contraseña a la vez desde una IP.
