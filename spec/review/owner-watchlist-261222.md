---
gusta-kind: review
---
# REVIEW owner-watchlist-261222
> st:converted@261222 | scope:apps/web/src/widgets/player-detail/ui apps/web/src/pages/club/ui apps/web/src/entities/player packages/contracts/src/source-messages.ts apps/web/public/presentation/locales | at:df04fa2 | base:ARCH@57

## summary
- Let an owner remember an eye-catching opponent and revisit his live recruitment options from the transfer market.

## findings
- F1 [o] P3 apps/web/src/widgets/player-detail/ui/PlayerSheet.tsx:78–107 identifies the current employer. apps/web/src/pages/club/ui/RecruitmentDesk.tsx:660–680,1697–1716 holds comparisons and staff recommendations only. ← An owner cannot bring an exciting opponent back for consideration without finding him again. →T1225

## notes
- Fun6hr21 product experiment 3. The owner requested six hours of gameplay improvements. Coordinator approval covers only the scope above. Omit this choice to roll back. No main or release change.
- Base df04fa2048cb6580a7d930edc8daf2343c43517c. Deadline 2026-12-21T20:48:08Z. About 220 minutes remained at adoption. Allow up to 55 minutes for implementation, review and final checks.
- Use two same-named players, one moving from club A to B and the other leaving the market. Compare available personal actions and the exact target on review. Baseline has no owner list. Expect two independent entries, one review of B and no stale review.
- Compare the same deterministic examples once before and after on this checkout with the installed Node and pnpm toolchain. Report observable behavior, without claims about player preference or speed. Reject any simulation, persistence or unrelated change.
- Require focused unit coverage, ARCH-30 task checks, independent review and the coordinator's batch before saving. Browser checks and automated journeys are out of scope.
- T1225 result. Two namesakes can now be followed independently and the transferred player opens at his new employer. The initial review found a season-close path to an absent record. A simulated unavailable response previously opened a missing sheet once and now opens none, leaving an inline explanation and removal. His retained namesake still opens on a single read.
- Independent review by codex-fr03 of codex-fw03’s submission 1f256905acc7f2d6dd595dd18d2d263398d1d7f3, approved in review c3e1c401-bd71-4960-a353-c56271bada2e.
- Verification. 144 focused tests passed. Initial task gate covered 3,255 affected tests and the correction from the submitted SHA covered 297. Type, lint, formatting, 12 locales, integration, spec lint and build passed. Full batch passed 4,921 tests with 3 skipped in 588 files.
- The coordinator ran `pnpm run verify:batch` on 643c7fd0d05a7211596febb67912b08c74bbe4f4. The reviewed implementation and this integrated checkout have identical executable inputs. The following evidence update only touches this review document.
- Limits. Only the active session remembers the list. The missing-player path used a simulated read response. No browser or end-to-end checks. Actual enjoyment remains for the owner to judge.
