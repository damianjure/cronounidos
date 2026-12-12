# Entrega de los PR de la auditoría 10/12–11/12

> **Histórico: no refleja el estado actual.** Archivado el 12/12/2026; lo vigente está en `docs/STATUS.md` y `docs/PENDIENTES.md`.

Fusionar los PR abiertos de a uno, con `npm run verify` del último commit pegado en cada PR (CONTRIBUTING.md). Cada fusión a `main` despliega a producción (Vercel). Method: merge commits (history uses «Merge pull request #N»), `origin/main` al día antes de cada uno, una tarea pesada a la vez.

## Specs

- **S1** — «Ok, seguí con esos 5 puntos que pusiste de uno en uno hasta terminarlos.»
- **S2** — Los 5 puntos propuestos: (1) fusionar los PR abiertos, urgentes primero: #370 y #375 (cierran la ventana de «Forbidden» en producción), después #373; (2) orden de fusión de a uno con `origin/main` actualizado, #375 solo después del #370; (3) pendientes de la auditoría: revisión independiente de #367 y #368, decisiones del propietario (Integrante de Programa con «Asignar puestos», editor y en vivo al Estándar, punto del calendario de escritorio), wireframes de «deshacer» y «Manejar integrantes», «Material desde el bloque del programa»; (4) verificación nunca hecha: sesión en producción y celular real, dos E2E de `editor-permissions`; (5) seguimientos del hook nuevo: limpiar recibos, versión de Node, prueba de la guarda posterior.
- **S3** — AGENTS.md reglas 4 y 6: `npm run build` antes de fusionar; `git fetch` y partir de `origin/main`; archivos compartidos (globals.css, PENDIENTES.md, DESIGN.md, nav.ts) los toca una sola persona, al final.
- **S4** — Supabase real: OK del propietario antes de cualquier migración nueva. Las `20270106150000` y `20270106160000` ya están aplicadas (11/12).

## Tasks

- **T1** · S1–S2 · #370 → #375 (apilado) · Risk: item 2 (permisos) · #370 fusionado como `9084f3a` (verify OK sobre `887d8cc`, bloque pegado, E2E autenticados no corridos y dicho en el PR); #375 fusionado como `318adb0` (verify OK sobre `46276db`, bloque pegado); producción responde 200 en `/crono/`
- **T2** en curso: #373 con `main` fusionado (`e19b250`, sin conflictos); `verify` + `verify:push` corriendo
- **T2** · #373 push gate
- **T3** · #369 RLS, #367 prioridades
- **T4** · #361, #363, #364, #365, #366, #362 (permisos y plan)
- **T5** · #360, #368, #374 (pantallas)
- **T6** · #372, #371 (docs), #328 (dependencias, al final)
- **T7** · Punto 3: lo que no depende del propietario (revisión de #367 y #368 antes de su fusión); lo demás queda pendiente de sus decisiones
- **T8** · Punto 4: E2E desactualizados de `editor-permissions`; sesión en producción y celular real no son automatizables aquí
- **T9** · Punto 5: seguimientos del hook nuevo

## Log

**L1** — «Ok, seguí con esos 5 puntos que pusiste de uno en uno hasta terminarlos.»

**L2** — 11/12/2026: `main` = `8edc536`, nada fusionado todavía desde #359. 17 PR abiertos, todos CLEAN. Worktree de coordinación `.worktrees/entrega`.
