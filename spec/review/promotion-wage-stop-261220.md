# REVIEW promotion-wage-stop-261220
> st:converted@261220 | scope:packages/engine/src/academy.ts packages/engine/src/academy.test.ts tests/fixtures/portable-v1.json | at:f98c417 | base:ARCH@57

## summary
- A delegated youth director's seasonal promotions pass the insolvency stop only with the first-team wages they will actually add.

## findings
- F1 [o] P2 packages/engine/src/academy.ts:466-486: bug: the delegated promotion check passes `ready.reduce(… BigInt(player.wage) …)` to `insolvencyStop`, but academy prospects are unpaid (`player.wage = '0'`, academy.ts:181) until `promoteYouth` gives the market wage (academy.ts:374). The stop therefore tests a zero wage and never defers a promotion that would breach the cash reserve. academy.test.ts:292 repeats the zero-wage assumption and :310-319 covers only an already-insolvent club. ← STAFF rule (spec/ssot/STAFF.md:30) says he promotes nobody while the stop holds with every ready prospect's wage added, and ECON-41 defines that stop →T1218

## notes
- The owner invoked gusta-yammy for six hours at product scope (tag yh20k6q3, base f98c417714768ff27bb805257cfc73fa840b8cf8, deadline 2026-12-20T20:02:22Z). The coordinator adopts this bounded quality fix as a candidate on its own. No release or integration into main without the owner's selection.
- Evidence: a read-only competitions scout traced the check; the coordinator confirmed academy.ts:176-184, 366-378 and 462-490, STAFF.md:28-31 and ECON-41 at f98c417.
- Allowed change: sum the market wage each ready prospect would receive on promotion (the same `marketWage(w, player)` promoteYouth uses) in the existing all-or-nothing check. The window-close call-up exception (CLUB-43), registration and line checks, the report wording and manual promotions are unchanged.
- Expected effect: a club whose cash covers the reserve only without the new wages defers the promotion and reports it. Measure by a deterministic case that fails before and passes after.
- If the portable golden's expectations change because of this rule, the task regenerates them with scripts/update-golden.ts and traces each changed fact family to the rule (ARCH-20); untraced changes block the task.
- Verification: ARCH-30 task checks via `vibe check --tier task`, then `pnpm run verify:batch` on the integrated candidate. Roll back by omitting this candidate.
- T1218 result. The delegated seasonal promotion check sums `marketWage(w, player)` for every ready prospect (one changed line), the wage `promoteYouth` assigns. The new academy.test.ts case sets cash that covers the reserve with no added wage but not with the market wage: the prospect stays in the academy, no promotion event is created and a staff report carries the stop. Coordinator rerun on the pre-change academy.ts: that case fails (1 failed, 17 passed); after, academy.test.ts (integration, 18 tests) passes. The existing ample-cash case now checks promotion on exactly that wage. The portable contract passed unchanged.
- Independent review by claude-yr07 (Claude Opus) of codex-yw09's (gpt-6.2-sol) submission 0f49d9bcb, approved: the all-or-nothing stop, deferral report, registration and line checks, manual promotion and the CLUB-43 call-up are unchanged.
- ARCH-30 task checks passed at submission; integration ran spec lint, academy.test.ts and the portable contract. `pnpm run verify:batch` passed on the integrated candidate a72e4fe6febc13081e9158cab70025a192c51815: 588 files, 4903 tests passed, 3 skipped, 0 failures, 959 s.
- Remaining limits. Marginally funded clubs with a delegated youth director defer more promotions from the next season close. No browser or E2E run.
