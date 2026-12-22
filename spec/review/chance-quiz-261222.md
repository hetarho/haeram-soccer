---
gusta-kind: review
---
# REVIEW chance-quiz-261222
> st:converted@261222 | scope:apps/web/src/features/match-viewer/lib apps/web/src/features/match-viewer/ui apps/web/src/entities/match packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Turn two real shots from a finished game into a short football judgment challenge.

## findings
- F1 [o] P3 apps/web/src/features/match-viewer/ui/MatchMaterial.tsx:23–61,102–126 shows the shots with xG-sized marks and no chance to test a hunch. apps/web/src/entities/match/lib/materialView.ts:92–138 sorts by goal and xG. ← An owner can learn why the obvious goal was not necessarily the best opportunity. →T1228

## notes
- Fun6hr21 product experiment 6. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 104 minutes remained at adoption. Allow up to 55 minutes for implementation, review and final checks.
- Use a match with a missed high-xG chance and a low-xG goal, a header, tied values and overlapping points. Baseline offers zero questions. Require at least one fair question, one score per answer and no solution shown until reveal.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1228 result. The two-tab example with no questions now has a quiz with one fair comparison. The 0.73 xG missed header outranks a 0.08 xG goal. Before the choice the markers give neutral clues. No title reveals an outcome or xG. Answering twice counts once. The same-match replay, record switch, empty samples and changed locale were checked.
- Independent review by codex-fr06 of codex-fw06’s submission 9d4731b19313c002c2c0b3232cf257476b160b92, approved in review 717d643e-1311-4152-865d-9506b9a4347b.
- Verification. 99 focused and 3,251 affected tests passed with types, lint, format, 12 locales, integration, spec lint and build. Full batch recorded 4,909 passed and 3 skipped in 589 files with an isolated world cache.
- The coordinator ran `pnpm run verify:batch` on 9e63ce42595970c5610b595b7b5a0ce34b06d988. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. Requires retained material with distinct eligible chances. A round contains up to five pairs. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
