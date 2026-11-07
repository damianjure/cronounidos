# Crono US

PWA en español para planificar y coordinar las reuniones de Unidos para Servir.

**Aplicación:** [unidos.digital/crono](https://unidos.digital/crono/) (Production). Ingreso por correo, con aprobación de usuarios y permisos por equipo; Google aún desactivado.

## Dónde está cada cosa

| Necesito… | Ver |
| --- | --- |
| Saber en qué estado está el proyecto | [docs/STATUS.md](docs/STATUS.md) (vigente, se actualiza con cada cambio) |
| Un panorama del proyecto verificado contra el código | [docs/informes/INFORME-PROYECTO-2026-11-03.md](docs/informes/INFORME-PROYECTO-2026-11-03.md) (arquitectura, seguridad, calidad, hallazgos y qué leer) |
| Qué se lanzó y cómo volver atrás | [docs/PRODUCTION-RELEASE.md](docs/PRODUCTION-RELEASE.md), [docs/RECUPERACION.md](docs/RECUPERACION.md) |
| Alcance aprobado y decisiones | [docs/PRD.md](docs/PRD.md), [docs/DECISIONS.md](docs/DECISIONS.md), [AGENTS.md](AGENTS.md) |
| Qué queda pendiente ahora | [docs/STATUS.md](docs/STATUS.md) (sección «Pendiente») y el [informe](docs/informes/INFORME-PROYECTO-2026-11-03.md#8-estado-de-entrega); [PENDIENTES-2026-10-27](docs/archivo/PENDIENTES-2026-10-27.md) es histórico |
| Cómo trabajar y subir cambios | [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) |
| Qué sigue | [docs/ROADMAP-V2.md](docs/ROADMAP-V2.md) (el [ROADMAP](docs/ROADMAP.md) original se conserva como historial) |
| Montar un entorno | [docs/SETUP.md](docs/SETUP.md) |
| Cualquier otro documento | [docs/README.md](docs/README.md) (índice por tema) |

**Repositorio privado (desde el 23/10/2026):** no subir claves, `.env*` ni datos reales de personas; las semillas y pruebas usan datos ficticios. `main` no tiene protección de rama: en un repositorio privado GitHub la exige en el plan Pro.

## Ejecutar

Requiere Node.js 24 LTS y npm. Las versiones de paquetes están fijadas y el lockfile está incluido.

```sh
npm ci
npm run dev
```

Abrí http://localhost:3000. Para probar el editor sin backend, usá http://localhost:3000/demo/editor (datos ficticios, sin guardar datos reales). Sin variables de Supabase se muestra explícitamente el estado **sin configurar**, no datos de demostración disfrazados de producción.

Para conectar datos, copiá `.env.example` a `.env.local` y completá las variables con un **nuevo proyecto independiente cronounidos**. Seguí [docs/SETUP.md](docs/SETUP.md) antes de aplicar migraciones o habilitar cuentas. No reutilizar Supabase de caja-chica ni docu-media-us.

## Verificación

GitHub Actions verifica cada PR y `main` (reactivado el 07/11/2026). En local, `npm run verify` corre todo y deja un bloque para pegar en el PR (ver [CONTRIBUTING.md](CONTRIBUTING.md)). Los pasos sueltos:

```sh
npm run verify
npm run lint
npm run typecheck
npm run format:check
npm test
npm run test:coverage
npm run build
npx playwright install --with-deps chromium
npm run test:e2e
# Con Supabase local/Colima activo: también ejecuta flujos autenticados y Storage
npm run test:e2e:auth:local
```

Las E2E usan el build de producción sin backend configurado. La suite SQL/RLS usa PostgreSQL embebido (PGlite), con `auth.uid()` simulado, y no requiere Docker. Además se probaron Auth y PostgREST contra Supabase local con Colima y cuentas ficticias. Chrome instalado ya ejecuta las E2E locales y en CI; las limitaciones actuales están en [el cierre de Sprint 2](docs/SPRINT-2-CLOSURE.md).

## Organización

- `src/app/`: App Router, agenda pública, Auth email, rutas protegidas y administración.
- `src/components/`: navegación responsive, temas y componentes UI estilo shadcn (Slot/CVA).
- `src/lib/`: dominio y clientes Supabase separados (público, sesión, servidor privilegiado).
- `supabase/migrations/`: esquema, RLS, constraints, RPCs y snapshots reproducibles.
- `supabase/seed.sql`: solo identidades ficticias de dominio, **sin usuarios Auth**.
- `tests/`: dominio, Auth mockeado, SQL/RLS ejecutado y PWA; Playwright desktop/mobile.
- `.github/workflows/ci.yml`: lint, typecheck, tests/cobertura, build y E2E base/autenticadas. **GitHub Actions está activo desde el 07/11/2026** (estuvo apagado del 03 al 07/11 por falta de runner); la verificación local sigue disponible (ver [CONTRIBUTING.md](CONTRIBUTING.md)).

## Reglas del producto

La documentación aprobada en `docs/PRD.md`, `docs/DECISIONS.md` y `AGENTS.md` mantiene la autoridad. La agenda pública expone únicamente actividades, horarios y duración de la revisión publicada. Registrar/verificar un correo no concede membresía ni permisos. No cacheamos documentos de usuarios autenticados.
