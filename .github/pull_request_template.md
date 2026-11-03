## Qué cambia y por qué

## Cómo se verificó
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`
- [ ] E2E que correspondan (`npm run test:e2e`, `npm run test:e2e:auth:local`)
- [ ] Resultado de la verificación local pegado acá (GitHub Actions está apagado: no hay CI que lo haga)
- [ ] Sin claves, `.env*` ni datos reales de personas

## Base de datos y despliegue
- [ ] No hay migraciones, o están en `supabase/migrations/` con prueba RLS
- [ ] Si hay migración: indicar si ya está aplicada al Supabase compartido y cómo se verificó
- [ ] Si cambia un contrato que usa Production (parámetro obligatorio, función renombrada): la migración se aplica junto con el release, no antes
- [ ] `docs/STATUS.md` y, si hubo decisión, `docs/DECISIONS.md` actualizados

## Para quien revisa
