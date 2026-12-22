---
gusta-kind: review
---
# REVIEW league-scenarios-261221
> st:converted@261221 | scope:apps/web/src/widgets/league-insights/lib apps/web/src/widgets/league-insights/ui packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Let an owner find the scoreline needed to climb the table and see how a rival can spoil it.

## findings
- F1 [o] P3 apps/web/src/widgets/league-insights/ui/LeagueInsights.tsx:562–607,620–694 shows points for three possible own results and a passive fixture list. The owner cannot try a rival upset or a margin of victory. ← A late goal can move a club across a division boundary. →T1223

## notes
- Fun6hr21 product experiment 1. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 357 minutes remained at adoption. Allow up to 55 minutes for implementation, review and final checks.
- Use a frozen four-club table with a promotion or relegation boundary, two pending games and an explicit draw. Baseline offers zero editable games. Expect two independently editable games and a reproducible rank change from just the rival score, then exact restoration on reset.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1223 result. The existing 2–1 result stayed fixed. Entering 1–0 for our side changed third on 7 points to second on 10. A rival winning 1–0 brought us back to third on 10. Untouched fixtures, explicit draws, byes, deductions, reset and stale inputs were checked.
- Independent review by codex-fr01 of codex-fw01’s submission 7c57e7d290d73420d0f6ac41310da63170164f13, approved in review 750abcef-352c-4784-a662-7223b209486d.
- Verification. 21 focused tests passed. All 3,257 affected tests passed after rerunning the unchanged gate with VITEST_MAX_WORKERS=4 following four initial timeouts. Type, lint, formatting, 12 locales, integration checks, spec lint and the batch passed. Batch recorded 4,915 passed and 3 skipped in 589 files, with a successful build.
- The coordinator ran `pnpm run verify:batch` on 4eb3bb6077ca22546a9df22f9ae61fb525724e38. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. Virtual scores range from 0 to 99 per side. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
