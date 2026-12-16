# Traspaso: códigos de error estables (para seguir en local)

Registro de una pasada del 16/12/2026, no estado vigente. Leé primero `AGENTS.md` y `CLAUDE.md` (regla 10: evidencia, no solo tests).

## Prompt para pegar en la sesión local

> Repo cronounidos, en local con Docker y el CLI de Supabase. Leé `AGENTS.md`, `CLAUDE.md` y `docs/handoff-codigos-error.md`. Continuá el trabajo de códigos de error estables: la Etapa 1 está en el PR #499 (rama `fix/codigos-error-person-unavailable`, ya verificada). Hacé el PR B (una sola migración generada para todos los códigos restantes + tests de contrato) y después el PR C (cliente). Probá todo contra el Supabase local real (no solo PGlite). NO apliques nada al Supabase de producción (Crono Unidos, `ivmhgizuofxdvvvzdxnl`) sin mi OK explícito. No toques archivos compartidos (`globals.css`, `PENDIENTES.md`, `DESIGN.md`, `nav.ts`): anotá en el PR qué habría que agregar. Tareas pesadas de a una.

## Objetivo
Reemplazar los ~145 `message.includes("...")` que deciden según el texto de un error de la base por `error.code`. Estado: ver PR #499.

## Estado
- **PR #499** (abierto, sin mergear): `Person unavailable` → SQLSTATE `CU101`. Migración `20270218120200_codigo_error_persona_no_disponible.sql`, registro `src/lib/db-errors.ts` (`DB_ERRORS` + `isDbError`), tests `tests/db-errors.test.ts` y `tests/integration/codigo-error-persona-no-disponible.test.ts`. `npm run verify:push` en verde sobre ese commit. **No aplicada en producción.**
- Decisiones del propietario: una **migración única** para todo lo que resta; PRs: #499, B (migración + contrato), C (cliente).

## Convención de códigos
- Sin permiso (`Forbidden`, `Forbidden contacts/access/private data`, `Not allowed`) → `42501` (estándar; el `permission denied` nativo ya lo trae).
- Resto: SQLSTATE propio de clase `CU` + 3 dígitos (0xx transversales, 1xx disponibilidad y dotación, 2xx en vivo, 3xx editor y revisión, 4xx música, 5xx personas y equipos). La tabla es `DB_ERRORS`.
- La base **conserva el texto** y agrega `using errcode`. El cliente acepta código **o** texto viejo hasta que la migración esté aplicada en todos los entornos.
- Un errcode propio deja de ser `raise_exception` (P0001): todo `exception when raise_exception` que dependa de ese error debe pasarse a `when sqlstate '<código>'` en la misma migración. Los `P0900` (`auto-assign conflict`) no se tocan.

## Hallazgos medidos (esquema final, 433 migraciones aplicadas en PGlite)
- 727 funciones en `public`/`private`; **1068 `raise exception` con texto literal**, 316 mensajes distintos; la app solo reconoce **104**.
- Un solo `raise ... using message` (no literal). Ninguno con `format()`.
- `Forbidden`: 317 funciones (4 ya con `42501`). Variantes: `Forbidden contacts`, `Forbidden access`, `Forbidden private data`.
- Solapes de texto sin cambio de significado: `Meeting closed`/`closed`, `Version conflict`/`conflict`, `Publish permission required`/`Publish permission`, `No pending review`/`No pending`, `*version conflict`.
- Mensajes con errcode ya puesto que el cliente lee por texto: `Participant/Material/Repertoire version conflict` (40001) y `Lyrics/Repertoire/Chords changed since` (40001). El cliente los distingue por texto (`conflicto` frente a `cambio-posterior`), así que hay que **recodificarlos a códigos `CU` distintos** en la migración.
- `duplicate key` (nativo, 23505) lo usan `mi-area/actions.ts:438` y `participant-actions.ts:51`: no es un `raise` nuestro; leer `error.code === "23505"`.
- Handlers SQL vigentes que atrapan `raise_exception` (revisar uno por uno; `load_position` y `copy_meeting_staffing` ya están en #499):
  - `public.repertoire_song_counts`: atrapa `raise_exception` y filtra `message_text <> 'Forbidden'`. Con `42501` deja de atrapar → **hay que parchearlo**.
  - `public.save_usual_meeting`: atrapa `raise_exception` de `private.active_teams`. Verificar qué lanza `active_teams` (si lanza `Forbidden`, se rompe).
- Textos que la app busca y NO salen de un `raise` literal simple: `Base team is locked` (`personas/actions.ts:24`, junto con `42501`), `Live revision frozen`. Verificá de dónde salen.
- Sitios de cliente que reciben **solo el string** del mensaje (hay que pasarles el error entero): `staffing-actions.ts` (hecho en #499), `lib/music/errors.ts:rpcErrorCode(message)`, `lib/team-notes.ts`, `lib/availability/dates.ts`, `lib/live-actions.ts` (`m`), `live/errors.ts:liveReadFailure(errorMessage)`.
- Tres `/conflict/i.test` y un `.toLowerCase().includes("conflict")` (catálogos, equipos, confirmaciones, staffing).

## Diseño de la migración única (PR B)
1. Fuente de verdad: `DB_ERRORS` en `src/lib/db-errors.ts` con `{ code, messages: string[] (exactos), legacyText }` por clave.
2. Un script `scripts/generar-migracion-codigos.mjs` que lee `DB_ERRORS` y emite un `DO $$` con una lista `VALUES (mensaje, código)`. Dentro: por cada función de `public`/`private` (`pg_proc`, `prokind='f'`), tomar `pg_get_functiondef`, aplicar `regexp_replace` para: (a) `raise exception 'MSG';` → `... using errcode = 'C';`, (b) `raise exception 'MSG' using <resto sin errcode>` → `using errcode = 'C', <resto>` (usar lookahead negativo), (c) `errcode = '40001'` en esos mensajes → el `CU` nuevo; y `execute` si cambió. Escapar metacaracteres regex del mensaje. Verificar que no queda ningún `raise` registrado sin código.
3. Parches de handlers (ver arriba) en el mismo `DO`, con aserción de que se aplicaron.
4. Creala con `npm run migracion:nueva -- nombre`; nunca edites una migración versionada. El generador debe poder repetirse sin duplicar `using errcode` (idempotente).
5. Precedente en el repo de parchear con `pg_get_functiondef`: `20261117110000`, `20270123100000`, y la del #499.

## Pruebas reales
1. **Contrato sobre el esquema final** (PGlite, todas las migraciones): ninguna función vigente emite un mensaje de `DB_ERRORS` sin su código. Falla si una migración futura copia un cuerpo viejo.
2. **Comportamiento real por RPC**, mínimo: `Forbidden` con usuario sin permiso → `42501`; versión vieja → código de conflicto; `Meeting closed`; toma de control en vivo; carga/copia con persona ausente (ya en #499).
3. **Lista cerrada de handlers** `when raise_exception` del esquema final, cada uno con su caso (`repertoire_song_counts` con un usuario sin permiso devuelve lo mismo que antes).
4. **Cliente:** cada clave se reconoce por código y por texto viejo; un código no se confunde con otra clave.
5. **Negativos mostrados** (el test falla si se rompe lo que cuida): sin la migración; migración a medias (sin parchear handlers); cliente viejo con tests nuevos.
6. **Antes/después**: tabla de funciones por código desde `pg_proc`.
7. **Solo en local (lo que no pude probar en la sesión en la nube):** con `supabase start`, llamar los RPC por PostgREST y mostrar `code`, `message`, `hint` y el **estado HTTP**. Recuerdo (confirmar) que `42501` responde 403, `40001` y la clase `P0` responden 500, y un `CU…` responde 400; si es así, los conflictos de versión deben quedar en `CU…` y no en `40001`. Después `npm run test:e2e:auth:local -- <specs>` con cada rol afectado.

## Cliente (PR C)
Sustitución mecánica por `isDbError(error, "clave")` en los ~145 sitios; ampliar los tipos para que lleven `code`. Reemplazar el rol de `tests/rpc-error-messages.test.ts` para los textos migrados: un test que prohíba `.includes("<texto registrado>")` en `src/` fuera de `db-errors.ts`. Retirar `legacyText` solo cuando la migración esté aplicada en todos los entornos.

## Reglas duras
- No aplicar migraciones al Supabase real sin OK del propietario; después del apply, cambiar la versión en `supabase_migrations.schema_migrations` por la del nombre del archivo. No tocar caja-chica ni docu-media-us.
- Datos de semilla ficticios; sin `service_role` ni tokens.
- Formatear solo los `.ts/.tsx` tocados; nunca `prettier --write` sobre CSS.
- Verificar con `npm run verify:push` (con árbol limpio); push con `git -c push.negotiate=true -c core.hooksPath="$PWD/.githooks" push -u origin RAMA`. No mergear; abrir PR y avisar.
- Commits sin atribución de IA ni nombre de modelo (AGENTS.md, regla 7).

## Scripts de apoyo (para regenerar el inventario)
Volcado de las funciones vigentes en PGlite:
```js
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const db = new PGlite();
await db.exec(`create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}',banned_until timestamptz);create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,provider text not null);create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
const r = await db.query(`select n.nspname||'.'||p.proname as name, pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind='f'`);
writeFileSync("defs.json", JSON.stringify(r.rows));
```
Con `defs.json`, `matchAll(/raise\s+exception\s+'((?:[^']|'')*)'([^;]*);/gi)` da mensaje + resto (para el `errcode`).
