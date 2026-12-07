# T5b · Recursos › Canciones (06/12/2026)

- Migración local `20261230100000_library_search_filters.sql`; rls-reviewer sin hallazgos bloqueantes.
- 12 roles, 6 URLs cada uno (sin filtro, música, coro, sin letra, con letra, música+sin letra): 200, sin desborde; Pastor ve el aviso de acceso como antes; el resto 50/50/0/35/25/35 filas (con 2 canciones de prueba coro/ambas: 2 en Coro, 36 sin letra), coincide con SQL.
- Filtro por intérprete sin acentos: «Coro Nandu» encuentra «Coro Ñandú».
- Huecos medidos con `medir-aire` en claro y oscuro: 16/8 en todos.
- Capturas: `t5c-canciones-*.png`, `t5c-filtrado-*.png`. Lint 0 errores, typecheck OK, build OK, 5609 tests.
- Pendiente: aplicar la migración al Supabase real (requiere OK del propietario).
