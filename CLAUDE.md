# CLAUDE.md — cronounidos

Las reglas obligatorias están en [AGENTS.md](AGENTS.md); leelo primero. El estado vigente está en [docs/STATUS.md](docs/STATUS.md) (actualizalo con cada cambio de estado), el alcance en [docs/PRD.md](docs/PRD.md) y las decisiones en [docs/DECISIONS.md](docs/DECISIONS.md). Lo que falta construir o terminar, en orden, está en [docs/PENDIENTES.md](docs/PENDIENTES.md): agregá ahí todo pendiente nuevo con su origen y tachá lo que se termine.

## Comandos
- `npm run check` — lint + typecheck + format:check + tests + build.
- `npm run verify` — verificación local completa, una vez por tanda, antes de subir y fusionar (no hay CI; GitHub Actions está apagado).
- `npm test` / `npm run test:rls` / `npm run test:e2e`.
- `node scripts/auditar-diseno.mjs [--abrir-pliegues] <estado.json> <ancho> <ruta…>` — chequeo automático de las reglas medibles de DESIGN.md (JSON por ruta con `fallas[]` y `dudas[]`; `THEME=dark` para oscuro).
- El hook `.githooks/pre-push` no corre los tests: exige que `npm run verify` (o `npm run verify:push`) haya pasado en ese commit y en ese worktree. Solo para cambios Markdown corre el chequeo de formato.

## Reglas rápidas
- **Evidencia, no solo tests** (AGENTS.md, regla 10): cada cambio se entrega mostrando que funciona en la app corriendo —recorrido por rol, medición antes/después, consulta antes/después, test que falla si se rompe lo que cuida— y diciendo qué no se pudo comprobar. Sin evidencia no está terminado.
- El nombre se escribe **Crono US** (decisión del 21/12/2026), nunca «Crono Unidos»; lo vigila `tests/brand.test.ts`.
- Colores solo en `src/app/tokens.css` (lo vigila `tests/design-tokens.test.ts`).
- Migraciones aditivas en `supabase/migrations/`: nunca editar una ya versionada (lo bloquea `.claude/hooks/protect-files.mjs`). Crear con `npm run migracion:nueva -- nombre` (versión posterior a todas; lo vigila `tests/migration-order.test.ts`).
- No tocar los Supabase de caja-chica ni docu-media-us; datos de semilla ficticios.
- Para cambios de RLS o acceso a datos usá el agente `rls-reviewer`.
- Todo cambio de UI/UX aprobado por el propietario que afecte a la app se registra en el mismo cambio: una regla para toda la app en `DESIGN.md`, una decisión sobre una pantalla en `docs/DESIGN-PANTALLAS.md` (tokens en `src/app/tokens.css`); sin aprobación, no se documenta como vigente.
- Next.js: el aviso «SecurityFatalError» / vulnerabilidad de Next 16.4.3 en el build **ya está resuelto** (versión nueva commiteada en `main`). No investigarlo ni correr `next upgrade`; si una rama vieja lo muestra, traer `main`.
- Antes de rediseñar o simplificar una pantalla, hacé la `DESIGN.md › Revisión de flujo` (entradas, repetidos acá y en otras pantallas, permisos) y mostrá hallazgos antes de cambiar código.
- Al tocar una pantalla, primero leé `DESIGN.md › Estándar de pantalla` y aplicá sus números (texto, aire compacto: 12 de cabecera, 8 entre tarjetas, 20 entre grupos; estructura, acento); después **medí**, no mires a ojo: `node scripts/medir-aire.mjs <estado.json> <ruta…>` a 360 px, claro y oscuro, y mostrá la tabla de huecos. Una pantalla con un hueco fuera de regla no está terminada. Si una regla del documento choca con lo que hace falta, se dice y se cambia el documento; no se la salta.
