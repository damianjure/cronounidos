# CLAUDE.md — cronounidos

Las reglas obligatorias están en [AGENTS.md](AGENTS.md); leelo primero. El estado vigente está en [docs/STATUS.md](docs/STATUS.md) (actualizalo con cada cambio de estado), el alcance en [docs/PRD.md](docs/PRD.md) y las decisiones en [docs/DECISIONS.md](docs/DECISIONS.md). Lo que falta construir o terminar, en orden, está en [docs/PENDIENTES.md](docs/PENDIENTES.md): agregá ahí todo pendiente nuevo con su origen y tachá lo que se termine.

## Comandos
- `npm run check` — lint + typecheck + format:check + tests + build.
- `npm run verify` — verificación local previa a fusionar (no hay CI; GitHub Actions está apagado).
- `npm test` / `npm run test:rls` / `npm run test:e2e`.
- El hook `.githooks/pre-push` corre lint, typecheck, format y tests.

## Reglas rápidas
- Colores solo en `src/app/tokens.css` (lo vigila `tests/design-tokens.test.ts`).
- Migraciones aditivas en `supabase/migrations/`: nunca editar una ya versionada (lo bloquea `.claude/hooks/protect-files.mjs`).
- No tocar los Supabase de caja-chica ni docu-media-us; datos de semilla ficticios.
- Para cambios de RLS o acceso a datos usá el agente `rls-reviewer`.
- Todo cambio de UI/UX aprobado por el propietario que afecte a la app se registra en `DESIGN.md` (tokens en `src/app/tokens.css`) en el mismo cambio; sin aprobación, no se documenta como vigente.
- Next.js: el aviso «SecurityFatalError» / vulnerabilidad de Next 16.4.3 en el build **ya está resuelto** (versión nueva commiteada en `main`). No investigarlo ni correr `next upgrade`; si una rama vieja lo muestra, traer `main`.
