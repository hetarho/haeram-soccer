# REVIEW manager-renewal-reserve-261220
> st:converted@261220 | scope:packages/engine/src/staff.ts packages/engine/src/managerMarket.test.ts tests/fixtures/portable-v1.json | at:f98c417 | base:ARCH@57

## summary
- A delegated manager renewal tests the cash reserve under the manager's own spending request, as a delegated manager hire does.

## findings
- F1 [o] P2 packages/engine/src/staff.ts:1017: bug: `delegatedManagerRenewal` calls `affordable(w, fee, wageDelta)` without its responsibility, so `affordable` (staff.ts:534-545) defaults to 'staff' and the insolvency stop reads the coaching-staff request's reserve rule. A delegated manager hire passes 'manager' (packages/engine/src/managerMarket.ts:388-400). ECON-41 lets an 공격형 단장 acting on 아낌없이 waive the reserve for that decision, so with different manager and staff requests a renewal is allowed or blocked by the wrong request. ← STAFF-18 and ECON-41 read the manager's own responsibility for manager hires and renewals →T1219

## notes
- The owner invoked gusta-yammy for six hours at product scope (tag yh20k6q3, base f98c417714768ff27bb805257cfc73fa840b8cf8, deadline 2026-12-20T20:02:22Z). The coordinator adopts this bounded quality fix as a candidate on its own. No release or integration into main without the owner's selection.
- Evidence: a read-only competitions scout traced the call; the coordinator confirmed staff.ts:1010-1022 and 534-546 and managerMarket.ts:388-400 at f98c417.
- Allowed change: pass no coach role and the 'manager' responsibility in the renewal's `affordable` call, as the hire path does. Renewal terms, timing, reports and every other caller are unchanged.
- Expected effect: with a bold manager request and a cautious staff request (or the reverse), the renewal decision follows the manager request. Measure by a deterministic case that fails before and passes after.
- If the portable golden's expectations change because of this rule, the task regenerates them with scripts/update-golden.ts and traces each changed fact family to the rule (ARCH-20); untraced changes block the task.
- Verification: ARCH-30 task checks via `vibe check --tier task`, then `pnpm run verify:batch` on the integrated candidate. Roll back by omitting this candidate.
- T1219 result. `delegatedManagerRenewal` (staff.ts:1017) now calls `affordable(..., undefined, 'manager')`, the reserve key the delegated hire path uses (managerMarket.ts:390). A new integration case in managerMarket.test.ts sets a bold director, an empty market and cash at fee + 1, and checks the four manager/staff request pairs (5,3), (3,5), (5,5) and (3,3): the renewal follows the manager request, and equal requests decide as before. Coordinator rerun with staff.ts from 262afec33: the new case fails (`expected false to be true` at managerMarket.test.ts:263); with the change it passes. The worker repeated that observation and ran the whole integration file (12 passed). The portable contract test passed with the fixture unchanged, so the golden was not regenerated.
- Process. The worker (gpt-6.1-terra) twice deferred the named integration file to the final gate under its session instruction. The coordinator committed its edits as WIP (26ee04d08, 142c42fc2) and decided the raised question explicitly: a named focused file that an acceptance requires runs at task stage. Acceptance wording is unchanged.
- Independent review by claude-yr09 (Claude Opus) of codex-yw11's (gpt-6.1-terra) submission c9533578a, approved: only the renewal call changed, matching ECON-41's per-decision reserve; no other `affordable` caller, term, timing or report changed.
- ARCH-30 task checks (typecheck, lint, format, i18n, 1,998 affected unit tests) passed at submission; integration ran spec lint and managerMarket, delegation and the portable contract test. `pnpm run verify:batch` passed on the integrated candidate ea32a55655a550861fca9319bec040f243f9ef01: 588 files, 4903 tests passed, 3 skipped, 0 failures, 962 s.
- Remaining limits. Only the delegated renewal path is covered; the owner's own renewal decision is untouched. No browser or E2E run.
