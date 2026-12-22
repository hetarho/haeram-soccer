---
gusta-kind: review
---
# REVIEW three-match-challenge-261222
> st:converted@261222 | scope:apps/web/src/pages/journal/lib apps/web/src/pages/journal/ui packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Let an owner choose a short-term goal and follow the next three opponents through a decisive final result.

## findings
- F1 [o] P3 apps/web/src/pages/journal/ui/FixtureNotebook.tsx:19–29,58–65,134–189 lets owners filter fixtures or read past reports. ← There is no way to set a short target before a sequence and watch the chances change with each game. →T1226

## notes
- Fun6hr21 product experiment 4. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 181 minutes remained at adoption. Allow up to 55 minutes for implementation, review and final checks.
- Run a fixed three-game slate interleaved with a cup and mixed venues. Baseline has no pinned goal. Cover all 27 win/draw/loss sequences against all three targets and require exact points and final outcome, with no hidden score disclosure or new game writes.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1226 result. On a seven-fixture example the baseline had no challenge. With a target of five, a 1–1 home draw and 2–0 away win left a draw to secure the goal. A final draw delivered five and the next challenge became available. Interleaved cup matches did not affect the slate.
- Independent review by codex-fr04 of codex-fw04’s submission 5dc67ced1f4877cb79f0ac40a648fdf1766dc630, approved in review 2c6b1ae3-3e60-49fa-8e09-094e5b266324.
- Verification. All 81 target and outcome combinations and their intermediate states, 19 focused tests, 3,259 affected tests, types, lint, format, 12 locales, integration, spec lint and build passed. The full batch passed 4,917 tests with 3 skipped across 590 files using an isolated world cache.
- The coordinator ran `pnpm run verify:batch` on cc7538f0f20fc9b7dc2c4d5cdaa0ed1949dd7c97. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. Current season and session only. The challenge hides results during unfinished observation. Existing ordinary fixture rows remain unchanged and can independently show settled scores. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
