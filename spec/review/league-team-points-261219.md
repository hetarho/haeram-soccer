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
