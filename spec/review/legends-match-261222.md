---
gusta-kind: review
---
# REVIEW legends-match-261222
> st:converted@261222 | scope:packages/engine/src/legends-match.ts packages/engine/src/legends-match.test.ts packages/engine/src/match.ts packages/contracts/src/types.ts apps/web/src/runtime apps/web/src/design-system/client.ts apps/web/src/pages/club/ui/RecordsRoom.tsx apps/web/src/pages/club/ui/LegendsMatch.tsx apps/web/src/pages/club/ui/LegendsMatch.module.css apps/web/src/pages/club/ui/LegendsMatch.test.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Let the owner see today's team play the men who once wore the shirt, and settle the argument on the pitch.

## findings
- F1 [o] P3 packages/engine/src/lab/match.ts:98 already settles, scripts and stages a match between two supplied elevens outside a career, and `w.players` keeps every departed player with all attributes. ← A career of decades ends in tables; the people the owner bought, raised and lost can never be seen again. →T1233

## notes
- fn22k6p4 product experiment 3. The owner requested six hours of work to make the game as fun as possible. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-22T12:42:24Z.
- The scout confirmed the retained attributes, the supplied-line-up path in `prepareMatch` and the theatre's independence from a real fixture through the match lab.
- Measure with a fixed long-career world: the world digest is identical before and after ten exhibitions, the same seed gives the same elevens and score, and every script validates. Reject any write to the career or to the live playback of the store.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1233 result. The honours view of the record room opens an exhibition between today's eleven and an eleven of our former players, watched in the ordinary theatre. The career does not change.
- Independent review by a separate session approved commit d33b46d3c656396c22552de1bf72b323f240acd1 with no P1 or P2. The reviewer also ran 300 exhibitions without a script problem. Five optional P3 remarks remain: three thin tests, keyboard focus after the view switch, and a missing cross-reference in MATCH-22.
- Verification on d33b46d3c. `pnpm run verify:batch` passed every stage except tests, where 4,899 passed, 3 were skipped and 24 in 22 files failed while the shared host was overloaded: 23 hit their time limit and one lost a shared world-cache file. The 22 files were rerun on the same commit: 20 files passed, and the last two (persisted-world, staging incidents) passed in a second rerun. No clean single run of the whole suite exists for this candidate.
- Limits. No browser or end-to-end checks. Former players play with the ability they had when they left, because the save keeps no peak. No native-speaker review of the translations.
