# Compartir programa (PDF público y del equipo)

Objective: let Admin and Producción configure, preview and export a public PDF and a team PDF of a meeting's published schedule, then download, print or share it manually.
Branch: `claude/share-program-pdf-3fabcc`. Delivery: work-unit commits and one PR to `main` (PR #23, fusionado en `main` como `d756c11` el 28/10/2026; sin migraciones remotas). Runner: Vitest (+ PGlite for RLS, unchanged).

## Specs

- **S1 — Dos documentos (A43):** "PDF público con bloques públicos; PDF del equipo con todos los bloques, incluidos internos, fecha/horarios, duración y personas asignadas. No incluye notas, indicaciones de área ni datos privados como contactos o feedback."
- **S2 — Solo publicado (A47):** "Se genera únicamente desde el programa publicado, nunca desde un borrador." Without a published version the page explains it and offers nothing.
- **S3 — Quién genera (A45):** "Solo Admin y Producción generan tanto el PDF público como el del equipo." Enforced on the server.
- **S4 — Configurar, previsualizar y exportar (A44, A58):** grupos plegables Encabezado, Bloques y Pie, un grupo abierto a la vez; tras la vista previa: Descargar, Imprimir y Compartir (Web Share API cuando exista; si no, descarga).
- **S5 — Campos del equipo (A56, A57):** catalog of A56 with the A57 preset on by default; generation date/time (A48) and «Uso interno» (A46) on by default.
- **S6 — Sin integración:** no WhatsApp API, no anonymous link to team content; the public link stays the existing public agenda.

Assumptions (in the PR and docs):

- Producción maps to the organization-wide planner grant that `can_edit_meetings` already checks (`plan` + `read_people` + `read_content` + `assign`/`edit_schedule`); Admin (`administer`) passes it too. Team-scoped leaders do not.
- The block name is always shown; every other A56 field can be turned off. With every optional field off the team PDF is still the ordered list of block names, so it is never empty.
- The PDF file is written by a small in-repo writer (text, lines and an optional JPEG logo, standard Helvetica): no new dependency.

## Tasks

| ID | Specs | Content | Route | Status |
|----|-------|---------|-------|--------|
| T1 | S1, S5 | Pure projections: public and team document from the published snapshot | inline | done |
| T2 | S4 | Dependency-free PDF writer for the document model | inline | done |
| T3 | S2, S3 | Server loader: permission gate and published-only narrow select | inline | done |
| T4 | S4, S6 | Page `/cronograma/[id]/compartir`: configuration, preview, actions | inline | done |
| T5 | — | Docs: STATUS, UNIFICACION-CODEX, DECISIONS | inline | done |

Route evidence: one feature over shared types; no writer trigger.

## Log

- **L1 (28/10/2026, coordinating session):** "Build step 2 of the roadmap: «Compartir programa» — a public PDF and a team PDF of a meeting's PUBLISHED schedule, plus manual sharing (WhatsApp link already exists). Work in a new branch, open a PR at the end; do NOT merge, deploy, or apply migrations to the remote Supabase."
- **L2 (28/10/2026, evidence):** T1 `aba607f`, T2 `c847d9b`, T3–T4 `0d5537a`. Checks: `npm test` 731, `npm run test:rls` 226, lint 0 errors, typecheck, build. Sample PDF validated with `pdftotext`. PR #21 (U1) derives the same grants for Producción, so the mapping holds. Not tested in a real browser or device.
