# REVIEW league-team-points-261219
> st:converted@261219 | scope:apps/web/src/pages/journal/ui/LiveSeason.tsx apps/web/src/pages/journal/ui/CompetitionRecords.tsx apps/web/src/pages/journal/ui/CompetitionRecords.test.ts | at:526b430 | base:ARCH@57

## summary
- Show and sort the live team records by the same settled points as the standings after administration deductions.

## findings
- F1 [o] P2 apps/web/src/pages/journal/ui/LiveSeason.tsx:361-362 passes gross totals with deductions to CompetitionRecords.tsx:16-21,73. A club with 12 points and a 10-point penalty appears ahead of a club with 7. LeagueInsights.tsx:134 shows 2 and 7. ← WEB-65 requires settled table facts and ECON-24 applies the deduction on entry. →T1197

## notes
- The owner invoked gusta-yammy for five hours at product scope. The coordinator approves this bounded experiment for candidate 1 only. Base 526b430dabc2b838e732b135044b0c60c509c612, deadline 2026-12-19T14:44:39Z. No release or integration into main without selection.
- About 296 minutes remain. Allow 45 minutes for implementation, independent review and the batch gate. The expected effect is exact agreement in the example, including reversed row order. Reject any second deduction or change to stored facts.
- Use deterministic unit fixtures before and after, with an unpenalised club, net points below zero and already adjusted historical values. Run ARCH-30 task, affected tests and batch. Revert the candidate to roll back.
- T1197 result. The same rendered fixture changed from 12, 7, 3, 2 to 7, 2, 2, -7. The earlier season retained its net 2 and ties stayed in club ID order. League points now drive both sorting and displayed totals.
- Independent review by codex-yr01 of codex-yw01's submission 756de788eeaf4c315def584b0b8c7560414a15ab. Approved in review 6e92c5ac-fc50-48ec-acd3-37e7f111b208. The existing leaguePoints calculation handles live deductions once, without changing stored points or the archive path.
- The rendered regression failed on base, then all five focused tests and nine affected unit tests passed. Task typecheck, lint, format and i18n passed. The integrated candidate passed spec lint, focused units and pnpm run verify:batch. Batch recorded 4861 passed, 3 skipped in the untouched build.tradeoffs.test.ts suite, 0 failures in 603.508 s.
- Remaining limits. No browser or E2E run. The adjustment relies on archived rows continuing to carry already settled points without a separate deduction.
- The following verified candidate commit precedes this Markdown-only record: edf4d4dab0488a00ed430733b5e5843086a54eaa. No executable input changed after verification.
