---
gusta-kind: review
---
# REVIEW hundred-worlds-261222
> st:converted@261222 | scope:packages/engine/src/other-worlds.ts packages/engine/src/other-worlds.test.ts packages/engine/src/season.ts packages/engine/src/match.ts packages/contracts/src/types.ts apps/web/src/entities/match apps/web/src/pages/journal apps/web/src/runtime packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- After the final whistle, tell the owner whether his result was luck: how the same two teams on the same day fare in a hundred other worlds.

## findings
- F1 [o] P3 packages/engine/src/match.ts:260 settles a fixture from a named seed, so the same match can be settled again under other names, but the owner only ever sees one draw. ← A 0–1 defeat after a dominant match and a deserved 0–1 defeat look the same; the question every supporter asks, "were we unlucky?", has no answer. →T1234

## notes
- fn22k6p4 product experiment 4. The owner requested six hours of work to make the game as fun as possible. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-22T12:42:24Z.
- The scout found that the inputs cannot be recovered after the match is recorded, so the counts must be made at kick-off, and that the benchmark record puts one settlement at roughly 1 ms.
- Measure on the base and the head: the world digest after a season with watched matches is identical; report the added time of `next-match` for a real own fixture with its median and spread. Stop and report when 100 settlements take more than 400 ms on this machine.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1234 result. After a watched match ends, a panel shows how the same match ended in a hundred other worlds, with a plain verdict on luck, the spread and the five most common scores.
- Independent review by a separate session, three rounds. Round 1 found a verdict that could contradict its own counts, a verdict that could contradict an extra-time result, and touching panels on wide screens. All were fixed. The last approval covers aa38f75b93bf708013cb0b24525bf5a4ef9c3593.
- Verification. `pnpm run verify:batch` on 6a44b58fa passed every stage except tests: 4,918 passed, 3 skipped, 2 failed. One was a real fault, a full-match test in the unit tier, fixed by one registry line in aa38f75b9. The other was a 300 s time limit on the loaded host. Both files, the new engine test and the scripted-match file then passed on aa38f75b9 (30 of 30), with typecheck, lint and format. No clean single run of the whole suite exists for this candidate.
- Cost. The hundred settlements add a median of 347 to 383 ms at the kick-off of a watched match on this quiet host. Phones were not measured; the reviewer estimated about 1.5 s on a slow one.
- Limits. No browser or end-to-end checks, and no native-speaker review of the translations.
