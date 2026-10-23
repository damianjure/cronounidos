## Qué cambia y por qué

## Cómo se verificó
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- [ ] E2E que correspondan (`npm run test:e2e`, `npm run test:e2e:auth:local`)
- [ ] Sin claves, `.env*` ni datos reales de personas

## Base de datos y despliegue
- [ ] No hay migraciones, o están en `supabase/migrations/` con prueba RLS
- [ ] Si hay migración: indicar si ya está aplicada al Supabase compartido y cómo se verificó
- [ ] `docs/STATUS.md` actualizado

## Para quien revisa
