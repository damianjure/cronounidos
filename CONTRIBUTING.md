# Cómo trabajar en Crono US

Repositorio privado. Antes de empezar leé [AGENTS.md](AGENTS.md) y [docs/STATUS.md](docs/STATUS.md).

## Flujo
1. Rama propia desde `main` (`feat/…`, `fix/…`, `docs/…`, `chore/…`). Nunca se trabaja directo en `main`.
2. Commits pequeños con [Conventional Commits](https://www.conventionalcommits.org/) (`feat(live): …`). Cada commit lleva sus tests y su documentación.
3. TDD: primero el test en rojo, después el arreglo.
4. PR en borrador hasta que `npm run verify` pase en local; pegar su bloque en el PR y usar la plantilla.
5. Actualizar [docs/STATUS.md](docs/STATUS.md) con cada cambio de estado y [docs/DECISIONS.md](docs/DECISIONS.md) con cada decisión.

## Verificación
GitHub Actions se reactivó el 07/11/2026 ([DECISIONS](docs/DECISIONS.md#github-actions-reactivado--07112026)) y corre `.github/workflows/ci.yml` en cada PR y en `main`: es la verificación de referencia y tiene que estar en verde para fusionar. La verificación local sigue siendo la forma rápida de llegar al PR sin sorpresas. Hay dos barreras locales:

1. **Al subir (`pre-push`, automática).** Corre lint, tipos, formato y tests. Se activa sola con `npm install` (`prepare`) o a mano: `git config core.hooksPath .githooks`. Se puede saltear con `--no-verify`, así que no es una garantía.
2. **Antes de abrir el PR (manual).** `npm run verify` corre lint, tipos, formato, tests con cobertura, build y auditoría de dependencias, y al final imprime un bloque en Markdown con el commit y el resultado de cada paso. **Ese bloque se pega en el PR y tiene que ser del último commit**: si se cambió algo después, se vuelve a correr. Quien fusiona comprueba que el SHA coincide con la cabeza del PR y que ningún paso falló.

```sh
npm run verify                   # lo obligatorio
npm run verify -- --e2e          # suma los E2E sin sesión (requiere Chromium)
npm run verify -- --e2e-auth     # suma los E2E autenticados (requiere Docker y Supabase local)
npm run check                    # versión corta: lint + tipos + formato + tests + build
```

Si el cambio toca permisos, RLS, sesión o el modo en vivo, correr los E2E autenticados o dejar escrito en el PR que no se corrieron. Si `verify` falla, no se fusiona.

Si Playwright dice que no encuentra el navegador (hay otra versión instalada), instalar el que pide con `npx playwright install chromium` o apuntar a uno ya instalado con `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/ruta/al/chrome`.

### Formato
Prettier es obligatorio para `src/`, `tests/`, `scripts/` y los `.ts`/`.mjs` de la raíz: `npm run format` lo aplica y `npm run format:check` lo comprueba (también lo corren el hook y `verify`). El reformateo masivo del 03/11/2026 está en `.git-blame-ignore-revs`; `npm install` configura `git blame` para ignorarlo (a mano: `git config blame.ignoreRevsFile .git-blame-ignore-revs`).

## Base de datos
- Migraciones nuevas en `supabase/migrations/`, con prueba RLS/SQL. **Nunca se editan migraciones ya aplicadas.**
- **El Supabase compartido también lo usa Production.** Una migración que cambia un contrato (por ejemplo un parámetro obligatorio) rompe la versión desplegada hasta que se publique la interfaz nueva: aplicarla junto con el release, no antes.
- Nada se aplica a Supabase remoto ni a Vercel sin autorización explícita del propietario. Registrar en STATUS qué se aplicó y cómo se verificó.

## Seguridad
- Sin claves, `.env*`, `service_role` ni datos reales de personas, teléfonos, notas o feedback. Las semillas y pruebas usan datos ficticios.
- Los cambios de permisos, RLS, sesión o datos guardados en el dispositivo piden verificación independiente.

## Ruido conocido
`next dev` ya no reescribe `AGENTS.md` (`agentRules: false` en `next.config.ts`). Si aparece modificado, no se commitea: `git checkout -- AGENTS.md`.
