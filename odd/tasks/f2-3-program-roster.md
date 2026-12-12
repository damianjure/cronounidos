# F2.3 — Program roster scope
Objective: the Responsable de Programa edits only the program team roster and the rosters of `program_managed` teams without a Responsable.
Branch: claude/fix-program-roster-scope-668eeb · Delivery: local only (no push, no PR, no production) · Runner: vitest (`tests/integration`, PGlite)

## Specs
- S1: «Implement F2.3: the Responsable de Programa manages only the roster of the program team itself and of `teams.program_managed` teams that have no Responsable (no `area_roles` row with level `responsible` for that team). Once such a team gets its own Responsable, Programa loses its roster.»
- S2: New additive migration after `20270108100000`: `private.can_edit_team_roster(p_org uuid, p_team uuid)`, security definer, `search_path = ''`, revoke from public/anon, grant to authenticated. True for `administer`; for an org-level `assign` grant whose source is NOT `area_role` (all teams); for Programa only on the program team (`area_key = 'program'`) or when `private.program_runs_team(p_org, p_team)` holds and the team has no Responsable (same rule as `can_manage_faculties`).
- S3: Recreate `private.can_edit_team_list` using `can_edit_team_roster(p_org, p_team)` instead of `has_org_roster_rights(p_org)`; other branches unchanged.
- S4: Recreate policy `insert_rows` on `public.team_memberships` with `private.can_edit_team_list(org_id, team_id) and (private.can_edit_team_roster(org_id, team_id) or private.roster_person_active(org_id, person_id))`.
- S5: Do not change `create_directory_person` nor `has_org_roster_rights`. Grep other callers; report them.
- S6: UI mirror: if screens already ask `can_edit_team_list`, only add a test.
- S7: Tests (RED first): Programa on program team allowed; on `program_managed` team without Responsable allowed; same team once it has a Responsable denied (Responsable allowed); Programa on Música (has Responsable) denied; Administración everywhere; manual org-level `assign` everywhere; regression: insert of an active person still works.

## Tasks
- T1 (S7) RED tests `tests/integration/program-roster-scope.test.ts` — inline — done; RED observed 2 failed / 5 passed (the two denial cases), GREEN 7/7 after migration
- T2 (S2-S4) migration `20270108110000_program_roster_scope.sql` — inline — done
- T3 (S6) UI mirror — done: `/personas`, `/personas/[id]` and their actions already call RPC `can_edit_team_list`; no UI change, covered by the RPC check in the new test
- T4 `npm run verify` (lint, types, format, tests, build, audit all OK) and `rls-reviewer` (no blockers; comment fixed, extra test for a non-managed team added) — done

## Log
- L1 (12/12/2026) original brief: see S1-S7 (quoted verbatim above); design approved by the owner «Sí, aprobado».
- L2 Existing tests that encoded the old rule were updated (Programa on Música now Forbidden): team-membership-access, assign-faculty-not-master-key, permisos-musica-multimedia, team-roster-direct-insert.
- L3 Doubts for the owner: (a) Programa can no longer remove the Responsable of a team it runs from the roster once that team has one (remove_team_member goes through can_edit_team_list first); (b) create_directory_person by Programa with a team that has a Responsable now fails as a whole.
- L4 Verifier probes added to `program-roster-scope.test.ts` (5 tests). Probe 2 as written («production» special role) cannot be built: `special_roles_role_check` allows only `admin` since 20261215090000. The test asserts the insert is refused and that a user with no program `area_roles` row edits no program roster. The other four probes passed on the first run; no migration change.
- L5 (12/12/2026) owner answers on the doubts: (1) Programa cannot remove the Responsable of a team it ceded; only Administración (unchanged). (3) add `t.active` to the program-team branch (done in the migration; the inactive-program-team probe already covers it). (2) `create_directory_person` with a team that has a Responsable: answer ambiguous, pending a clarification.
- L6 (12/12/2026) owner answer on (2), note: Programa is now called «Coordinación». When Coordinación creates a person for a team that already has a Responsable, the team's Responsable must enable it. Not built here: it needs an approval flow (request to the Responsable, who accepts) and is a product design of its own. Until then the creation fails as a whole (safe default, covered by a test). Follow-up item.
