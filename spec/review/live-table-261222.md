---
gusta-kind: review
---
# REVIEW live-table-261222
> st:converted@261222 | scope:packages/contracts/src packages/engine/src/season.ts packages/engine/src/live-round.ts packages/engine/src/live-round.test.ts apps/web/src/entities/league apps/web/src/features/match-viewer apps/web/src/pages/journal apps/web/src/runtime apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Let the owner feel the whole round while watching his own league match: his position moves as goals go in here and at the other grounds.

## findings
- F1 [o] P3 packages/engine/src/season.ts:1033-1038 settles every match of the round with goal minutes, then keeps only the other clubs' scores; apps/web/src/features/match-viewer/ui/Pitch.tsx shows only our match. ← A title or relegation decided at another ground passes without the owner ever feeling it, though the facts existed in the step that opened the theatre. →T1231

## notes
- fn22k6p4 product experiment 1. The owner requested six hours of work to make the game as fun as possible. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-22T12:42:24Z.
- The scout confirmed feasibility on the base: goals exist as `highlights` with minute and side in every settled playback, `MatchPlayback` already carries transient presentation fields, and the settled ordering is one shared function.
- Measure behaviour with one deterministic four-club round compared before and after: a rival's 67th-minute goal must move us in the 67th minute and not in the 66th, and an unseen own goal must change nothing. Require an identical world digest with and without the capture.
- Reject any change to simulation, draws, saves, stored records or export. Reject any path which reads the settled table or fixture scores before the end.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1231 result. In a fixed round a goal at another ground moves us in its own minute and not before; an own goal not yet shown changes nothing. The career is identical with and without the capture, with helper and engine results.
- Independent review by another tool, three rounds. Round 1 found a short message template that broke existing translations in 11 languages and a team-sheet link that revealed the settled result. Round 2 found that the call was cut off on a phone. Both were fixed and round 3 approved commit 7a8793ca041df8c559bafe27adbfafc6a1c98a4f. Three optional P3 remarks remain: tight strip width in es-ES, id-ID and fr-FR, a 44 px strip on phones instead of about 32 px, and two untested call variants.
- Verification on b9c0edabd7173617568b987761a8ec933018416e. `pnpm run verify:batch` passed every stage except tests, where 4,908 passed, 3 were skipped and 3 timed out at 300 s while another project loaded the host (load average about 30 on 12 cores). The three files (replacements, fixtureHelpers, staging incidents) then passed alone, 11 of 11 tests, on the same commit. No clean single run of the whole suite exists for this candidate.
- Limits. No browser or end-to-end checks; the fit of the strip on 360×740 was calculated, not seen. The live table exists only for a watched league match and is gone after a reload.
