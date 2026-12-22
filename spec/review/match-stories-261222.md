---
gusta-kind: review
---
# REVIEW match-stories-261222
> st:converted@261222 | scope:apps/web/src/entities/match apps/web/src/entities/player apps/web/src/features/match-prep apps/web/src/widgets/event-center apps/web/src/pages/journal apps/web/src/runtime/matchView.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Give the owner a personal reason to care about tonight's match, and close each story when it ends.

## findings
- F1 [o] P3 apps/web/src/widgets/event-center/ui/MatchReportCard.tsx:11 names only the opponent, the venue and the competition, and apps/web/src/features/match-prep/ui/MatchBriefing.tsx compares ratings, shapes and results. ← Decades of recorded people and results never become a reason to watch: a former striker of ours lines up against us and nobody says so. →T1232

## notes
- fn22k6p4 product experiment 2. The owner requested six hours of work to make the game as fun as possible. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-22T12:42:24Z.
- The scout confirmed that every listed fact is already in the browser view or its existing selectors, so no engine, worker or save change is needed.
- Measure with fixed worlds: one per story kind with the exact sentence facts, one with no story, and each ending. Reject any story text which needs a guess.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1232 result. Up to three factual storylines on the match-eve report and the dossier, and how each ended after a watched match. Goals and matches count from the takeover, and the copy says so.
- Independent review by another tool, two rounds. Round 1 found that the debut sentence claimed knowledge of the time before the takeover. It was corrected in 12 languages and round 2 approved commit 3cf463afbd659d09a07d41da07315e2397a00643. Two optional P3 remarks remain: long translations may push the match-eve buttons below the scroll on a phone, and two "still waiting" endings do not say "since the takeover". The run story will be rare, because the view keeps 30 own matches.
- The first assigned worker stopped without code; a second worker wrote it. An own-goal case was dropped from the acceptance because the game records none (MATCH-27).
- Verification on 5e4753dd5. `pnpm run verify:batch` passed in one run, build included: 4,933 tests passed, 3 skipped, 590 files.
- Limits. No browser or end-to-end checks, and no native-speaker review of the translations.
