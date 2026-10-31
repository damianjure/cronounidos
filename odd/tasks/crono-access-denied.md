# Crono US PR 1.2 — Unified access-denied screen
Branch: `feat/access-denied-ui`, based on `feat/nav-guest-pending`.
Scope is UI/error presentation only; no auth-policy or database changes.

## Specs

### S1 — One clear denied-access screen
> “Una sola pantalla «No tenés acceso a esto» con el motivo y «Volver a Inicio». `editorContext` deja de lanzar un error genérico. La usan Administración, Reportes, Diagnóstico, Feedback admin y En vivo. Reemplaza los 404 de permisos.”

Example reason from the redesign handoff:
> “Hace falta el perfil Editor para crear reuniones.”

### S2 — Guard coverage
> “Un test por guard. Probar con Consulta, Colabora y Producción. RLS sin cambios.”

### S3 — Preserve access boundaries
> “Ninguna regla de acceso se afloja.”

No migration, permission, or server authorization change is in scope.

### S4 — Manual role checks deferred by owner
> “Listo, las pruebas manual las hago al final.”

Use automated/unit/E2E checks in this slice; record live-role browser checks as deferred until the user’s final manual pass.

### S5 — Audit remaining redesign work
> “Y decime si hace falta algo más en cuanto a todo lo que es el rediseño.”

Inspect local redesign plans/status and current repository/issue evidence; report remaining work without expanding implementation scope.

## Tasks
- T1 · S1-S3 · Map permission guards and distinguish resource absence from denied access · route: read-only explore · commit: n/a; complete with evidence in L4.
- T2 · S1-S3 · Address review findings: distinguish denied Live actions from technical failures and automate role coverage for Consulta/Colabora/Producción without manual role checks or auth-policy changes · route: inline · complete; focused 46/46 and actual-role PGlite/page integration 19/19 · commit: pending feature-chain slice; local commit authorized, remote authorization pending.
- T3 · S2-S4 · Run final full checks, obtain final independent review, update `docs/STATUS.md` · route: inline checks + read-only independent verifier · complete; `npm run check` passes, RLS 451/451, verifier found no blockers, status updated · commit: pending feature-chain slice; local commit authorized, remote authorization pending.
- T4 · S1-S5 · Find the approved issue/target policy, verify branch-chain requirements, and audit remaining redesign work · route: read-only local exploration + authorized GitHub reads · complete; default is `main`, issue #54 and required labels are verified, and local redesign follow-ups are mapped · commit: n/a.
- T5 · S1-S5 · Define reviewable work-unit slices, create the feature tracker/child branches, verify required checks, and report redesign follow-ups · route: feature-branch-chain · in progress; issue #54/labels verified, target `main` and draft-until-green repo policy confirmed; slices are tracker docs → core UI → role proof → Live · commit: pending.
- T6 · S1-S5 · Open tracker/child PRs and verify/report checks · route: authorized GitHub session · dropped; consolidated into T5 so one blocked task captures the external prerequisite · commit: n/a.

## Log
- L1 — User request verbatim: “Podés hacer. Listo, las pruebas manual las hago al final. Sigamos con lo que sigue.”
- L2 — User selected the branch option: “Rama nueva desde PR 1.1 (recomendado)”; continue from `feat/nav-guest-pending` on `feat/access-denied-ui`.
- L3 — Evidence: current checkout had been on `feat/tipografia-ritmo`; the next planned work item is PR 1.2 in the redesign handoff. The handoff exists on `docs/redisenio-handoff`/`origin/main`, not in the original checkout.
- L4 — Read-only guard map found that `notFound()` is also used for invalid/missing resources and must remain distinct from permission denial. In `en-vivo/[id]/actions.ts`, `readLive` currently marks both invalid UUID and unpublished-meeting errors as `denied: true`; separate those cases before connecting `denied` to the shared denial screen. RPC verification errors remain technical errors, not permission denials.
- L5 — Parent spot-check found the same inline admin denial on `/administracion/personas` and `/administracion/personas/[userId]`; include both in the unified screen. Keep invalid `userId` and missing member `notFound()` behavior intact.
- L6 — RED observed across report, diagnostics, admin root/people, feedback admin, live page/read, and editor creation tests. Implemented shared `AccessDenied`, admin/report/diagnostic/feedback guards, typed editor-permission denial handling, and live denial/unavailable distinction. No manual role tests yet by owner instruction.
- L7 — GREEN: focused guard/editor-action suite passes 38/38 across 11 test files, including RPC technical-error handling and invalid/unpublished live resource distinction.
- L8 — `npm run test:rls` passes 448/448 across 42 files. First `npm run check` failed ESLint `react-hooks/refs` at `live-console.tsx:406` because render read `denied.current`; render now uses state, retaining the ref only for callback coordination. Rerun `npm run check` passes (lint, typecheck, unit suite, production build).
- L9 — Initial independent-verifier routing failed because the session did not recognize this project root as a registered same-clone worktree; no child or partial worktree was created.
- L10 — Requested the required read-only independent review through the explicit `repository_root` route after verifying the repo worktree list; reviewer task `mvvvott0-2-og70` is running. Full E2E is also running; no code changes were made after the verifier started.
- L11 — Native `assess` on the explicit repository root reports medium/unassessable, `changedPaths: 0`, no candidate, because untracked files require a declared scope. `rddLine` is on; no `reviewDue` was reported. No native `inspect`/capture was started; the project-mandated independent subagent review is separate.
- L12 — Independent verifier `mvvvott0-2-og70`: S1 partial because Live denied transitions reuse a generic technical message; S2 not satisfied because unit tests force `data:false` and do not exercise Consulta/Colabora/Producción; S3 static preservation checks pass; S4 manual role checks remain deferred per owner. Preserve unrelated pre-existing `.claude/` and `design/` untracked artifacts; `docs/STATUS.md` remains to update after closure.
- L13 — Full E2E job `job-18` exited 1: 89 passed, 5 failed, 18 skipped. Failures: `editor-desktop.spec.ts:83`; `navigation-settings.spec.ts:86` (accepted/dismissed/error variants); `navigation-settings.spec.ts:196`. Investigate before treating as unrelated; no automatic rerun.
- L14 — Added a RED assertion for `Forbidden` Live transition reason; observed failure (generic technical copy returned). Updated `operateLive` to use the shared denial reason only for `Forbidden`, preserving existing conflict/controller and technical-error messages. Focused GREEN: `tests/live-actions-diagnostics.test.ts` 5/5.
- L15 — Added `tests/e2e-auth/access-denied-roles.spec.ts`: creates isolated local Consulta, Colabora, and Producción accounts through `save_member_access`, confirms `has_permission(administer) === false`, and asserts the shared Administration screen. Authenticated E2E requires local Supabase; sanitized `supabase status` probe reports the local stack is not running. Did not start it or use remote credentials/data.
- L16 — Failure contexts for job-18 show all five E2E failures wait for the public brand link `Crono US · agenda pública`; CSS hid `.topbar .logo` on desktop even for `guest-shell`, which has no sidebar replacement. This public-home link is not internal navigation. The selector now excludes `.guest-shell`, preserving its logo while leaving authenticated desktop sidebar behavior unchanged. Full check/E2E reruns pending.
- L17 — Final `npm run check` job `job-19` passed after Live message, role-matrix E2E, and CSS fixes. Final read-only verifier `mvvwcgpu-3-5ctg` is running. Local Supabase is offline; no authenticated E2E launched.
- L18 — Full public E2E rerun after the CSS fix is started as background job `job-20`; role-matrix authenticated E2E remains unrun because the local Supabase stack is offline.
- L19 — Final verifier `mvvwcgpu-3-5ctg`: S1 still blocked because the Live polling client maps Forbidden to generic technical copy (reported at `live-console.tsx:145-153`); S2 role E2E structure accepted but runtime evidence unavailable (local Supabase offline); S3/S4 met. No tests run by verifier; fix polling denial copy and add a focused client test before final verification.
- L20 — Public E2E job `job-20` passed after the guest CSS fix: 94 passed, 18 skipped. Final review then found the separate client polling path; added `tests/live-errors.test.ts`, observed RED (missing shared classifier), implemented `src/lib/live/errors.ts` and used it in both server `readLive` and client polling.
- L21 — Focused guard/editor/live suite passes 46/46 across 13 test files, including Forbidden vs unpublished vs technical polling classification and server-action compatibility. Authenticated role E2E remains unrun because local Supabase is offline.
- L22 — Final `npm run check` job `job-21` passed after the Live classifier. Final verifier `mvvwl7u7-4-wcu5` reports S1/S3/S4 met statically; S2 authenticated E2E cannot run because local Supabase is offline. Latest native assess remains medium/unassessable (`changedPaths: 0`, no candidate) due untracked files; RDD is on, no `reviewDue` reported, and no native inspect/capture started.
- L23 — Added isolated PGlite integration cases in `tests/integration/area-roles.test.ts`: set actual Consulta/Colabora/Producción roles through `save_member_access`, call real `has_permission(administer)`, and render the Administration page from those results. RED was not meaningful because the requested behavior already exists; the integration cases pass 19/19 in the existing isolated migration-backed harness. No Supabase service or real data used. Authenticated browser E2E remains added but unrun while local Supabase is offline; manual role checks remain deferred.
- L24 — Final verification and status closure: `npm run check` job `job-22` passed; updated RLS suite `job-23` passed 451/451 across 42 files; final independent review `mvvwwoi9-5-hlc3` found no blockers and accepted automated role coverage for S1-S4. Authenticated browser E2E remains unrun because local Supabase is offline; manual role checks are deferred.
- L25 — Final `npm run check` job `job-22` passed; reviewer `mvvwwoi9-5-hlc3` completed with no blockers and S1-S4 met for automated scope. The browser E2E remains unrun because local Supabase is offline; manual roles are deferred. `git diff --check` passes. No Supabase or real data touched.
- L26 — Correct-root native assess (`workspaceRoot=/Users/damian/Documents/ChatGPT/Crono Unidos`) reports risk medium/nativeRisk unassessable, no candidate, changedPaths 0, due to untracked files requiring explicit declaration; RDD on, outcome unknown, no `reviewDue` or review capture offered. No native inspect/start/capture was run. Final RLS suite passed 451/451.
- L27 — Updated `docs/STATUS.md` with PR 1.2 implementation, test results, isolated PGlite role proof, browser E2E limitation, manual-check deferral, and local uncommitted state. `.claude/` and `design/` remain untouched; no commit, push, or deploy.
- L28 — User asked, “Ok, entonces todo esto terminó bien y ya podés hacer commit o abrir un PR, decime qué es lo que conviene.” Selected `feature-branch-chain` (“Cadena de feature con tracker”) for the approximately 844-line delivery.
- L29 — Local-only inspection found `origin` configured as `github.com/damianjure/cronounidos`; local `origin/main` includes PR #53 and later commits, while `feat/access-denied-ui` is based on earlier `e8f2d99`. Remote default branch, issue approval, and current host state were not verified at that point; no branch, push, or PR had been created.
- L30 — User said, “No tengo ni idea lo que me estás pidiendo. Debuscalo y resolvelo vos. Y decime si hace falta algo más en cuanto a todo lo que es el rediseño.” This authorizes researching the existing target/issue and the broader redesign status; S5 records the exact redesign-audit request.
- L31 — Authorized GitHub reads for `damianjure/cronounidos` confirm default branch `main`, zero issues of any state, zero `status:approved` issues, no `status:approved`/`type:*` labels, and no open PRs. PR #53 is merged into `main` with no labels. Branch-PR policy requires an approved issue plus exactly one type label; no issue, labels, branch, commit, push, or PR were created. A maintainer must establish approved issue/label metadata before the selected chain can proceed.
- L32 — Read-only redesign audit: `docs/STATUS.md` records outstanding visual checks and blue-PDF contrast/palette work, undelivered local module slices and pending browser/device/cloud acceptance; `docs/ROADMAP-V2.md` and continuity docs preserve V2-0 contracts/baseline plus unresolved dependencies, +3 min, cues/preparation states, PDF choices and draft-meeting access decisions. Historical roadmap notes are stale where later STATUS entries supersede them; see the explorer evidence in `docs/STATUS.md`, `docs/ROADMAP-V2.md`, `docs/CONTINUIDAD-CODEX-2026-10-28.md`, and `docs/ULTIMO-SPRINT.md`.
- L33 — Initial GitHub audit found no approved issue or required labels; no issue/label/branch/commit/push/PR was created. T6 was consolidated into T5 so one task captures delivery and verification.
- L34 — User reports issue `damianjure/cronounidos#54` is approved with `status:approved` and `type:feature`, added `type:bug`, `type:docs`, `type:chore`, and requests `Closes #54` on the tracker plus `Refs #54` on each child. Verified against the target.
- L35 — Fresh target verification: default `main`, viewer permission `ADMIN`, issue #54 OPEN with `status:approved` and `type:feature`, all requested type labels present, no open PRs. Remote template is `.github/pull_request_template.md`; `CONTRIBUTING.md` requires draft until CI green and no merge if CI red. CI includes lint/typecheck/coverage/audit/build/public E2E/authenticated local-Supabase E2E. Branch-protection API returns 403 because private repos need GitHub Pro; project docs explicitly say main cannot be protected and no merge on red CI.
- L36 — One-pass chain split, all within 400 changed lines: tracker task doc 76; child 01 core UI/routes/tests 329; child 02 role-proof tests 216; child 03 Live classifier/actions/polling/tests + `docs/STATUS.md` 223; total 844. Tracker uses `Closes #54`; children use `Refs #54`. Planned branch names: `feat/access-denied-ui-tracker`, `feat/access-denied-ui-01-core`, `feat/access-denied-ui-02-role-proof`, `feat/access-denied-ui-03-live`. Use `.github/pull_request_template.md`; keep every PR draft until CI passes; no merge.
- L37 — Refreshed local `origin/main` from the authorized target; SHA is `873b743`. The configured `.githooks/pre-push` runs lint, typecheck, and `npm test`; `CONTRIBUTING.md` permits bypassing this helper because CI is authoritative. Full `npm run check` already passed on the complete implementation; CI will still gate merge.
