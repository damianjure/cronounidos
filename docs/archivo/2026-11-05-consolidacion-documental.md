# Plan de consolidación documental — Crono Unidos

> Plan ejecutado el 05/11/2026. La matriz y la bitácora enlazadas desde `docs/README.md` guardan dictámenes, pruebas, límites y excepciones. La revisión no certifica todas las afirmaciones contra código ni Production; ver el cierre documentado en `docs/archivo/CONSOLIDACION-DOCUMENTAL.md` y `docs/archivo/CONSOLIDACION-MATRIZ.md`.

**Objetivo:** revisar cada documento de `docs/`, dejar una fuente vigente por tema y conservar un registro recuperable de todo lo sustituido, movido o retirado.

**Enfoque:** separar alcance aprobado, decisiones, estado verificado, procedimientos e historia. El inventario sirve para controlar cobertura, no para dar por leído un documento. No se trata de fusionar todo en un archivo.

**Herramientas:** Markdown, Git en solo lectura para el preflight, búsqueda de referencias con `rg` y comprobación local de enlaces. No se necesitan Docker, Supabase, despliegues ni ejecución de la app para empezar.

---

## 1. Fijar la línea de base y preservar el trabajo existente

**Leer primero:** `AGENTS.md`, `docs/README.md`, `docs/STATUS.md`, `docs/archivo/CONSOLIDACION-DOCUMENTAL.md`, `docs/PRD.md`, `docs/DECISIONS.md` y `docs/ROADMAP.md`.

- [x] Registrar rama, SHA, worktrees e índice Git al inicio. Al redactar este plan había **109 Markdown en `docs/`**, antes de agregar el plan, y la rama `feat/invitaciones-sin-friccion` tenía cambios de código y documentos ya preparados en el índice. La entrega preexistente se preservó durante la revisión documental; después, el propietario autorizó incluir el trabajo completo en commits y push.
- [x] Inventariar todos los Markdown y documentos HTML de `docs/`, más `README.md` y `DESIGN.md` de la raíz como referencias cruzadas. Registrar qué diagramas, capturas, JSON y otros adjuntos respaldan a cada documento; revisar su función y sus enlaces, sin reescribirlos por defecto. Excluir metadatos del sistema, como `.DS_Store`, y worktrees ajenos. Contar el plan como plan nuevo, no como material ya revisado.
- [x] Registrar la línea de base de enlaces relativos y anclas. Las dos referencias del informe de QA apuntan a código con número de línea: identificar si existe un snapshot de origen antes de convertirlas en enlaces.

```sh
git status --short
git rev-parse --short HEAD
git worktree list
git diff --cached --name-status
find docs -type f \( -name '*.md' -o -name '*.html' \) | sort
```

**Salida:** inventario congelado y distinción entre cambios preexistentes y los de esta revisión.

## 2. Leer y dictaminar cada documento

**Actualizar:** `docs/archivo/CONSOLIDACION-DOCUMENTAL.md`. Usar el inventario existente como punto de partida y reemplazar su lista sin dictamen por una matriz de revisión. Si crece, mantener la matriz en un anexo enlazado; dejar un solo registro principal.

- [x] Leer el contenido de cada documento. Anotar qué propósito cumple, qué afirmaciones necesitan contraste y qué material único contiene. Revisar los enlaces a anexos, no inferir vigencia por nombre, carpeta o fecha.
- [x] Completar una fila por documento: **ruta | función | evidencia y fecha | veredicto | destino | límite o duda**. No marcar «revisado» solo porque se leyó el título o el archivo pasó el chequeo de enlaces.
- [x] Aplicar estos veredictos: **vigente** (fuente que se mantiene), **actualizar** (contenido útil con afirmaciones obsoletas), **fusionar** (duplicación con un destino explícito), **histórico/propuesta** (se conserva sin presentarlo como estado), o **retirar del índice** (no aporta al recorrido actual; queda recuperable). Si no se puede verificar una afirmación, etiquetarla como **no verificada** en vez de borrarla o asumirla correcta.
- [x] Revisar en tandas y cerrar la matriz de una antes de pasar a la siguiente:

| Tanda | Documentos y contraste | Resultado |
| --- | --- | --- |
| Estado y navegación | `STATUS.md`, `STATUS-HISTORIAL.md`, `docs/README.md` y README raíz. Contrastar con rama, diff, código y evidencia fechada. | Una entrada clara para estado actual; hitos y resultados anteriores identificados como históricos. |
| Producto y decisiones | `PRD.md`, `DECISIONS.md`, `ROADMAP.md`, `ROADMAP-V2.md`, `ROADMAP-UNIFICACION-CODEX.md`, `UNIFICACION-CODEX.md`, `producto/` y `briefs/`. | Separar alcance aprobado, decisión, propuesta y capacidad observada. Si dos decisiones chocan, registrar cuál fue sustituida y por qué; no resolver por fecha sola. |
| Arquitectura y funciones | `ARCHITECTURE.md`, `DATABASE.md`, `IMPLEMENTATION-NOTES.md`, documentos de directorio, editor, vivo, canciones y rendimiento. Leer `src/`, migraciones y pruebas pertinentes en solo lectura. | Contratos de datos y permisos verificables; no confundir UI, RLS ni base desplegada. |
| Operación y release | `SETUP.md`, `PRODUCCION-CHECKLIST.md`, `PRODUCTION-RELEASE.md`, `RUNBOOK-VENTANA-RELEASE.md`, `RECUPERACION.md`, `ULTIMO-SPRINT.md`, guías de dominio, correo y Auth. Contrastar comandos con scripts/configuración del repo, sin ejecutarlos contra servicios. | Separar procedimiento reutilizable de ejecuciones fechadas. Lo remoto solo se presenta como evidencia fechada o «no revalidado». |
| Diseño, QA e historia | `DESIGN.md`, guías UX, `wireframes/`, `redisenio-2026-10/`, `investigacion/`, `informes/`, `archivo/`, `qa/`, sprints y toda ruta aún sin clasificar. | Identidad actual enlazada a `DESIGN.md`; maquetas, propuestas, informes y capturas conservados como evidencia de su fecha, no como implementación. |

## 3. Consolidar el contenido, no solo etiquetarlo

- [x] En `docs/README.md`, ordenar el recorrido por intención: **qué está hecho** → `STATUS.md`; **qué se aprobó** → `PRD.md` y `DECISIONS.md`; **qué sigue** → roadmap identificado como vigente tras el contraste; **cómo funciona** → arquitectura, datos y guías; **diseño** → `DESIGN.md`; **qué pasó antes** → `STATUS-HISTORIAL.md`, archivo e informes. Mantener navegable lo que salga del recorrido principal.
- [x] Para cada duplicado, trasladar primero lo que no esté en la fuente principal y verificar que el destino conserva decisiones, restricciones, comandos y evidencia. Reemplazar el bloque redundante por un enlace. Ante referencias entrantes numerosas, dejar una nota breve de redirección antes que romper rutas.
- [x] Separar procedimientos reutilizables de bitácoras fechadas. Si un documento mezcla ambos, conservar el original como antecedente y dejar una guía vigente breve que remita a la evidencia. No reescribir capturas, informes fechados o archivos históricos para que parezca que describían la versión actual.
- [x] Resolver tres casos concretos como control de calidad: Everforest / carbón frente a azul PDF; invitaciones construidas y verificadas en árbol local frente a pendientes de navegador y release; conteos de migraciones y pruebas que corresponden a cortes distintos. Para cada uno, comprobar que el índice, el estado y el documento de dominio no se contradicen.
- [x] Para cada retiro, fusión o traslado registrar en `docs/archivo/CONSOLIDACION-DOCUMENTAL.md`: **ruta y sección original | qué sale y por qué | destino exacto | cómo recuperarlo | referencias actualizadas**. Preservar en archivo el material único; para material sin commit, no usar «está en Git» como única copia. No eliminar evidencia ni artefactos únicos. Si un retiro no tiene destino recuperable, dejar el original.

## 4. Verificar y cerrar

- [x] Comparar el inventario inicial con la matriz: cero documentos de origen sin dictamen; toda fusión/retirada tiene destino y toda duda factual tiene etiqueta y evidencia pendiente. Una duda sobre Production no impide terminar la revisión documental si queda explícitamente no verificada.
- [x] Comprobar enlaces relativos y anclas antes/después: **cero roturas nuevas**, cero enlaces rotos en la ruta de lectura vigente y excepciones históricas justificadas por ruta. Verificar a mano los enlaces de la portada y las dos referencias de QA. Si se identifica un commit de origen, referenciar ese snapshot; si no, conservar el informe y explicar el límite en el registro.
- [x] Ejecutar `git diff --check`, `git diff --name-status` y `git diff --cached --name-status`. Comparar con el preflight: los cambios propios se limitan a documentación; el índice previo y el código no se alteran. Separar alertas preexistentes de las nuevas. No correr la suite de la app para certificar un cambio documental.
- [x] Hacer una revisión de cierre distinta de la edición: recorrer la documentación como lector nuevo, rastrear una decisión, una función local y un procedimiento, y verificar que ningún retiro perdió información. Si se autoriza un revisor independiente, darle la matriz y el diff y registrar su resultado por separado.
- [x] Actualizar `docs/STATUS.md` con lo realmente cerrado y entregar: cantidad revisada / total, fuentes canónicas, lista de cambios, registro de retiros y límites. La consolidación no aplicó migraciones. El propietario autorizó posteriormente los commits y el push de esta rama; no se hizo merge ni deploy.
