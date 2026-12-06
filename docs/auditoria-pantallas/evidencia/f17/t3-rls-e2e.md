# RLS y e2e tras T1 y T2 (06/12/2026, commit 83c27b2)

## `npm run test:rls`
182 archivos, 1990 tests pasan, código de salida 0, 353 s (base en memoria PGlite; no toca la base local). Salida: `t3-rls.txt`.

## `npm run test:e2e`
22 tests en 3 archivos: **16 pasan, 6 fallan** (`t3-e2e.txt`).
Los 6 fallos son los de `foundation.spec.ts` (3 tests × escritorio y móvil): «agenda pública y navegación sin desbordes», «login/registro con etiquetas y aviso sin backend» y «rutas protegidas no presentan un demo como datos reales».
Causa: esos tests esperan la app sin backend («El servicio no está disponible por ahora. Avisá a Admin.») y este equipo tiene `NEXT_PUBLIC_SUPABASE_URL` configurado en `.env.local`, así que la app responde «No pudimos ingresar…». Es un fallo de entorno ya conocido, no del cambio. No hay ningún fallo fuera de `foundation.spec.ts`.
No se corrió el e2e contra el código base para compararlo: la causa se identifica por el mensaje y por la configuración.
