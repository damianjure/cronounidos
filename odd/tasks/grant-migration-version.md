# Reconcile the permission-grants migration version

Branch from current `origin/main`. Verify locally only; production migration requires separate explicit approval.

## Specs

- S1 — «dejar intacta la migración del predicador, comprobar si algún otro entorno aplicó la guarda y darle a la guarda una versión nueva y única.»
- S2 — «Después, verificar la actualización local sin resetear la base y volver a correr los dos E2E con las aserciones originales.»

## Tasks

- T1 · S1 · Audit known environments and reconcile the version in the repository · Risk: item 2 (installing permission safeguards) · independent structural verification passed; native review pending
- T2 · S2 · Verify non-reset local migration, integration and both editor-permissions E2E projects · passed (L3–L4)

## Log

- L1 — «podemos seguie?» after the proposal quoted in S1–S2.
- L2 — Production read-only verification: `predicador_sin_multimedia` registered at `20270105090000`; grant guard absent; team-list RPC present. Active local database: latest `20270104120000`, grant guard absent. Other linked worktrees point to the same production project; a separate local UX audit container is stopped and has not been inspected.
- L3 — The stopped UX audit stack last documented `20261106031058` in [Crono-Docu: informes/UX-RECORRIDO-INTEGRAL-2026-11-06.md](https://github.com/damianjure/Crono-Docu/blob/main/informes/UX-RECORRIDO-INTEGRAL-2026-11-06.md); no evidence it applied the guard. Kept it stopped. Unique-version check failed on the two `20270105090000` filenames, then passed with 379 unique versions after renaming only the guard to `20270106170000`. The guard blob is byte-identical and the predicador file is unchanged. Job-40: 9/9 guard integration tests passed; the installed CLI rejected `--stack` before making changes. `migration list` confirmed the default target is the active local stack at `127.0.0.1:54322`.
- L4 — Job-41 exited 0: upgraded the active local stack without a reset, verified that predicador and the grant guard are registered separately and that both the trigger and team-list RPC exist, then passed the unchanged editor-permissions spec in both desktop and mobile projects. No production mutation.
- L5 — Independent structural verification passed: R100, matching blob `f21f82ce6b08`, predicador unchanged, no duplicate prefix, and no dependent migration requiring the guard to run earlier. The stopped audit database remains unverified; check its ledger before using it.
