# REVIEW academy-growth-scale-261220
> st:converted@261220 | scope:apps/web/src/pages/club/ui/TeamDirectory.tsx apps/web/src/pages/club/ui/TeamDirectory.test.ts apps/web/src/pages/club/lib/teamRows.test.ts packages/contracts/src/types.ts | at:f98c417 | base:ARCH@57

## summary
- Show academy growth on 팀 › 유소년 in the same OVR points the engine records and the other growth readouts show.

## findings
- F1 [o] P2 apps/web/src/pages/club/ui/TeamDirectory.tsx:255-261: bug: the 유소년 growth cell renders `+${(row.developed / 100).toFixed(2)}`, but `Player.developed` is recorded in OVR points kept to hundredths (packages/engine/src/training.ts:62,258-260 `hundredths`, packages/engine/src/academy.ts:221-228 gains up to 0.3 a round, academy.test.ts:159 `developed ≈ overall − 30`). TrainingView.tsx:337 and Rich.tsx:1262 show the same value as `(developed||0).toFixed(2)`. A prospect who has gained 4.2 OVR reads +0.04 on 팀. The contract comment at packages/contracts/src/types.ts:405 says "in hundredths", and teamRows.test.ts:70,100 uses `developed: 42`, which hides the mismatch. ← the owner reads earned growth on 팀 (WEB-112) and it disagrees with 훈련 by a factor of 100 →T1208

## notes
- The owner invoked gusta-yammy for six hours at product scope (tag yh20k6q3, base f98c417714768ff27bb805257cfc73fa840b8cf8, deadline 2026-12-20T20:02:22Z). The coordinator adopts this bounded quality fix as candidate 1 only. No release or integration into main without the owner's selection.
- Evidence: a read-only web scout read the cited lines; the coordinator confirmed TeamDirectory.tsx:255-261, training.ts:62 and 258-260, academy.ts:221-228, academy.test.ts:150-160, types.ts:405 and both other readouts at f98c417. The scout ran `pnpm exec vitest run packages/engine/src/academy.test.ts -t "grows his position"` (1 passed).
- Allowed change: render the stored points through the shared `decimal(value, 2)` formatter with the leading plus, keep the dash for saves without recorded growth, make the fixtures realistic and correct the contract comment. No engine, save, sort or copy change.
- Expected effect: a prospect with `developed: 4.2` reads +4.20 instead of +0.04. Measure by a component test that fails before and passes after.
- Verification: ARCH-30 task checks via `vibe check --tier task`, then `pnpm run verify:batch` on the integrated candidate. Roll back by omitting this candidate.
- T1208 result. The new TeamDirectory case for a prospect with `developed: 4.2` fails on the pre-change TeamDirectory.tsx (coordinator rerun: 1 failed, 4 passed; the cell does not contain `+4.20`) and passes after (5 passed). The cell now renders `+${decimal(developed, 2)}`; the fixtures use 4.2 and the contract comment says OVR points kept to hundredths. Diff: 4 code/test files, 21 insertions and 10 deletions outside the task file.
- Independent review by claude-yr01 (Claude Haiku) of codex-yw01's submission bbf4b2484ad2d83194430394234365f08069838d, approved in review 5f551ee8-7723-4f55-83b5-796f56715dc4: the engine writes points rounded to hundredths and the other readouts already show points. The coordinator read the diff against the allowed scope.
- ARCH-30 task checks (typecheck, lint, format, i18n, 49 affected unit files with 429 tests) passed at submission; integration ran spec lint and the two focused files. `pnpm run verify:batch` passed on the integrated candidate 879e4e277968abecc34b3574eb659ea53597d1a2: 588 files, 4903 tests passed, 3 skipped, 0 failures, 755 s.
- Remaining limits. No browser or E2E run. Other displays of `developed` (TrainingView, Rich) still use `toFixed` and are unchanged.
