# Crono US

PWA en español para planificar y coordinar las reuniones de Unidos para Servir.

**Aplicación:** [Crono US en Production](https://unidos.digital/crono/). Ingreso por correo, con aprobación y permisos; Google aún desactivado.

**Contactos (Preview, 20/10/2026):** correo/teléfono opcionales con permisos por equipo, [desplegados aquí](https://crono-unidos-git-codex-ui-audi-78324b-damianjure-5692s-projects.vercel.app/personas?view=personas). Tabla protegida activada en Supabase compartido; aplicación Production sin actualizar en esta pasada. [Contrato y pruebas](docs/CONTACTOS-DIRECTORIO.md).

**Estado vigente:** ver [docs/STATUS.md](docs/STATUS.md) y [registro de lanzamiento](docs/PRODUCTION-RELEASE.md).

**Modo en vivo v2 (Preview, 22/10/2026):** Ahora/Sigue resaltados, personas e indicación de la próxima actividad, mensajes a escenario o equipos y puntualidad en Reportes. Activado en el Supabase compartido; Production sin actualizar. [Guía y permisos](docs/MODO-EN-VIVO-V2.md).

**Repositorio público:** no subir claves, `.env*` ni datos reales de personas; las semillas y pruebas usan datos ficticios.

**UX actualizada (20/10/2026):** [cierre de las seis mejoras auditadas](docs/UX-HARDENING-2026-10-20.md), [guía visual](docs/GUIA-VISUAL.md) y [contrato de diseño implementado](design-system/MASTER.md). Esta pasada está verificada localmente; no modifica la versión de Production.

**Estado (histórico):** Sprints 0–4 cerrados funcionalmente ([cierre del editor](docs/SPRINT-2-CLOSURE.md), [cierre de equipos y cobertura](docs/SPRINT-3-CLOSURE.md)). El MVP completo y Production siguen pendientes: Sprint 5 completa feedback y salida pública; ver [modo vivo verificado](docs/SPRINT-4.md). Preview protegida; ver [setup](docs/SETUP.md) y limitaciones del cierre.

## Ejecutar

Requiere Node.js 24 LTS y npm. Las versiones de paquetes están fijadas y el lockfile está incluido.

```sh
npm ci
npm run dev
```

Abrí http://localhost:3000. Para probar el editor sin backend, usá http://localhost:3000/demo/editor (datos ficticios, sin guardar datos reales). Sin variables de Supabase se muestra explícitamente el estado **sin configurar**, no datos de demostración disfrazados de producción.

Para conectar datos, copiá `.env.example` a `.env.local` y completá las variables con un **nuevo proyecto independiente cronounidos**. Seguí [docs/SETUP.md](docs/SETUP.md) antes de aplicar migraciones o habilitar cuentas. No reutilizar Supabase de caja-chica ni docu-media-us.

## Verificación

```sh
npm run lint
npm run typecheck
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
- `.github/workflows/ci.yml`: lint, typecheck, tests/cobertura, build y E2E base/autenticadas en CI.

## Reglas del producto

La documentación aprobada en `docs/PRD.md`, `docs/DECISIONS.md` y `AGENTS.md` mantiene la autoridad. La agenda pública expone únicamente actividades, horarios y duración de la revisión publicada. Registrar/verificar un correo no concede membresía ni permisos. No cacheamos documentos de usuarios autenticados.
