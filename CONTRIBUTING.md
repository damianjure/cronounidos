# Cómo trabajar en Crono US

Repositorio privado. Antes de empezar leé [AGENTS.md](AGENTS.md) y [docs/STATUS.md](docs/STATUS.md).

## Flujo
1. Rama propia desde `main` (`feat/…`, `fix/…`, `docs/…`, `chore/…`). Nunca se trabaja directo en `main`.
2. Commits pequeños con [Conventional Commits](https://www.conventionalcommits.org/) (`feat(live): …`). Cada commit lleva sus tests y su documentación.
3. TDD: primero el test en rojo, después el arreglo.
4. PR en borrador hasta que la CI esté en verde; usar la plantilla.
5. Actualizar [docs/STATUS.md](docs/STATUS.md) con cada cambio de estado y [docs/DECISIONS.md](docs/DECISIONS.md) con cada decisión.

## Antes de subir
El hook `pre-push` corre lint, tipos y tests. Se activa solo con `npm install` (`prepare`) o a mano:

```sh
git config core.hooksPath .githooks
```

Es una ayuda local y se puede saltear (`--no-verify`): la garantía real es la CI. `main` no puede protegerse sin GitHub Pro, así que no se hace merge con la CI en rojo.

```sh
npm run check   # lint + tipos + tests + build
```

## Base de datos
- Migraciones nuevas en `supabase/migrations/`, con prueba RLS/SQL. **Nunca se editan migraciones ya aplicadas.**
- **El Supabase compartido también lo usa Production.** Una migración que cambia un contrato (por ejemplo un parámetro obligatorio) rompe la versión desplegada hasta que se publique la interfaz nueva: aplicarla junto con el release, no antes.
- Nada se aplica a Supabase remoto ni a Vercel sin autorización explícita del propietario. Registrar en STATUS qué se aplicó y cómo se verificó.

## Seguridad
- Sin claves, `.env*`, `service_role` ni datos reales de personas, teléfonos, notas o feedback. Las semillas y pruebas usan datos ficticios.
- Los cambios de permisos, RLS, sesión o datos guardados en el dispositivo piden verificación independiente.

## Ruido conocido
`next dev` ya no reescribe `AGENTS.md` (`agentRules: false` en `next.config.ts`). Si aparece modificado, no se commitea: `git checkout -- AGENTS.md`.
