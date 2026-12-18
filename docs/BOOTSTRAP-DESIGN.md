# Bootstrap de diseño — 18/10/2026

> **Retirado el 03/11/2026** ([DECISIONS](DECISIONS.md#limpieza-del-árbol--03112026)): los paquetes Schedule-X, `temporal-polyfill`, `date-fns` y `vaul`, los componentes `drawer`, `dialog`, `sheet`, `tabs` y `select`, y los directorios `.agents/` y `design-system/`. Siguen en el commit `72af62e`. Este documento describe lo que se instaló en su momento.

> El 14/12/2026 se retiraron las copias de Card, Badge, Input, Label y Calendar que solo usaba el test del bootstrap, junto con `react-day-picker`. La fuente vigente está en [DESIGN.md](../DESIGN.md).

## Alcance autorizado

Se leyó `/Users/damian/Downloads/AGENTS.md` completo y se resumieron sus conflictos antes de ejecutar. El propietario autorizó además **instalar las dependencias nuevas sin migrar la aplicación**. No se reemplaza el `AGENTS.md` vigente ni se adoptan automáticamente las secciones 1–9 del adjunto.

## Skills: 7 instaladas, 1 no disponible

Instalación local en `.agents/skills/` con el instalador oficial de Codex y referencias GitHub fijadas por commit; sin cambios en skills globales. `npx skills list` reconoce las siete. Fuentes, rutas y hashes de todos los archivos: `.agents/sources.json`.

| Directorio               | Nombre publicado            | Origen                               |
| ------------------------ | --------------------------- | ------------------------------------ |
| frontend-design          | frontend-design             | anthropics/skills                    |
| ui-ux-pro-max            | ui-ux-pro-max               | nextlevelbuilder/ui-ux-pro-max-skill |
| taste-skill              | design-taste-frontend       | Leonxlnx/taste-skill                 |
| web-design-guidelines    | web-design-guidelines       | vercel-labs/agent-skills             |
| react-best-practices     | vercel-react-best-practices | vercel-labs/agent-skills             |
| pwa-development          | pwa-development             | jwynia/agent-skills                  |
| interfaces-raunofreiberg | interfaces-raunofreiberg    | artivilla/agents-config              |

`jakerains/agentskills` / `nextjs-pwa`: API GitHub 404, `git ls-remote` devuelve Repository not found y el listado del gestor de skills también falla. No puede determinarse si fue retirada, renombrada o requiere acceso. **No instalada y sin reemplazo inventado.** Esto impide declarar el bootstrap original 100% completo.

Se conservaron las licencias disponibles. Algunas fuentes declaran MIT en el frontmatter sin archivo de licencia raíz; no se inventan licencias. Los scripts de búsqueda ejecutados usan CSV locales; no leen configuración ni secretos de la app. Las demás utilidades externas no se ejecutaron.

## Dependencias preparadas

- ~~Serwist: `@serwist/next` 9.5.13 y `serwist` 9.5.13 (dev).~~ Quitado el 26/10/2026 (sin uso).
- Schedule-X: calendar/events-service/theme-default 4.9.1, adaptador React 4.1.0.
- `temporal-polyfill` **0.3.2**, la versión exacta requerida por el peer de Schedule-X; `date-fns` 4.4.0.
- UI: CLI shadcn 4.22.0; `radix-ui` 1.8.1, `react-day-picker` 10.0.2, `sonner` 2.0.8 y `vaul` 1.1.2.
- `lucide-react`, `next-themes`, Slot/CVA y configuración shadcn ya existían: se conservaron. No se ejecutó `shadcn init`.
- Nuevos componentes: card, drawer, dialog, sheet, calendar, badge, skeleton, sonner, tabs, input, label y select. **Button original conservado byte por byte**; el instalador propuso reemplazarlo y se respondió no.
- **Retirados el 17/12/2026:** Card, Badge, Input, Label y Calendar, junto con `react-day-picker`, porque no los usaba nada fuera de sus propios tests. Lo vigente está en `DESIGN.md`.
- El date picker nuevo se adaptó al contrato del Button actual, sin añadir `size` ni exigir exportar `buttonVariants`; idioma español y celda de 44 px. Imports `cn` reutilizan `@/lib/utils`, eliminando el paquete redundante que propuso el registro. Etiquetas de cierre en español.
- No se instalaron librerías PWA prohibidas. Build sigue usando webpack: no corresponde instalar el adaptador Turbopack.

Dependencias directas fijadas y lockfile actualizado. Instalaciones con scripts de ciclo de vida deshabilitados. **No se importan estas bibliotecas en rutas actuales, no se registra otro SW, no se sustituye el calendario, no se agrega Toaster al layout.** Antes de integrar los componentes generados faltan adaptación completa de tokens, estados, traducciones y validación visual; su compilación no demuestra accesibilidad o apariencia final.

La fuente externa `.agents/` se excluye de ESLint y del escaneo de Tailwind: contiene scripts y ejemplos ajenos a la app. No se excluyen `src/` ni `tests/`. Sin cambios de Auth, migraciones, Supabase, secretos, DNS o Production.

## Guía visual

Se ejecutó el comando solicitado de UI/UX Pro Max tras inspeccionar los módulos Python utilizados. Esta versión genera `design-system/crono-unidos/MASTER.md`; su salida se conservó en `design-system/reference/ui-ux-pro-max.generated.md` y se creó `design-system/MASTER.md` como guía compatible con la identidad y decisiones actuales.

El resultado automático (violeta/dorado, fuente remota, hero/testimonios) apunta a marketing institucional, no a una agenda operativa. No se aplica. Tampoco se adoptan las recomendaciones de cachear lecturas privadas, encolar operaciones en vivo offline o cambiar el detalle móvil por snap points. Algunas skills contienen recomendaciones desactualizadas de `next-pwa`: quedan expresamente subordinadas a estas restricciones.

## Verificación

- `npm run check`: lint, tipos, **256 tests / 24 suites** y build webpack aprobados después de instalar; cinco tests nuevos verifican SSR y compatibilidad del Button/date picker y componentes básicos. No son pruebas interactivas de los componentes nuevos.
- E2E Chrome local: **46 aprobadas**, 10 combinaciones específicas de otro formato no aplicables. PWA/cache privada, drag, consulta y edición móvil existentes conservados. No se presenta esta ejecución como QA remota ni instalación física.
- Suite autenticada local: **27 aprobadas / 1 combinación solo móvil no aplicable en desktop**. Incluye permisos/RLS, Storage, persistencia/rollback, confirmaciones, modo en vivo y scheduler real de feedback, sin email remoto. Total **73 E2E Chrome** aprobadas (46 base + 27 autenticadas); 11 combinaciones no aplicables.
- Generador UI/UX: **26 tests upstream** del modo design-system aprobados, además de ejecutar la búsqueda y verificar su salida persistida.
- `npm ls` sin conflictos de peers para las nuevas bibliotecas. Inventario y hashes de 196 archivos de skills verificados.
- `AGENTS.md`, `components.json`, Button, configuración Next, manifest y SW original sin cambios.
- Auditoría runtime (`npm audit --omit=dev`): **0 vulnerabilidades**. Auditoría completa: **5 entradas high en la misma cadena de herramientas de desarrollo** (`eslint-config-next` → plugin Next → fast-glob → micromatch → braces). [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), braces <=3.0.3; la versión 3.0.3 ya estaba en el lockfile de HEAD antes del bootstrap. No se ejecuta `audit fix --force`, que propone bajar ESLint Config Next a 14.x y romper la alineación con Next 16. Reparación compatible pendiente; esto no debe describirse como auditoría completa limpia.
- Revisión manual de diff y checklist React de los TSX nuevos; no hubo review independiente por otro agente. Sin rutas nuevas ni integración visual que permita dar por validados los componentes nuevos en ambos temas.

Resultados registrados en `/tmp/crono-bootstrap-check.log`, `/tmp/crono-bootstrap-base.log`, `/tmp/crono-bootstrap-auth.log` y `/tmp/crono-bootstrap-generator-tests.log`. Chequeos ejecutados localmente; no se volvió a ejecutar CI remota ni se desplegó este bootstrap.

## Pendiente

1. Resolver la fuente inaccesible de `nextjs-pwa` si el propietario cuenta con otra URL oficial o permisos; el resto de la preparación no depende de ella.
2. Integrar bibliotecas solo en una tarea futura explícita: instalar no significa activar ni migrar.
3. Se mantienen todos los gates de Production de `STATUS.md`, incluidas PWA física, QA remota multirol y conexión del dominio.
