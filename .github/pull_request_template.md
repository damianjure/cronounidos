## Qué cambia y por qué

## Cómo se verificó
GitHub Actions corre la verificación en cada PR (ver CONTRIBUTING.md); acá se anota además lo que se probó en local.
- [ ] Pegué acá el bloque de `npm run verify` **del último commit de este PR** (si cambié algo después, lo corrí de nuevo)
- [ ] E2E que correspondan (`npm run verify -- --e2e` o `-- --e2e-auth`); si no los corrí, lo digo acá
- [ ] Sin claves, `.env*` ni datos reales de personas

## Base de datos y despliegue
- [ ] No hay migraciones, o están en `supabase/migrations/` con prueba RLS
- [ ] Si hay migración: indicar si ya está aplicada al Supabase compartido y cómo se verificó
- [ ] Si cambia un contrato que usa Production (parámetro obligatorio, función renombrada): la migración se aplica junto con el release, no antes
- [ ] `docs/STATUS.md` y, si hubo decisión, `docs/DECISIONS.md` actualizados

## Para quien revisa
