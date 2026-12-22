---
gusta-kind: review
---
# REVIEW fixture-reveal-261222
> st:converted@261222 | scope:apps/web/src/widgets/league-insights/ui/FixtureResultRow.tsx apps/web/src/widgets/league-insights/ui/FixtureResultRow.test.ts apps/web/src/pages/journal/ui/FixtureNotebook.test.ts packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Preserve the suspense when an owner checks the league schedule in the middle of a match.

## findings
- F1 [o] P3 apps/web/src/widgets/league-insights/ui/FixtureResultRow.tsx:24,43–60 renders a settled score and actions without looking at presentation. apps/web/src/pages/journal/ui/FixtureNotebook.tsx:153–181 offers the final report and maps as soon as a score exists. ← Checking a fixture before returning to an unfinished watch gives away its ending. →T1230

## notes
- Fun6hr21 product experiment 8. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 33 minutes remained at adoption. Allow up to 33 minutes for implementation, review and final checks.
- Keep a fixed settled watched fixture, a different settled fixture and an upcoming one. Expect one leaked score and active report before, zero while watching after, then that same score and report after reveal. Verify the other rows are unchanged.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1230 result. The unfinished 4–0 score and report and map links were available before. The shared row now shows a watching icon with no final score or result actions until the result is presented. The earlier 2–0, the next marker and club links stay. Archive reads remain at zero before a click.
- Independent review by codex-fr08 of codex-fw08’s submission dd456bbaae08c5982d949d7cb78d40e22147fdb5, approved in review da7ce87e-898c-45df-b57a-9d87965538dc.
- Verification. Two baseline failures reproduced, then 9 focused and 11 affected tests passed. Type, lint, format, 12 locales, integration, spec lint and build passed. Full batch passed 4,904 tests with 3 skipped across 588 files using an isolated world cache.
- The coordinator ran `pnpm run verify:batch` on e7fe6f0623aacabfba066cb03008c170358212a2. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. This protection targets the shared fixture row only. Other areas, including tables, can reflect settled facts. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
