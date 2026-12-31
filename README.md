<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="design/logo/crono-us/crono-us-oscuro.svg">
    <img src="design/logo/crono-us/crono-us.svg" alt="Crono US" width="320">
  </picture>
</p>

<p align="center">
  App web para planificar y coordinar las reuniones de Unidos para Servir.<br>
  <a href="https://unidos.digital/crono/">Abrir la app</a> ·
  <a href="https://unidos.digital/crono/conoce">Conocer Crono US</a> ·
  <a href="docs/README.md">Documentación</a>
</p>

<p align="center">
  <img src="public/conoce/img/int-1-inicio.jpg" alt="Inicio: una fecha para confirmar" width="230">
  <img src="public/conoce/img/coord-9-armado.jpg" alt="Armado del programa de una reunión" width="230">
  <img src="public/conoce/img/viv-4.jpg" alt="Seguimiento de la reunión en vivo" width="230">
</p>

## Qué hace

- **Programa:** arma cada reunión por actividades, con las horas calculadas. El borrador queda separado de lo publicado.
- **Personas y equipos:** asigna puestos, muestra qué falta cubrir y permite responder «Confirmar», «No puedo» o «Aún no lo sé».
- **En vivo:** muestra qué pasa ahora, qué sigue y cuánto adelanto o demora hay.
- **Música y materiales:** canciones, letras, setlist y contenidos de cada reunión.
- **Avisos:** en la app y por correo.

Se instala desde el navegador en el celular o la computadora (PWA). Cada persona entra con correo o con Google, un administrador aprueba la cuenta y los permisos dependen de su equipo.

## Tecnología

Next.js (App Router), React y TypeScript · Tailwind CSS · Supabase (PostgreSQL, Auth, Storage y Realtime) · Vercel · Vitest y Playwright.

## Empezar

Requiere Node.js 24 y npm.

```sh
npm ci
npm run dev
```

La app queda en <http://127.0.0.1:3000>. Sin variables de Supabase avisa que está sin configurar; el editor se puede probar igual en <http://127.0.0.1:3000/demo/editor>, con datos ficticios.

Para trabajar con datos, copiar `.env.example` a `.env.local` y seguir [docs/SETUP.md](docs/SETUP.md) con un proyecto de Supabase propio.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Abre la app en modo desarrollo |
| `npm test` | Corre los tests |
| `npm run test:rls` | Corre los tests de base de datos y permisos, sin Docker |
| `npm run test:e2e` | Recorre la app en el navegador, sin sesión |
| `npm run test:e2e:auth:local` | Recorre la app con sesión (requiere Docker y Supabase local) |
| `npm run migracion:nueva -- nombre` | Crea una migración con la versión correcta |
| `npm run verify` | Verificación completa, obligatoria antes de fusionar |

No hay CI: GitHub Actions está apagado y la verificación se corre en local. El flujo completo está en [CONTRIBUTING.md](CONTRIBUTING.md).

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/app/` | Rutas, páginas y estilos; `tokens.css` es la única fuente de colores |
| `src/components/` | Componentes de la interfaz |
| `src/lib/` | Reglas de negocio y acceso a datos |
| `supabase/` | Migraciones, plantillas de correo y datos de ejemplo |
| `tests/` | Tests unitarios, de permisos y de navegador |
| `scripts/` | Verificación, migraciones y mediciones |
| `docs/` | Documentación; empezar por el [índice](docs/README.md) |
| `design/` | Logo y bocetos |
| `odd/tasks/` | Registro de las tareas grandes |

## Documentación

| Para saber… | Ver |
| --- | --- |
| Qué está publicado hoy | [docs/STATUS.md](docs/STATUS.md) |
| Qué falta | [docs/PENDIENTES.md](docs/PENDIENTES.md) |
| Qué se decidió y por qué | [docs/DECISIONS.md](docs/DECISIONS.md) |
| Cómo está construida | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) y [docs/DATABASE.md](docs/DATABASE.md) |
| Qué puede hacer cada rol | [docs/ROLES-V2.md](docs/ROLES-V2.md) |
| Reglas de diseño | [DESIGN.md](DESIGN.md) |
| Cómo recuperarse de una falla | [docs/RECUPERACION.md](docs/RECUPERACION.md) |
| Reglas de trabajo | [AGENTS.md](AGENTS.md) y [CONTRIBUTING.md](CONTRIBUTING.md) |

## Seguridad y datos

Este repositorio es público. No se suben claves, archivos `.env` ni datos reales de personas: las semillas y las pruebas usan datos ficticios. Para informar un problema de seguridad, ver [SECURITY.md](SECURITY.md).

## Licencia

El código no tiene una licencia de uso abierta. Para usarlo o copiarlo, consultar antes a [@damianjure](https://github.com/damianjure).
