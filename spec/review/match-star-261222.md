---
gusta-kind: review
---
# REVIEW match-star-261222
> st:converted@261222 | scope:apps/web/src/widgets/event-center apps/web/src/pages/journal/ui apps/web/src/entities/player packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Give the owner a personal reason to follow a player from match eve to the final whistle.

## findings
- F1 [o] P3 apps/web/src/widgets/event-center/ui/EventCenter.tsx:454–481 offers watch or play through. apps/web/src/features/match-viewer/ui/MatchReport.tsx:30–47 already ranks our participants. ← Nothing connects an owner’s pre-game hunch with the actual standout. →T1224

## notes
- Fun6hr21 product experiment 2. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 287 minutes remained at adoption. Allow up to 55 minutes for implementation, review and final checks.
- Start with a fixed home and away example containing a picked starter, a substitute and an opposition leader. Baseline has zero picks or verdicts. Require one correct tie, one miss and one void in controlled variants with zero pre-result verdicts.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1224 result. Match eve offered no personal pick before. An 8.0 home starter now shares the win with an 8.0 substitute. An away starter on 7.4 loses to a 9.1 substitute while an opposing 9.8 is excluded. Unplayed and incomplete samples are void. The verdict stays hidden until the result.
- Independent review by codex-fr02 of codex-fw02’s submission 7282646a001aaf3b2795e9ad209987d9ebf935fb, approved in review e89dbe8d-5792-41fe-a100-b7e28193d774.
- Verification. 77 focused and 3,262 affected tests passed after fixing a test input type. Type, lint, format, 12 locales, integration and spec lint passed. The first batch timed out in academy.test.ts. The unchanged commit passed the full batch on retry with VITEST_MAX_WORKERS=4, 4,920 passed and 3 skipped in 589 files and build successful.
- The coordinator ran `pnpm run verify:batch` on 3cbaa77c284d5e33abe26a5a1c0ffa7e6e5375cf. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. Picks last only for a watched fixture in the active session. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
