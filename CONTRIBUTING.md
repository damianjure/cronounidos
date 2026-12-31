# Cómo trabajar en Crono US

El repositorio es público: nada de claves ni datos reales. Antes de empezar leé [AGENTS.md](AGENTS.md) y [docs/STATUS.md](docs/STATUS.md).

## Flujo
1. Rama propia desde `main` (`feat/…`, `fix/…`, `docs/…`, `chore/…`). Nunca se trabaja directo en `main`.
2. Commits pequeños con [Conventional Commits](https://www.conventionalcommits.org/) (`feat(live): …`). Cada commit lleva sus tests y su documentación.
3. TDD: primero el test en rojo, después el arreglo.
4. PR en borrador hasta que `npm run verify` pase en local; pegar su bloque en el PR y usar la plantilla.
5. Actualizar [docs/STATUS.md](docs/STATUS.md) con cada cambio de estado y [docs/DECISIONS.md](docs/DECISIONS.md) con cada decisión.

## Verificación local (obligatoria: no hay CI)
GitHub Actions está apagado desde el 03/11/2026 ([DECISIONS](docs/DECISIONS.md#github-actions-apagado--03112026)). Un PR en rojo o en verde en GitHub no dice nada de su código: la verificación depende de quien contribuye. Hay dos barreras.

1. **Antes de subir algo que todavía no se va a fusionar.** Con el commit listo y el árbol limpio, corré `npm run verify:push`: ejecuta lint, tipos, formato y tests antes de conectar con GitHub. Después hacé `git push` normal. El hook comprueba el commit exacto en el mismo worktree; si la conexión se corta, reintentá solo el push. Cuando cambia el commit, corré `verify:push` de nuevo. Para cambios solo Markdown sobre un destino conocido o una rama nueva desde `origin/main`, el hook conserva el chequeo rápido de formato. Se instala con `npm install` (`prepare`) o `git config core.hooksPath .githooks`; no lo saltees.
2. **Antes de fusionar (obligatoria).** `npm run verify` corre lint, tipos, formato, código sin uso (`knip`), tests con cobertura, build y auditoría de dependencias, y al final imprime un bloque en Markdown con el commit y el resultado de cada paso. Si pasa con el árbol limpio, deja también la marca de `verify:push` para ese commit: no hace falta correr `verify:push` antes de subirlo. También deja una marca para fusionar, visible desde todos los worktrees: en la máquina del propietario, un hook de Claude Code frena `gh pr merge` si el último commit del PR no la tiene (salvo que desde el último commit verificado solo haya cambios Markdown). El hook no cubre el botón de GitHub. **Ese bloque se pega en el PR y tiene que ser del último commit**: si se cambió algo después, se vuelve a correr. Quien fusiona comprueba que el SHA coincide con la cabeza del PR y que ningún paso falló.

```sh
npm run verify && git push        # lo normal: una verificación completa y subir; ante corte, repetir solo git push
npm run verify:push && git push   # solo para subir algo que todavía no se va a fusionar
npm run verify -- --e2e          # suma los E2E sin sesión (requiere Chromium)
npm run verify -- --e2e-auth     # suma los E2E autenticados (requiere Docker y Supabase local)
npm run check                    # versión corta: lint + tipos + formato + tests + build
```

Si el cambio toca permisos, RLS, sesión o el modo en vivo, correr los E2E autenticados o dejar escrito en el PR que no se corrieron. Si `verify` falla, no se fusiona.

Si Playwright dice que no encuentra el navegador (hay otra versión instalada), instalar el que pide con `npx playwright install chromium` o apuntar a uno ya instalado con `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/ruta/al/chrome`.

### Varias ramas a la vez: una verificación por tanda
1. Cada rama corre lint, tipos y los tests de lo que tocó, y deja su commit. No corre la suite completa, no sube y no abre PR. Informa qué comprobó, qué no, sus migraciones y los archivos compartidos que pueden chocar.
2. Quien integra crea una rama desde `origin/main` en un worktree limpio con `npm ci`, y junta hasta 4 ramas terminadas, una por una. Ahí resuelve los conflictos y escribe los archivos compartidos. Las que no terminaron van en la tanda siguiente.
3. Corre `npm run verify` una vez sobre el último commit, sube desde ese worktree y abre un solo PR con la lista de ramas.
4. Si falla, corrige la rama culpable o rearma la tanda sin ella, y verifica de nuevo. Las demás no la esperan.

Los cambios de permisos, RLS o migraciones van en una tanda aparte.

### Formato
Prettier es obligatorio para `src/`, `tests/`, `scripts/` y los `.ts`/`.mjs` de la raíz: `npm run format` lo aplica y `npm run format:check` lo comprueba (también lo corren `verify:push`, `verify` y el hook para cambios solo Markdown). El reformateo masivo del 03/11/2026 está en `.git-blame-ignore-revs`; `npm install` configura `git blame` para ignorarlo (a mano: `git config blame.ignoreRevsFile .git-blame-ignore-revs`).

## Base de datos
- Migraciones nuevas en `supabase/migrations/`, con prueba RLS/SQL. **Nunca se editan migraciones ya aplicadas.** Se crean con `npm run migracion:nueva -- nombre_en_snake_case`, que les da una versión posterior a todas las existentes; `tests/migration-order.test.ts` lo verifica.
- **El Supabase compartido también lo usa Production.** Una migración que cambia un contrato (por ejemplo un parámetro obligatorio) rompe la versión desplegada hasta que se publique la interfaz nueva: aplicarla junto con el release, no antes.
- Nada se aplica a Supabase remoto ni a Vercel sin autorización explícita del propietario. Registrar en STATUS qué se aplicó y cómo se verificó.

## Seguridad
- Sin claves, `.env*`, `service_role` ni datos reales de personas, teléfonos, notas o feedback. Las semillas y pruebas usan datos ficticios.
- Los cambios de permisos, RLS, sesión o datos guardados en el dispositivo piden verificación independiente.

## Ruido conocido
`next dev` ya no reescribe `AGENTS.md` (`agentRules: false` en `next.config.ts`). Si aparece modificado, no se commitea: `git checkout -- AGENTS.md`.
