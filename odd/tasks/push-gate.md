# Push checks before connecting

Scope: Crono Unidos Git hooks. Keep repository checks and native RDD intact. Publish separately from the already-delivered Reuniones change.

## Specs

- **S1** — «Ya pasó varias veces eso, por eso quiero solucionarlo. El 3 ya pasó varias veces, habría que rediseñarlo.»
- **S2** — «Pero ahora, el push que está haciendo, está de nuevo pasando todo cuando ya en el anterior que se cortó había dado todo bien.»
- **S3** — «Esta regla que vamos a poner ahora, que estamos esperando, la puedes poner global también? Pues estoy cansado de que por errores de ustedes yo pierda tiempo y habré perdido horas. Que vos te saltías reglas, que el kit no entra. Dale.»

## Tasks

- **T1** · S1–S2 · Verify before opening transport; admit only the verified commit and preserve existing checks. Inline, focused tests first, independent verification and native RDD. Risk: item 5 (Git delivery gate). Commit pending.
- **T2** · S3 · Add global workflow rule without replacing Git hooks across projects. Inline; `/Users/damian/AGENTS.md` diff verified with timestamped backup. Not a repository commit.

## Log

**L1** — «Ya pasó varias veces eso, por eso quiero solucionarlo. El 3 ya pasó varias veces, habría que rediseñarlo.»

**L2** — «Pero ahora, el push que está haciendo, está de nuevo pasando todo cuando ya en el anterior que se cortó había dado todo bien.»

**L3** — «Esta regla que vamos a poner ahora, que estamos esperando, la puedes poner global también? Pues estoy cansado de que por errores de ustedes yo pierda tiempo y habré perdido horas. Que vos te saltías reglas, que el kit no entra. Dale.»

**L4** — Reuniones #368 confirmed at `df52249`: first attempt ran 6173 passing tests but SSH closed before update; retry with keepalive reran the tests and succeeded. Global rule is in place; project implementation starts separately at `8edc536` on `codex/push-gate`.

**L5** — `npm test -- tests/push-gate.test.ts`: RED exit 1 (2 fail without verification command; Markdown case passes); GREEN exit 0 (3 pass). The local bare remote rejects one send, the same commit succeeds on retry without repeating checks, and an unverified commit cannot change the remote. `sh -n` and `git diff --check` pass. Independent verification found hidden tracked changes and a regression for new Markdown branches.

**L6** — The two verifier findings reproduced in RED (exit 1, 2 fail and 3 pass). The verifier now refuses assume-unchanged and skip-worktree flags; the Markdown path uses the fork point with known `origin/main` for new branches, retaining the quick check. GREEN exit 0 (5 pass); both shell syntax checks and `git diff --check` pass. Independent readback confirmed the hidden-index fix on `3ebc76f` and found a remaining regression when referring to `origin` by its push URL. The initial full run on that commit passed lint and types, but stopped on Prettier for the added tests.

**L7** — URL regression reproduced (RED exit 1, 5 pass, 1 fail); the hook now recognizes the configured origin push URL as well as its name. Prettier applied to the test file. GREEN exit 0 (6 pass); both shell syntax checks and diff check pass. Native RDD was blocked by provider weekly quota on the earlier snapshot (`review-94b983695d98752b`). No publication; full run pending on the corrected commit.

**L8** — Review R4-001 (CRITICAL): a failed re-verification left the earlier receipt for the same commit valid, so a later push was still admitted. RED: new test "invalidates a previous receipt when re-verification fails" in `npm test -- tests/push-gate.test.ts` exit 1 (1 fail, 6 pass; the push returned 0 instead of 1). Fix: `verify-push` removes the commit's receipt directory right after the clean-worktree check and before any check, and recreates it only after the four checks and the final tree guard pass. GREEN exit 0 (7 pass); `sh -n .githooks/verify-push` and `git diff --check` pass. No publication; full run pending in the parent.
