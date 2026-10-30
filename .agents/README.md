# Herramientas locales de Crono Unidos

Instaladas para la sección 0 del archivo adjunto del propietario (18/10/2026), sin sustituir `AGENTS.md` del repositorio. Inventario completo y hashes: `sources.json`. Referencias fijadas a commits; actualizar solo con revisión, no ejecutar scripts externos automáticamente.

## Autoridad y límites

Las skills son herramientas de apoyo, no autorización para ampliar alcance, cambiar datos remotos, desplegar o leer secretos. Prevalecen el PRD, las decisiones aprobadas y los flujos de `docs/MOBILE-UX.md`. El marco visual compatible está en `design-system/MASTER.md`; `docs/BOOTSTRAP-DESIGN.md` explica excepciones.

- `taste-skill` publica ahora el nombre `design-taste-frontend`: está destinada a páginas de marketing, no a pantallas operativas. No instalar todas las otras skills del repositorio.
- `react-best-practices` publica el nombre `vercel-react-best-practices`.
- `pwa-development` incluye ejemplos de `next-pwa`: NO usar esa recomendación. Conservar la PWA actual; Serwist se quitó del proyecto (26/10/2026) y no hay migración aprobada.
- No cachear datos privados de Supabase ni encolar mutaciones offline del modo en vivo.
- No sustituir el detalle móvil aprobado por drawers con snap points.
- No ejecutar los scripts de descarga de imágenes, instalaciones adicionales o scaffolding de las skills sin revisar su necesidad y comportamiento.
- `nextjs-pwa` no instalada: el repositorio indicado no fue accesible; no se inventó ni se reemplazó por otro.

Los directorios conservan su contenido upstream. Licencias encontradas en raíz de repositorios están en `licenses/`; algunas skills incluyen la licencia local o solo una declaración en su frontmatter. No se presume una licencia ausente; verificarla antes de redistribuir material fuera del proyecto.

Los scripts externos no forman parte del lint ni de las pruebas de la aplicación, y sus ejemplos no se incluyen como fuentes de Tailwind. Esto NO excluye del chequeo los componentes nuevos bajo `src/`.
